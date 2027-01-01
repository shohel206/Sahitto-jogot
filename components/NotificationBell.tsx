
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

interface NotificationItem {
  id: string;
  actor_name: string | null;
  type: string;
  message: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

export default function NotificationBell({ userId }: { userId: string | null }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(false);

  async function loadNotifications(uid: string) {
    setLoading(true);
    try {
      const { data } = await supabase
        .from("notifications")
        .select("id, actor_name, type, message, link, is_read, created_at")
        .eq("user_id", uid)
        .order("created_at", { ascending: false })
        .limit(20);
      setItems((data as NotificationItem[]) ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!userId) {
      setItems([]);
      setOpen(false);
      return;
    }

    loadNotifications(userId);

    const channel = supabase
      .channel(`notif-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as NotificationItem;
          setItems((prev) => (prev.some((i) => i.id === row.id) ? prev : [row, ...prev]));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  async function markAllRead() {
    if (!userId) return;
    await supabase
      .from("notifications")
      .update({ is_read: true })
      .eq("user_id", userId)
      .eq("is_read", false);
    setItems((prev) => prev.map((i) => ({ ...i, is_read: true })));
  }

  if (!userId) return null;

  const unreadCount = items.filter((i) => !i.is_read).length;

  return (
    <div style={{ position: "relative", display: "inline-block" }}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        style={{
          position: "relative",
          padding: "0.55rem 0.85rem",
          borderRadius: "8px",
          border: "1px solid #f59e0b",
          background: "rgba(245, 158, 11, 0.14)",
          color: "#fcd34d",
          cursor: "pointer",
          fontWeight: 700,
          fontSize: "0.9rem",
        }}
      >
        🔔 {unreadCount > 0 ? `(${unreadCount})` : ""}
      </button>

      {open && (
        <div
          style={{
            position: "fixed",
            top: "72px",
            left: "50%",
            transform: "translateX(-50%)",
            width: "min(320px, calc(100vw - 24px))",
            maxHeight: "65vh",
            overflowY: "auto",
            background: "#1e293b",
            border: "1px solid #475569",
            borderRadius: "12px",
            padding: "0.75rem",
            zIndex: 99999,
            boxShadow: "0 12px 28px rgba(0,0,0,0.55)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "0.5rem",
              paddingBottom: "0.45rem",
              borderBottom: "1px solid #334155",
            }}
          >
            <strong style={{ fontSize: "0.92rem", color: "#f8fafc" }}>নোটিফিকেশন</strong>
            <div style={{ display: "flex", gap: "0.65rem", alignItems: "center" }}>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  style={{
                    background: "none",
                    border: "none",
                    color: "#38bdf8",
                    fontSize: "0.78rem",
                    cursor: "pointer",
                    fontWeight: 700,
                  }}
                >
                  সব পঠিত
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                style={{
                  background: "none",
                  border: "none",
                  color: "#94a3b8",
                  fontSize: "0.95rem",
                  cursor: "pointer",
                  fontWeight: 700,
                }}
              >
                ✕
              </button>
            </div>
          </div>

          {loading ? (
            <p style={{ margin: 0, fontSize: "0.85rem", color: "#94a3b8" }}>লোড হচ্ছে...</p>
          ) : items.length === 0 ? (
            <p style={{ margin: 0, fontSize: "0.85rem", color: "#94a3b8" }}>
              কোনো নতুন নোটিফিকেশন নেই।
            </p>
          ) : (
            <div style={{ display: "grid", gap: "0.45rem" }}>
              {items.map((n) => (
                <Link
                  key={n.id}
                  href={n.link || "/"}
                  onClick={async () => {
                    setOpen(false);
                    if (!n.is_read) {
                      await supabase.from("notifications").update({ is_read: true }).eq("id", n.id);
                      setItems((prev) =>
                        prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x))
                      );
                    }
                  }}
                  style={{
                    display: "block",
                    padding: "0.55rem 0.65rem",
                    borderRadius: "8px",
                    textDecoration: "none",
                    background: n.is_read ? "#0f172a" : "rgba(56, 189, 248, 0.14)",
                    border: "1px solid #334155",
                    color: "#f8fafc",
                    fontSize: "0.84rem",
                    lineHeight: 1.4,
                  }}
                >
                  {n.message}
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
