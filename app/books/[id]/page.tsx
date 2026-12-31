
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface Book {
  id: string;
  title: string;
  author_name: string | null;
  category?: string | null;
  content: string | null;
  cover_url: string | null;
  likes_count?: number | null;
  views_count?: number | null;
  series_title?: string | null;
  chapter_number?: number | null;
  user_id?: string | null;
  created_at?: string;
}

interface CommentItem {
  id: string;
  book_id: string;
  author_name: string;
  content: string;
  user_id: string | null;
  created_at: string;
}

const CATEGORIES = ["গল্প", "উপন্যাস", "কবিতা", "প্রবন্ধ", "হরর", "থ্রিলার", "অন্যান্য"];

type ReaderTheme = "dark" | "light" | "sepia";

const THEMES: Record<
  ReaderTheme,
  {
    bg: string;
    card: string;
    text: string;
    title: string;
    accent: string;
    border: string;
    muted: string;
  }
> = {
  dark: {
    bg: "#0f172a",
    card: "#1e293b",
    text: "#e2e8f0",
    title: "#f8fafc",
    accent: "#38bdf8",
    border: "#334155",
    muted: "#94a3b8",
  },
  light: {
    bg: "#f1f5f9",
    card: "#ffffff",
    text: "#1e293b",
    title: "#0f172a",
    accent: "#0284c7",
    border: "#cbd5e1",
    muted: "#64748b",
  },
  sepia: {
    bg: "#f4ecd8",
    card: "#fbf5e6",
    text: "#433422",
    title: "#2b2114",
    accent: "#b45309",
    border: "#d6c5a3",
    muted: "#7c684e",
  },
};

