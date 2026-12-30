```react
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import InstallButton from "@/InstallButton";

export default function HomePage() {
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#0f172a",
        color: "#f8fafc",
        padding: "1.5rem",
      }}
    >
      <div style={{ maxWidth: "820px", margin: "0 auto" }}>
        <header
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.75rem",
            justifyContent: "space-between",
            alignItems: "center",
            paddingBottom: "1rem",
            borderBottom: "1px solid #334155",
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: "1.6rem" }}>সাহিত্য জগৎ</h1>
            <p style={{ margin: "0.25rem 0 0", color: "#94a3b8", fontSize: "0.9rem" }}>
              বাংলা সাহিত্য ও বহু-লেখক প্রকাশনা প্ল্যাটফর্ম
            </p>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem", alignItems: "center" }}>
            <InstallButton />

            <Link
              href="/write"
              style={{
                padding: "0.55rem 0.9rem",
                borderRadius: "8px",
                background: "#22c55e",
                color: "#052e16",
                textDecoration: "none",
                fontWeight: 700,
                fontSize: "0.9rem",
              }}
            >
              + লেখা প্রকাশ
            </Link>

            {userEmail ? (
              <button
                type="button"
                onClick={handleSignOut}
                style={{
                  padding: "0.55rem 0.9rem",
                  borderRadius: "8px",
                  border: "1px solid #475569",
                  background: "transparent",
                  color: "#f8fafc",
                  cursor: "pointer",
                  fontSize: "0.9rem",
                }}
              >
                লগআউট
              </button>
            ) : (
              <Link
                href="/auth"
                style={{
                  padding: "0.55rem 0.9rem",
                  borderRadius: "8px",
                  background: "#38bdf8",
                  color: "#0f172a",
                  textDecoration: "none",
                  fontWeight: 700,
                  fontSize: "0.9rem",
                }}
              >
                লগইন
              </Link>
            )}
          </div>
        </header>

        <section style={{ marginTop: "1.5rem" }}>
          <p style={{ color: "#cbd5e1", marginTop: 0 }}>
            {userEmail
              ? "স্বাগতম, " + userEmail + " — আপনি এখন লেখা প্রকাশ করতে পারেন।"
              : "পাঠক হিসেবে ঘুরে দেখুন, অথবা লেখক হিসেবে যুক্ত হতে লগইন করুন।"}
          </p>

          <div
            style={{
              marginTop: "1rem",
              padding: "1.25rem",
              borderRadius: "12px",
              border: "1px solid #334155",
              background: "#1e293b",
            }}
          >
            <h2 style={{ margin: "0 0 0.5rem", fontSize: "1.15rem" }}>
              প্রকাশিত বই ও গল্প
            </h2>
            <p style={{ margin: 0, color: "#94a3b8", fontSize: "0.95rem" }}>
              পরবর্তী ধাপে Supabase-এর টেবিল থেকে প্রকাশিত বইগুলোর তালিকা এবং কভার ছবি (book-covers) এখানে যুক্ত হবে।
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
```
