
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface MyBook {
  id: string;
  title: string;
  category?: string;
  likes_count?: number;
  created_at?: string;
}

export default function ProfilePage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string>("");
  const [fullName, setFullName] = useState<string>("");
  const [bio, setBio] = useState<string>("");
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [showAvatarModal, setShowAvatarModal] = useState<boolean>(false);
  const [myBooks, setMyBooks] = useState<MyBook[]>([]);
  const [bookmarkedBooks, setBookmarkedBooks] = useState<MyBook[]>([]);
  const [historyBooks, setHistoryBooks] = useState<MyBook[]>([]);
  const [followingCount, setFollowingCount] = useState(0);
  const [followersCount, setFollowersCount] = useState(0);
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadProfile() {
      const { data } = await supabase.auth.getUser();
      const user = data.user;
      if (!user) {
        router.push("/auth");
        return;
      }

      setUserId(user.id);
      setEmail(user.email ?? "");
      const meta = user.user_metadata ?? {};
      setFullName(String(meta.full_name || meta.name || meta.username || ""));
      setBio(String(meta.bio || ""));
      setAvatarUrl(meta.avatar_url ? String(meta.avatar_url) : null);

      const { data: booksData } = await supabase
        .from("books")
        .select("id, title, category, likes_count, created_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });
      setMyBooks((booksData as MyBook[]) ?? []);

      const { data: bookmarksData } = await supabase
        .from("bookmarks")
        .select("books(id, title, category, likes_count, created_at)")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false });

      const mappedBookmarks = (bookmarksData ?? [])
        .map((row: { books?: MyBook | MyBook[] | null }) =>
          Array.isArray(row.books) ? row.books[0] : row.books
        )
        .filter((b): b is MyBook => Boolean(b && b.id));
      setBookmarkedBooks(mappedBookmarks);

      const { data: histData } = await supabase
        .from("reading_history")
        .select("books(id, title, category, likes_count, created_at)")
        .eq("user_id", user.id)
        .order("read_at", { ascending: false })
        .limit(8);

      const mappedHistory = (histData ?? [])
        .map((row: { books?: MyBook | MyBook[] | null }) =>
          Array.isArray(row.books) ? row.books[0] : row.books
        )
        .filter((b): b is MyBook => Boolean(b && b.id));
      setHistoryBooks(mappedHistory);

      const { count: fCount } = await supabase
        .from("follows")
        .select("id", { count: "exact", head: true })
        .eq("follower_id", user.id);
      setFollowingCount(fCount ?? 0);

      const { count: flwCount } = await supabase
        .from("follows")
        .select("id", { count: "exact", head: true })
        .eq("following_id", user.id);
      setFollowersCount(flwCount ?? 0);

      setLoading(false);
    }

    loadProfile();
  }, [router]);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;
    setSaving(true);
    setMessage(null);
    setError(null);

    try {
      let nextAvatarUrl = avatarUrl;
      if (avatarFile) {
        const ext = avatarFile.name.split(".").pop() || "jpg";
        const filePath = `${userId}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(filePath, avatarFile, { upsert: true });
        if (uploadError) throw uploadError;

        const { data: urlData } = supabase.storage.from("avatars").getPublicUrl(filePath);
        nextAvatarUrl = urlData.publicUrl;
      }

      const { error: updateError } = await supabase.auth.updateUser({
        data: {
          full_name: fullName.trim(),
          bio: bio.trim(),
          avatar_url: nextAvatarUrl,
        },
      });
      if (updateError) throw updateError;

      // পাবলিক profiles টেবিলেও ছবি ও নাম সেভ করা (যাতে লেখকের পেজে অন্যরাও দেখতে পান)
      await supabase.from("profiles").upsert({
        id: userId,
        full_name: fullName.trim(),
        bio: bio.trim(),
        avatar_url: nextAvatarUrl,
      });

      if (newPassword.trim().length >= 6) {
        const { error: pwError } = await supabase.auth.updateUser({
          password: newPassword.trim(),
        });
        if (pwError) throw pwError;
        setNewPassword("");
      }

      setAvatarUrl(nextAvatarUrl);
      setAvatarFile(null);
      setMessage("প্রোফাইল সফলভাবে আপডেট হয়েছে!");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "প্রোফাইল আপডেট করতে সমস্যা হয়েছে।");
    } finally {
      setSaving(false);
    }
  }

  return (
    <main style={{ minHeight: "100vh", background: "#0f172a", color: "#f8fafc", padding: "1.5rem" }}>
      <div style={{ maxWidth: "780px", margin: "0 auto" }}>
        <Link href="/" style={{ color: "#38bdf8", textDecoration: "none", fontSize: "0.9rem" }}>
          ← হোমে ফিরুন
        </Link>

        <h1 style={{ margin: "0.5rem 0 1.25rem", fontSize: "1.5rem" }}>আমার প্রোফাইল</h1>

        {loading ? (
          <p style={{ color: "#94a3b8" }}>লোড হচ্ছে...</p>
        ) : (
          <>
            <form
              onSubmit={handleSaveProfile}
              style={{
                background: "#1e293b",
                border: "1px solid #334155",
                borderRadius: "12px",
                padding: "1.5rem",
                display: "grid",
                gap: "1rem",
              }}
            >
              <div style={{ display: "flex", gap: "1rem", alignItems: "center", flexWrap: "wrap" }}>
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt={fullName || "Avatar"}
                    onClick={() => setShowAvatarModal(true)}
                    style={{
                      width: "76px",
                      height: "76px",
                      borderRadius: "999px",
                      objectFit: "cover",
                      border: "2px solid #38bdf8",
                      cursor: "pointer",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: "76px",
                      height: "76px",
                      borderRadius: "999px",
                      background: "#0f172a",
                      border: "2px solid #475569",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.6rem",
                      color: "#38bdf8",
                    }}
                  >
                    {(fullName || email || "স").charAt(0)}
                  </div>
                )}
                <div>
                  <div style={{ fontWeight: 700, fontSize: "1.1rem" }}>{fullName || "নামহীন"}</div>
                  <div style={{ color: "#94a3b8", fontSize: "0.88rem" }}>{email}</div>
                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={() => setShowAvatarModal(true)}
                      style={{
                        marginTop: "0.35rem",
                        background: "none",
                        border: "none",
                        padding: 0,
                        color: "#38bdf8",
                        fontSize: "0.8rem",
                        cursor: "pointer",
                        textDecoration: "underline",
                      }}
                    >
                      🔍 ছবি বড়ো করে দেখুন
                    </button>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
                {myBooks.length >= 1 && (
                  <span
                    style={{
                      padding: "0.25rem 0.65rem",
                      borderRadius: "999px",
                      background: "#0f172a",
                      border: "1px solid #22c55e",
                      color: "#86efac",
                      fontSize: "0.78rem",
                    }}
                  >
                    🏅 প্রথম লেখক
                  </span>
                )}
                {historyBooks.length >= 3 && (
                  <span
                    style={{
                      padding: "0.25rem 0.65rem",
                      borderRadius: "999px",
                      background: "#0f172a",
                      border: "1px solid #38bdf8",
                      color: "#38bdf8",
                      fontSize: "0.78rem",
                    }}
                  >
                    📚 নিয়মিত পাঠক
                  </span>
                )}
                <span
                  style={{
                    padding: "0.25rem 0.65rem",
                    borderRadius: "999px",
                    background: "#0f172a",
                    border: "1px solid #475569",
                    color: "#cbd5e1",
                    fontSize: "0.78rem",
                  }}
                >
                  👥 ফলোয়িং: {followingCount}
                </span>
                <span
                  style={{
                    padding: "0.25rem 0.65rem",
                    borderRadius: "999px",
                    background: "#0f172a",
                    border: "1px solid #38bdf8",
                    color: "#38bdf8",
                    fontSize: "0.78rem",
                  }}
                >
                  ⭐ ফলোয়ার: {followersCount}
                </span>
                <Link
                  href="/moderation"
                  style={{
                    padding: "0.25rem 0.65rem",
                    borderRadius: "999px",
                    background: "#0f172a",
                    border: "1px solid #f59e0b",
                    color: "#f59e0b",
                    fontSize: "0.78rem",
                    textDecoration: "none",
                  }}
                >
                  🛡️ মডারেশন
                </Link>
              </div>

              <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
                প্রোফাইল ছবি
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setAvatarFile(e.target.files?.[0] ?? null)}
                  style={{ color: "#cbd5e1" }}
                />
              </label>

              <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
                প্রদর্শিত নাম
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  style={{
                    padding: "0.65rem 0.85rem",
                    borderRadius: "8px",
                    border: "1px solid #475569",
                    background: "#0f172a",
                    color: "#f8fafc",
                  }}
                />
              </label>

              <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
                বায়ো
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="নিজের সম্পর্কে সংক্ষেপে লিখুন..."
                  style={{
                    padding: "0.65rem 0.85rem",
                    borderRadius: "8px",
                    border: "1px solid #475569",
                    background: "#0f172a",
                    color: "#f8fafc",
                  }}
                />
              </label>

              <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
                নতুন পাসওয়ার্ড (পরিবর্তন করতে চাইলে)
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="কমপক্ষে ৬ অক্ষর"
                  style={{
                    padding: "0.65rem 0.85rem",
                    borderRadius: "8px",
                    border: "1px solid #475569",
                    background: "#0f172a",
                    color: "#f8fafc",
                  }}
                />
              </label>

              {error && <p style={{ margin: 0, color: "#fca5a5" }}>{error}</p>}
              {message && <p style={{ margin: 0, color: "#86efac" }}>{message}</p>}

              <button
                type="submit"
                disabled={saving}
                style={{
                  padding: "0.75rem",
                  borderRadius: "8px",
                  border: "none",
                  background: "#38bdf8",
                  color: "#0f172a",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {saving ? "সেভ হচ্ছে..." : "প্রোফাইল সেভ করুন"}
              </button>
            </form>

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
                আমার লেখাগুলো ({myBooks.length})
              </h2>
              {myBooks.length === 0 ? (
                <p style={{ color: "#94a3b8", margin: 0 }}>আপনি এখনো কোনো লেখা প্রকাশ করেননি।</p>
              ) : (
                <div style={{ display: "grid", gap: "0.65rem" }}>
                  {myBooks.map((book) => (
                    <Link
                      key={book.id}
                      href={`/books/${book.id}`}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "0.75rem 1rem",
                        borderRadius: "10px",
                        background: "#0f172a",
                        border: "1px solid #334155",
                        textDecoration: "none",
                        color: "#f8fafc",
                      }}
                    >
                      <span>{book.title}</span>
                      <span style={{ color: "#38bdf8", fontSize: "0.85rem" }}>পড়ুন →</span>
                    </Link>
                  ))}
                </div>
              )}
            </section>

            {bookmarkedBooks.length > 0 && (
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
                  আমার প্রিয় লেখাগুলো ({bookmarkedBooks.length})
                </h2>
                <div style={{ display: "grid", gap: "0.65rem" }}>
                  {bookmarkedBooks.map((book) => (
                    <Link
                      key={book.id}
                      href={`/books/${book.id}`}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "0.75rem 1rem",
                        borderRadius: "10px",
                        background: "#0f172a",
                        border: "1px solid #334155",
                        textDecoration: "none",
                        color: "#f8fafc",
                      }}
                    >
                      <span>{book.title}</span>
                      <span style={{ color: "#38bdf8", fontSize: "0.85rem" }}>পড়ুন →</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {historyBooks.length > 0 && (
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
                  🕒 সম্প্রতি পঠিত ({historyBooks.length})
                </h2>
                <div style={{ display: "grid", gap: "0.65rem" }}>
                  {historyBooks.map((book) => (
                    <Link
                      key={book.id}
                      href={`/books/${book.id}`}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "0.75rem 1rem",
                        borderRadius: "10px",
                        background: "#0f172a",
                        border: "1px solid #334155",
                        textDecoration: "none",
                        color: "#f8fafc",
                      }}
                    >
                      <span>{book.title}</span>
                      <span style={{ color: "#38bdf8", fontSize: "0.85rem" }}>আবার পড়ুন →</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>

      {/* প্রোফাইল ছবি বড়ো করে দেখার পপ-আপ (Lightbox Modal) */}
      {showAvatarModal && avatarUrl && (
        <div
          onClick={() => setShowAvatarModal(false)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0, 0, 0, 0.85)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "1rem",
          }}
        >
          <div style={{ position: "relative" }} onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              onClick={() => setShowAvatarModal(false)}
              style={{
                position: "absolute",
                top: "-15px",
                right: "-15px",
                background: "#ef4444",
                color: "#fff",
                border: "none",
                borderRadius: "50%",
                width: "32px",
                height: "32px",
                cursor: "pointer",
                fontWeight: "bold",
                fontSize: "16px",
              }}
            >
              ✕
            </button>
            <img
              src={avatarUrl}
              alt="Profile Preview"
              style={{
                maxWidth: "90vw",
                maxHeight: "85vh",
                borderRadius: "12px",
                objectFit: "contain",
                boxShadow: "0 10px 30px rgba(0,0,0,0.5)",
              }}
            />
          </div>
        </div>
      )}
    </main>
  );
}
