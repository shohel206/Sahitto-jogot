
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// ElevenLabs-এর fallback premade voice IDs
const FALLBACK_VOICE_IDS = [
  "21m00Tcm4TlvDq8ikWAM", // Rachel
  "EXAVITQu4vr4xnSDxMaL", // Sarah
];

export async function GET(req: NextRequest) {
  const text = req.nextUrl.searchParams.get("text")?.trim();
  const isDebug = req.nextUrl.searchParams.get("debug") === "1";

  if (!text) {
    return NextResponse.json({ error: "Text is required" }, { status: 400 });
  }

  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  const configuredVoiceId = process.env.ELEVENLABS_VOICE_ID?.trim();
  const candidateVoices = Array.from(
    new Set([configuredVoiceId, ...FALLBACK_VOICE_IDS].filter((v): v is string => Boolean(v)))
  );

  if (!apiKey) {
    return NextResponse.json(
      { ok: false, reason: "MISSING_ELEVENLABS_API_KEY" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  const payloadText = text.slice(0, isDebug ? 120 : 400);
  let lastStatus = 502;
  let lastDetails = "";
  let usedVoiceId = candidateVoices[0] || "";

  for (const voiceId of candidateVoices) {
    usedVoiceId = voiceId;
    try {
      const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: "POST",
        cache: "no-store",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: payloadText,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.55,
            similarity_boost: 0.78,
            style: 0.15,
            use_speaker_boost: true,
          },
        }),
      });

      if (res.ok) {
        const buf = await res.arrayBuffer();
        if (isDebug) {
          return NextResponse.json(
            { ok: true, provider: "elevenlabs", voiceId, bytes: buf.byteLength },
            { headers: { "Cache-Control": "no-store, must-revalidate" } }
          );
        }
        return new NextResponse(buf, {
          status: 200,
          headers: {
            "Content-Type": "audio/mpeg",
            "Cache-Control": "no-store, must-revalidate",
            "X-TTS-Provider": "elevenlabs",
            "X-Voice-Id": voiceId,
          },
        });
      }

      lastStatus = res.status;
      lastDetails = await res.text().catch(() => "");
      if (res.status !== 402 && res.status !== 404) {
        break;
      }
    } catch (err: unknown) {
      lastStatus = 502;
      lastDetails = err instanceof Error ? err.message : "Network error";
    }
  }

  return NextResponse.json(
    { ok: false, status: lastStatus, voiceId: usedVoiceId, details: lastDetails },
    { status: isDebug ? 500 : 502, headers: { "Cache-Control": "no-store" } }
  );
}