export default function BookDetailPage() {
  const params = useParams();
  const router = useRouter();
  const bookId = String(params?.id || "");

  const [book, setBook] = useState<Book | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [currentUserName, setCurrentUserName] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shared, setShared] = useState(false);
  const [liking, setLiking] = useState(false);
  const [hasLiked, setHasLiked] = useState(false);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [bookmarkLoading, setBookmarkLoading] = useState(false);
  const [seriesBooks, setSeriesBooks] = useState<
    { id: string; title: string; chapter_number?: number | null }[]
  >([]);
  const [error, setError] = useState<string | null>(null);

  // কমেন্ট স্টেট
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [commentText, setCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);
  const [commentError, setCommentError] = useState<string | null>(null);

  // কমেন্ট এডিট স্টেট
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingCommentText, setEditingCommentText] = useState("");
  const [savingComment, setSavingComment] = useState(false);

  // এডিট মোড স্টেট
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editAuthor, setEditAuthor] = useState("");
  const [editCategory, setEditCategory] = useState("গল্প");
  const [editContent, setEditContent] = useState("");
  const [saving, setSaving] = useState(false);

  // রিডার মোড স্টেট
  const [fontSize, setFontSize] = useState<number>(18);
  const [theme, setTheme] = useState<ReaderTheme>("dark");

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const user = data.user;
      setCurrentUserId(user?.id ?? null);
      if (user) {
        const metaName =
          user.user_metadata?.full_name ||
          user.user_metadata?.name ||
          user.user_metadata?.username;
        const emailPrefix = user.email ? user.email.split("@")[0] : "পাঠক";
        setCurrentUserName(String(metaName || emailPrefix));
      } else {
        setCurrentUserName(null);
      }
    });
  }, []);

  useEffect(() => {
    if (!bookId) return;
    try {
      const liked = localStorage.getItem(`liked_book_${bookId}`);
      if (liked === "true") setHasLiked(true);
    } catch {
      // localStorage অ্যাক্সেস না থাকলে ইগনোর করবে
    }
  }, [bookId]);

  useEffect(() => {
    async function loadBookAndComments() {
      if (!bookId) return;
      setLoading(true);
      setError(null);
      try {
        const { data, error: fetchError } = await supabase
          .from("books")
          .select(
            "id, title, author_name, category, content, cover_url, likes_count, views_count, series_title, chapter_number, user_id, created_at"
          )
          .eq("id", bookId)
          .single();

        if (fetchError) throw fetchError;
        const loadedBook = data as Book;
        setBook(loadedBook);

        // একই সিরিজের অন্যান্য পর্ব লোড করা
        if (loadedBook.series_title) {
          const { data: relatedSeries } = await supabase
            .from("books")
            .select("id, title, chapter_number")
            .eq("series_title", loadedBook.series_title)
            .order("chapter_number", { ascending: true });
          setSeriesBooks(
            (relatedSeries as { id: string; title: string; chapter_number?: number | null }[]) ?? []
          );
        } else {
          setSeriesBooks([]);
        }

        // ভিউ কাউন্টার ১ বাড়ানো (RPC)
        supabase
          .rpc("increment_book_views", { book_row_id: bookId })
          .then(({ data: newViews }) => {
            if (typeof newViews === "number") {
              setBook((prev) => (prev ? { ...prev, views_count: newViews } : prev));
            }
          });

        // বুকমার্ক করা আছে কিনা যাচাই করা
        const { data: userData } = await supabase.auth.getUser();
        if (userData.user) {
          const { data: bm } = await supabase
            .from("bookmarks")
            .select("id")
            .eq("user_id", userData.user.id)
            .eq("book_id", bookId)
            .maybeSingle();
          setIsBookmarked(Boolean(bm));
        }

        const { data: commentsData } = await supabase
          .from("comments")
          .select("id, book_id, author_name, content, user_id, created_at")
          .eq("book_id", bookId)
          .order("created_at", { ascending: false });

        setComments((commentsData as CommentItem[]) ?? []);
      } catch (err: unknown) {
        const message =
          err && typeof err === "object" && "message" in err
            ? String((err as { message: unknown }).message)
            : "গল্পটি লোড করতে সমস্যা হয়েছে।";
        setError(message);
      } finally {
        setLoading(false);
      }
    }

    loadBookAndComments();
  }, [bookId]);

  async function handleCopy() {
    if (!book) return;
    const textToCopy = `${book.title}\nলেখক: ${book.author_name || "অজানা লেখক"}\n\n${book.content || ""}`;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("লেখা কপি করতে সমস্যা হয়েছে।");
    }
  }

  async function handleShare() {
    if (!book) return;
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) {
        await navigator.share({
          title: book.title,
          text: `${book.title} — ${book.author_name || "সাহিত্য জগৎ"}`,
          url: shareUrl,
        });
      } else if (shareUrl) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setShared(true);
      setTimeout(() => setShared(false), 2000);
    } catch {
      // ইউজার শেয়ার ক্যান্সেল করলে ইগনোর করবে
    }
  }

  async function handleToggleBookmark() {
    if (!book || bookmarkLoading) return;
    if (!currentUserId) {
      setError("বুকমার্ক সেভ করতে অনুগ্রহ করে লগইন করুন।");
      return;
    }
    setBookmarkLoading(true);
    try {
      if (isBookmarked) {
        const { error: delError } = await supabase
          .from("bookmarks")
          .delete()
          .eq("user_id", currentUserId)
          .eq("book_id", book.id);
        if (delError) throw delError;
        setIsBookmarked(false);
      } else {
        const { error: insError } = await supabase
          .from("bookmarks")
          .insert({ user_id: currentUserId, book_id: book.id });
        if (insError) throw insError;
        setIsBookmarked(true);
      }
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "বুকমার্ক আপডেট করতে সমস্যা হয়েছে।";
      setError(message);
    } finally {
      setBookmarkLoading(false);
    }
  }

  async function handleLike() {
    if (!book || liking || hasLiked) return;
    setLiking(true);
    try {
      const { data: newCount, error: rpcError } = await supabase.rpc(
        "increment_book_likes",
        { book_row_id: book.id }
      );
      if (rpcError) throw rpcError;
      setBook((prev) =>
        prev
          ? { ...prev, likes_count: Number(newCount ?? (prev.likes_count || 0) + 1) }
          : prev
      );
      setHasLiked(true);
      try {
        localStorage.setItem(`liked_book_${book.id}`, "true");
      } catch {
        // ignore
      }
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "লাইক দিতে সমস্যা হয়েছে।";
      setError(message);
    } finally {
      setLiking(false);
    }
  }

  async function handleAddComment(e: React.FormEvent) {
    e.preventDefault();
    if (!book || !currentUserId || !currentUserName) return;
    const trimmedText = commentText.trim();
    if (!trimmedText) return;

    setSubmittingComment(true);
    setCommentError(null);
    try {
      const { data, error: insertError } = await supabase
        .from("comments")
        .insert({
          book_id: book.id,
          author_name: currentUserName,
          content: trimmedText,
          user_id: currentUserId,
        })
        .select("id, book_id, author_name, content, user_id, created_at")
        .single();

      if (insertError) throw insertError;
      setComments((prev) => [data as CommentItem, ...prev]);
      setCommentText("");
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "কমেন্ট পোস্ট করতে সমস্যা হয়েছে।";
      setCommentError(message);
    } finally {
      setSubmittingComment(false);
    }
  }

  function startEditingComment(comment: CommentItem) {
    setEditingCommentId(comment.id);
    setEditingCommentText(comment.content);
    setCommentError(null);
  }

  async function handleSaveCommentEdit(commentId: string) {
    const trimmed = editingCommentText.trim();
    if (!trimmed) return;
    setSavingComment(true);
    setCommentError(null);
    try {
      const { data, error: updateError } = await supabase
        .from("comments")
        .update({ content: trimmed })
        .eq("id", commentId)
        .select("id, book_id, author_name, content, user_id, created_at")
        .single();

      if (updateError) throw updateError;
      setComments((prev) =>
        prev.map((c) => (c.id === commentId ? (data as CommentItem) : c))
      );
      setEditingCommentId(null);
      setEditingCommentText("");
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "কমেন্ট আপডেট করতে সমস্যা হয়েছে।";
      setCommentError(message);
    } finally {
      setSavingComment(false);
    }
  }

  async function handleDeleteComment(commentId: string) {
    try {
      const { error: deleteError } = await supabase
        .from("comments")
        .delete()
        .eq("id", commentId);
      if (deleteError) throw deleteError;
      setComments((prev) => prev.filter((c) => c.id !== commentId));
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "কমেন্ট ডিলিট করতে সমস্যা হয়েছে।";
      setCommentError(message);
    }
  }

  function startEditing() {
    if (!book) return;
    setEditTitle(book.title || "");
    setEditAuthor(book.author_name || "");
    setEditCategory(book.category || "গল্প");
    setEditContent(book.content || "");
    setIsEditing(true);
    setError(null);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!book) return;
    setSaving(true);
    setError(null);
    try {
      const { data, error: updateError } = await supabase
        .from("books")
        .update({
          title: editTitle.trim(),
          author_name: editAuthor.trim(),
          category: editCategory,
          content: editContent,
        })
        .eq("id", book.id)
        .select(
          "id, title, author_name, category, content, cover_url, likes_count, views_count, user_id, created_at"
        )
        .single();

      if (updateError) throw updateError;
      setBook(data as Book);
      setIsEditing(false);
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "আপডেট করতে সমস্যা হয়েছে।";
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!book) return;
    setDeleting(true);
    setError(null);
    try {
      const { error: deleteError } = await supabase
        .from("books")
        .delete()
        .eq("id", book.id);

      if (deleteError) throw deleteError;
      router.push("/");
      router.refresh();
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "ডিলিট করতে সমস্যা হয়েছে।";
      setError(message);
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  const isAuthor = Boolean(currentUserId && book?.user_id && currentUserId === book.user_id);
  const activeTheme = THEMES[theme];
  const readingMinutes = book?.content
    ? Math.max(1, Math.ceil(book.content.trim().split(/\s+/).filter(Boolean).length / 180))
    : 1;

  return (
    <main
      style={{
        minHeight: "100vh",
        background: activeTheme.bg,
        color: activeTheme.text,
        paddingTop: "4.5rem",
        paddingBottom: "2.5rem",
        paddingLeft: "1rem",
        paddingRight: "1rem",
        transition: "background 0.2s, color 0.2s",
      }}
    >
      {/* সবসময় স্ক্রিনের ওপরে ফিক্সড থাকা রিডার কন্ট্রোল বার */}
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 50,
          background: activeTheme.card,
          borderBottom: `1px solid ${activeTheme.border}`,
          padding: "0.6rem 1rem",
          boxShadow: "0 2px 10px rgba(0,0,0,0.15)",
        }}
      >
        <div
          style={{
            maxWidth: "780px",
            margin: "0 auto",
            display: "flex",
            flexWrap: "wrap",
            gap: "0.5rem",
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

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", alignItems: "center" }}>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(14, s - 2))}
              style={{
                padding: "0.3rem 0.6rem",
                borderRadius: "6px",
                border: `1px solid ${activeTheme.border}`,
                background: activeTheme.bg,
                color: activeTheme.text,
                cursor: "pointer",
                fontWeight: 700,
                fontSize: "0.85rem",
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
                background: activeTheme.bg,
                color: activeTheme.text,
                cursor: "pointer",
                fontWeight: 700,
                fontSize: "0.85rem",
              }}
            >
              A+
            </button>

            <button
              type="button"
              onClick={() => setTheme("dark")}
              style={{
                padding: "0.3rem 0.6rem",
                borderRadius: "6px",
                border: `1px solid ${theme === "dark" ? activeTheme.accent : activeTheme.border}`,
                background: "#0f172a",
                color: "#f8fafc",
                cursor: "pointer",
                fontSize: "0.8rem",
              }}
            >
              ডার্ক
            </button>
            <button
              type="button"
              onClick={() => setTheme("light")}
              style={{
                padding: "0.3rem 0.6rem",
                borderRadius: "6px",
                border: `1px solid ${theme === "light" ? activeTheme.accent : activeTheme.border}`,
                background: "#ffffff",
                color: "#0f172a",
                cursor: "pointer",
                fontSize: "0.8rem",
              }}
            >
              লাইট
            </button>
            <button
              type="button"
              onClick={() => setTheme("sepia")}
              style={{
                padding: "0.3rem 0.6rem",
                borderRadius: "6px",
                border: `1px solid ${theme === "sepia" ? activeTheme.accent : activeTheme.border}`,
                background: "#f4ecd8",
                color: "#433422",
                cursor: "pointer",
                fontSize: "0.8rem",
              }}
            >
              সেপিয়া
            </button>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: "780px", margin: "0 auto", display: "grid", gap: "1.5rem" }}>
        {loading ? (
          <p style={{ color: activeTheme.muted, textAlign: "center", marginTop: "2rem" }}>
            গল্পটি লোড হচ্ছে...
          </p>
        ) : error ? (
          <p style={{ color: "#ef4444", textAlign: "center", marginTop: "2rem" }}>
            এরর: {error}
          </p>
        ) : !book ? (
          <p style={{ color: activeTheme.muted, textAlign: "center", marginTop: "2rem" }}>
            গল্পটি পাওয়া যায়নি।
          </p>
        ) : (
          <>
            <article
              style={{
                background: activeTheme.card,
                border: `1px solid ${activeTheme.border}`,
                borderRadius: "14px",
                overflow: "hidden",
                boxShadow: "0 4px 20px rgba(0,0,0,0.12)",
              }}
            >
              {book.cover_url && !isEditing && (
                <img
                  src={book.cover_url}
                  alt={book.title}
                  style={{
                    width: "100%",
                    maxHeight: "340px",
                    objectFit: "cover",
                    display: "block",
                  }}
                />
              )}

              <div style={{ padding: "1.5rem" }}>
                {isEditing ? (
                  <form onSubmit={handleSaveEdit} style={{ display: "grid", gap: "1rem" }}>
                    <h2 style={{ margin: 0, fontSize: "1.25rem", color: activeTheme.title }}>
                      লেখা সম্পাদনা করুন
                    </h2>

                    <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
                      শিরোনাম
                      <input
                        type="text"
                        required
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        style={{
                          padding: "0.65rem 0.8rem",
                          borderRadius: "8px",
                          border: `1px solid ${activeTheme.border}`,
                          background: activeTheme.bg,
                          color: activeTheme.title,
                          fontSize: "0.95rem",
                        }}
                      />
                    </label>

                    <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
                      লেখকের নাম
                      <input
                        type="text"
                        required
                        value={editAuthor}
                        onChange={(e) => setEditAuthor(e.target.value)}
                        style={{
                          padding: "0.65rem 0.8rem",
                          borderRadius: "8px",
                          border: `1px solid ${activeTheme.border}`,
                          background: activeTheme.bg,
                          color: activeTheme.title,
                          fontSize: "0.95rem",
                        }}
                      />
                    </label>

                    <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
                      ক্যাটাগরি
                      <select
                        value={editCategory}
                        onChange={(e) => setEditCategory(e.target.value)}
                        style={{
                          padding: "0.65rem 0.8rem",
                          borderRadius: "8px",
                          border: `1px solid ${activeTheme.border}`,
                          background: activeTheme.bg,
                          color: activeTheme.title,
                          fontSize: "0.95rem",
                        }}
                      >
                        {CATEGORIES.map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
                      মূল লেখা
                      <textarea
                        required
                        rows={12}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        style={{
                          padding: "0.75rem 0.85rem",
                          borderRadius: "8px",
                          border: `1px solid ${activeTheme.border}`,
                          background: activeTheme.bg,
                          color: activeTheme.text,
                          fontSize: `${fontSize}px`,
                          lineHeight: 1.75,
                          resize: "vertical",
                        }}
                      />
                    </label>

                    <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                      <button
                        type="submit"
                        disabled={saving}
                        style={{
                          padding: "0.6rem 1.2rem",
                          borderRadius: "8px",
                          border: "none",
                          background: "#22c55e",
                          color: "#052e16",
                          fontWeight: 700,
                          cursor: saving ? "not-allowed" : "pointer",
                          fontSize: "0.92rem",
                        }}
                      >
                        {saving ? "সেভ হচ্ছে..." : "পরিবর্তন সেভ করুন"}
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => setIsEditing(false)}
                        style={{
                          padding: "0.6rem 1.1rem",
                          borderRadius: "8px",
                          border: `1px solid ${activeTheme.border}`,
                          background: "transparent",
                          color: activeTheme.text,
                          cursor: "pointer",
                          fontSize: "0.92rem",
                        }}
                      >
                        বাতিল
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <h1
                      style={{
                        margin: "0 0 0.5rem",
                        fontSize: "1.7rem",
                        lineHeight: 1.35,
                        color: activeTheme.title,
                      }}
                    >
                      {book.title}
                    </h1>

                    <div
                      style={{
                        display: "flex",
                        flexWrap: "wrap",
                        gap: "0.75rem",
                        justifyContent: "space-between",
                        alignItems: "center",
                        paddingBottom: "1rem",
                        marginBottom: "1.25rem",
                        borderBottom: `1px solid ${activeTheme.border}`,
                      }}
                    >
                      <p style={{ margin: 0, color: activeTheme.accent, fontSize: "0.95rem" }}>
                        লেখক: {book.author_name || "অজানা লেখক"}
                        {book.category ? ` • ${book.category}` : ""}
                        {` • 👁️ ${book.views_count || 0} • ~${readingMinutes} মিনিট`}
                      </p>

                      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                        <button
                          type="button"
                          onClick={handleToggleBookmark}
                          disabled={bookmarkLoading}
                          style={{
                            padding: "0.45rem 0.85rem",
                            borderRadius: "8px",
                            border: `1px solid ${isBookmarked ? "#f59e0b" : activeTheme.border}`,
                            background: isBookmarked ? "rgba(245,158,11,0.15)" : "transparent",
                            color: isBookmarked ? "#f59e0b" : activeTheme.text,
                            cursor: bookmarkLoading ? "not-allowed" : "pointer",
                            fontSize: "0.85rem",
                            fontWeight: 600,
                          }}
                        >
                          {isBookmarked ? "🔖 সেভ করা আছে" : "🔖 সেভ করুন"}
                        </button>

                        <button
                          type="button"
                          onClick={handleLike}
                          disabled={liking || hasLiked}
                          style={{
                            padding: "0.45rem 0.85rem",
                            borderRadius: "8px",
                            border: `1px solid ${hasLiked ? "#ef4444" : activeTheme.border}`,
                            background: hasLiked ? "rgba(239,68,68,0.12)" : "transparent",
                            color: hasLiked ? "#ef4444" : activeTheme.text,
                            cursor: hasLiked ? "default" : "pointer",
                            fontSize: "0.85rem",
                            fontWeight: 600,
                          }}
                        >
                          {hasLiked ? "❤️" : "🤍"} {book.likes_count || 0}
                        </button>

                        <button
                          type="button"
                          onClick={handleShare}
                          style={{
                            padding: "0.45rem 0.85rem",
                            borderRadius: "8px",
                            border: `1px solid ${shared ? "#22c55e" : activeTheme.border}`,
                            background: shared ? "#22c55e" : "transparent",
                            color: shared ? "#052e16" : activeTheme.text,
                            cursor: "pointer",
                            fontSize: "0.85rem",
                            fontWeight: 600,
                          }}
                        >
                          {shared ? "লিংক কপি হয়েছে!" : "শেয়ার"}
                        </button>

                        <button
                          type="button"
                          onClick={handleCopy}
                          style={{
                            padding: "0.45rem 0.9rem",
                            borderRadius: "8px",
                            border: `1px solid ${copied ? "#22c55e" : activeTheme.border}`,
                            background: copied ? "#22c55e" : "transparent",
                            color: copied ? "#052e16" : activeTheme.text,
                            cursor: "pointer",
                            fontSize: "0.85rem",
                            fontWeight: 600,
                          }}
                        >
                          {copied ? "কপি হয়েছে!" : "লেখা কপি করুন"}
                        </button>
                      </div>
                    </div>

                    <div
                      style={{
                        fontSize: `${fontSize}px`,
                        lineHeight: 1.9,
                        whiteSpace: "pre-wrap",
                        color: activeTheme.text,
                      }}
                    >
                      {book.content}
                    </div>

                    {seriesBooks.length > 1 && (
                      <div
                        style={{
                          marginTop: "2rem",
                          padding: "1rem",
                          borderRadius: "10px",
                          background: activeTheme.bg,
                          border: `1px solid ${activeTheme.border}`,
                        }}
                      >
                        <div
                          style={{
                            fontSize: "0.9rem",
                            fontWeight: 700,
                            color: activeTheme.accent,
                            marginBottom: "0.6rem",
                          }}
                        >
                          ধারাবাহিক পর্বসমূহ: {book.series_title}
                        </div>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                          {seriesBooks.map((item) => {
                            const active = item.id === book.id;
                            return (
                              <Link
                                key={item.id}
                                href={`/books/${item.id}`}
                                style={{
                                  padding: "0.4rem 0.75rem",
                                  borderRadius: "8px",
                                  textDecoration: "none",
                                  fontSize: "0.85rem",
                                  fontWeight: active ? 700 : 500,
                                  background: active ? activeTheme.accent : activeTheme.card,
                                  color: active ? "#0f172a" : activeTheme.text,
                                  border: `1px solid ${activeTheme.border}`,
                                }}
                              >
                                পর্ব {item.chapter_number || 1}: {item.title}
                              </Link>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {isAuthor && (
                      <div
                        style={{
                          marginTop: "2rem",
                          paddingTop: "1rem",
                          borderTop: `1px solid ${activeTheme.border}`,
                          display: "flex",
                          flexWrap: "wrap",
                          gap: "0.75rem",
                          alignItems: "center",
                          justifyContent: "flex-end",
                        }}
                      >
                        {!confirmDelete ? (
                          <>
                            <button
                              type="button"
                              onClick={startEditing}
                              style={{
                                padding: "0.55rem 1rem",
                                borderRadius: "8px",
                                border: `1px solid ${activeTheme.accent}`,
                                background: "transparent",
                                color: activeTheme.accent,
                                cursor: "pointer",
                                fontSize: "0.9rem",
                                fontWeight: 600,
                              }}
                            >
                              এডিট করুন
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(true)}
                              style={{
                                padding: "0.55rem 1rem",
                                borderRadius: "8px",
                                border: "1px solid #ef4444",
                                background: "transparent",
                                color: "#ef4444",
                                cursor: "pointer",
                                fontSize: "0.9rem",
                                fontWeight: 600,
                              }}
                            >
                              গল্পটি ডিলিট করুন
                            </button>
                          </>
                        ) : (
                          <>
                            <span style={{ color: activeTheme.muted, fontSize: "0.9rem" }}>
                              আপনি কি নিশ্চিতভাবে ডিলিট করতে চান?
                            </span>
                            <button
                              type="button"
                              onClick={handleDelete}
                              disabled={deleting}
                              style={{
                                padding: "0.5rem 0.95rem",
                                borderRadius: "8px",
                                border: "none",
                                background: "#ef4444",
                                color: "#ffffff",
                                cursor: deleting ? "not-allowed" : "pointer",
                                fontWeight: 700,
                                fontSize: "0.88rem",
                              }}
                            >
                              {deleting ? "ডিলিট হচ্ছে..." : "হ্যাঁ, ডিলিট করুন"}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDelete(false)}
                              disabled={deleting}
                              style={{
                                padding: "0.5rem 0.9rem",
                                borderRadius: "8px",
                                border: `1px solid ${activeTheme.border}`,
                                background: "transparent",
                                color: activeTheme.text,
                                cursor: "pointer",
                                fontSize: "0.88rem",
                              }}
                            >
                              বাতিল
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </article>

            {/* মন্তব্য (Comments) সেকশন */}
            <section
              style={{
                background: activeTheme.card,
                border: `1px solid ${activeTheme.border}`,
                borderRadius: "14px",
                padding: "1.5rem",
                boxShadow: "0 4px 20px rgba(0,0,0,0.08)",
              }}
            >
              <h2
                style={{
                  margin: "0 0 1rem",
                  fontSize: "1.2rem",
                  color: activeTheme.title,
                }}
              >
                পাঠকের মন্তব্য ({comments.length})
              </h2>

              {currentUserId ? (
                <form
                  onSubmit={handleAddComment}
                  style={{ display: "grid", gap: "0.75rem", marginBottom: "1.5rem" }}
                >
                  <p style={{ margin: 0, fontSize: "0.88rem", color: activeTheme.muted }}>
                    মন্তব্য করছেন:{" "}
                    <strong style={{ color: activeTheme.accent }}>
                      {currentUserName}
                    </strong>
                  </p>
                  <textarea
                    required
                    rows={3}
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    placeholder="গল্পটি কেমন লাগলো? আপনার মতামত লিখুন..."
                    style={{
                      padding: "0.65rem 0.85rem",
                      borderRadius: "8px",
                      border: `1px solid ${activeTheme.border}`,
                      background: activeTheme.bg,
                      color: activeTheme.text,
                      fontSize: "0.95rem",
                      resize: "vertical",
                    }}
                  />
                  {commentError && (
                    <p style={{ margin: 0, color: "#ef4444", fontSize: "0.85rem" }}>
                      {commentError}
                    </p>
                  )}
                  <div>
                    <button
                      type="submit"
                      disabled={submittingComment}
                      style={{
                        padding: "0.55rem 1.2rem",
                        borderRadius: "8px",
                        border: "none",
                        background: activeTheme.accent,
                        color: theme === "dark" ? "#0f172a" : "#ffffff",
                        fontWeight: 700,
                        cursor: submittingComment ? "not-allowed" : "pointer",
                        fontSize: "0.9rem",
                      }}
                    >
                      {submittingComment ? "পোস্ট হচ্ছে..." : "মন্তব্য পোস্ট করুন"}
                    </button>
                  </div>
                </form>
              ) : (
                <p
                  style={{
                    margin: "0 0 1.25rem",
                    padding: "0.85rem 1rem",
                    borderRadius: "8px",
                    background: activeTheme.bg,
                    border: `1px solid ${activeTheme.border}`,
                    color: activeTheme.muted,
                    fontSize: "0.92rem",
                  }}
                >
                  মন্তব্য করতে{" "}
                  <Link
                    href="/auth"
                    style={{ color: activeTheme.accent, fontWeight: 700, textDecoration: "none" }}
                  >
                    লগইন করুন
                  </Link>
                  — আপনার ইউজার নাম স্বয়ংক্রিয়ভাবে যুক্ত হয়ে যাবে।
                </p>
              )}

              {comments.length === 0 ? (
                <p style={{ margin: 0, color: activeTheme.muted, fontSize: "0.92rem" }}>
                  এখনো কোনো মন্তব্য নেই। প্রথম মন্তব্যটি আপনিই করুন!
                </p>
              ) : (
                <div style={{ display: "grid", gap: "0.85rem" }}>
                  {comments.map((c) => {
                    const isCommentOwner = Boolean(
                      currentUserId && c.user_id && currentUserId === c.user_id
                    );
                    const canDeleteComment = isAuthor || isCommentOwner;
                    const isEditingThis = editingCommentId === c.id;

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
                            gap: "0.5rem",
                            marginBottom: "0.35rem",
                          }}
                        >
                          <strong style={{ color: activeTheme.accent, fontSize: "0.92rem" }}>
                            {c.author_name}
                          </strong>
                          <div style={{ display: "flex", gap: "0.75rem", alignItems: "center" }}>
                            {isCommentOwner && !isEditingThis && (
                              <button
                                type="button"
                                onClick={() => startEditingComment(c)}
                                style={{
                                  background: "transparent",
                                  border: "none",
                                  color: activeTheme.accent,
                                  cursor: "pointer",
                                  fontSize: "0.8rem",
                                  padding: 0,
                                }}
                              >
                                এডিট
                              </button>
                            )}
                            {canDeleteComment && !isEditingThis && (
                              <button
                                type="button"
                                onClick={() => handleDeleteComment(c.id)}
                                style={{
                                  background: "transparent",
                                  border: "none",
                                  color: "#ef4444",
                                  cursor: "pointer",
                                  fontSize: "0.8rem",
                                  padding: 0,
                                }}
                              >
                                ডিলিট
                              </button>
                            )}
                          </div>
                        </div>

                        {isEditingThis ? (
                          <div style={{ display: "grid", gap: "0.5rem", marginTop: "0.4rem" }}>
                            <textarea
                              rows={3}
                              value={editingCommentText}
                              onChange={(e) => setEditingCommentText(e.target.value)}
                              style={{
                                padding: "0.55rem 0.75rem",
                                borderRadius: "8px",
                                border: `1px solid ${activeTheme.border}`,
                                background: activeTheme.card,
                                color: activeTheme.text,
                                fontSize: "0.92rem",
                                resize: "vertical",
                              }}
                            />
                            <div style={{ display: "flex", gap: "0.5rem" }}>
                              <button
                                type="button"
                                disabled={savingComment}
                                onClick={() => handleSaveCommentEdit(c.id)}
                                style={{
                                  padding: "0.35rem 0.85rem",
                                  borderRadius: "6px",
                                  border: "none",
                                  background: "#22c55e",
                                  color: "#052e16",
                                  fontWeight: 700,
                                  cursor: savingComment ? "not-allowed" : "pointer",
                                  fontSize: "0.82rem",
                                }}
                              >
                                {savingComment ? "সেভ হচ্ছে..." : "সেভ"}
                              </button>
                              <button
                                type="button"
                                disabled={savingComment}
                                onClick={() => setEditingCommentId(null)}
                                style={{
                                  padding: "0.35rem 0.85rem",
                                  borderRadius: "6px",
                                  border: `1px solid ${activeTheme.border}`,
                                  background: "transparent",
                                  color: activeTheme.text,
                                  cursor: "pointer",
                                  fontSize: "0.82rem",
                                }}
                              >
                                বাতিল
                              </button>
                            </div>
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
