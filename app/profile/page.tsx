
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface MyBook {
  id: string;
  title: string;
  category?: string | null;
  likes_count?: number | null;
  created_at?: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [bio, setBio] = useState("");
  const [myBooks, setMyBooks] = useState<MyBook[]>([]);
  const [bookmarkedBooks, setBookmarkedBooks] = useState<MyBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadProfileAndBooks() {
      const { data } = await supabase.auth.getUser();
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
      setBio(String(user.user_metadata?.bio || ""));

      // লেখকের নিজের প্রকাশিত সব লেখা লোড করা
      const { data: booksData } = await supabase
        .from("books")
        .select("id, title, category, likes_count, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      setMyBooks((booksData as MyBook[]) ?? []);

      // ইউজারের বুকমার্ক করা (প্রিয়) লেখাগুলো লোড করা
      const { data: bmData } = await supabase
        .from("bookmarks")
        .select("books(id, title, category, likes_count, created_at)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      const mappedBookmarks = (bmData ?? [])
        .map((row: { books?: MyBook | MyBook[] | null }) =>
          Array.isArray(row.books) ? row.books[0] : row.books
        )
        .filter((b): b is MyBook => Boolean(b && b.id));

      setBookmarkedBooks(mappedBookmarks);
      setLoading(false);
    }

    loadProfileAndBooks();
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
        data: { full_name: trimmed, bio: bio.trim() },
      });

      if (updateError) throw updateError;
      setMessage("আপনার নাম ও বায়ো সফলভাবে সেভ হয়েছে!");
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
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
              <div style={{ padding: "0.75rem", borderRadius: "8px", background: "#0f172a", border: "1px solid #334155" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8" }}>মোট লেখা</div>
                <div style={{ fontSize: "1.25rem", fontWeight: 700, color: "#38bdf8" }}>{myBooks.length}</div>
              </div>
              <div style={{ padding: "0.75rem", borderRadius: "8px", background: "#0f172a", border: "1px solid #334155" }}>
                <div style={{ fontSize: "0.78rem", color: "#94a3b8" }}>মোট লাইক</div>
                <div style={{ fontSize: "1.25rem", fontWeight: 700, color: "#f43f5e" }}>
                  {myBooks.reduce((sum, b) => sum + (b.likes_count || 0), 0)}
                </div>
              </div>
            </div>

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

            <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
              লেখক পরিচিতি / বায়ো (ঐচ্ছিক)
              <textarea
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="নিজের সম্পর্কে সংক্ষেপে কিছু লিখুন..."
                style={{
                  padding: "0.7rem 0.85rem",
                  borderRadius: "8px",
                  border: "1px solid #475569",
                  background: "#0f172a",
                  color: "#f8fafc",
                  fontSize: "0.92rem",
                  resize: "vertical",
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

        {/* আমার লেখাগুলো সেকশন */}
        {!loading && (
          <section
            style={{
              marginTop: "1.5rem",
              background: "#1e293b",
              border: "1px solid #334155",
              borderRadius: "12px",
              padding: "1.5rem",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "0.75rem",
                marginBottom: "1rem",
              }}
            >
              <h2 style={{ margin: 0, fontSize: "1.2rem" }}>
                আমার লেখাগুলো ({myBooks.length})
              </h2>
              <Link
                href="/write"
                style={{
                  padding: "0.4rem 0.8rem",
                  borderRadius: "8px",
                  background: "#22c55e",
                  color: "#052e16",
                  textDecoration: "none",
                  fontWeight: 700,
                  fontSize: "0.85rem",
                }}
              >
                + নতুন লেখা
              </Link>
            </div>

            {myBooks.length === 0 ? (
              <p style={{ margin: 0, color: "#94a3b8", fontSize: "0.92rem" }}>
                আপনি এখনো কোনো লেখা প্রকাশ করেননি।
              </p>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {myBooks.map((book) => (
                  <Link
                    key={book.id}
                    href={`/books/${book.id}`}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "0.75rem",
                      padding: "0.85rem 1rem",
                      borderRadius: "10px",
                      background: "#0f172a",
                      border: "1px solid #334155",
                      textDecoration: "none",
                      color: "#f8fafc",
                    }}
                  >
                    <div>
                      <p style={{ margin: "0 0 0.25rem", fontWeight: 600, fontSize: "0.98rem" }}>
                        {book.title}
                      </p>
                      <p style={{ margin: 0, color: "#94a3b8", fontSize: "0.82rem" }}>
                        {book.category || "গল্প"} • ❤️ {book.likes_count || 0}
                      </p>
                    </div>
                    <span style={{ color: "#38bdf8", fontSize: "0.85rem", fontWeight: 600 }}>
                      পড়ুন / এডিট →
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}

        {/* আমার প্রিয় / বুকমার্ক করা লেখাগুলো সেকশন */}
        {!loading && (
          <section
            style={{
              marginTop: "1.5rem",
              background: "#1e293b",
              border: "1px solid #334155",
              borderRadius: "12px",
              padding: "1.5rem",
            }}
          >
            <h2 style={{ margin: "0 0 1rem", fontSize: "1.2rem" }}>
              🔖 আমার প্রিয় লেখাগুলো ({bookmarkedBooks.length})
            </h2>

            {bookmarkedBooks.length === 0 ? (
              <p style={{ margin: 0, color: "#94a3b8", fontSize: "0.92rem" }}>
                এখনো কোনো লেখা সেভ করেননি। যেকোনো গল্পের ভেতরে «সেভ করুন» বাটনে চাপলেই এখানে জমা হবে!
              </p>
            ) : (
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {bookmarkedBooks.map((book) => (
                  <Link
                    key={book.id}
                    href={`/books/${book.id}`}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: "0.75rem",
                      padding: "0.85rem 1rem",
                      borderRadius: "10px",
                      background: "#0f172a",
                      border: "1px solid #334155",
                      textDecoration: "none",
                      color: "#f8fafc",
                    }}
                  >
                    <div>
                      <p style={{ margin: "0 0 0.25rem", fontWeight: 600, fontSize: "0.98rem" }}>
                        {book.title}
                      </p>
                      <p style={{ margin: 0, color: "#94a3b8", fontSize: "0.82rem" }}>
                        {book.category || "গল্প"} • ❤️ {book.likes_count || 0}
                      </p>
                    </div>
                    <span style={{ color: "#f59e0b", fontSize: "0.85rem", fontWeight: 600 }}>
                      পড়ুন →
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
