"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface IncomingCall {
  from: string;
  callerName: string;
  mode: "audio" | "video";
}

export default function GlobalCallListener() {
  const router = useRouter();
  const pathname = usePathname();
  const [incoming, setIncoming] = useState<IncomingCall | null>(null);
  const ringIntervalRef = useRef<number | null>(null);
  const ringCtxRef = useRef<AudioContext | null>(null);

  function stopRingtone() {
    if (ringIntervalRef.current !== null) {
      window.clearInterval(ringIntervalRef.current);
      ringIntervalRef.current = null;
    }
    if (ringCtxRef.current) {
      ringCtxRef.current.close().catch(() => {});
      ringCtxRef.current = null;
    }
  }

  function playRingTone() {
    stopRingtone();
    if (typeof window === "undefined") return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    ringCtxRef.current = ctx;

    const triggerChime = () => {
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const freqs = [587.33, 783.99];
      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.16);
        gain.gain.setValueAtTime(0.001, now + idx * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.16 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.16);
        osc.stop(now + idx * 0.16 + 0.38);
      });
    };

    triggerChime();
    ringIntervalRef.current = window.setInterval(triggerChime, 1400);
  }

  useEffect(() => {
    if (incoming) {
      playRingTone();
    } else {
      stopRingtone();
    }
    return () => stopRingtone();
  }, [incoming]);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let isMounted = true;

    async function setupListener() {
      const { data: userData } = await supabase.auth.getUser();
      const me = userData.user;
      if (!me || !isMounted) return;

      channel = supabase
        .channel(`global-call-${me.id}`, { config: { broadcast: { self: false } } })
        .on("broadcast", { event: "incoming-call" }, ({ payload }) => {
          if (!payload || payload.to !== me.id) return;
          if (pathname === `/messages/${payload.from}`) return;

          setIncoming({
            from: String(payload.from),
            callerName: String(payload.callerName || "লেখক"),
            mode: payload.mode === "video" ? "video" : "audio",
          });
        })
        .subscribe();
    }

    setupListener();

    return () => {
      isMounted = false;
      stopRingtone();
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [pathname]);

  if (!incoming) return null;

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(0, 0, 0, 0.78)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 99999,
        padding: "1rem",
      }}
    >
      <div
        style={{
          maxWidth: "340px",
          width: "100%",
          background: "#1e293b",
          border: "2px solid #38bdf8",
          borderRadius: "16px",
          padding: "1.5rem",
          textAlign: "center",
          color: "#f8fafc",
          boxShadow: "0 12px 32px rgba(0, 0, 0, 0.5)",
        }}
      >
        <div style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>
          {incoming.mode === "video" ? "📹" : "📞"}
        </div>
        <h3 style={{ margin: "0 0 0.35rem", fontSize: "1.2rem" }}>
          {incoming.callerName}
        </h3>
        <p style={{ margin: "0 0 1.25rem", color: "#38bdf8", fontSize: "0.95rem" }}>
          {incoming.mode === "video" ? "ইনকামিং ভিডিও কল..." : "ইনকামিং ভয়েস কল..."}
        </p>

        <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center" }}>
          <button
            type="button"
            onClick={() => {
              const targetId = incoming.from;
              stopRingtone();
              setIncoming(null);
              router.push(`/messages/${targetId}`);
            }}
            style={{
              flex: 1,
              padding: "0.65rem 1rem",
              borderRadius: "10px",
              border: "none",
              background: "#22c55e",
              color: "#052e16",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            ✅ দেখুন
          </button>
          <button
            type="button"
            onClick={() => {
              stopRingtone();
              setIncoming(null);
            }}
            style={{
              flex: 1,
              padding: "0.65rem 1rem",
              borderRadius: "10px",
              border: "none",
              background: "#ef4444",
              color: "#fff",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            📴 বাতিল
          </button>
        </div>
      </div>
    </div>
  );
}
