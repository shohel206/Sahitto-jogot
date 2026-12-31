
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface AuthorBook {
  id: string;
  title: string;
  category?: string;
  author_name?: string;
  likes_count?: number;
  created_at?: string;
}

export default function AuthorProfilePage() {
  const params = useParams();
  const authorId = String(params?.id || "");

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [authorName, setAuthorName] = useState<string>("লেখক");
  const [authorAvatarUrl, setAuthorAvatarUrl] = useState<string | null>(null);
  const [showAvatarModal, setShowAvatarModal] = useState<boolean>(false);
  const [books, setBooks] = useState<AuthorBook[]>([]);
  const [followersCount, setFollowersCount] = useState<number>(0);
  const [isFollowing, setIsFollowing] = useState<boolean>(false);
  const [followLoading, setFollowLoading] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    if (!authorId) return;

    async function loadAuthor() {
      setLoading(true);
      try {
        const { data: userData } = await supabase.auth.getUser();
        const me = userData.user;
        if (me) {
          setCurrentUserId(me.id);
          if (me.id === authorId && me.user_metadata?.avatar_url) {
            setAuthorAvatarUrl(String(me.user_metadata.avatar_url));
          }
        }

        let resolvedName: string | null = null;
        let resolvedAvatar: string | null = null;

        const { data: profileData } = await supabase
          .from("profiles")
          .select("avatar_url, full_name, display_name")
          .eq("id", authorId)
          .maybeSingle();

        if (profileData) {
          if (profileData.avatar_url) {
            resolvedAvatar = String(profileData.avatar_url);
          }
          const pName = profileData.full_name || profileData.display_name;
          if (pName && String(pName).trim() && String(pName).trim() !== "পাঠক/লেখক") {
            resolvedName = String(pName).trim();
          }
        }

        const { data: booksData } = await supabase
          .from("books")
          .select("id, title, category, author_name, likes_count, created_at")
          .eq("user_id", authorId)
          .order("created_at", { ascending: false });

        const list = (booksData as AuthorBook[]) ?? [];
        setBooks(list);

        if (!resolvedName && list.length > 0 && list[0].author_name) {
          resolvedName = String(list[0].author_name).trim();
        }

        // profiles ও books-এ নাম না পেলে comments টেবিল থেকে author_name আনা
        if (!resolvedName) {
          const { data: commentData } = await supabase
            .from("comments")
            .select("author_name")
            .eq("user_id", authorId)
            .not("author_name", "is", null)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (commentData?.author_name && String(commentData.author_name).trim() !== "পাঠক") {
            resolvedName = String(commentData.author_name).trim();
          }
        }

        if (resolvedName) {
          setAuthorName(resolvedName);
        }

        if (resolvedAvatar) {
          setAuthorAvatarUrl(resolvedAvatar);
        } else if (!me || me.id !== authorId) {
          const { data: storageList } = await supabase.storage
            .from("avatars")
            .list(authorId, { limit: 1, sortBy: { column: "created_at", order: "desc" } });

          if (storageList && storageList.length > 0 && storageList[0].name) {
            const { data: pubUrl } = supabase.storage
              .from("avatars")
              .getPublicUrl(`${authorId}/${storageList[0].name}`);
            if (pubUrl?.publicUrl) {
              setAuthorAvatarUrl(pubUrl.publicUrl);
            }
          }
        }

        // ফলোয়ার সংখ্যা লোড করা
        const { count: fCount } = await supabase
          .from("follows")
          .select("id", { count: "exact", head: true })
          .eq("following_id", authorId);
        setFollowersCount(fCount ?? 0);

        if (me && me.id !== authorId) {
          const { data: myFollow } = await supabase
            .from("follows")
            .select("id")
            .eq("follower_id", me.id)
            .eq("following_id", authorId)
            .maybeSingle();
          setIsFollowing(Boolean(myFollow));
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

  return (
    <main style={{ minHeight: "100vh", background: "#0f172a", color: "#f8fafc", padding: "1.5rem" }}>
      <div style={{ maxWidth: "780px", margin: "0 auto" }}>
        <Link href="/" style={{ color: "#38bdf8", textDecoration: "none", fontSize: "0.95rem" }}>
          ← হোমে ফিরুন
        </Link>

        {loading ? (
          <p style={{ color: "#94a3b8", marginTop: "1.5rem" }}>লোড হচ্ছে...</p>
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
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "1rem",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                {authorAvatarUrl ? (
                  <img
                    src={authorAvatarUrl}
                    alt={authorName}
                    onClick={() => setShowAvatarModal(true)}
                    style={{
                      width: "68px",
                      height: "68px",
                      borderRadius: "999px",
                      objectFit: "cover",
                      border: "2px solid #38bdf8",
                      cursor: "pointer",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      width: "68px",
                      height: "68px",
                      borderRadius: "999px",
                      background: "#0f172a",
                      border: "2px solid #38bdf8",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.75rem",
                      color: "#38bdf8",
                      fontWeight: 700,
                    }}
                  >
                    {authorName.charAt(0)}
                  </div>
                )}
                <div>
                  <h1 style={{ margin: 0, fontSize: "1.4rem" }}>{authorName}</h1>
                  <div style={{ color: "#94a3b8", fontSize: "0.9rem", marginTop: "0.25rem" }}>
                    👥 ফলোয়ার: {followersCount} • 📚 লেখা: {books.length}
                  </div>
                </div>
              </div>

              {currentUserId && currentUserId !== authorId && (
                <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", alignItems: "center" }}>
                  <button
                    type="button"
                    onClick={handleToggleFollow}
                    disabled={followLoading}
                    style={{
                      padding: "0.5rem 1.2rem",
                      borderRadius: "999px",
                      border: isFollowing ? "1px solid #475569" : "none",
                      background: isFollowing ? "#0f172a" : "#38bdf8",
                      color: isFollowing ? "#f8fafc" : "#0f172a",
                      fontWeight: 700,
                      fontSize: "0.9rem",
                      cursor: "pointer",
                    }}
                  >
                    {isFollowing ? "✓ ফলোয়িং" : "+ ফলো করুন"}
                  </button>

                  <Link
                    href={`/messages/${authorId}`}
                    style={{
                      padding: "0.5rem 1.15rem",
                      borderRadius: "999px",
                      border: "1px solid #38bdf8",
                      background: "#0f172a",
                      color: "#38bdf8",
                      fontWeight: 700,
                      fontSize: "0.9rem",
                      textDecoration: "none",
                    }}
                  >
                    💬 চ্যাট করুন
                  </Link>
                </div>
              )}
            </section>

            <section
              style={{
                marginTop: "1.5rem",
                background: "#1e293b",
                border: "1px solid #334155",
                borderRadius: "14px",
                padding: "1.5rem",
              }}
            >
              <h2 style={{ margin: "0 0 1rem", fontSize: "1.2rem" }}>
                {authorName}-এর লেখাগুলো ({books.length})
              </h2>

              {books.length === 0 ? (
                <p style={{ color: "#94a3b8", margin: 0 }}>
                  এই লেখকের কোনো প্রকাশিত লেখা এখনো নেই।
                </p>
              ) : (
                <div style={{ display: "grid", gap: "0.75rem" }}>
                  {books.map((book) => (
                    <Link
                      key={book.id}
                      href={`/books/${book.id}`}
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        padding: "0.85rem 1rem",
                        borderRadius: "10px",
                        background: "#0f172a",
                        border: "1px solid #334155",
                        textDecoration: "none",
                        color: "#f8fafc",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 600 }}>{book.title}</div>
                        {book.category && (
                          <div
                            style={{
                              fontSize: "0.8rem",
                              color: "#94a3b8",
                              marginTop: "0.2rem",
                            }}
                          >
                            📂 {book.category}
                          </div>
                        )}
                      </div>
                      <span style={{ color: "#38bdf8", fontSize: "0.85rem" }}>
                        পড়ুন →
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>

      {showAvatarModal && authorAvatarUrl && (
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
              src={authorAvatarUrl}
              alt={authorName}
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
