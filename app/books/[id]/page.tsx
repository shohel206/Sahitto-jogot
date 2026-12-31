
"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";

type ThemeKey = "dark" | "light" | "sepia";

interface Book {
  id: string;
  title: string;
  content: string;
  category?: string;
  author_name?: string;
  user_id?: string;
  created_at?: string;
  likes_count?: number;
}

interface CommentItem {
  id: string;
  book_id: string;
  user_id: string;
  user_name: string;
  content: string;
  parent_id: string | null;
  created_at: string;
}

const THEMES: Record<
  ThemeKey,
  {
    bg: string;
    card: string;
    text: string;
    muted: string;
    border: string;
    accent: string;
    accentText: string;
    inputBg: string;
  }
> = {
  dark: {
    bg: "#0b1120",
    card: "#111827",
    text: "#f1f5f9",
    muted: "#94a3b8",
    border: "#1f2937",
    accent: "#38bdf8",
    accentText: "#0f172a",
    inputBg: "#0f172a",
  },
  light: {
    bg: "#f8fafc",
    card: "#ffffff",
    text: "#0f172a",
    muted: "#64748b",
    border: "#e2e8f0",
    accent: "#0284c7",
    accentText: "#ffffff",
    inputBg: "#f1f5f9",
  },
  sepia: {
    bg: "#f4ecd8",
    card: "#fbf7ec",
    text: "#433422",
    muted: "#7c6850",
    border: "#e4d5b7",
    accent: "#9a6b32",
    accentText: "#ffffff",
    inputBg: "#efe4cc",
  },
};

