
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface ReportRow {
  id: string;
  reporter_id: string;
  target_user_id: string | null;
  book_id: string | null;
  reason: string;
  created_at: string;
}

interface BookRow {
  id: string;
  title: string;
  author_name: string | null;
  category?: string | null;
  created_at?: string;
}

interface ProfileRow {
  id: string;
  full_name?: string | null;
  display_name?: string | null;
  role?: string | null;
}

export default function AdminPanelPage() {
  const router = useRouter();
  const [role, setRole] = useState<string | null>(null);
  const [debugEmail, setDebugEmail] = useState<string>("");
  const [debugUserId, setDebugUserId] = useState<string>("");
  const [debugError, setDebugError] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [books, setBooks] = useState<BookRow[]>([]);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  async function loadDashboard() {
    setLoading(true);
    try {
      const { data: authData } = await supabase.auth.getUser();
      const user = authData.user;
      if (!user) {
        router.push("/auth");
        return;
      }

      setDebugEmail(user.email || "");
      setDebugUserId(user.id);

      const { data: meProfile, error: meError } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();

      if (meError) {
        setDebugError(meError.message);
      }

      const myRole = String(meProfile?.role || "user");
      setRole(myRole);

      if (myRole !== "admin" && myRole !== "moderator") {
        setLoading(false);
        return;
      }

      const [repRes, bookRes, profRes] = await Promise.all([
        supabase
          .from("reports")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(50),
        supabase
          .from("books")
          .select("id, title, author_name, category, created_at")
          .order("created_at", { ascending: false })
          .limit(50),
        supabase.from("profiles").select("id, full_name, display_name, role").limit(50),
      ]);

      setReports((repRes.data as ReportRow[]) ?? []);
      setBooks((bookRes.data as BookRow[]) ?? []);
      setProfiles((profRes.data as ProfileRow[]) ?? []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function handleDeleteBook(bookId: string) {
    const { error } = await supabase.from("books").delete().eq("id", bookId);
    if (!error) {
      setBooks((prev) => prev.filter((b) => b.id !== bookId));
      setStatusMsg("লেখাটি মুছে ফেলা হয়েছে।");
    }
  }

  async function handleDismissReport(reportId: string) {
    const { error } = await supabase.from("reports").delete().eq("id", reportId);
    if (!error) {
      setReports((prev) => prev.filter((r) => r.id !== reportId));
      setStatusMsg("রিপোর্ট নিষ্পত্তি করা হয়েছে।");
    }
  }

  async function handleRoleChange(targetId: string, nextRole: string) {
    if (role !== "admin") return;
    const { error } = await supabase
      .from("profiles")
      .update({ role: nextRole })
      .eq("id", targetId);
    if (!error) {
      setProfiles((prev) =>
        prev.map((p) => (p.id === targetId ? { ...p, role: nextRole } : p))
      );
      setStatusMsg("রোল আপডেট হয়েছে।");
    }
  }

  if (loading) {
    return (
      <main style={{ minHeight: "100vh", background: "#0f172a", color: "#f8fafc", padding: "2rem" }}>
        লোড হচ্ছে...
      </main>
    );
  }

  if (role !== "admin" && role !== "moderator") {
    return (
      <main style={{ minHeight: "100vh", background: "#0f172a", color: "#f8fafc", padding: "2rem" }}>
        <div
          style={{
            maxWidth: "600px",
            margin: "0 auto",
            background: "#1e293b",
            padding: "1.5rem",
            borderRadius: "12px",
          }}
        >
          <h1 style={{ marginTop: 0 }}>অ্যাক্সেস অনুমোদিত নয়</h1>
          <p style={{ color: "#cbd5e1" }}>এই প্যানেলটি শুধু অ্যাডমিন ও মডারেটরদের জন্য।</p>
          <div
            style={{
              margin: "1rem 0",
              padding: "0.75rem",
              borderRadius: "8px",
              background: "#0f172a",
              fontSize: "0.85rem",
              color: "#94a3b8",
              display: "grid",
              gap: "0.25rem",
            }}
          >
            <div>ইমেইল: {debugEmail || "পাওয়া যায়নি"}</div>
            <div>User ID: {debugUserId || "পাওয়া যায়নি"}</div>
            <div>প্রাপ্ত রোল: {role || "user"}</div>
            {debugError && <div style={{ color: "#fca5a5" }}>এরর: {debugError}</div>}
          </div>
          <Link href="/" style={{ color: "#38bdf8" }}>
            ← হোমে ফিরুন
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main style={{ minHeight: "100vh", background: "#0f172a", color: "#f8fafc", padding: "1.5rem" }}>
      <div style={{ maxWidth: "920px", margin: "0 auto", display: "grid", gap: "1.25rem" }}>
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "0.75rem",
          }}
        >
          <div>
            <h1 style={{ margin: 0 }}>🛡️ অ্যাডমিন ও মডারেটর প্যানেল</h1>
            <p style={{ margin: "0.25rem 0 0", color: "#94a3b8" }}>আপনার বর্তমান রোল: {role}</p>
          </div>
          <Link href="/" style={{ color: "#38bdf8", textDecoration: "none", fontWeight: 700 }}>
            ← হোমে ফিরুন
          </Link>
        </header>

        {statusMsg && (
          <div
            style={{
              padding: "0.75rem 1rem",
              borderRadius: "8px",
              background: "rgba(34,197,94,0.15)",
              color: "#86efac",
            }}
          >
            {statusMsg}
          </div>
        )}

        <section
          style={{
            background: "#1e293b",
            border: "1px solid #334155",
            borderRadius: "12px",
            padding: "1.25rem",
          }}
        >
          <h2 style={{ marginTop: 0 }}>🚩 রিপোর্টসমূহ ({reports.length})</h2>
          {reports.length === 0 ? (
            <p style={{ color: "#94a3b8", margin: 0 }}>কোনো পেন্ডিং রিপোর্ট নেই।</p>
          ) : (
            <div style={{ display: "grid", gap: "0.75rem" }}>
              {reports.map((r) => (
                <div
                  key={r.id}
                  style={{
                    background: "#0f172a",
                    padding: "0.85rem",
                    borderRadius: "8px",
                    border: "1px solid #334155",
                  }}
                >
                  <div style={{ fontWeight: 700 }}>{r.reason}</div>
                  <div style={{ fontSize: "0.82rem", color: "#94a3b8", marginTop: "0.25rem" }}>
                    বই ID: {r.book_id || "নেই"} • টার্গেট ইউজার: {r.target_user_id || "নেই"}
                  </div>
                  <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.6rem", flexWrap: "wrap" }}>
                    {r.book_id && (
                      <button
                        type="button"
                        onClick={() => handleDeleteBook(r.book_id!)}
                        style={{
                          padding: "0.35rem 0.75rem",
                          borderRadius: "6px",
                          border: "none",
                          background: "#ef4444",
                          color: "#fff",
                          cursor: "pointer",
                        }}
                      >
                        লেখা মুছুন
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleDismissReport(r.id)}
                      style={{
                        padding: "0.35rem 0.75rem",
                        borderRadius: "6px",
                        border: "1px solid #475569",
                        background: "transparent",
                        color: "#cbd5e1",
                        cursor: "pointer",
                      }}
                    >
                      রিপোর্ট বাতিল
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section
          style={{
            background: "#1e293b",
            border: "1px solid #334155",
            borderRadius: "12px",
            padding: "1.25rem",
          }}
        >
          <h2 style={{ marginTop: 0 }}>📚 প্রকাশিত লেখা ({books.length})</h2>
          <div style={{ display: "grid", gap: "0.6rem" }}>
            {books.map((b) => (
              <div
                key={b.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "0.75rem",
                  background: "#0f172a",
                  padding: "0.75rem 0.9rem",
                  borderRadius: "8px",
                  border: "1px solid #334155",
                }}
              >
                <div>
                  <Link
                    href={`/books/${b.id}`}
                    style={{ color: "#f8fafc", fontWeight: 700, textDecoration: "none" }}
                  >
                    {b.title}
                  </Link>
                  <div style={{ fontSize: "0.82rem", color: "#94a3b8" }}>
                    {b.author_name || "অজানা"} • {b.category || "সাধারণ"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteBook(b.id)}
                  style={{
                    padding: "0.35rem 0.75rem",
                    borderRadius: "6px",
                    border: "none",
                    background: "#ef4444",
                    color: "#fff",
                    cursor: "pointer",
                  }}
                >
                  ডিলিট
                </button>
              </div>
            ))}
          </div>
        </section>

        {role === "admin" && (
          <section
            style={{
              background: "#1e293b",
              border: "1px solid #334155",
              borderRadius: "12px",
              padding: "1.25rem",
            }}
          >
            <h2 style={{ marginTop: 0 }}>👥 ইউজার ও রোল ম্যানেজমেন্ট</h2>
            <div style={{ display: "grid", gap: "0.6rem" }}>
              {profiles.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "0.75rem",
                    background: "#0f172a",
                    padding: "0.75rem 0.9rem",
                    borderRadius: "8px",
                    border: "1px solid #334155",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>{p.full_name || p.display_name || p.id}</div>
                    <div style={{ fontSize: "0.8rem", color: "#94a3b8" }}>ID: {p.id}</div>
                  </div>
                  <select
                    value={p.role || "user"}
                    onChange={(e) => handleRoleChange(p.id, e.target.value)}
                    style={{
                      padding: "0.4rem 0.6rem",
                      borderRadius: "6px",
                      background: "#1e293b",
                      color: "#f8fafc",
                      border: "1px solid #475569",
                    }}
                  >
                    <option value="user">user</option>
                    <option value="moderator">moderator</option>
                    <option value="admin">admin</option>
                  </select>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
