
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

  if (isDebug) {
    if (!apiKey) {
      return NextResponse.json(
        {
          ok: false,
          reason: "MISSING_ELEVENLABS_API_KEY",
          voiceId,
          envKeys: Object.keys(process.env).filter((k) => k.includes("ELEVEN")),
        },
        { status: 500, headers: { "Cache-Control": "no-store, must-revalidate" } }
      );
    }

    const probe = await fetch(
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
          text: text.slice(0, 120),
          model_id: "eleven_multilingual_v2",
        }),
      }
    );

    if (!probe.ok) {
      const details = await probe.text().catch(() => "");
      return NextResponse.json(
        {
          ok: false,
          stage: "elevenlabs_probe",
          status: probe.status,
          voiceId,
          details,
        },
        { status: 500, headers: { "Cache-Control": "no-store, must-revalidate" } }
      );
    }

    const buf = await probe.arrayBuffer();
    return NextResponse.json(
      {
        ok: true,
        provider: "elevenlabs",
        voiceId,
        bytes: buf.byteLength,
      },
      { headers: { "Cache-Control": "no-store, must-revalidate" } }
    );
  }

  if (!apiKey) {
    return NextResponse.json(
      { error: "ELEVENLABS_API_KEY missing" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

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
        "Cache-Control": "no-store, must-revalidate",
        "X-TTS-Provider": "elevenlabs",
        "X-Voice-Id": voiceId,
      },
    });
  }

  const details = await res.text().catch(() => "");
  return NextResponse.json(
    { ok: false, status: res.status, voiceId, details },
    { status: 502, headers: { "Cache-Control": "no-store" } }
  );
}
