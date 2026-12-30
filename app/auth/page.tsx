"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setMessage(null);

    try {
      if (mode === "login") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
        router.push("/");
        router.refresh();
      } else {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
        });
        if (signUpError) throw signUpError;
        setMessage(
          "অ্যাকাউন্ট তৈরি হয়েছে। ইমেইল ভেরিফিকেশন চালু থাকলে ইনবক্স চেক করুন।"
        );
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "কিছু একটা সমস্যা হয়েছে।");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "1.25rem",
        background: "#0f172a",
        color: "#f8fafc",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "420px",
          background: "#1e293b",
          border: "1px solid #334155",
          borderRadius: "12px",
          padding: "1.5rem",
        }}
      >
        <div style={{ marginBottom: "1.25rem" }}>
          <Link
            href="/"
            style={{ color: "#94a3b8", textDecoration: "none", fontSize: "0.9rem" }}
          >
            ← হোমে ফিরুন
          </Link>
          <h1 style={{ margin: "0.5rem 0 0.25rem", fontSize: "1.5rem" }}>
            সাহিত্য জগৎ
          </h1>
          <p style={{ margin: 0, color: "#cbd5e1", fontSize: "0.95rem" }}>
            {mode === "login"
              ? "আপনার লেখক বা পাঠক অ্যাকাউন্টে লগইন করুন"
              : "নতুন অ্যাকাউন্ট তৈরি করুন"}
          </p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: "0.5rem",
            marginBottom: "1rem",
          }}
        >
          <button
            type="button"
            onClick={() => {
              setMode("login");
              setError(null);
              setMessage(null);
            }}
            style={{
              padding: "0.6rem",
              borderRadius: "8px",
              border: "1px solid #475569",
              cursor: "pointer",
              background: mode === "login" ? "#38bdf8" : "transparent",
              color: mode === "login" ? "#0f172a" : "#e2e8f0",
              fontWeight: 600,
            }}
          >
            লগইন
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setError(null);
              setMessage(null);
            }}
            style={{
              padding: "0.6rem",
              borderRadius: "8px",
              border: "1px solid #475569",
              cursor: "pointer",
              background: mode === "signup" ? "#38bdf8" : "transparent",
              color: mode === "signup" ? "#0f172a" : "#e2e8f0",
              fontWeight: 600,
            }}
          >
            সাইনআপ
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "grid", gap: "0.9rem" }}>
          <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
            ইমেইল
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="author@example.com"
              style={{
                padding: "0.7rem 0.8rem",
                borderRadius: "8px",
                border: "1px solid #475569",
                background: "#0f172a",
                color: "#f8fafc",
              }}
            />
          </label>

          <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
            পাসওয়ার্ড
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="কমপক্ষে ৬ অক্ষর"
              style={{
                padding: "0.7rem 0.8rem",
                borderRadius: "8px",
                border: "1px solid #475569",
                background: "#0f172a",
                color: "#f8fafc",
              }}
            />
          </label>

          {error && (
            <p style={{ margin: 0, color: "#fca5a5", fontSize: "0.88rem" }}>
              {error}
            </p>
          )}
          {message && (
            <p style={{ margin: 0, color: "#86efac", fontSize: "0.88rem" }}>
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              padding: "0.75rem",
              borderRadius: "8px",
              border: "none",
              cursor: loading ? "not-allowed" : "pointer",
              background: "#22c55e",
              color: "#052e16",
              fontWeight: 700,
              fontSize: "0.95rem",
            }}
          >
            {loading
              ? "অপেক্ষা করুন..."
              : mode === "login"
                ? "লগইন করুন"
                : "অ্যাকাউন্ট খুলুন"}
          </button>
        </form>
      </div>
    </main>
  );
}
