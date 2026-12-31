
import { NextRequest, NextResponse } from "next/server";
import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// রিয়েল মানুষের মতো বাংলা নিউরাল ভয়েস:
// নারী কণ্ঠ: "bn-BD-NabanitaNeural"
// পুরুষ কণ্ঠ: "bn-BD-PradeepNeural"
const DEFAULT_BANGLA_VOICE = process.env.BANGLA_TTS_VOICE?.trim() || "bn-BD-NabanitaNeural";

export async function GET(req: NextRequest) {
  const text = req.nextUrl.searchParams.get("text")?.trim();
  const isDebug = req.nextUrl.searchParams.get("debug") === "1";

  if (!text) {
    return NextResponse.json({ error: "Text is required" }, { status: 400 });
  }

  // একবারে নিরাপদ দৈর্ঘ্যের টেক্সট নেওয়া
  const payloadText = text.slice(0, isDebug ? 120 : 800);

  try {
    const tts = new MsEdgeTTS();
    await tts.setMetadata(
      DEFAULT_BANGLA_VOICE,
      OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
    );

    const { audioStream } = tts.toStream(payloadText);

    // স্ট্রিম থেকে পুরো MP3 বাফার সংগ্রহ করা
    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }
    const audioBuffer = Buffer.concat(chunks);

    if (audioBuffer.byteLength === 0) {
      throw new Error("Empty audio buffer received from Edge TTS");
    }

    if (isDebug) {
      return NextResponse.json(
        {
          ok: true,
          provider: "edge-tts",
          voice: DEFAULT_BANGLA_VOICE,
          bytes: audioBuffer.byteLength,
        },
        { headers: { "Cache-Control": "no-store, must-revalidate" } }
      );
    }

    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Length": String(audioBuffer.byteLength),
        "Cache-Control": "no-store, must-revalidate",
        "X-TTS-Provider": "edge-tts",
        "X-Voice-Id": DEFAULT_BANGLA_VOICE,
      },
    });
  } catch (err: unknown) {
    const details = err instanceof Error ? err.message : "Edge TTS error";
    return NextResponse.json(
      { ok: false, provider: "edge-tts", voice: DEFAULT_BANGLA_VOICE, details },
      { status: isDebug ? 500 : 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
