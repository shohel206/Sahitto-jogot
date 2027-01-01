
"use client";

import { useEffect, useMemo, useState } from "react";

interface WelcomePetalSplashProps {
  userName?: string | null;
  userEmail?: string | null;
}

interface PetalItem {
  id: number;
  flower: string;
  left: number;
  delay: number;
  duration: number;
  size: number;
  drift: number;
  rotate: number;
}

// একেক সময় একেক ফুলের সেট (র‍্যান্ডমভাবে নির্বাচন হবে)
const FLOWER_SETS: { label: string; flowers: string[] }[] = [
  { label: "গোলাপের শুভেচ্ছা", flowers: ["🌹", "🌸", "🌺", "🌷"] },
  { label: "পদ্ম ও শাপলার শুভেচ্ছা", flowers: ["🪷", "🌸", "💮", "✨"] },
  { label: "বসন্তের ফুল", flowers: ["🌻", "🌼", "🌷", "💐"] },
  { label: "রজনীগন্ধা ও লিলি", flowers: ["🪻", "🤍", "🌸", "✿"] },
  { label: "সাহিত্য কুঞ্জ", flowers: ["🌺", "🪷", "🌹", "🌼"] },
];

export default function WelcomePetalSplash({
  userName,
  userEmail,
}: WelcomePetalSplashProps) {
  const [visible, setVisible] = useState(false);

  // এই সেশনে র‍্যান্ডম ফুলের সেট নির্বাচন
  const chosenSet = useMemo(() => {
    const idx = Math.floor(Math.random() * FLOWER_SETS.length);
    return FLOWER_SETS[idx];
  }, []);

  // ঝরে পড়া ফুল ও পাপড়ির তালিকা
  const petals = useMemo<PetalItem[]>(() => {
    return Array.from({ length: 24 }, (_, i) => {
      const flower =
        chosenSet.flowers[Math.floor(Math.random() * chosenSet.flowers.length)];
      return {
        id: i,
        flower,
        left: Math.random() * 100,
        delay: Math.random() * 1.4,
        duration: 2.8 + Math.random() * 2.2,
        size: 18 + Math.random() * 16,
        drift: (Math.random() - 0.5) * 90,
        rotate: (Math.random() > 0.5 ? 1 : -1) * (240 + Math.random() * 360),
      };
    });
  }, [chosenSet]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const key = "sahityo_welcome_shown_session";
    if (sessionStorage.getItem(key)) return;

    sessionStorage.setItem(key, "1");
    setVisible(true);

    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 3800);

    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  const displayName =
    (userName && userName.trim()) ||
    (userEmail ? userEmail.split("@")[0] : "প্রিয় পাঠক");

  return (
    <div
      onClick={() => setVisible(false)}
      role="dialog"
      aria-label="স্বাগতম"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 100000,
        background:
          "radial-gradient(circle at center, rgba(15, 23, 42, 0.88) 0%, rgba(2, 6, 23, 0.96) 100%)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        overflow: "hidden",
        cursor: "pointer",
        padding: "1.5rem",
      }}
    >
      <style>{`
        @keyframes petalFall {
          0% {
            transform: translate3d(0, -12vh, 0) rotate(0deg);
            opacity: 0;
          }
          15% {
            opacity: 1;
          }
          85% {
            opacity: 1;
          }
          100% {
            transform: translate3d(var(--drift), 110vh, 0) rotate(var(--rot));
            opacity: 0;
          }
        }
        @keyframes welcomePop {
          0% {
            transform: scale(0.86);
            opacity: 0;
          }
          100% {
            transform: scale(1);
            opacity: 1;
          }
        }
      `}</style>

      {/* ঝরে পড়া ফুল ও পাপড়ি */}
      {petals.map((p) => (
        <span
          key={p.id}
          style={
            {
              position: "absolute",
              top: "-40px",
              left: `${p.left}%`,
              fontSize: `${p.size}px`,
              lineHeight: 1,
              pointerEvents: "none",
              "--drift": `${p.drift}px`,
              "--rot": `${p.rotate}deg`,
              animation: `petalFall ${p.duration}s linear ${p.delay}s forwards`,
            } as React.CSSProperties
          }
        >
          {p.flower}
        </span>
      ))}

      {/* স্বাগত কার্ড */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          textAlign: "center",
          padding: "2rem 1.75rem",
          borderRadius: "24px",
          background: "rgba(30, 41, 59, 0.82)",
          border: "1px solid rgba(56, 189, 248, 0.45)",
          boxShadow: "0 20px 50px rgba(0, 0, 0, 0.55)",
          maxWidth: "360px",
          width: "100%",
          animation: "welcomePop 0.45s ease-out forwards",
        }}
      >
        <div style={{ fontSize: "2.6rem", marginBottom: "0.5rem" }}>
          {chosenSet.flowers[0]} {chosenSet.flowers[1]}
        </div>
        <div
          style={{
            fontSize: "0.82rem",
            color: "#fcd34d",
            fontWeight: 700,
            marginBottom: "0.35rem",
          }}
        >
          {chosenSet.label}
        </div>
        <h2
          style={{
            margin: "0 0 0.4rem",
            fontSize: "1.55rem",
            color: "#f8fafc",
            fontWeight: 800,
          }}
        >
          স্বাগত, {displayName}
        </h2>
        <p style={{ margin: 0, color: "#cbd5e1", fontSize: "0.9rem" }}>
          সাহিত্য জগতে আপনাকে আন্তরিক শুভেচ্ছা
        </p>
        <div style={{ marginTop: "1rem", fontSize: "0.75rem", color: "#94a3b8" }}>
          ট্যাপ করলে বন্ধ হবে
        </div>
      </div>
    </div>
  );
}
