
"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import ReportBlockButton from "@/components/ReportBlockButton";

interface Book {
  id: string;
  title: string;
  content: string;
  category?: string;
  author_name?: string;
  user_id: string;
  likes_count?: number;
  series_name?: string | null;
  episode_number?: number | null;
  created_at?: string;
}

interface EpisodeLink {
  id: string;
  title: string;
  episode_number: number | null;
}

interface CommentItem {
  id: string;
  book_id: string;
  user_id: string;
  parent_id?: string | null;
  author_name?: string | null;
  content: string;
  created_at?: string;
}

type ThemeKey = "dark" | "light" | "sepia";

const THEMES: Record<
  ThemeKey,
  {
    name: string;
    bg: string;
    card: string;
    text: string;
    muted: string;
    accent: string;
    border: string;
    inputBg: string;
  }
> = {
  dark: {
    name: "ডার্ক",
    bg: "#0b1120",
    card: "#111827",
    text: "#f1f5f9",
    muted: "#94a3b8",
    accent: "#38bdf8",
    border: "#1e293b",
    inputBg: "#0f172a",
  },
  light: {
    name: "লাইট",
    bg: "#f8fafc",
    card: "#ffffff",
    text: "#0f172a",
    muted: "#64748b",
    accent: "#0284c7",
    border: "#e2e8f0",
    inputBg: "#f1f5f9",
  },
  sepia: {
    name: "সেপিয়া",
    bg: "#f4ecd8",
    card: "#fbf6e9",
    text: "#433422",
    muted: "#7c6850",
    accent: "#b45309",
    border: "#e6d8b5",
    inputBg: "#efe4c8",
  },
};

const VOICE_OPTIONS = [
  { id: "bn-BD-NabanitaNeural", label: "নারী কণ্ঠ (নবনীতা)" },
  { id: "bn-BD-PradeepNeural", label: "পুরুষ কণ্ঠ (প্রদীপ)" },
  { id: "bn-IN-TanishaaNeural", label: "নারী কণ্ঠ (তানিশা)" },
  { id: "bn-IN-BashkarNeural", label: "পুরুষ কণ্ঠ (ভাস্কর)" },
];

