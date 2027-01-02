
"use client";

import { useState } from "react";

export default function MenuFeedbackButton() {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<"suggestion" | "complaint">("suggestion");
  const [name, setName] = useState("");
  const [contact, setContact] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setStatus({ type: "error", text: "অনুগ্রহ করে আপনার অভিযোগ বা পরামর্শ লিখুন।" });
      return;
    }

    setSubmitting(true);
    setStatus(null);

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category,
          name: name.trim() || "বেনামী পাঠক/লেখক",
          contact: contact.trim(),
          message: message.trim(),
        }),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error || "Failed to submit");
      }

      setStatus({
        type: "success",
        text: "ধন্যবাদ! আপনার মতামত সফলভাবে পাঠানো হয়েছে।",
      });
      setName("");
      setContact("");
      setMessage("");
    } catch (err) {
      setStatus({
        type: "error",
        text:
          err instanceof Error && err.message !== "Failed to submit"
            ? `পাঠানো যায়নি: ${err.message}`
            : "এই মুহূর্তে পাঠানো যাচ্ছে না। একটু পর আবার চেষ্টা করুন।",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setStatus(null);
          setOpen(true);
        }}
        style={{
          width: "100%",
          textAlign: "left",
          padding: "10px 14px",
          borderRadius: "10px",
          border: "1px solid #334155",
          backgroundColor: "#0f172a",
          color: "#f8fafc",
          fontWeight: 600,
          cursor: "pointer",
        }}
      >
        💬 অভিযোগ ও পরামর্শ
      </button>

      {open && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 10000,
            backgroundColor: "rgba(0, 0, 0, 0.7)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={() => setOpen(false)}
        >
          <div
            style={{
              backgroundColor: "#0f172a",
              color: "#f8fafc",
              border: "1px solid #334155",
              borderRadius: "16px",
              padding: "20px",
              width: "100%",
              maxWidth: "420px",
              boxShadow: "0 24px 48px rgba(0, 0, 0, 0.5)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "14px" }}>
              <h2 style={{ margin: 0, fontSize: "18px", color: "#f59e0b" }}>
                অভিযোগ ও পরামর্শ বক্স
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="বন্ধ করুন"
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#94a3b8",
                  fontSize: "20px",
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  type="button"
                  onClick={() => setCategory("suggestion")}
                  style={{
                    flex: 1,
                    padding: "9px 12px",
                    borderRadius: "10px",
                    border: category === "suggestion" ? "1px solid #f59e0b" : "1px solid #334155",
                    backgroundColor: category === "suggestion" ? "rgba(245, 158, 11, 0.16)" : "#020617",
                    color: category === "suggestion" ? "#f59e0b" : "#cbd5e1",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  💡 পরামর্শ
                </button>
                <button
                  type="button"
                  onClick={() => setCategory("complaint")}
                  style={{
                    flex: 1,
                    padding: "9px 12px",
                    borderRadius: "10px",
                    border: category === "complaint" ? "1px solid #f59e0b" : "1px solid #334155",
                    backgroundColor: category === "complaint" ? "rgba(245, 158, 11, 0.16)" : "#020617",
                    color: category === "complaint" ? "#f59e0b" : "#cbd5e1",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  🛠️ অভিযোগ
                </button>
              </div>

              <input
                type="text"
                placeholder="আপনার নাম (ঐচ্ছিক)"
                value={name}
                onChange={(e) => setName(e.target.value)}
                style={{
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: "1px solid #334155",
                  backgroundColor: "#020617",
                  color: "#f8fafc",
                  fontSize: "14px",
                }}
              />

              <input
                type="text"
                placeholder="ইমেইল বা ফোন/হোয়াটসঅ্যাপ (উত্তর চাইলে)"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                style={{
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: "1px solid #334155",
                  backgroundColor: "#020617",
                  color: "#f8fafc",
                  fontSize: "14px",
                }}
              />

              <textarea
                rows={4}
                placeholder="আপনার পরামর্শ বা অভিযোগ বিস্তারিত লিখুন..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                required
                style={{
                  padding: "10px 12px",
                  borderRadius: "10px",
                  border: "1px solid #334155",
                  backgroundColor: "#020617",
                  color: "#f8fafc",
                  fontSize: "14px",
                  resize: "vertical",
                }}
              />

              {status && (
                <div
                  style={{
                    padding: "10px 12px",
                    borderRadius: "10px",
                    fontSize: "13px",
                    backgroundColor: status.type === "success" ? "rgba(34, 197, 94, 0.15)" : "rgba(239, 68, 68, 0.15)",
                    color: status.type === "success" ? "#86efac" : "#fca5a5",
                    border: status.type === "success" ? "1px solid rgba(34, 197, 94, 0.4)" : "1px solid rgba(239, 68, 68, 0.4)",
                  }}
                >
                  {status.text}
                </div>
              )}

              <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  style={{
                    flex: 1,
                    padding: "10px 14px",
                    borderRadius: "10px",
                    border: "1px solid #475569",
                    backgroundColor: "transparent",
                    color: "#e2e8f0",
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  style={{
                    flex: 1,
                    padding: "10px 14px",
                    borderRadius: "10px",
                    border: "none",
                    backgroundColor: "#f59e0b",
                    color: "#0f172a",
                    fontWeight: 700,
                    cursor: submitting ? "not-allowed" : "pointer",
                    opacity: submitting ? 0.7 : 1,
                  }}
                >
                  {submitting ? "পাঠানো হচ্ছে..." : "পাঠিয়ে দিন"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
