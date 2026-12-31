
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function cleanTextForSpeech(input: string): string {
  return input
    .replace(/["'“”‘’`~^*_#|\\<>[\]{}()]/g, " ")
    .replace(/[\u{1F300}-\u{1FAFF}]/gu, " ")
    .replace(/\.{2,}/g, "। ")
    .replace(/—|–|-+/g, ", ")
    .replace(/[:;]/g, ", ")
    .replace(/\s+/g, " ")
    .trim();
}

export async function GET(req: NextRequest) {
  const isDebug = req.nextUrl.searchParams.get("debug") === "1";
  const rawText = req.nextUrl.searchParams.get("text")?.trim();
  if (!rawText) {
    return NextResponse.json({ error: "Text is required" }, { status: 400 });
  }

  const cleanedText = cleanTextForSpeech(rawText);
  if (!cleanedText) {
    return NextResponse.json({ error: "No speakable text" }, { status: 400 });
  }

  const elevenApiKey = process.env.ELEVENLABS_API_KEY?.trim();
  const elevenVoiceId =
    process.env.ELEVENLABS_VOICE_ID?.trim() || "47MARa344lbZFNr72PsB";

  if (isDebug && !elevenApiKey) {
    return NextResponse.json(
      {
        error: "ELEVENLABS_API_KEY is missing in runtime!",
        voiceId: elevenVoiceId,
        envKeysHint: Object.keys(process.env).filter((k) => k.includes("ELEVEN")),
      },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (elevenApiKey) {
    try {
      const elevenRes = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${elevenVoiceId}`,
        {
          method: "POST",
          cache: "no-store",
          headers: {
            "xi-api-key": elevenApiKey,
            "Content-Type": "application/json",
            Accept: "audio/mpeg",
          },
          body: JSON.stringify({
            text: cleanedText.slice(0, 400),
            model_id: "eleven_multilingual_v2",
            voice_settings: {
              stability: 0.45,
              similarity_boost: 0.8,
              style: 0.35,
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
            "Cache-Control": isDebug ? "no-store" : "public, max-age=86400",
            "X-TTS-Provider": "elevenlabs",
            "X-Eleven-Voice-Id": elevenVoiceId,
          },
        });
      }

      const errBody = await elevenRes.text().catch(() => "unknown");
      if (isDebug) {
        return NextResponse.json(
          {
            error: "ElevenLabs failed",
            status: elevenRes.status,
            voiceId: elevenVoiceId,
            details: errBody,
          },
          { status: 500, headers: { "Cache-Control": "no-store" } }
        );
      }
    } catch (err) {
      if (isDebug) {
        return NextResponse.json(
          {
            error: "ElevenLabs exception",
            voiceId: elevenVoiceId,
            details: String(err),
          },
          { status: 500, headers: { "Cache-Control": "no-store" } }
        );
      }
    }
  }

  const safeText = cleanedText.slice(0, 190);
  const ttsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=bn&client=tw-ob&q=${encodeURIComponent(safeText)}`;

  try {
    const res = await fetch(ttsUrl, {
      cache: "no-store",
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
        "Cache-Control": isDebug ? "no-store" : "public, max-age=86400",
        "X-TTS-Provider": "google-fallback",
      },
    });
  } catch {
    return NextResponse.json({ error: "Failed to generate audio" }, { status: 500 });
  }
}