export default function BookDetailPage() {
  const params = useParams();
  const bookId = String(params?.id || "");

  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // User state
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>("পাঠক");

  // Reader settings
  const [theme, setTheme] = useState<ThemeKey>("dark");
  const [fontSize, setFontSize] = useState<number>(18);
  const [scrollProgress, setScrollProgress] = useState<number>(0);

  // Audio state
  const [voice, setVoice] = useState<string>("bn-BD-NabanitaNeural");
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioLoading, setAudioLoading] = useState<boolean>(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Like & Bookmark state
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [bookmarked, setBookmarked] = useState(false);

  // Follow author state
  const [isFollowingAuthor, setIsFollowingAuthor] = useState(false);
  const [authorFollowersCount, setAuthorFollowersCount] = useState(0);
  const [followLoading, setFollowLoading] = useState(false);

  // Comments state
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [newComment, setNewComment] = useState("");
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [expandedReplies, setExpandedReplies] = useState<Record<string, boolean>>({});
  const [submittingComment, setSubmittingComment] = useState(false);

  const activeTheme = THEMES[theme];

  // Scroll progress listener
  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight > 0) {
        setScrollProgress(Math.min(100, Math.round((scrollTop / docHeight) * 100)));
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Load book, user, likes, bookmarks, and comments
  useEffect(() => {
    if (!bookId) return;

    async function loadData() {
      setLoading(true);
      setError(null);

      try {
        // User info
        const { data: userData } = await supabase.auth.getUser();
        const currentUser = userData.user;
        if (currentUser) {
          setUserId(currentUser.id);
          const meta = currentUser.user_metadata || {};
          setUserName(String(meta.full_name || meta.name || meta.username || "পাঠক"));
        }

        // Book info
        const { data: bookData, error: bookErr } = await supabase
          .from("books")
          .select("*")
          .eq("id", bookId)
          .single();

        if (bookErr || !bookData) {
          throw new Error("গল্পটি খুঁজে পাওয়া যায়নি।");
        }
        const loadedBook = bookData as Book;
        setBook(loadedBook);

        // Author followers count
        if (loadedBook.user_id) {
          const { count: fCount } = await supabase
            .from("follows")
            .select("id", { count: "exact", head: true })
            .eq("following_id", loadedBook.user_id);
          setAuthorFollowersCount(fCount ?? 0);

          if (currentUser && currentUser.id !== loadedBook.user_id) {
            const { data: myFollow } = await supabase
              .from("follows")
              .select("id")
              .eq("follower_id", currentUser.id)
              .eq("following_id", loadedBook.user_id)
              .maybeSingle();
            setIsFollowingAuthor(Boolean(myFollow));
          }
        }

        // Likes count
        const { count: lCount } = await supabase
          .from("book_likes")
          .select("id", { count: "exact", head: true })
          .eq("book_id", bookId);
        setLikeCount(lCount ?? 0);

        if (currentUser) {
          const { data: myLike } = await supabase
            .from("book_likes")
            .select("id")
            .eq("book_id", bookId)
            .eq("user_id", currentUser.id)
            .maybeSingle();
          setLiked(Boolean(myLike));

          const { data: myBm } = await supabase
            .from("book_bookmarks")
            .select("id")
            .eq("book_id", bookId)
            .eq("user_id", currentUser.id)
            .maybeSingle();
          setBookmarked(Boolean(myBm));
        }

        // Comments
        const { data: cData } = await supabase
          .from("comments")
          .select("*")
          .eq("book_id", bookId)
          .order("created_at", { ascending: true });
        if (cData) {
          setComments(cData as CommentItem[]);
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "ডাটা লোড করতে সমস্যা হয়েছে।");
      } finally {
        setLoading(false);
      }
    }

    loadData();
  }, [bookId]);

  // Cleanup audio on unmount
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  async function handleToggleLike() {
    if (!userId) return;
    if (liked) {
      await supabase.from("book_likes").delete().eq("book_id", bookId).eq("user_id", userId);
      setLiked(false);
      setLikeCount((c) => Math.max(0, c - 1));
    } else {
      await supabase.from("book_likes").insert({ book_id: bookId, user_id: userId });
      setLiked(true);
      setLikeCount((c) => c + 1);
    }
  }

  async function handleToggleBookmark() {
    if (!userId) return;
    if (bookmarked) {
      await supabase.from("book_bookmarks").delete().eq("book_id", bookId).eq("user_id", userId);
      setBookmarked(false);
    } else {
      await supabase.from("book_bookmarks").insert({ book_id: bookId, user_id: userId });
      setBookmarked(true);
    }
  }

  async function handleToggleFollow() {
    if (!userId || !book?.user_id || userId === book.user_id || followLoading) return;
    setFollowLoading(true);

    try {
      if (isFollowingAuthor) {
        await supabase
          .from("follows")
          .delete()
          .eq("follower_id", userId)
          .eq("following_id", book.user_id);
        setIsFollowingAuthor(false);
        setAuthorFollowersCount((c) => Math.max(0, c - 1));
      } else {
        await supabase
          .from("follows")
          .insert({ follower_id: userId, following_id: book.user_id });
        setIsFollowingAuthor(true);
        setAuthorFollowersCount((c) => c + 1);
      }
    } finally {
      setFollowLoading(false);
    }
  }

  async function handleShare() {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: book?.title || "সাহিত্যজগৎ",
          url: shareUrl,
        });
      } catch {
        // user cancelled
      }
    } else {
      await navigator.clipboard.writeText(shareUrl);
    }
  }

  function handlePlayAudio() {
    if (!book?.content) return;

    if (isPlaying && audioRef.current) {
      audioRef.current.pause();
      setIsPlaying(false);
      return;
    }

    setAudioLoading(true);
    const snippet = book.content.slice(0, 800);
    const audioUrl = `/api/tts?text=${encodeURIComponent(snippet)}&voice=${encodeURIComponent(voice)}`;

    const audio = new Audio(audioUrl);
    audioRef.current = audio;

    audio.oncanplaythrough = () => {
      setAudioLoading(false);
      setIsPlaying(true);
      audio.play().catch(() => setIsPlaying(false));
    };
    audio.onended = () => setIsPlaying(false);
    audio.onerror = () => {
      setAudioLoading(false);
      setIsPlaying(false);
    };
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !newComment.trim()) return;
    setSubmittingComment(true);

    const { data, error: cErr } = await supabase
      .from("comments")
      .insert({
        book_id: bookId,
        user_id: userId,
        user_name: userName,
        content: newComment.trim(),
        parent_id: null,
      })
      .select()
      .single();

    if (!cErr && data) {
      setComments((prev) => [...prev, data as CommentItem]);
      setNewComment("");
    }
    setSubmittingComment(false);
  }

  async function handleAddReply(parentId: string) {
    if (!userId || !replyText.trim()) return;
    const { data, error: rErr } = await supabase
      .from("comments")
      .insert({
        book_id: bookId,
        user_id: userId,
        user_name: userName,
        content: replyText.trim(),
        parent_id: parentId,
      })
      .select()
      .single();

    if (!rErr && data) {
      setComments((prev) => [...prev, data as CommentItem]);
      setReplyText("");
      setReplyingTo(null);
      setExpandedReplies((prev) => ({ ...prev, [parentId]: true }));
    }
  }

  const wordCount = book?.content ? book.content.trim().split(/\s+/).length : 0;
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 180));

  const rootComments = comments.filter((c) => !c.parent_id);
  const getReplies = (parentId: string) => comments.filter((c) => c.parent_id === parentId);

  if (loading) {
    return (
      <main style={{ minHeight: "100vh", background: activeTheme.bg, color: activeTheme.text, padding: "2rem" }}>
        <p style={{ color: activeTheme.muted }}>লোড হচ্ছে...</p>
      </main>
    );
  }

  if (error || !book) {
    return (
      <main style={{ minHeight: "100vh", background: activeTheme.bg, color: activeTheme.text, padding: "2rem" }}>
        <Link href="/" style={{ color: activeTheme.accent, textDecoration: "none" }}>
          ← হোমে ফিরুন
        </Link>
        <p style={{ color: "#ef4444", marginTop: "1rem" }}>{error || "গল্পটি পাওয়া যায়নি।"}</p>
      </main>
    );
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        background: activeTheme.bg,
        color: activeTheme.text,
        transition: "background 0.2s, color 0.2s",
        paddingBottom: "4rem",
      }}
    >
      {/* স্ক্রল প্রগ্রেস বার */}
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          height: "3px",
          width: `${scrollProgress}%`,
          background: activeTheme.accent,
          zIndex: 100,
          transition: "width 0.1s ease-out",
        }}
      />

      <div style={{ maxWidth: "780px", margin: "0 auto", padding: "1.25rem" }}>
        <Link href="/" style={{ color: activeTheme.accent, textDecoration: "none", fontSize: "0.95rem" }}>
          ← হোমে ফিরুন
        </Link>

        {/* গল্পের শিরোনাম ও মেটা */}
        <article
          style={{
            marginTop: "1rem",
            background: activeTheme.card,
            border: `1px solid ${activeTheme.border}`,
            borderRadius: "14px",
            padding: "1.5rem",
          }}
        >
          <h1 style={{ margin: "0 0 0.5rem", fontSize: "1.65rem", lineHeight: 1.35 }}>{book.title}</h1>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", alignItems: "center", color: activeTheme.muted, fontSize: "0.85rem", marginBottom: "1rem" }}>
            {book.category && <span>📂 {book.category}</span>}
            <span>⏱ পড়তে সময় লাগবে ~{readingMinutes} মিনিট</span>
            <span>📝 {wordCount} শব্দ</span>
          </div>

          {/* লেখকের নাম ও ফলো বাটন */}
          {book.user_id && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "0.75rem",
                padding: "0.7rem 0.9rem",
                borderRadius: "10px",
                background: activeTheme.inputBg,
                border: `1px solid ${activeTheme.border}`,
                marginBottom: "1rem",
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: "0.95rem", color: activeTheme.text }}>
                  ✍️ {book.author_name || "অজানা লেখক"}
                </div>
                <div style={{ fontSize: "0.8rem", color: activeTheme.muted }}>
                  ফলোয়ার: {authorFollowersCount}
                </div>
              </div>

              {userId && userId !== book.user_id && (
                <button
                  type="button"
                  onClick={handleToggleFollow}
                  disabled={followLoading}
                  style={{
                    padding: "0.4rem 0.9rem",
                    borderRadius: "999px",
                    border: isFollowingAuthor ? `1px solid ${activeTheme.border}` : "none",
                    background: isFollowingAuthor ? activeTheme.card : activeTheme.accent,
                    color: isFollowingAuthor ? activeTheme.text : activeTheme.accentText,
                    fontWeight: 600,
                    fontSize: "0.85rem",
                    cursor: "pointer",
                  }}
                >
                  {isFollowingAuthor ? "✓ ফলোয়িং" : "+ ফলো করুন"}
                </button>
              )}
            </div>
          )}

          {/* কন্ট্রোল বার: থিম, ফন্ট সাইজ, ভয়েস ও অডিও */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.5rem",
              alignItems: "center",
              padding: "0.75rem",
              borderRadius: "10px",
              background: activeTheme.inputBg,
              border: `1px solid ${activeTheme.border}`,
              marginBottom: "1.25rem",
            }}
          >
            <button
              type="button"
              onClick={() => setTheme(theme === "dark" ? "light" : theme === "light" ? "sepia" : "dark")}
              style={{
                padding: "0.4rem 0.7rem",
                borderRadius: "8px",
                border: `1px solid ${activeTheme.border}`,
                background: activeTheme.card,
                color: activeTheme.text,
                cursor: "pointer",
                fontSize: "0.85rem",
              }}
            >
              🎨 {theme === "dark" ? "ডার্ক" : theme === "light" ? "লাইট" : "সেপিয়া"}
            </button>

            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(14, s - 2))}
              style={{
                padding: "0.4rem 0.65rem",
                borderRadius: "8px",
                border: `1px solid ${activeTheme.border}`,
                background: activeTheme.card,
                color: activeTheme.text,
                cursor: "pointer",
              }}
            >
              A-
            </button>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.min(28, s + 2))}
              style={{
                padding: "0.4rem 0.65rem",
                borderRadius: "8px",
                border: `1px solid ${activeTheme.border}`,
                background: activeTheme.card,
                color: activeTheme.text,
                cursor: "pointer",
              }}
            >
              A+
            </button>

            <select
              value={voice}
              onChange={(e) => setVoice(e.target.value)}
              style={{
                padding: "0.4rem 0.6rem",
                borderRadius: "8px",
                border: `1px solid ${activeTheme.border}`,
                background: activeTheme.card,
                color: activeTheme.text,
                fontSize: "0.85rem",
              }}
            >
              <option value="bn-BD-NabanitaNeural">নারী কণ্ঠ (নবনীতা)</option>
              <option value="bn-BD-PradeepNeural">পুরুষ কণ্ঠ (প্রদীপ)</option>
            </select>

            <button
              type="button"
              onClick={handlePlayAudio}
              style={{
                padding: "0.4rem 0.85rem",
                borderRadius: "8px",
                border: "none",
                background: activeTheme.accent,
                color: activeTheme.accentText,
                fontWeight: 600,
                cursor: "pointer",
                fontSize: "0.85rem",
              }}
            >
              {audioLoading ? "লোড হচ্ছে..." : isPlaying ? "⏸ থামান" : "🔊 শুনুন"}
            </button>
          </div>

          {/* মূল গল্প */}
          <div
            style={{
              fontSize: `${fontSize}px`,
              lineHeight: 1.9,
              whiteSpace: "pre-wrap",
              wordBreak: "break-word",
            }}
          >
            {book.content}
          </div>

          {/* লাইক, বুকমার্ক ও শেয়ার বাটন */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: "0.75rem",
              marginTop: "2rem",
              paddingTop: "1rem",
              borderTop: `1px solid ${activeTheme.border}`,
            }}
          >
            <button
              type="button"
              onClick={handleToggleLike}
              style={{
                padding: "0.5rem 1rem",
                borderRadius: "999px",
                border: `1px solid ${liked ? "#ef4444" : activeTheme.border}`,
                background: liked ? "rgba(239,68,68,0.12)" : activeTheme.inputBg,
                color: liked ? "#ef4444" : activeTheme.text,
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              {liked ? "❤️" : "🤍"} লাইক ({likeCount})
            </button>

            <button
              type="button"
              onClick={handleToggleBookmark}
              style={{
                padding: "0.5rem 1rem",
                borderRadius: "999px",
                border: `1px solid ${bookmarked ? activeTheme.accent : activeTheme.border}`,
                background: bookmarked ? "rgba(56,189,248,0.12)" : activeTheme.inputBg,
                color: bookmarked ? activeTheme.accent : activeTheme.text,
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              {bookmarked ? "🔖 সেভ করা আছে" : "📑 সেভ করুন"}
            </button>

            <button
              type="button"
              onClick={handleShare}
              style={{
                padding: "0.5rem 1rem",
                borderRadius: "999px",
                border: `1px solid ${activeTheme.border}`,
                background: activeTheme.inputBg,
                color: activeTheme.text,
                cursor: "pointer",
                fontWeight: 600,
              }}
            >
              📤 শেয়ার
            </button>
          </div>
        </article>

        {/* মন্তব্য ও রিপ্লাই সেকশন */}
        <section
          style={{
            marginTop: "1.5rem",
            background: activeTheme.card,
            border: `1px solid ${activeTheme.border}`,
            borderRadius: "14px",
            padding: "1.5rem",
          }}
        >
          <h2 style={{ margin: "0 0 1rem", fontSize: "1.2rem" }}>মন্তব্য ({comments.length})</h2>

          <form onSubmit={handleAddComment} style={{ display: "grid", gap: "0.6rem", marginBottom: "1.25rem" }}>
            <textarea
              rows={2}
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder={userId ? "আপনার মন্তব্য লিখুন..." : "মন্তব্য করতে লগইন করুন"}
              disabled={!userId}
              style={{
                padding: "0.7rem",
                borderRadius: "10px",
                border: `1px solid ${activeTheme.border}`,
                background: activeTheme.inputBg,
                color: activeTheme.text,
              }}
            />
            {userId && (
              <button
                type="submit"
                disabled={submittingComment}
                style={{
                  justifySelf: "start",
                  padding: "0.5rem 1.2rem",
                  borderRadius: "8px",
                  border: "none",
                  background: activeTheme.accent,
                  color: activeTheme.accentText,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {submittingComment ? "পোস্ট হচ্ছে..." : "মন্তব্য পোস্ট করুন"}
              </button>
            )}
          </form>

          <div style={{ display: "grid", gap: "0.85rem" }}>
            {rootComments.map((c) => {
              const replies = getReplies(c.id);
              const isExpanded = Boolean(expandedReplies[c.id]);

              return (
                <div
                  key={c.id}
                  style={{
                    padding: "0.85rem",
                    borderRadius: "10px",
                    background: activeTheme.inputBg,
                    border: `1px solid ${activeTheme.border}`,
                  }}
                >
                  <div style={{ fontWeight: 700, fontSize: "0.9rem", color: activeTheme.accent }}>{c.user_name}</div>
                  <p style={{ margin: "0.35rem 0 0.5rem", fontSize: "0.95rem" }}>{c.content}</p>

                  <div style={{ display: "flex", gap: "1rem", fontSize: "0.82rem", color: activeTheme.muted }}>
                    {userId && (
                      <button
                        type="button"
                        onClick={() => setReplyingTo(replyingTo === c.id ? null : c.id)}
                        style={{ background: "none", border: "none", color: activeTheme.accent, cursor: "pointer", padding: 0 }}
                      >
                        রিপ্লাই দিন
                      </button>
                    )}
                    {replies.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedReplies((prev) => ({ ...prev, [c.id]: !prev[c.id] }))
                        }
                        style={{ background: "none", border: "none", color: activeTheme.muted, cursor: "pointer", padding: 0 }}
                      >
                        {isExpanded ? "▲ রিপ্লাই লুকান" : `▼ রিপ্লাই দেখুন (${replies.length})`}
                      </button>
                    )}
                  </div>

                  {replyingTo === c.id && (
                    <div style={{ marginTop: "0.6rem", display: "flex", gap: "0.5rem" }}>
                      <input
                        type="text"
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="রিপ্লাই লিখুন..."
                        style={{
                          flex: 1,
                          padding: "0.45rem 0.7rem",
                          borderRadius: "8px",
                          border: `1px solid ${activeTheme.border}`,
                          background: activeTheme.card,
                          color: activeTheme.text,
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => handleAddReply(c.id)}
                        style={{
                          padding: "0.45rem 0.9rem",
                          borderRadius: "8px",
                          border: "none",
                          background: activeTheme.accent,
                          color: activeTheme.accentText,
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        পাঠান
                      </button>
                    </div>
                  )}

                  {isExpanded && replies.length > 0 && (
                    <div style={{ marginTop: "0.75rem", paddingLeft: "1rem", borderLeft: `2px solid ${activeTheme.border}`, display: "grid", gap: "0.5rem" }}>
                      {replies.map((r) => (
                        <div key={r.id}>
                          <div style={{ fontWeight: 700, fontSize: "0.85rem", color: activeTheme.accent }}>{r.user_name}</div>
                          <div style={{ fontSize: "0.9rem" }}>{r.content}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
