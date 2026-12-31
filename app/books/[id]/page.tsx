
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface BookDetail {
  id: string;
  title: string;
  author_name: string | null;
  series_title?: string | null;
  chapter_number?: number | null;
  category?: string | null;
  tags?: string | null;
  content: string | null;
  cover_url: string | null;
  user_id: string | null;
  likes_count?: number | null;
  views_count?: number | null;
  created_at?: string;
}

interface CommentItem {
  id: string;
  author_name: string;
  content: string;
  user_id: string | null;
  created_at?: string;
}

type ReaderTheme = "dark" | "light" | "sepia";

const THEMES: Record<
  ReaderTheme,
  { bg: string; card: string; text: string; muted: string; border: string; accent: string }
> = {
  dark: {
    bg: "#0f172a",
    card: "#1e293b",
    text: "#f8fafc",
    muted: "#94a3b8",
    border: "#334155",
    accent: "#38bdf8",
  },
  light: {
    bg: "#f8fafc",
    card: "#ffffff",
    text: "#0f172a",
    muted: "#475569",
    border: "#cbd5e1",
    accent: "#0284c7",
  },
  sepia: {
    bg: "#f4ecd8",
    card: "#fbf6e9",
    text: "#3b2f2f",
    muted: "#6e5d4f",
    border: "#dccaa6",
    accent: "#9a5b13",
  },
};

