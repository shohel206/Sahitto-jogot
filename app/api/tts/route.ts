
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(req: NextRequest) {
  const text = req.nextUrl.searchParams.get("text")?.trim();
  const isDebug = req.nextUrl.searchParams.get("debug") === "1";

  if (!text) {
    return NextResponse.json({ error: "Text is required" }, { status: 400 });
  }

  const apiKey = process.env.ELEVENLABS_API_KEY?.trim();
  const voiceId =
    process.env.ELEVENLABS_VOICE_ID?.trim() || "47MARa344lbZFNr72PsB";

  if (!apiKey) {
    if (isDebug) {
      return NextResponse.json(
        { ok: false, reason: "MISSING_ELEVENLABS_API_KEY", voiceId },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      );
    }
  } else {
    const res = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`,
      {
        method: "POST",
        cache: "no-store",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text: text.slice(0, 400),
          model_id: "eleven_multilingual_v2",
        }),
      }
    );

    if (res.ok) {
      const buf = await res.arrayBuffer();
      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type": "audio/mpeg",
          "Cache-Control": "no-store",
          "X-TTS-Provider": "elevenlabs",
          "X-Voice-Id": voiceId,
        },
      });
    }

    const details = await res.text().catch(() => "");
    if (isDebug) {
      return NextResponse.json(
        { ok: false, status: res.status, voiceId, details },
        { status: 500, headers: { "Cache-Control": "no-store" } }
      );
    }
  }

  const googleUrl = `https://translate.google.com/translate_tts?ie=UTF-8&tl=bn&client=tw-ob&q=${encodeURIComponent(text.slice(0, 190))}`;
  const gRes = await fetch(googleUrl, {
    cache: "no-store",
    headers: { "User-Agent": "Mozilla/5.0" },
  });

  if (!gRes.ok) {
    return NextResponse.json({ error: "Fallback TTS failed" }, { status: 502 });
  }

  const gBuf = await gRes.arrayBuffer();
  return new NextResponse(gBuf, {
    status: 200,
    headers: {
      "Content-Type": "audio/mpeg",
      "Cache-Control": "no-store",
      "X-TTS-Provider": "google-fallback",
    },
  });
}
