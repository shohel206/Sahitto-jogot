
import { NextRequest, NextResponse } from "next/server";

// উচ্চারণের আগে উদ্ধৃতিচিহ্ন ও অপ্রয়োজনীয় চিহ্ন পরিষ্কার করা
function cleanTextForSpeech(input: string): string {
  return input
    // সব ধরনের উদ্ধৃতিচিহ্ন, ব্র্যাকেট ও বাড়তি চিহ্ন সরানো
    .replace(/["'“”‘’`~^*_#|\\<>[\]{}()]/g, " ")
    // ইমোজি সরানো যাতে রোবোটিক নাম না পড়ে
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, " ")
    // একাধিক ড্যাশ বা ডটকে স্বাভাবিক বিরতিতে রূপান্তর
    .replace(/\.{2,}/g, "। ")
    .replace(/—|–|-+/g, ", ")
    .replace(/[:;]/g, ", ")
    // একাধিক স্পেস এক স্পেসে আনা
    .replace(/\s+/g, " ")
    .trim();
}

export async function GET(req: NextRequest) {
  const rawText = req.nextUrl.searchParams.get("text")?.trim();
  if (!rawText) {
    return NextResponse.json({ error: "Text is required" }, { status: 400 });
  }

  const cleanedText = cleanTextForSpeech(rawText);
  if (!cleanedText) {
    return NextResponse.json({ error: "No speakable text" }, { status: 400 });
  }

  // ১. যদি Vercel-এ ELEVENLABS_API_KEY সেট করা থাকে, তবে বাংলা ভাষা (bn) নির্দিষ্ট করে ভয়েস তৈরি হবে
  const elevenApiKey = process.env.ELEVENLABS_API_KEY;
  // Vercel-এ ELEVENLABS_VOICE_ID দিয়ে যেকোনো খাঁটি বাংলা/দক্ষিণ এশীয় ভয়েস বসানো যাবে
  const elevenVoiceId = process.env.ELEVENLABS_VOICE_ID || "21m00Tcm4TlvDq8ikWAM";

  if (elevenApiKey) {
    try {
      const elevenRes = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${elevenVoiceId}`,
        {
          method: "POST",
          headers: {
            "xi-api-key": elevenApiKey,
            "Content-Type": "application/json",
            Accept: "audio/mpeg",
          },
          body: JSON.stringify({
            text: cleanedText.slice(0, 400),
            model_id: "eleven_turbo_v2_5",
            language_code: "bn",
            voice_settings: {
              stability: 0.55,
              similarity_boost: 0.75,
              style: 0.25,
              use_speaker_boost: true,
            },
          }),
        }
      );

      if (elevenRes.ok) {
        const audioBuffer = await elevenRes.arrayBuffer();
        return new NextResponse(audioBuffer, {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg",
            "Cache-Control": "public, max-age=86400",
          },
        });
      }
    } catch {
      // ElevenLabs ব্যর্থ হলে নিচের ফ্রি TTS-এ ফলব্যাক করবে
    }
  }

  // ২. ফ্রি ফলব্যাক: উদ্ধৃতিচিহ্ন ছাড়া পরিষ্কার বাংলা অডিও
  const safeText = cleanedText.slice(0, 190);
  const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=bn&client=tw-ob&q=${encodeURIComponent(safeText)}`;

  try {
    const res = await fetch(ttsUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0",
      },
    });

    if (!res.ok) {
      return NextResponse.json({ error: "TTS service failed" }, { status: 502 });
    }

    const audioBuffer = await res.arrayBuffer();
    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "public, max-age=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to generate audio" }, { status: 500 });
  }
}
