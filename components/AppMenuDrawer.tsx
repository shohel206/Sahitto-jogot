
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import PushNotificationButton from "@/components/PushNotificationButton";
import MenuFeedbackButton from "@/components/MenuFeedbackButton";

interface AppMenuDrawerProps {
  userEmail: string | null;
  onSignOut: () => Promise<void> | void;
  onShareApp: () => Promise<void> | void;
}

export default function AppMenuDrawer({
  userEmail,
  onSignOut,
  onShareApp,
}: AppMenuDrawerProps) {
  const [open, setOpen] = useState(false);
  const [isStaff, setIsStaff] = useState(false);

  useEffect(() => {
    let active = true;

    async function checkRole() {
      if (!userEmail) {
        if (active) setIsStaff(false);
        return;
      }

      try {
        const { data: authData } = await supabase.auth.getUser();
        const user = authData.user;
        if (!user) {
          if (active) setIsStaff(false);
          return;
        }

        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle();

        const role = String(profile?.role || "user");
        if (active) {
          setIsStaff(role === "admin" || role === "moderator");
        }
      } catch {
        if (active) setIsStaff(false);
      }
    }

    checkRole();
    return () => {
      active = false;
    };
  }, [userEmail]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{
          padding: "0.55rem 0.85rem",
          borderRadius: "8px",
          border: "1px solid #475569",
          background: "#1e293b",
          color: "#f8fafc",
          cursor: "pointer",
          fontWeight: 700,
          fontSize: "0.9rem",
        }}
      >
        ☰ মেনু
      </button>

      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.7)",
            zIndex: 99999,
            display: "flex",
            justifyContent: "flex-end",
          }}
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "280px",
              maxWidth: "85vw",
              height: "100%",
              maxHeight: "100dvh",
              overflowY: "auto",
              WebkitOverflowScrolling: "touch",
              boxSizing: "border-box",
              background: "#0f172a",
              borderLeft: "1px solid #334155",
              padding: "1.25rem",
              paddingBottom: "2.25rem",
              display: "flex",
              flexDirection: "column",
              gap: "0.65rem",
              color: "#f8fafc",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ color: "#38bdf8" }}>সাহিত্য জগৎ মেনু</strong>
              <button
                type="button"
                onClick={() => setOpen(false)}
                style={{
                  background: "transparent",
                  border: "1px solid #475569",
                  color: "#f8fafc",
                  borderRadius: "6px",
                  padding: "0.2rem 0.5rem",
                  cursor: "pointer",
                }}
              >
                ✕
              </button>
            </div>

            <Link
              href="/"
              onClick={() => setOpen(false)}
              style={{ color: "#f8fafc", textDecoration: "none", padding: "0.6rem", background: "#1e293b", borderRadius: "8px" }}
            >
              🏠 হোম
            </Link>
            <Link
              href="/write"
              onClick={() => setOpen(false)}
              style={{ color: "#86efac", textDecoration: "none", padding: "0.6rem", background: "#1e293b", borderRadius: "8px" }}
            >
              ✍️ লেখা প্রকাশ
            </Link>
            <Link
              href="/ebooks"
              onClick={() => setOpen(false)}
              style={{ color: "#f59e0b", textDecoration: "none", padding: "0.6rem", background: "#1e293b", borderRadius: "8px" }}
            >
              📚 ইবুক
            </Link>
            <Link
              href="/shelf"
              onClick={() => setOpen(false)}
              style={{ color: "#fde68a", textDecoration: "none", padding: "0.6rem", background: "#1e293b", borderRadius: "8px", fontWeight: 700 }}
            >
              🎒 বইঝুলি
            </Link>
            <Link
              href="/ebooks/publish"
              onClick={() => setOpen(false)}
              style={{ color: "#fde68a", textDecoration: "none", padding: "0.6rem", background: "#1e293b", borderRadius: "8px" }}
            >
              📝 ইবুক প্রকাশ
            </Link>
            <Link
              href="/author/dashboard"
              onClick={() => setOpen(false)}
              style={{ color: "#86efac", textDecoration: "none", padding: "0.6rem", background: "#1e293b", borderRadius: "8px", fontWeight: 700 }}
            >
              💼 লেখকের ড্যাশবোর্ড
            </Link>

            {userEmail ? (
              <>
                <Link
                  href="/profile"
                  onClick={() => setOpen(false)}
                  style={{ color: "#38bdf8", textDecoration: "none", padding: "0.6rem", background: "#1e293b", borderRadius: "8px" }}
                >
                  👤 প্রোফাইল
                </Link>
                <Link
                  href="/messages"
                  onClick={() => setOpen(false)}
                  style={{ color: "#38bdf8", textDecoration: "none", padding: "0.6rem", background: "#1e293b", borderRadius: "8px" }}
                >
                  💬 মেসেজ
                </Link>
                {isStaff && (
                  <>
                    <Link
                      href="/admin"
                      onClick={() => setOpen(false)}
                      style={{
                        color: "#fde047",
                        textDecoration: "none",
                        padding: "0.6rem",
                        background: "rgba(234, 179, 8, 0.14)",
                        border: "1px solid #eab308",
                        borderRadius: "8px",
                        fontWeight: 700,
                      }}
                    >
                      🛡️ অ্যাডমিন প্যানেল
                    </Link>
                    <Link
                      href="/admin/feedback"
                      onClick={() => setOpen(false)}
                      style={{
                        color: "#fbbf24",
                        textDecoration: "none",
                        padding: "0.6rem",
                        background: "rgba(245, 158, 11, 0.12)",
                        border: "1px solid #d97706",
                        borderRadius: "8px",
                        fontWeight: 700,
                      }}
                    >
                      📋 মতামত প্যানেল
                    </Link>
                    <Link
                      href="/admin/ebook-orders"
                      onClick={() => setOpen(false)}
                      style={{
                        color: "#86efac",
                        textDecoration: "none",
                        padding: "0.6rem",
                        background: "rgba(34, 197, 94, 0.12)",
                        border: "1px solid #22c55e",
                        borderRadius: "8px",
                        fontWeight: 700,
                      }}
                    >
                      💳 ইবুক অর্ডার
                    </Link>
                  </>
                )}
              </>
            ) : (
              <Link
                href="/auth"
                onClick={() => setOpen(false)}
                style={{ color: "#0f172a", textDecoration: "none", padding: "0.6rem", background: "#38bdf8", borderRadius: "8px", fontWeight: 700 }}
              >
                🔐 লগইন
              </Link>
            )}

            {userEmail && (
              <div style={{ padding: "0.2rem 0" }}>
                <PushNotificationButton />
              </div>
            )}

            <div style={{ padding: "0.1rem 0" }}>
              <MenuFeedbackButton />
            </div>

            <button
              type="button"
              onClick={async () => {
                setOpen(false);
                await onShareApp();
              }}
              style={{
                textAlign: "left",
                padding: "0.6rem",
                borderRadius: "8px",
                border: "1px solid #a855f7",
                background: "rgba(168,85,247,0.14)",
                color: "#d8b4fe",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              📲 অ্যাপ শেয়ার
            </button>

            {userEmail && (
              <button
                type="button"
                onClick={async () => {
                  setOpen(false);
                  await onSignOut();
                }}
                style={{
                  marginTop: "auto",
                  textAlign: "left",
                  padding: "0.6rem",
                  borderRadius: "8px",
                  border: "1px solid #ef4444",
                  background: "rgba(239,68,68,0.12)",
                  color: "#fca5a5",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                🚪 লগআউট
              </button>
            )}
          </aside>
        </div>
      )}
    </>
  );
}
