
"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

interface ReportBlockButtonProps {
  currentUserId: string | null;
  targetUserId: string;
  bookId?: string;
  targetName?: string;
}

export default function ReportBlockButton({
  currentUserId,
  targetUserId,
  bookId,
  targetName = "এই ব্যবহারকারী",
}: ReportBlockButtonProps) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmBlock, setConfirmBlock] = useState(false);

  if (!currentUserId || currentUserId === targetUserId) return null;

  async function handleReport() {
    if (!reason.trim()) {
      setMessage("রিপোর্টের কারণ লিখুন।");
      return;
    }
    setLoading(true);
    setMessage(null);
    try {
      const { error } = await supabase.from("reports").insert({
        reporter_id: currentUserId,
        target_user_id: targetUserId,
        book_id: bookId ?? null,
        reason: reason.trim(),
      });
      if (error) throw error;
      setReason("");
      setMessage("রিপোর্ট জমা হয়েছে। ধন্যবাদ!");
      setTimeout(() => {
        setOpen(false);
        setMessage(null);
      }, 1500);
    } catch {
      setMessage("রিপোর্ট পাঠাতে সমস্যা হয়েছে।");
    } finally {
      setLoading(false);
    }
  }

  async function handleBlock() {
    setLoading(true);
    setMessage(null);
    try {
      const { error } = await supabase.from("blocks").insert({
        blocker_id: currentUserId,
        blocked_id: targetUserId,
      });
      if (error) throw error;
      setConfirmBlock(false);
      setMessage(`${targetName}-কে ব্লক করা হয়েছে।`);
      setTimeout(() => {
        setOpen(false);
        setMessage(null);
      }, 1500);
    } catch {
      setConfirmBlock(false);
      setMessage("ব্লক করতে সমস্যা হয়েছে (হয়তো আগেই ব্লক করা আছে)।");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setConfirmBlock(false);
          setMessage(null);
        }}
        style={{
          padding: "0.35rem 0.7rem",
          borderRadius: "8px",
          border: "1px solid #ef4444",
          background: "rgba(239, 68, 68, 0.12)",
          color: "#fca5a5",
          fontSize: "0.8rem",
          fontWeight: 600,
          cursor: "pointer",
        }}
      >
        🚩 রিপোর্ট / ব্লক
      </button>

      {open && (
        <div
          onClick={() => {
            setOpen(false);
            setConfirmBlock(false);
          }}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.75)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 99999,
            padding: "1rem",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "360px",
              background: "#1e293b",
              border: "1px solid #334155",
              borderRadius: "14px",
              padding: "1.25rem",
              color: "#f8fafc",
            }}
          >
            <h3 style={{ margin: "0 0 0.75rem", fontSize: "1.05rem" }}>
              🚩 রিপোর্ট বা ব্লক করুন
            </h3>

            {!confirmBlock ? (
              <>
                <textarea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="রিপোর্টের কারণ সংক্ষেপে লিখুন..."
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "0.65rem",
                    borderRadius: "8px",
                    border: "1px solid #475569",
                    background: "#0f172a",
                    color: "#f8fafc",
                    marginBottom: "0.75rem",
                    resize: "vertical",
                  }}
                />

                {message && (
                  <p style={{ margin: "0 0 0.75rem", fontSize: "0.85rem", color: "#38bdf8" }}>
                    {message}
                  </p>
                )}

                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={handleReport}
                    disabled={loading}
                    style={{
                      flex: 1,
                      padding: "0.55rem",
                      borderRadius: "8px",
                      border: "none",
                      background: "#f59e0b",
                      color: "#0f172a",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    রিপোর্ট পাঠান
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmBlock(true)}
                    disabled={loading}
                    style={{
                      flex: 1,
                      padding: "0.55rem",
                      borderRadius: "8px",
                      border: "none",
                      background: "#ef4444",
                      color: "#fff",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    ব্লক করুন
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    style={{
                      width: "100%",
                      padding: "0.5rem",
                      borderRadius: "8px",
                      border: "1px solid #475569",
                      background: "transparent",
                      color: "#cbd5e1",
                      cursor: "pointer",
                    }}
                  >
                    বাতিল
                  </button>
                </div>
              </>
            ) : (
              <>
                <p style={{ margin: "0 0 1rem", fontSize: "0.9rem", color: "#cbd5e1" }}>
                  আপনি কি নিশ্চিতভাবে <strong>{targetName}</strong>-কে ব্লক করতে চান?
                </p>
                <div style={{ display: "flex", gap: "0.5rem" }}>
                  <button
                    type="button"
                    onClick={handleBlock}
                    disabled={loading}
                    style={{
                      flex: 1,
                      padding: "0.55rem",
                      borderRadius: "8px",
                      border: "none",
                      background: "#ef4444",
                      color: "#fff",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    হ্যাঁ, ব্লক করুন
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmBlock(false)}
                    style={{
                      flex: 1,
                      padding: "0.55rem",
                      borderRadius: "8px",
                      border: "1px solid #475569",
                      background: "transparent",
                      color: "#cbd5e1",
                      cursor: "pointer",
                    }}
                  >
                    না
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </>
  );
}