export default function BookDetailPage() {
  const params = useParams();
  const router = useRouter();
  const bookId = String(params?.id || "");

  const [book, setBook] = useState<Book | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>("পাঠক");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ধারাবাহিক পর্ব নেভিগেশন
  const [prevEpisode, setPrevEpisode] = useState<EpisodeLink | null>(null);
  const [nextEpisode, setNextEpisode] = useState<EpisodeLink | null>(null);

  // লাইক / রিঅ্যাক্ট ও শেয়ার
  const [likesCount, setLikesCount] = useState<number>(0);
  const [hasLiked, setHasLiked] = useState<boolean>(false);
  const [likeLoading, setLikeLoading] = useState<boolean>(false);
  const [shareMsg, setShareMsg] = useState<string | null>(null);

  // থিম ও ফন্ট সাইজ
  const [theme, setTheme] = useState<ThemeKey>("dark");
  const [fontSize, setFontSize] = useState<number>(18);

  // ফলো সিস্টেম
  const [authorFollowersCount, setAuthorFollowersCount] = useState<number>(0);
  const [isFollowing, setIsFollowing] = useState<boolean>(false);
  const [followLoading, setFollowLoading] = useState<boolean>(false);

  // বুকমার্ক / প্রিয় লেখা সংরক্ষণ
  const [isBookmarked, setIsBookmarked] = useState<boolean>(false);
  const [bookmarkLoading, setBookmarkLoading] = useState<boolean>(false);

  // অডিও প্লেয়ার (TTS)
  const [selectedVoice, setSelectedVoice] = useState<string>(VOICE_OPTIONS[0].id);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [audioLoading, setAudioLoading] = useState<boolean>(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // কমেন্ট, রিপ্লাই, এডিট ও ডিলিট
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentText, setCommentText] = useState("");
  const [commentSubmitting, setCommentSubmitting] = useState(false);
  const [replyToId, setReplyToId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

  const activeTheme = THEMES[theme];

  async function loadComments(targetBookId: string) {
    const { data } = await supabase
      .from("comments")
      .select("*")
      .eq("book_id", targetBookId)
      .order("created_at", { ascending: true });
    setComments((data as CommentItem[]) ?? []);
  }

  useEffect(() => {
    if (!bookId) return;

    async function loadBook() {
      setLoading(true);
      setError(null);
      setPrevEpisode(null);
      setNextEpisode(null);

      try {
        const { data: userData } = await supabase.auth.getUser();
        const me = userData.user;
        if (me) {
          setUserId(me.id);
          const meta = me.user_metadata ?? {};
          setUserName(String(meta.full_name || meta.name || meta.username || "পাঠক"));
        }

        const { data, error: fetchError } = await supabase
          .from("books")
          .select("*")
          .eq("id", bookId)
          .single();

        if (fetchError || !data) {
          throw new Error("গল্পটি খুঁজে পাওয়া যায়নি।");
        }

        const loadedBook = data as Book;
        setBook(loadedBook);
        setLikesCount(Number(loadedBook.likes_count || 0));

        if (typeof window !== "undefined") {
          const likedLocal = localStorage.getItem(`liked_book_${loadedBook.id}`) === "true";
          setHasLiked(likedLocal);
        }

        // একই সিরিজের আগের ও পরের পর্ব খুঁজে বের করা
        if (loadedBook.series_name && loadedBook.series_name.trim()) {
          const { data: seriesRows } = await supabase
            .from("books")
            .select("id, title, episode_number")
            .eq("series_name", loadedBook.series_name)
            .eq("user_id", loadedBook.user_id)
            .order("episode_number", { ascending: true });

          const list = (seriesRows as EpisodeLink[]) ?? [];
          const idx = list.findIndex((item) => item.id === loadedBook.id);
          if (idx > 0) setPrevEpisode(list[idx - 1]);
          if (idx !== -1 && idx < list.length - 1) setNextEpisode(list[idx + 1]);
        }

        if (me) {
          await supabase.from("reading_history").upsert(
            {
              user_id: me.id,
              book_id: loadedBook.id,
              read_at: new Date().toISOString(),
            },
            { onConflict: "user_id,book_id" }
          );

          const { data: bm } = await supabase
            .from("bookmarks")
            .select("id")
            .eq("user_id", me.id)
            .eq("book_id", loadedBook.id)
            .maybeSingle();
          setIsBookmarked(Boolean(bm));
        }

        if (loadedBook.user_id) {
          const { count: fCount } = await supabase
            .from("follows")
            .select("id", { count: "exact", head: true })
            .eq("following_id", loadedBook.user_id);
          setAuthorFollowersCount(fCount ?? 0);

          if (me && me.id !== loadedBook.user_id) {
            const { data: myFollow } = await supabase
              .from("follows")
              .select("id")
              .eq("follower_id", me.id)
              .eq("following_id", loadedBook.user_id)
              .maybeSingle();
            setIsFollowing(Boolean(myFollow));
          }
        }

        await loadComments(loadedBook.id);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "লোড করতে সমস্যা হয়েছে।");
      } finally {
        setLoading(false);
      }
    }

    loadBook();

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [bookId]);

  async function handleToggleLike() {
    if (!book || likeLoading) return;
    setLikeLoading(true);

    const nextLiked = !hasLiked;
    const nextCount = Math.max(0, likesCount + (nextLiked ? 1 : -1));

    setHasLiked(nextLiked);
    setLikesCount(nextCount);

    try {
      if (typeof window !== "undefined") {
        localStorage.setItem(`liked_book_${book.id}`, String(nextLiked));
      }
      await supabase
        .from("books")
        .update({ likes_count: nextCount })
        .eq("id", book.id);
    } finally {
      setLikeLoading(false);
    }
  }

  async function handleShareBook() {
    if (!book || typeof window === "undefined") return;
    const shareUrl = window.location.href;
    const shareText = `“${book.title}” — লেখক: ${book.author_name || "অজানা লেখক"}\nসাহিত্য জগৎ-এ পড়ুন:`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: book.title,
          text: shareText,
          url: shareUrl,
        });
      } else {
        await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
        setShareMsg("লিংক কপি হয়েছে!");
        setTimeout(() => setShareMsg(null), 2000);
      }
    } catch {
      // ইউজার শেয়ার ক্যানসেল করলে কিছু করার নেই
    }
  }

  async function handleToggleFollow() {
    if (!userId) {
      router.push("/auth");
      return;
    }
    if (!book || userId === book.user_id || followLoading) return;

    setFollowLoading(true);
    try {
      if (isFollowing) {
        await supabase
          .from("follows")
          .delete()
          .eq("follower_id", userId)
          .eq("following_id", book.user_id);
        setIsFollowing(false);
        setAuthorFollowersCount((c) => Math.max(0, c - 1));
      } else {
        await supabase.from("follows").insert({
          follower_id: userId,
          following_id: book.user_id,
        });
        setIsFollowing(true);
        setAuthorFollowersCount((c) => c + 1);
      }
    } finally {
      setFollowLoading(false);
    }
  }

  async function handleToggleBookmark() {
    if (!userId) {
      router.push("/auth");
      return;
    }
    if (!book || bookmarkLoading) return;

    setBookmarkLoading(true);
    try {
      if (isBookmarked) {
        await supabase
          .from("bookmarks")
          .delete()
          .eq("user_id", userId)
          .eq("book_id", book.id);
        setIsBookmarked(false);
      } else {
        await supabase.from("bookmarks").insert({
          user_id: userId,
          book_id: book.id,
        });
        setIsBookmarked(true);
      }
    } finally {
      setBookmarkLoading(false);
    }
  }

  function handleToggleSpeech() {
    if (!book) return;

    if (isSpeaking && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsSpeaking(false);
      return;
    }

    setAudioLoading(true);
    const snippet = book.content.slice(0, 750);
    const url = `/api/tts?voice=${encodeURIComponent(selectedVoice)}&text=${encodeURIComponent(
      snippet
    )}`;

    const audio = new Audio(url);
    audioRef.current = audio;

    audio.oncanplaythrough = () => {
      setAudioLoading(false);
      setIsSpeaking(true);
      audio.play().catch(() => {
        setIsSpeaking(false);
      });
    };

    audio.onended = () => {
      setIsSpeaking(false);
    };

    audio.onerror = () => {
      setAudioLoading(false);
      setIsSpeaking(false);
    };
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) {
      router.push("/auth");
      return;
    }
    if (!book || !commentText.trim() || commentSubmitting) return;

    setCommentSubmitting(true);
    try {
      const { error: insertError } = await supabase.from("comments").insert({
        book_id: book.id,
        user_id: userId,
        author_name: userName,
        content: commentText.trim(),
        parent_id: null,
      });
      if (!insertError) {
        setCommentText("");
        await loadComments(book.id);
      }
    } finally {
      setCommentSubmitting(false);
    }
  }

  async function handleAddReply(parentId: string) {
    if (!userId) {
      router.push("/auth");
      return;
    }
    if (!book || !replyText.trim() || commentSubmitting) return;

    setCommentSubmitting(true);
    try {
      const { error: insertError } = await supabase.from("comments").insert({
        book_id: book.id,
        user_id: userId,
        author_name: userName,
        content: replyText.trim(),
        parent_id: parentId,
      });
      if (!insertError) {
        setReplyText("");
        setReplyToId(null);
        await loadComments(book.id);
      }
    } finally {
      setCommentSubmitting(false);
    }
  }

  async function handleSaveEdit(commentId: string) {
    if (!book || !editText.trim()) return;
    const { error: updateError } = await supabase
      .from("comments")
      .update({ content: editText.trim() })
      .eq("id", commentId)
      .eq("user_id", userId ?? "");

    if (!updateError) {
      setEditingId(null);
      setEditText("");
      await loadComments(book.id);
    }
  }

  async function handleDeleteComment(commentId: string) {
    if (!book || !userId) return;
    await supabase
      .from("comments")
      .delete()
      .eq("parent_id", commentId)
      .eq("user_id", userId);
    await supabase
      .from("comments")
      .delete()
      .eq("id", commentId)
      .eq("user_id", userId);
    await loadComments(book.id);
  }

  const wordCount = book?.content ? book.content.trim().split(/\s+/).length : 0;
  const readTimeMin = Math.max(1, Math.ceil(wordCount / 180));
  const rootComments = comments.filter((c) => !c.parent_id);
  const repliesByParent = comments.reduce<Record<string, CommentItem[]>>((acc, c) => {
    if (c.parent_id) {
      acc[c.parent_id] = acc[c.parent_id] || [];
      acc[c.parent_id].push(c);
    }
    return acc;
  }, {});

  return (
    <main
      style={{
        minHeight: "100vh",
        background: activeTheme.bg,
        color: activeTheme.text,
        padding: "1.25rem",
        transition: "background 0.2s, color 0.2s",
      }}
    >
      <div style={{ maxWidth: "780px", margin: "0 auto" }}>
        <Link
          href="/"
          style={{
            color: activeTheme.accent,
            textDecoration: "none",
            fontSize: "0.95rem",
            display: "inline-block",
            marginBottom: "1rem",
          }}
        >
          ← হোমে ফিরুন
        </Link>

        {loading ? (
          <p style={{ color: activeTheme.muted }}>লোড হচ্ছে...</p>
        ) : error || !book ? (
          <p style={{ color: "#ef4444" }}>{error || "গল্পটি পাওয়া যায়নি।"}</p>
        ) : (
          <>
            <article
              style={{
                background: activeTheme.card,
                border: `1px solid ${activeTheme.border}`,
                borderRadius: "16px",
                padding: "1.5rem",
              }}
            >
              {book.series_name && (
                <div
                  style={{
                    fontSize: "0.85rem",
                    color: activeTheme.accent,
                    marginBottom: "0.35rem",
                    fontWeight: 700,
                  }}
                >
                  📚 সিরিজ: {book.series_name}{" "}
                  {book.episode_number ? `• পর্ব ${book.episode_number}` : ""}
                </div>
              )}

              <h1 style={{ margin: "0 0 0.75rem", fontSize: "1.75rem", lineHeight: 1.3 }}>
                {book.title}
              </h1>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "0.75rem",
                  fontSize: "0.85rem",
                  color: activeTheme.muted,
                  marginBottom: "1.25rem",
                }}
              >
                {book.category && <span>📂 {book.category}</span>}
                <span>⏱️ পড়তে সময় লাগবে ~{readTimeMin} মিনিট</span>
                <span>📝 {wordCount} শব্দ</span>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  flexWrap: "wrap",
                  gap: "0.75rem",
                  padding: "0.85rem 1rem",
                  borderRadius: "12px",
                  background: activeTheme.inputBg,
                  border: `1px solid ${activeTheme.border}`,
                  marginBottom: "1.25rem",
                }}
              >
                <div>
                  <Link
                    href={`/author/${book.user_id}`}
                    style={{
                      fontWeight: 700,
                      fontSize: "0.95rem",
                      color: activeTheme.accent,
                      textDecoration: "none",
                    }}
                  >
                    ✍️ {book.author_name || "অজানা লেখক"}
                  </Link>
                  <div style={{ fontSize: "0.8rem", color: activeTheme.muted }}>
                    ফলোয়ার: {authorFollowersCount}
                  </div>
                </div>

                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                  {userId && userId !== book.user_id && (
                    <button
                      type="button"
                      onClick={handleToggleFollow}
                      disabled={followLoading}
                      style={{
                        padding: "0.45rem 1rem",
                        borderRadius: "999px",
                        border: isFollowing ? `1px solid ${activeTheme.border}` : "none",
                        background: isFollowing ? activeTheme.card : activeTheme.accent,
                        color: isFollowing ? activeTheme.text : "#0f172a",
                        fontWeight: 700,
                        fontSize: "0.85rem",
                        cursor: "pointer",
                      }}
                    >
                      {isFollowing ? "✓ ফলোয়িং" : "+ ফলো করুন"}
                    </button>
                  )}

                  <ReportBlockButton
                    currentUserId={userId}
                    targetUserId={book.user_id}
                    bookId={book.id}
                    targetName={book.author_name || "এই লেখক"}
                  />
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "0.65rem",
                  alignItems: "center",
                  padding: "0.85rem 1rem",
                  borderRadius: "12px",
                  background: activeTheme.inputBg,
                  border: `1px solid ${activeTheme.border}`,
                  marginBottom: "1.5rem",
                }}
              >
                <button
                  type="button"
                  onClick={() =>
                    setTheme((t) => (t === "dark" ? "light" : t === "light" ? "sepia" : "dark"))
                  }
                  style={{
                    padding: "0.4rem 0.8rem",
                    borderRadius: "8px",
                    border: `1px solid ${activeTheme.border}`,
                    background: activeTheme.card,
                    color: activeTheme.text,
                    cursor: "pointer",
                    fontSize: "0.85rem",
                  }}
                >
                  🎨 {activeTheme.name}
                </button>

                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.max(14, s - 2))}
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
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.min(28, s + 2))}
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
                  A+
                </button>

                <select
                  value={selectedVoice}
                  onChange={(e) => setSelectedVoice(e.target.value)}
                  style={{
                    padding: "0.4rem 0.65rem",
                    borderRadius: "8px",
                    border: `1px solid ${activeTheme.border}`,
                    background: activeTheme.card,
                    color: activeTheme.text,
                    fontSize: "0.85rem",
                  }}
                >
                  {VOICE_OPTIONS.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={handleToggleSpeech}
                  disabled={audioLoading}
                  style={{
                    padding: "0.4rem 0.9rem",
                    borderRadius: "8px",
                    border: "none",
                    background: activeTheme.accent,
                    color: "#0f172a",
                    fontWeight: 700,
                    cursor: "pointer",
                    fontSize: "0.85rem",
                  }}
                >
                  {audioLoading ? "লোড হচ্ছে..." : isSpeaking ? "⏹ থামান" : "🔊 শুনুন"}
                </button>

                <button
                  type="button"
                  onClick={handleToggleBookmark}
                  disabled={bookmarkLoading}
                  style={{
                    padding: "0.4rem 0.85rem",
                    borderRadius: "8px",
                    border: `1px solid ${isBookmarked ? "#22c55e" : activeTheme.border}`,
                    background: isBookmarked ? "rgba(34, 197, 94, 0.15)" : activeTheme.card,
                    color: isBookmarked ? "#22c55e" : activeTheme.text,
                    fontWeight: 700,
                    cursor: "pointer",
                    fontSize: "0.85rem",
                  }}
                >
                  {bookmarkLoading
                    ? "..."
                    : isBookmarked
                    ? "✓ সংরক্ষিত"
                    : "🔖 সংরক্ষণ করুন"}
                </button>

                {/* রিঅ্যাক্ট / লাইক বাটন */}
                <button
                  type="button"
                  onClick={handleToggleLike}
                  disabled={likeLoading}
                  style={{
                    padding: "0.4rem 0.85rem",
                    borderRadius: "8px",
                    border: `1px solid ${hasLiked ? "#ef4444" : activeTheme.border}`,
                    background: hasLiked ? "rgba(239, 68, 68, 0.15)" : activeTheme.card,
                    color: hasLiked ? "#f87171" : activeTheme.text,
                    fontWeight: 700,
                    cursor: "pointer",
                    fontSize: "0.85rem",
                  }}
                >
                  {hasLiked ? "❤️" : "🤍"} {likesCount}
                </button>

                {/* গল্প শেয়ার বাটন */}
                <button
                  type="button"
                  onClick={handleShareBook}
                  style={{
                    padding: "0.4rem 0.85rem",
                    borderRadius: "8px",
                    border: `1px solid ${activeTheme.accent}`,
                    background: "rgba(56, 189, 248, 0.12)",
                    color: activeTheme.accent,
                    fontWeight: 700,
                    cursor: "pointer",
                    fontSize: "0.85rem",
                  }}
                >
                  {shareMsg || "📤 শেয়ার"}
                </button>
              </div>

              <div
                style={{
                  fontSize: `${fontSize}px`,
                  lineHeight: 1.85,
                  whiteSpace: "pre-wrap",
                }}
              >
                {book.content}
              </div>

              {(prevEpisode || nextEpisode) && (
                <div
                  style={{
                    marginTop: "2rem",
                    paddingTop: "1rem",
                    borderTop: `1px solid ${activeTheme.border}`,
                    display: "flex",
                    justifyContent: "space-between",
                    gap: "0.75rem",
                    flexWrap: "wrap",
                  }}
                >
                  {prevEpisode ? (
                    <Link
                      href={`/books/${prevEpisode.id}`}
                      style={{
                        padding: "0.6rem 1rem",
                        borderRadius: "10px",
                        border: `1px solid ${activeTheme.accent}`,
                        color: activeTheme.accent,
                        textDecoration: "none",
                        fontWeight: 700,
                        fontSize: "0.9rem",
                      }}
                    >
                      ← আগের পর্ব ({prevEpisode.episode_number ?? ""})
                    </Link>
                  ) : (
                    <span />
                  )}

                  {nextEpisode && (
                    <Link
                      href={`/books/${nextEpisode.id}`}
                      style={{
                        padding: "0.6rem 1rem",
                        borderRadius: "10px",
                        background: activeTheme.accent,
                        color: "#0f172a",
                        textDecoration: "none",
                        fontWeight: 700,
                        fontSize: "0.9rem",
                      }}
                    >
                      পরের পর্ব ({nextEpisode.episode_number ?? ""}) →
                    </Link>
                  )}
                </div>
              )}
            </article>

            {/* কমেন্ট ও রিপ্লাই সেকশন */}
            <section
              style={{
                marginTop: "1.5rem",
                background: activeTheme.card,
                border: `1px solid ${activeTheme.border}`,
                borderRadius: "16px",
                padding: "1.5rem",
              }}
            >
              <h2 style={{ margin: "0 0 1rem", fontSize: "1.2rem" }}>
                💬 মন্তব্য ({comments.length})
              </h2>

              <form onSubmit={handleAddComment} style={{ display: "grid", gap: "0.65rem", marginBottom: "1.25rem" }}>
                <textarea
                  rows={3}
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="আপনার মন্তব্য লিখুন..."
                  style={{
                    padding: "0.75rem",
                    borderRadius: "10px",
                    border: `1px solid ${activeTheme.border}`,
                    background: activeTheme.inputBg,
                    color: activeTheme.text,
                    resize: "vertical",
                  }}
                />
                <button
                  type="submit"
                  disabled={commentSubmitting}
                  style={{
                    justifySelf: "start",
                    padding: "0.55rem 1.15rem",
                    borderRadius: "8px",
                    border: "none",
                    background: activeTheme.accent,
                    color: "#0f172a",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {commentSubmitting ? "পাঠানো হচ্ছে..." : "মন্তব্য করুন"}
                </button>
              </form>

              {rootComments.length === 0 ? (
                <p style={{ color: activeTheme.muted, margin: 0 }}>এখনো কোনো মন্তব্য নেই।</p>
              ) : (
                <div style={{ display: "grid", gap: "0.85rem" }}>
                  {rootComments.map((item) => {
                    const isOwner = userId === item.user_id;
                    const replies = repliesByParent[item.id] || [];

                    return (
                      <div
                        key={item.id}
                        style={{
                          padding: "0.9rem 1rem",
                          borderRadius: "12px",
                          background: activeTheme.inputBg,
                          border: `1px solid ${activeTheme.border}`,
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: "0.9rem", color: activeTheme.accent }}>
                          <Link
                            href={`/author/${item.user_id}`}
                            style={{ color: activeTheme.accent, textDecoration: "none" }}
                          >
                            {item.author_name || "পাঠক"}
                          </Link>
                        </div>

                        {editingId === item.id ? (
                          <div style={{ marginTop: "0.5rem", display: "grid", gap: "0.5rem" }}>
                            <textarea
                              rows={2}
                              value={editText}
                              onChange={(e) => setEditText(e.target.value)}
                              style={{
                                padding: "0.55rem",
                                borderRadius: "8px",
                                border: `1px solid ${activeTheme.border}`,
                                background: activeTheme.card,
                                color: activeTheme.text,
                              }}
                            />
                            <div style={{ display: "flex", gap: "0.5rem" }}>
                              <button
                                type="button"
                                onClick={() => handleSaveEdit(item.id)}
                                style={{
                                  padding: "0.35rem 0.75rem",
                                  borderRadius: "6px",
                                  border: "none",
                                  background: activeTheme.accent,
                                  color: "#0f172a",
                                  fontWeight: 700,
                                  cursor: "pointer",
                                }}
                              >
                                সেভ
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingId(null)}
                                style={{
                                  padding: "0.35rem 0.75rem",
                                  borderRadius: "6px",
                                  border: `1px solid ${activeTheme.border}`,
                                  background: activeTheme.card,
                                  color: activeTheme.text,
                                  cursor: "pointer",
                                }}
                              >
                                বাতিল
                              </button>
                            </div>
                          </div>
                        ) : (
                          <p style={{ margin: "0.4rem 0 0.6rem", lineHeight: 1.6 }}>{item.content}</p>
                        )}

                        <div style={{ display: "flex", gap: "0.85rem", fontSize: "0.82rem" }}>
                          <button
                            type="button"
                            onClick={() => {
                              setReplyToId(replyToId === item.id ? null : item.id);
                              setReplyText("");
                            }}
                            style={{
                              background: "none",
                              border: "none",
                              padding: 0,
                              color: activeTheme.accent,
                              cursor: "pointer",
                            }}
                          >
                            ↩ রিপ্লাই
                          </button>
                          {isOwner && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingId(item.id);
                                  setEditText(item.content);
                                }}
                                style={{
                                  background: "none",
                                  border: "none",
                                  padding: 0,
                                  color: activeTheme.muted,
                                  cursor: "pointer",
                                }}
                              >
                                ✏️ এডিট
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteComment(item.id)}
                                style={{
                                  background: "none",
                                  border: "none",
                                  padding: 0,
                                  color: "#ef4444",
                                  cursor: "pointer",
                                }}
                              >
                                🗑️ ডিলিট
                              </button>
                            </>
                          )}
                        </div>

                        {replyToId === item.id && (
                          <div style={{ marginTop: "0.65rem", display: "grid", gap: "0.45rem" }}>
                            <input
                              type="text"
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              placeholder="রিপ্লাই লিখুন..."
                              style={{
                                padding: "0.5rem 0.7rem",
                                borderRadius: "8px",
                                border: `1px solid ${activeTheme.border}`,
                                background: activeTheme.card,
                                color: activeTheme.text,
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => handleAddReply(item.id)}
                              disabled={commentSubmitting}
                              style={{
                                justifySelf: "start",
                                padding: "0.35rem 0.85rem",
                                borderRadius: "6px",
                                border: "none",
                                background: activeTheme.accent,
                                color: "#0f172a",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              রিপ্লাই দিন
                            </button>
                          </div>
                        )}

                        {replies.length > 0 && (
                          <div
                            style={{
                              marginTop: "0.75rem",
                              paddingLeft: "0.9rem",
                              borderLeft: `2px solid ${activeTheme.border}`,
                              display: "grid",
                              gap: "0.55rem",
                            }}
                          >
                            {replies.map((rep) => {
                              const isReplyOwner = userId === rep.user_id;
                              return (
                                <div key={rep.id}>
                                  <div style={{ fontWeight: 600, fontSize: "0.84rem", color: activeTheme.accent }}>
                                    <Link
                                      href={`/author/${rep.user_id}`}
                                      style={{ color: activeTheme.accent, textDecoration: "none" }}
                                    >
                                      {rep.author_name || "পাঠক"}
                                    </Link>
                                  </div>
                                  <div style={{ fontSize: "0.92rem", margin: "0.2rem 0" }}>{rep.content}</div>
                                  {isReplyOwner && (
                                    <div style={{ display: "flex", gap: "0.7rem", fontSize: "0.78rem" }}>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingId(rep.id);
                                          setEditText(rep.content);
                                        }}
                                        style={{
                                          background: "none",
                                          border: "none",
                                          padding: 0,
                                          color: activeTheme.muted,
                                          cursor: "pointer",
                                        }}
                                      >
                                        ✏️ এডিট
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteComment(rep.id)}
                                        style={{
                                          background: "none",
                                          border: "none",
                                          padding: 0,
                                          color: "#ef4444",
                                          cursor: "pointer",
                                        }}
                                      >
                                        🗑️ ডিলিট
                                      </button>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
