
"use client";

import { useEffect } from "react";

interface EbookReaderProps {
  title: string;
  authorName: string;
  content: string;
  isPaid: boolean;
  readerLabel?: string; // পাঠকের নাম বা ফোন/ইমেইল (ওয়াটারমার্কের জন্য)
  onClose?: () => void;
}

export default function EbookReader({
  title,
  authorName,
  content,
  isPaid,
  readerLabel = "সাহিত্য জগৎ পেইড পাঠক",
  onClose,
}: EbookReaderProps) {
  useEffect(() => {
    if (!isPaid) return;

    const handleContextMenu = (e: MouseEvent) => e.preventDefault();
    const handleCopy = (e: ClipboardEvent) => e.preventDefault();
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+C, Ctrl+S, Ctrl+P, Ctrl+U, Ctrl+A ব্লক করা
      if (
        (e.ctrlKey || e.metaKey) &&
        ["c", "s", "p", "u", "a", "x"].includes(e.key.toLowerCase())
      ) {
        e.preventDefault();
      }
      // PrintScreen কি চাপা হলে সতর্কতা
      if (e.key === "PrintScreen") {
        navigator.clipboard?.writeText?.("").catch(() => {});
      }
    };

    document.addEventListener("contextmenu", handleContextMenu);
    document.addEventListener("copy", handleCopy);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("contextmenu", handleContextMenu);
      document.removeEventListener("copy", handleCopy);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isPaid]);

  const watermarkItems = Array.from({ length: 12 }, (_, i) => i);

  return (
    <div
      style={{
        position: "relative",
        background: "#0f172a",
        color: "#f8fafc",
        border: "1px solid #334155",
        borderRadius: "16px",
        padding: "20px",
        overflow: "hidden",
        userSelect: isPaid ? "none" : "text",
        WebkitUserSelect: isPaid ? "none" : "text",
      }}
      onContextMenu={(e) => isPaid && e.preventDefault()}
    >
      {/* পেইড ইবুকের জন্য ডাইনামিক ওয়াটারমার্ক */}
      {isPaid && (
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            pointerEvents: "none",
            zIndex: 1,
            display: "grid",
            gridTemplateColumns: "repeat(2, 1fr)",
            gap: "48px 24px",
            padding: "24px",
            overflow: "hidden",
            opacity: 0.1,
          }}
        >
          {watermarkItems.map((idx) => (
            <div
              key={idx}
              style={{
                transform: "rotate(-28deg)",
                fontSize: "13px",
                fontWeight: 700,
                color: "#f59e0b",
                whiteSpace: "nowrap",
                textAlign: "center",
              }}
            >
              {readerLabel}
            </div>
          ))}
        </div>
      )}

      {/* হেডার */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          gap: "12px",
          borderBottom: "1px solid #334155",
          paddingBottom: "14px",
          marginBottom: "16px",
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: "20px", color: "#f59e0b" }}>{title}</h2>
          <p style={{ margin: "4px 0 0 0", fontSize: "13px", color: "#94a3b8" }}>
            লেখক: {authorName} {isPaid ? "• 🔒 সুরক্ষিত পেইড ইবুক" : "• ফ্রি ইবুক"}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            style={{
              background: "transparent",
              border: "1px solid #475569",
              color: "#e2e8f0",
              borderRadius: "8px",
              padding: "6px 10px",
              cursor: "pointer",
            }}
          >
            বন্ধ করুন
          </button>
        )}
      </div>

      {/* মূল লেখা */}
      <div
        style={{
          position: "relative",
          zIndex: 2,
          whiteSpace: "pre-wrap",
          lineHeight: 1.9,
          fontSize: "16px",
          color: "#e2e8f0",
        }}
      >
        {content}
      </div>
    </div>
  );
}
