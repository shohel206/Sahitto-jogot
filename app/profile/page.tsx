
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function ProfilePage() {
  const router = useRouter();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const user = data.user;
      if (!user) {
        router.push("/auth");
        return;
      }
      setUserEmail(user.email ?? null);
      const existingName =
        user.user_metadata?.full_name ||
        user.user_metadata?.name ||
        user.user_metadata?.username ||
        "";
      setFullName(String(existingName));
      setLoading(false);
    });
  }, [router]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = fullName.trim();
    if (!trimmed) return;

    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      const { error: updateError } = await supabase.auth.updateUser({
        data: { full_name: trimmed },
      });

      if (updateError) throw updateError;
      setMessage("আপনার নাম সফলভাবে সেভ হয়েছে! এখন মন্তব্যে এই নামটিই দেখাবে।");
    } catch (err: unknown) {
      const msg =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "নাম সেভ করতে সমস্যা হয়েছে।";
      setError(msg);
    } finally {
      setSaving(false);
    }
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
      <div style={{ maxWidth: "560px", margin: "0 auto" }}>
        <Link
          href="/"
          style={{ color: "#94a3b8", textDecoration: "none", fontSize: "0.9rem" }}
        >
          ← হোমে ফিরুন
        </Link>

        <h1 style={{ margin: "0.6rem 0 1.25rem", fontSize: "1.5rem" }}>
          আমার প্রোফাইল
        </h1>

        {loading ? (
          <p style={{ color: "#94a3b8" }}>লোড হচ্ছে...</p>
        ) : (
          <form
            onSubmit={handleSave}
            style={{
              display: "grid",
              gap: "1rem",
              background: "#1e293b",
              border: "1px solid #334155",
              borderRadius: "12px",
              padding: "1.5rem",
            }}
          >
            <div>
              <p style={{ margin: "0 0 0.25rem", color: "#94a3b8", fontSize: "0.85rem" }}>
                ইমেইল
              </p>
              <p style={{ margin: 0, color: "#cbd5e1", fontSize: "0.95rem" }}>
                {userEmail}
              </p>
            </div>

            <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
              আপনার প্রদর্শনের নাম (Display Name)
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="যেমন: সোহেল রানা বা অনন্যা"
                style={{
                  padding: "0.7rem 0.85rem",
                  borderRadius: "8px",
                  border: "1px solid #475569",
                  background: "#0f172a",
                  color: "#f8fafc",
                  fontSize: "0.95rem",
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
              disabled={saving}
              style={{
                padding: "0.7rem 1.2rem",
                borderRadius: "8px",
                border: "none",
                cursor: saving ? "not-allowed" : "pointer",
                background: "#38bdf8",
                color: "#0f172a",
                fontWeight: 700,
                fontSize: "0.95rem",
              }}
            >
              {saving ? "সেভ হচ্ছে..." : "নাম সেভ করুন"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