export default function BookDetailPage() {
  const params = useParams();
  const router = useRouter();
  const bookId = String(params?.id || "");

  const [book, setBook] = useState<BookDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserName, setCurrentUserName] = useState<string>("");
  const [likesCount, setLikesCount] = useState<number>(0);
  const [liked, setLiked] = useState(false);
  const [bookmarked, setBookmarked] = useState(false);
  const [copied, setCopied] = useState(false);
  const [fontSize, setFontSize] = useState<number>(19);
  const [theme, setTheme] = useState<ReaderTheme>("dark");
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentText, setCommentText] = useState("");
  const [commentAuthor, setCommentAuthor] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState("");
  const [seriesBooks, setSeriesBooks] = useState<
    { id: string; title: string; chapter_number?: number | null }[]
  >([]);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [showReportBox, setShowReportBox] = useState(false);
  const [reportSent, setReportSent] = useState(false);
  const [repliesByComment, setRepliesByComment] = useState<
    Record<string, { id: string; author_name: string; content: string; user_id: string }[]>
  >({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [confirmDeleteBook, setConfirmDeleteBook] = useState(false);
  const [confirmDeleteCommentId, setConfirmDeleteCommentId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [speechStatus, setSpeechStatus] = useState<string | null>(null);
  const stopSpeechRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const activeTheme = THEMES[theme];

  useEffect(() => {
    function onScroll() {
      const el = document.documentElement;
      const total = el.scrollHeight - el.clientHeight;
      if (total <= 0) return setScrollProgress(0);
      setScrollProgress(Math.min(100, Math.max(0, (el.scrollTop / total) * 100)));
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    return () => {
      stopSpeechRef.current = true;
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  useEffect(() => {
    if (!bookId) return;
    const likedKey = `sahitto_liked_${bookId}`;
    if (typeof window !== "undefined" && window.localStorage.getItem(likedKey) === "1") {
      setLiked(true);
    }

    async function loadBook() {
      setLoading(true);
      setError(null);
      try {
        const { data: userData } = await supabase.auth.getUser();
        const user = userData.user;
        if (user) {
          setCurrentUserId(user.id);
          let resolvedName =
            user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            user.user_metadata?.username ||
            "";

          // profiles টেবিল থেকে ইউজারের আসল নাম আনা
          const { data: profileData } = await supabase
            .from("profiles")
            .select("full_name, username, display_name")
            .eq("id", user.id)
            .maybeSingle();

          if (profileData) {
            resolvedName =
              profileData.full_name ||
              profileData.display_name ||
              profileData.username ||
              resolvedName;
          }

          if (!resolvedName && user.email) {
            resolvedName = user.email.split("@")[0];
          }

          const finalName = String(resolvedName || "পাঠক").trim();
          setCurrentUserName(finalName);
          setCommentAuthor(finalName);

          await supabase
            .from("reading_history")
            .upsert(
              { user_id: user.id, book_id: bookId, read_at: new Date().toISOString() },
              { onConflict: "user_id,book_id" }
            );

          const { data: bm } = await supabase
            .from("bookmarks")
            .select("id")
            .eq("user_id", user.id)
            .eq("book_id", bookId)
            .maybeSingle();
          setBookmarked(Boolean(bm));
        }

        const { data: bookData, error: bookErr } = await supabase
          .from("books")
          .select("*")
          .eq("id", bookId)
          .single();
        if (bookErr) throw bookErr;

        const loadedBook = bookData as BookDetail;
        setBook(loadedBook);
        setLikesCount(loadedBook.likes_count || 0);

        await supabase.rpc("increment_book_views", { book_row_id: bookId });

        if (loadedBook.series_title) {
          const { data: seriesRows } = await supabase
            .from("books")
            .select("id, title, chapter_number")
            .eq("series_title", loadedBook.series_title)
            .order("chapter_number", { ascending: true });
          setSeriesBooks(seriesRows ?? []);
        }

        const { data: commentsData } = await supabase
          .from("comments")
          .select("id, author_name, content, user_id, created_at")
          .eq("book_id", bookId)
          .order("created_at", { ascending: true });

        const loadedComments = (commentsData as CommentItem[]) ?? [];
        setComments(loadedComments);

        if (loadedComments.length > 0) {
          const ids = loadedComments.map((c) => c.id);
          const { data: repliesData } = await supabase
            .from("comment_replies")
            .select("id, comment_id, author_name, content, user_id")
            .in("comment_id", ids)
            .order("created_at", { ascending: true });

          const grouped: Record<
            string,
            { id: string; author_name: string; content: string; user_id: string }[]
          > = {};
          for (const r of repliesData ?? []) {
            if (!grouped[r.comment_id]) grouped[r.comment_id] = [];
            grouped[r.comment_id].push(r);
          }
          setRepliesByComment(grouped);
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "লেখাটি লোড করতে সমস্যা হয়েছে।");
      } finally {
        setLoading(false);
      }
    }

    loadBook();
  }, [bookId]);

  async function handleLike() {
    if (!book || liked) return;
    setLiked(true);
    setLikesCount((c) => c + 1);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(`sahitto_liked_${book.id}`, "1");
    }
    const { data } = await supabase.rpc("increment_book_likes", { book_row_id: book.id });
    if (typeof data === "number") setLikesCount(data);
  }

  async function handleBookmark() {
    if (!book || !currentUserId) return;
    if (bookmarked) {
      await supabase
        .from("bookmarks")
        .delete()
        .eq("user_id", currentUserId)
        .eq("book_id", book.id);
      setBookmarked(false);
    } else {
      await supabase.from("bookmarks").insert({ user_id: currentUserId, book_id: book.id });
      setBookmarked(true);
    }
  }

  async function handleShare() {
    if (typeof window === "undefined") return;
    await navigator.clipboard?.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleDeleteBook() {
    if (!book || !currentUserId || book.user_id !== currentUserId) return;
    await supabase.from("books").delete().eq("id", book.id);
    router.push("/");
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!book || !commentText.trim()) return;
    setSubmittingComment(true);
    try {
      const name = (currentUserName || commentAuthor || "পাঠক").trim();
      const { data, error: insErr } = await supabase
        .from("comments")
        .insert({
          book_id: book.id,
          user_id: currentUserId,
          author_name: name,
          content: commentText.trim(),
        })
        .select("id, author_name, content, user_id, created_at")
        .single();
      if (insErr) throw insErr;
      if (data) setComments((prev) => [...prev, data as CommentItem]);
      setCommentText("");
    } finally {
      setSubmittingComment(false);
    }
  }

  async function handleSaveCommentEdit(id: string) {
    if (!editingCommentText.trim()) return;
    await supabase.from("comments").update({ content: editingCommentText.trim() }).eq("id", id);
    setComments((prev) =>
      prev.map((c) => (c.id === id ? { ...c, content: editingCommentText.trim() } : c))
    );
    setEditingCommentId(null);
  }

  async function handleDeleteComment(id: string) {
    await supabase.from("comments").delete().eq("id", id);
    setComments((prev) => prev.filter((c) => c.id !== id));
    setConfirmDeleteCommentId(null);
  }

  function pickBanglaVoice(): SpeechSynthesisVoice | null {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
    const voices = window.speechSynthesis.getVoices();
    return (
      voices.find((v) => v.lang.toLowerCase().startsWith("bn-bd")) ||
      voices.find((v) => v.lang.toLowerCase().startsWith("bn-in")) ||
      voices.find((v) => v.lang.toLowerCase().startsWith("bn")) ||
      null
    );
  }

  function stopAllSpeech() {
    stopSpeechRef.current = true;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setSpeechStatus(null);
  }

  function speakWithBrowserFallback(textToRead: string) {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setIsSpeaking(false);
      setSpeechStatus("এই ব্রাউজারে অডিও প্লেব্যাক বা বাংলা TTS সাপোর্ট করছে না।");
      return;
    }

    const chunks = (textToRead.match(/[^।.!?\n]{1,200}[।.!?\n]?/g) || [textToRead])
      .map((c) => c.trim())
      .filter(Boolean);

    const startChunks = () => {
      if (stopSpeechRef.current) return;
      const voice = pickBanglaVoice();
      if (!voice) {
        setIsSpeaking(false);
        setSpeechStatus("বাংলা ভয়েস পাওয়া যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।");
        return;
      }
      let idx = 0;
      setIsSpeaking(true);
      setSpeechStatus(`ব্রাউজার ভয়েস চলছে (${voice.lang})`);

      const speakNext = () => {
        if (stopSpeechRef.current || idx >= chunks.length) {
          setIsSpeaking(false);
          setSpeechStatus(null);
          return;
        }

        const utter = new SpeechSynthesisUtterance(chunks[idx++]);
        utter.lang = voice?.lang || "bn-BD";
        if (voice) utter.voice = voice;
        utter.rate = 0.95;
        utter.pitch = 1.0;

        utter.onend = () => {
          if (!stopSpeechRef.current) speakNext();
        };
        utter.onerror = () => {
          setIsSpeaking(false);
          setSpeechStatus(
            "বাংলা ভয়েস চালু করা যায়নি। Android Settings → Text-to-speech-এ Bangla (Bangladesh/India) ইনস্টল করুন।"
          );
        };

        window.speechSynthesis.speak(utter);
      };

      speakNext();
    };

    const existingVoices = window.speechSynthesis.getVoices();
    if (existingVoices.length > 0) {
      startChunks();
    } else {
      const onVoicesChanged = () => {
        window.speechSynthesis.removeEventListener("voiceschanged", onVoicesChanged);
        startChunks();
      };
      window.speechSynthesis.addEventListener("voiceschanged", onVoicesChanged);
      setTimeout(() => {
        window.speechSynthesis.removeEventListener("voiceschanged", onVoicesChanged);
        if (!stopSpeechRef.current && !window.speechSynthesis.speaking) {
          startChunks();
        }
      }, 600);
    }
  }

  async function handleToggleSpeech() {
    if (!book?.content) return;

    if (isSpeaking) {
      stopAllSpeech();
      return;
    }

    stopAllSpeech();
    stopSpeechRef.current = false;
    setIsSpeaking(true);
    setSpeechStatus("অডিও লোড হচ্ছে...");

    const fullText = `${book.title}। ${book.content}`;
    const sampleText = fullText.slice(0, 380);

    try {
      const audioUrl = `/api/tts?text=${encodeURIComponent(sampleText)}&t=${Date.now()}`;
      const audio = new Audio();
      audio.preload = "auto";
      audio.src = audioUrl;
      audioRef.current = audio;

      audio.onloadedmetadata = () => {
        if (!stopSpeechRef.current) {
          setSpeechStatus("রিয়েল বাংলা অডিও চলছে...");
        }
      };

      audio.onended = () => {
        audioRef.current = null;
        setIsSpeaking(false);
        setSpeechStatus(null);
      };

      audio.onerror = () => {
        audioRef.current = null;
        setSpeechStatus("MP3 প্লে হয়নি — ব্রাউজার ভয়েস চেষ্টা হচ্ছে");
        speakWithBrowserFallback(fullText);
      };

      await audio.play();
    } catch (playErr) {
      audioRef.current = null;
      const msg = playErr instanceof Error ? playErr.message : "Autoplay/Audio blocked";
      setSpeechStatus(`অডিও প্লে ব্লকড (${msg}) — ব্রাউজার ভয়েস চেষ্টা হচ্ছে`);
      if (!stopSpeechRef.current) {
        speakWithBrowserFallback(fullText);
      }
    }
  }

  function handleDownloadTxt() {
    if (!book) return;
    const text = `${book.title}\nলেখক: ${book.author_name || "অজানা লেখক"}\n\n${book.content || ""}`;
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${book.title || "story"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!book || !currentUserId || !reportReason.trim()) return;
    await supabase.from("reports").insert({
      reporter_id: currentUserId,
      target_type: "book",
      target_id: book.id,
      reason: reportReason.trim(),
    });
    setReportReason("");
    setShowReportBox(false);
    setReportSent(true);
    setTimeout(() => setReportSent(false), 3000);
  }

  async function handleAddReply(commentId: string) {
    const text = (replyDrafts[commentId] || "").trim();
    if (!text || !currentUserId || !currentUserName) return;
    const { data } = await supabase
      .from("comment_replies")
      .insert({
        comment_id: commentId,
        user_id: currentUserId,
        author_name: currentUserName,
        content: text,
      })
      .select("id, comment_id, author_name, content, user_id")
      .single();
    if (data) {
      setRepliesByComment((prev) => ({
        ...prev,
        [commentId]: [...(prev[commentId] || []), data],
      }));
      setReplyDrafts((prev) => ({ ...prev, [commentId]: "" }));
    }
  }

  const wordCount = book?.content ? book.content.trim().split(/\s+/).filter(Boolean).length : 0;
  const readingMinutes = Math.max(1, Math.ceil(wordCount / 180));

  return (
    <main
      style={{
        minHeight: "100vh",
        background: activeTheme.bg,
        color: activeTheme.text,
        paddingBottom: "3rem",
      }}
    >
      <div
        style={{
          position: "sticky",
          top: 0,
          zIndex: 20,
          background: activeTheme.card,
          borderBottom: `1px solid ${activeTheme.border}`,
          padding: "0.75rem 1.25rem",
        }}
      >
        <div
          style={{
            maxWidth: "780px",
            margin: "0 auto",
            display: "flex",
            flexWrap: "wrap",
            gap: "0.6rem",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <Link
            href="/"
            style={{
              color: activeTheme.accent,
              textDecoration: "none",
              fontSize: "0.9rem",
              fontWeight: 600,
            }}
          >
            ← হোম
          </Link>

          <div style={{ display: "flex", gap: "0.4rem", alignItems: "center" }}>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(15, s - 2))}
              style={{
                padding: "0.3rem 0.6rem",
                borderRadius: "6px",
                border: `1px solid ${activeTheme.border}`,
                background: "transparent",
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
                padding: "0.3rem 0.6rem",
                borderRadius: "6px",
                border: `1px solid ${activeTheme.border}`,
                background: "transparent",
                color: activeTheme.text,
                cursor: "pointer",
              }}
            >
              A+
            </button>
            {(["dark", "light", "sepia"] as ReaderTheme[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTheme(t)}
                style={{
                  padding: "0.3rem 0.6rem",
                  borderRadius: "6px",
                  border: `1px solid ${theme === t ? activeTheme.accent : activeTheme.border}`,
                  background: theme === t ? activeTheme.accent : "transparent",
                  color: theme === t ? "#0f172a" : activeTheme.text,
                  cursor: "pointer",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                }}
              >
                {t === "dark" ? "ডার্ক" : t === "light" ? "লাইট" : "সেপিয়া"}
              </button>
            ))}
          </div>
        </div>

        <div
          style={{
            position: "absolute",
            left: 0,
            bottom: 0,
            height: "3px",
            width: `${scrollProgress}%`,
            background: activeTheme.accent,
            transition: "width 0.1s linear",
          }}
        />
      </div>

      <div style={{ maxWidth: "780px", margin: "1.5rem auto 0", padding: "0 1.25rem" }}>
        {loading ? (
          <p style={{ color: activeTheme.muted }}>লেখাটি লোড হচ্ছে...</p>
        ) : error || !book ? (
          <p style={{ color: "#fca5a5" }}>{error || "লেখাটি পাওয়া যায়নি।"}</p>
        ) : (
          <>
            <article
              style={{
                background: activeTheme.card,
                border: `1px solid ${activeTheme.border}`,
                borderRadius: "14px",
                overflow: "hidden",
              }}
            >
              {book.cover_url && (
                <img
                  src={book.cover_url}
                  alt={book.title}
                  style={{ width: "100%", maxHeight: "360px", objectFit: "cover", display: "block" }}
                />
              )}

              <div style={{ padding: "1.5rem" }}>
                <h1 style={{ margin: "0 0 0.5rem", fontSize: "1.85rem", lineHeight: 1.3 }}>
                  {book.title}
                </h1>
                <p style={{ margin: "0 0 0.85rem", color: activeTheme.accent, fontSize: "0.95rem" }}>
                  লেখক:{" "}
                  {book.user_id ? (
                    <Link
                      href={`/authors/${book.user_id}`}
                      style={{ color: activeTheme.accent, textDecoration: "underline" }}
                    >
                      {book.author_name || "অজানা লেখক"}
                    </Link>
                  ) : (
                    book.author_name || "অজানা লেখক"
                  )}
                  {book.category ? ` • ${book.category}` : ""}
                  {` • 👁️ ${book.views_count || 0} • ~${readingMinutes} মিনিট`}
                </p>

                {book.tags && (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginBottom: "1rem" }}>
                    {book.tags
                      .split(",")
                      .map((t) => t.trim())
                      .filter(Boolean)
                      .map((tag) => (
                        <span
                          key={tag}
                          style={{
                            padding: "0.2rem 0.6rem",
                            borderRadius: "999px",
                            border: `1px solid ${activeTheme.border}`,
                            fontSize: "0.78rem",
                            color: activeTheme.muted,
                          }}
                        >
                          #{tag}
                        </span>
                      ))}
                  </div>
                )}

                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginBottom: "1.25rem" }}>
                  <button
                    type="button"
                    onClick={handleLike}
                    style={{
                      padding: "0.45rem 0.9rem",
                      borderRadius: "8px",
                      border: "none",
                      background: liked ? "#ef4444" : activeTheme.accent,
                      color: liked ? "#ffffff" : "#0f172a",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    ❤️ {likesCount}
                  </button>

                  {currentUserId && (
                    <button
                      type="button"
                      onClick={handleBookmark}
                      style={{
                        padding: "0.45rem 0.9rem",
                        borderRadius: "8px",
                        border: `1px solid ${activeTheme.border}`,
                        background: "transparent",
                        color: activeTheme.text,
                        cursor: "pointer",
                      }}
                    >
                      {bookmarked ? "🔖 সংরক্ষিত" : "📑 বুকমার্ক"}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleShare}
                    style={{
                      padding: "0.45rem 0.9rem",
                      borderRadius: "8px",
                      border: `1px solid ${activeTheme.border}`,
                      background: "transparent",
                      color: activeTheme.text,
                      cursor: "pointer",
                    }}
                  >
                    {copied ? "✓ কপি হয়েছে" : "🔗 শেয়ার"}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleSpeech}
                    style={{
                      padding: "0.45rem 0.85rem",
                      borderRadius: "8px",
                      border: `1px solid ${activeTheme.border}`,
                      background: "transparent",
                      color: activeTheme.text,
                      cursor: "pointer",
                      fontSize: "0.85rem",
                      fontWeight: 600,
                    }}
                  >
                    {isSpeaking ? "⏹️ থামুন" : "🔊 শুনুন"}
                  </button>

                  {speechStatus && (
                    <span style={{ fontSize: "0.8rem", color: activeTheme.muted, alignSelf: "center" }}>
                      {speechStatus}
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={handleDownloadTxt}
                    style={{
                      padding: "0.45rem 0.85rem",
                      borderRadius: "8px",
                      border: `1px solid ${activeTheme.border}`,
                      background: "transparent",
                      color: activeTheme.text,
                      cursor: "pointer",
                      fontSize: "0.85rem",
                      fontWeight: 600,
                    }}
                  >
                    ⬇️ .txt
                  </button>

                  {currentUserId && (
                    <button
                      type="button"
                      onClick={() => setShowReportBox((v) => !v)}
                      style={{
                        padding: "0.45rem 0.85rem",
                        borderRadius: "8px",
                        border: "1px solid #f59e0b",
                        background: "transparent",
                        color: "#f59e0b",
                        cursor: "pointer",
                        fontSize: "0.85rem",
                        fontWeight: 600,
                      }}
                    >
                      🚩 রিপোর্ট
                    </button>
                  )}

                  {currentUserId && book.user_id === currentUserId && (
                    confirmDeleteBook ? (
                      <div style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", padding: "0.25rem 0.5rem", borderRadius: "8px", border: "1px solid #ef4444", background: "rgba(239,68,68,0.12)" }}>
                        <span style={{ fontSize: "0.82rem", color: "#fca5a5" }}>নিশ্চিত ডিলিট করবেন?</span>
                        <button
                          type="button"
                          onClick={handleDeleteBook}
                          style={{
                            padding: "0.3rem 0.65rem",
                            borderRadius: "6px",
                            border: "none",
                            background: "#ef4444",
                            color: "#ffffff",
                            fontWeight: 700,
                            cursor: "pointer",
                            fontSize: "0.8rem",
                          }}
                        >
                          হ্যাঁ, ডিলিট
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteBook(false)}
                          style={{
                            padding: "0.3rem 0.65rem",
                            borderRadius: "6px",
                            border: `1px solid ${activeTheme.border}`,
                            background: "transparent",
                            color: activeTheme.text,
                            cursor: "pointer",
                            fontSize: "0.8rem",
                          }}
                        >
                          না
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteBook(true)}
                        style={{
                          padding: "0.45rem 0.85rem",
                          borderRadius: "8px",
                          border: "1px solid #ef4444",
                          background: "transparent",
                          color: "#fca5a5",
                          cursor: "pointer",
                          fontSize: "0.85rem",
                        }}
                      >
                        🗑️ ডিলিট
                      </button>
                    )
                  )}
                </div>

                {showReportBox && (
                  <form
                    onSubmit={handleSubmitReport}
                    style={{
                      marginBottom: "1rem",
                      padding: "0.85rem",
                      borderRadius: "8px",
                      background: activeTheme.bg,
                      border: `1px solid ${activeTheme.border}`,
                      display: "grid",
                      gap: "0.5rem",
                    }}
                  >
                    <input
                      type="text"
                      required
                      value={reportReason}
                      onChange={(e) => setReportReason(e.target.value)}
                      placeholder="রিপোর্টের কারণ লিখুন..."
                      style={{
                        padding: "0.55rem 0.75rem",
                        borderRadius: "6px",
                        border: `1px solid ${activeTheme.border}`,
                        background: activeTheme.card,
                        color: activeTheme.text,
                      }}
                    />
                    <button
                      type="submit"
                      style={{
                        justifySelf: "start",
                        padding: "0.4rem 0.9rem",
                        borderRadius: "6px",
                        border: "none",
                        background: "#f59e0b",
                        color: "#0f172a",
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      রিপোর্ট পাঠান
                    </button>
                  </form>
                )}

                {reportSent && (
                  <p style={{ color: "#22c55e", fontSize: "0.88rem", marginTop: 0 }}>
                    রিপোর্টটি মডারেশনের জন্য পাঠানো হয়েছে।
                  </p>
                )}

                <div
                  style={{
                    fontSize: `${fontSize}px`,
                    lineHeight: 1.85,
                    whiteSpace: "pre-wrap",
                  }}
                >
                  {book.content}
                </div>

                {seriesBooks.length > 1 && (
                  <div
                    style={{
                      marginTop: "1.75rem",
                      paddingTop: "1rem",
                      borderTop: `1px solid ${activeTheme.border}`,
                    }}
                  >
                    <h2 style={{ margin: "0 0 0.65rem", fontSize: "1.05rem" }}>
                      সিরিজ: {book.series_title}
                    </h2>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                      {seriesBooks.map((sb) => (
                        <Link
                          key={sb.id}
                          href={`/books/${sb.id}`}
                          style={{
                            padding: "0.35rem 0.75rem",
                            borderRadius: "8px",
                            border: `1px solid ${
                              sb.id === book.id ? activeTheme.accent : activeTheme.border
                            }`,
                            background: sb.id === book.id ? activeTheme.accent : "transparent",
                            color: sb.id === book.id ? "#0f172a" : activeTheme.text,
                            textDecoration: "none",
                            fontSize: "0.85rem",
                            fontWeight: 600,
                          }}
                        >
                          পর্ব {sb.chapter_number || 1}: {sb.title}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </article>

            <section
              style={{
                marginTop: "1.5rem",
                background: activeTheme.card,
                border: `1px solid ${activeTheme.border}`,
                borderRadius: "14px",
                padding: "1.5rem",
              }}
            >
              <h2 style={{ margin: "0 0 1rem", fontSize: "1.2rem" }}>
                মন্তব্যসমূহ ({comments.length})
              </h2>

              <form onSubmit={handleAddComment} style={{ display: "grid", gap: "0.65rem", marginBottom: "1.25rem" }}>
                {!currentUserId && (
                  <input
                    type="text"
                    value={commentAuthor}
                    onChange={(e) => setCommentAuthor(e.target.value)}
                    placeholder="আপনার নাম (ঐচ্ছিক)"
                    style={{
                      padding: "0.55rem 0.75rem",
                      borderRadius: "8px",
                      border: `1px solid ${activeTheme.border}`,
                      background: activeTheme.bg,
                      color: activeTheme.text,
                    }}
                  />
                )}
                <textarea
                  rows={3}
                  required
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="এই লেখা সম্পর্কে আপনার মতামত লিখুন..."
                  style={{
                    padding: "0.65rem 0.8rem",
                    borderRadius: "8px",
                    border: `1px solid ${activeTheme.border}`,
                    background: activeTheme.bg,
                    color: activeTheme.text,
                  }}
                />
                <button
                  type="submit"
                  disabled={submittingComment}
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
                  {submittingComment ? "পাঠানো হচ্ছে..." : "মন্তব্য করুন"}
                </button>
              </form>

              {comments.length === 0 ? (
                <p style={{ color: activeTheme.muted, margin: 0 }}>এখনো কোনো মন্তব্য নেই।</p>
              ) : (
                <div style={{ display: "grid", gap: "0.85rem" }}>
                  {comments.map((c) => {
                    const isOwner = Boolean(
                      currentUserId &&
                        (c.user_id === currentUserId ||
                          (!c.user_id &&
                            currentUserName &&
                            c.author_name === currentUserName))
                    );
                    return (
                      <div
                        key={c.id}
                        style={{
                          padding: "0.9rem 1rem",
                          borderRadius: "10px",
                          background: activeTheme.bg,
                          border: `1px solid ${activeTheme.border}`,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            marginBottom: "0.35rem",
                          }}
                        >
                          <strong style={{ color: activeTheme.accent }}>{c.author_name}</strong>
                          {isOwner && (
                            <div style={{ display: "flex", gap: "0.45rem" }}>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCommentId(c.id);
                                  setEditingCommentText(c.content);
                                }}
                                style={{
                                  background: "transparent",
                                  border: "none",
                                  color: activeTheme.muted,
                                  cursor: "pointer",
                                  fontSize: "0.8rem",
                                }}
                              >
                                এডিট
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteCommentId(c.id)}
                                style={{
                                  background: "transparent",
                                  border: "none",
                                  color: "#fca5a5",
                                  cursor: "pointer",
                                  fontSize: "0.8rem",
                                }}
                              >
                                ডিলিট
                              </button>
                            </div>
                          )}
                        </div>

                        {confirmDeleteCommentId === c.id && (
                          <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", marginBottom: "0.5rem", fontSize: "0.8rem" }}>
                            <span style={{ color: "#fca5a5" }}>মন্তব্যটি ডিলিট করবেন?</span>
                            <button
                              type="button"
                              onClick={() => handleDeleteComment(c.id)}
                              style={{ padding: "0.2rem 0.55rem", borderRadius: "5px", border: "none", background: "#ef4444", color: "#fff", cursor: "pointer" }}
                            >
                              হ্যাঁ
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteCommentId(null)}
                              style={{ padding: "0.2rem 0.55rem", borderRadius: "5px", border: `1px solid ${activeTheme.border}`, background: "transparent", color: activeTheme.text, cursor: "pointer" }}
                            >
                              না
                            </button>
                          </div>
                        )}

                        {editingCommentId === c.id ? (
                          <div style={{ display: "flex", gap: "0.5rem" }}>
                            <input
                              type="text"
                              value={editingCommentText}
                              onChange={(e) => setEditingCommentText(e.target.value)}
                              style={{
                                flex: 1,
                                padding: "0.4rem 0.65rem",
                                borderRadius: "6px",
                                border: `1px solid ${activeTheme.border}`,
                                background: activeTheme.card,
                                color: activeTheme.text,
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveCommentEdit(c.id)}
                              style={{
                                padding: "0.4rem 0.75rem",
                                borderRadius: "6px",
                                border: "none",
                                background: "#22c55e",
                                color: "#052e16",
                                fontWeight: 700,
                                cursor: "pointer",
                              }}
                            >
                              সেভ
                            </button>
                          </div>
                        ) : (
                          <p
                            style={{
                              margin: 0,
                              color: activeTheme.text,
                              fontSize: "0.95rem",
                              lineHeight: 1.6,
                              whiteSpace: "pre-wrap",
                            }}
                          >
                            {c.content}
                          </p>
                        )}

                        {(repliesByComment[c.id] || []).length > 0 && (
                          <div
                            style={{
                              marginTop: "0.65rem",
                              paddingLeft: "0.85rem",
                              borderLeft: `2px solid ${activeTheme.border}`,
                              display: "grid",
                              gap: "0.4rem",
                            }}
                          >
                            {(repliesByComment[c.id] || []).map((r) => (
                              <div key={r.id} style={{ fontSize: "0.86rem" }}>
                                <strong style={{ color: activeTheme.accent }}>{r.author_name}: </strong>
                                <span>{r.content}</span>
                              </div>
                            ))}
                          </div>
                        )}

                        {currentUserId && (
                          <div style={{ display: "flex", gap: "0.45rem", marginTop: "0.6rem" }}>
                            <input
                              type="text"
                              value={replyDrafts[c.id] || ""}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))
                              }
                              placeholder="রিপ্লাই লিখুন..."
                              style={{
                                flex: 1,
                                padding: "0.35rem 0.65rem",
                                borderRadius: "6px",
                                border: `1px solid ${activeTheme.border}`,
                                background: activeTheme.card,
                                color: activeTheme.text,
                                fontSize: "0.84rem",
                              }}
                            />
                            <button
                              type="button"
                              onClick={() => handleAddReply(c.id)}
                              style={{
                                padding: "0.35rem 0.75rem",
                                borderRadius: "6px",
                                border: "none",
                                background: activeTheme.accent,
                                color: "#0f172a",
                                fontWeight: 700,
                                cursor: "pointer",
                                fontSize: "0.82rem",
                              }}
                            >
                              রিপ্লাই
                            </button>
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
