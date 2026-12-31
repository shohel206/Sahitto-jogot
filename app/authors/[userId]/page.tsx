
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface AuthorBook {
  id: string;
  title: string;
  author_name: string | null;
  category?: string | null;
  likes_count?: number | null;
  views_count?: number | null;
  created_at?: string;
}

export default function AuthorProfilePage() {
  const params = useParams();
  const authorId = String(params?.userId || "");

  const [books, setBooks] = useState<AuthorBook[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followersCount, setFollowersCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [followLoading, setFollowLoading] = useState(false);

  useEffect(() => {
    async function loadAuthor() {
      if (!authorId) return;
      setLoading(true);
      try {
        const { data: userRes } = await supabase.auth.getUser();
        const uid = userRes.user?.id ?? null;
        setCurrentUserId(uid);

        const { data: booksData } = await supabase
          .from("books")
          .select("id, title, author_name, category, likes_count, views_count, created_at")
          .eq("user_id", authorId)
          .order("created_at", { ascending: false });

        setBooks((booksData as AuthorBook[]) ?? []);

        const { count } = await supabase
          .from("follows")
          .select("id", { count: "exact", head: true })
          .eq("following_id", authorId);

        setFollowersCount(count ?? 0);

        if (uid && uid !== authorId) {
          const { data: followRow } = await supabase
            .from("follows")
            .select("id")
            .eq("follower_id", uid)
            .eq("following_id", authorId)
            .maybeSingle();
          setIsFollowing(Boolean(followRow));
        }
      } finally {
        setLoading(false);
      }
    }
    loadAuthor();
  }, [authorId]);

  async function handleToggleFollow() {
    if (!currentUserId || currentUserId === authorId || followLoading) return;
    setFollowLoading(true);
    try {
      if (isFollowing) {
        await supabase
          .from("follows")
          .delete()
          .eq("follower_id", currentUserId)
          .eq("following_id", authorId);
        setIsFollowing(false);
        setFollowersCount((c) => Math.max(0, c - 1));
      } else {
        await supabase
          .from("follows")
          .insert({ follower_id: currentUserId, following_id: authorId });
        setIsFollowing(true);
        setFollowersCount((c) => c + 1);
      }
    } finally {
      setFollowLoading(false);
    }
  }

  const authorName = books[0]?.author_name || "লেখক";
  const totalLikes = books.reduce((s, b) => s + (b.likes_count || 0), 0);
  const totalViews = books.reduce((s, b) => s + (b.views_count || 0), 0);

  return (
    <main style={{ minHeight: "100vh", background: "#0f172a", color: "#f8fafc", padding: "1.5rem" }}>
      <div style={{ maxWidth: "780px", margin: "0 auto" }}>
        <Link href="/" style={{ color: "#38bdf8", textDecoration: "none", fontSize: "0.9rem" }}>
          ← হোমে ফিরুন
        </Link>

        {loading ? (
          <p style={{ color: "#94a3b8", marginTop: "1.5rem" }}>লেখক প্রোফাইল লোড হচ্ছে...</p>
        ) : (
          <>
            <section
              style={{
                marginTop: "1rem",
                background: "#1e293b",
                border: "1px solid #334155",
                borderRadius: "14px",
                padding: "1.5rem",
                display: "flex",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "center",
                gap: "1rem",
              }}
            >
              <div>
                <h1 style={{ margin: "0 0 0.35rem", fontSize: "1.6rem" }}>{authorName}</h1>
                <p style={{ margin: 0, color: "#94a3b8", fontSize: "0.9rem" }}>
                  {books.length} টি লেখা • ❤️ {totalLikes} লাইক • 👁️ {totalViews} ভিউ • 👥 {followersCount} ফলোয়ার
                </p>
              </div>

              {currentUserId && currentUserId !== authorId && (
                <button
                  type="button"
                  onClick={handleToggleFollow}
                  disabled={followLoading}
                  style={{
                    padding: "0.6rem 1.2rem",
                    borderRadius: "8px",
                    border: "none",
                    cursor: "pointer",
                    fontWeight: 700,
                    background: isFollowing ? "#334155" : "#38bdf8",
                    color: isFollowing ? "#f8fafc" : "#0f172a",
                  }}
                >
                  {isFollowing ? "ফলোয়িং ✓" : "+ ফলো করুন"}
                </button>
              )}
            </section>

            <section style={{ marginTop: "1.5rem", display: "grid", gap: "0.85rem" }}>
              <h2 style={{ margin: 0, fontSize: "1.2rem" }}>প্রকাশিত লেখাগুলো</h2>
              {books.length === 0 ? (
                <p style={{ color: "#94a3b8" }}>এই লেখকের কোনো লেখা পাওয়া যায়নি।</p>
              ) : (
                books.map((book) => (
                  <Link
                    key={book.id}
                    href={`/books/${book.id}`}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "1rem",
                      borderRadius: "10px",
                      background: "#1e293b",
                      border: "1px solid #334155",
                      textDecoration: "none",
                      color: "#f8fafc",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: "1rem" }}>{book.title}</div>
                      <div style={{ color: "#94a3b8", fontSize: "0.85rem", marginTop: "0.25rem" }}>
                        {book.category || "গল্প"} • ❤️ {book.likes_count || 0} • 👁️ {book.views_count || 0}
                      </div>
                    </div>
                    <span style={{ color: "#38bdf8", fontSize: "0.88rem" }}>পড়ুন →</span>
                  </Link>
                ))
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
