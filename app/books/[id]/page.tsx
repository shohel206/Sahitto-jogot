
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface Book {
  id: string;
  title: string;
  author_name: string | null;
  content: string | null;
  cover_url: string | null;
  user_id?: string | null;
  created_at?: string;
}

type ReaderTheme = "dark" | "light" | "sepia";

const THEMES: Record<
  ReaderTheme,
  { bg: string; cardBg: string; border: string; title: string; text: string; accent: string }
> = {
  dark: {
    bg: "#0f172a",
    cardBg: "#1e293b",
    border: "#334155",
    title: "#f8fafc",
    text: "#e2e8f0",
    accent: "#38bdf8",
  },
  light: {
    bg: "#f1f5f9",
    cardBg: "#ffffff",
    border: "#cbd5e1",
    title: "#0f172a",
    text: "#1e293b",
    accent: "#0284c7",
  },
  sepia: {
    bg: "#f4ecd8",
    cardBg: "#fbf6e9",
    border: "#d6c7a1",
    title: "#3b2f1e",
    text: "#433422",
    accent: "#9a5b13",
  },
};

export default function BookDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params?.id as string;

  const [book, setBook] = useState<Book | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // রিডার মোড স্টেট
  const [fontSize, setFontSize] = useState<number>(18);
  const [theme, setTheme] = useState<ReaderTheme>("dark");

  const activeTheme = THEMES[theme];

  useEffect(() => {
    if (!id) return;

    supabase.auth.getUser().then(({ data }) => {
      setCurrentUserId(data.user?.id ?? null);
    });

    async function fetchBook() {
      setLoading(true);
      setError(null);
      try {
        const { data, error: fetchError } = await supabase
          .from("books")
          .select("id, title, author_name, content, cover_url, user_id, created_at")
          .eq("id", id)
          .single();

        if (fetchError) throw fetchError;
        setBook(data as Book);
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

    fetchBook();
  }, [id]);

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
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "গল্পটি ডিলিট করতে সমস্যা হয়েছে।";
      setError(message);
      setDeleting(false);
      setConfirmDelete(false);
    }
  }

  async function handleCopy() {
    if (!book) return;
    const textToCopy = `${book.title}\nলেখক: ${book.author_name || "অজানা লেখক"}\n\n${book.content || ""}`;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = textToCopy;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  const isAuthor = Boolean(currentUserId && book?.user_id && currentUserId === book.user_id);

  return (
    <main
      style={{
        minHeight: "100vh",
        background: activeTheme.bg,
        color: activeTheme.text,
        padding: "5.25rem 1.5rem 2rem",
        transition: "background 0.25s ease, color 0.25s ease",
      }}
    >
      {/* সবসময় স্ক্রিনের ওপরে ফিক্সড রিডার কন্ট্রোল বার */}
      <div
        style={{
          position: "fixed",
          top: 0,
          left: 0,
          right: 0,
          zIndex: 50,
          background: activeTheme.bg,
          borderBottom: `1px solid ${activeTheme.border}`,
          padding: "0.75rem 1.25rem",
          boxShadow: "0 2px 10px rgba(0,0,0,0.18)",
          transition: "background 0.25s ease",
        }}
      >
        <div
          style={{
            maxWidth: "740px",
            margin: "0 auto",
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "0.65rem",
          }}
        >
          <Link
            href="/"
            style={{
              color: activeTheme.accent,
              textDecoration: "none",
              fontSize: "0.95rem",
              fontWeight: 600,
            }}
          >
            ← হোমে ফিরুন
          </Link>

          {/* রিডার মোড কন্ট্রোল */}
          <div style={{ display: "flex", alignItems: "center", gap: "0.45rem", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => setFontSize((s) => Math.max(14, s - 2))}
              title="ফন্ট ছোট করুন"
              style={{
                padding: "0.3rem 0.6rem",
                borderRadius: "6px",
                border: `1px solid ${activeTheme.border}`,
                background: activeTheme.cardBg,
                color: activeTheme.title,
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
              title="ফন্ট বড় করুন"
              style={{
                padding: "0.3rem 0.6rem",
                borderRadius: "6px",
                border: `1px solid ${activeTheme.border}`,
                background: activeTheme.cardBg,
                color: activeTheme.title,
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
                padding: "0.3rem 0.55rem",
                borderRadius: "6px",
                border: theme === "dark" ? `2px solid ${activeTheme.accent}` : `1px solid ${activeTheme.border}`,
                background: "#0f172a",
                color: "#f8fafc",
                cursor: "pointer",
                fontSize: "0.78rem",
              }}
            >
              ডার্ক
            </button>
            <button
              type="button"
              onClick={() => setTheme("light")}
              style={{
                padding: "0.3rem 0.55rem",
                borderRadius: "6px",
                border: theme === "light" ? `2px solid ${activeTheme.accent}` : `1px solid ${activeTheme.border}`,
                background: "#ffffff",
                color: "#0f172a",
                cursor: "pointer",
                fontSize: "0.78rem",
              }}
            >
              লাইট
            </button>
            <button
              type="button"
              onClick={() => setTheme("sepia")}
              style={{
                padding: "0.3rem 0.55rem",
                borderRadius: "6px",
                border: theme === "sepia" ? `2px solid ${activeTheme.accent}` : `1px solid ${activeTheme.border}`,
                background: "#f4ecd8",
                color: "#3b2f1e",
                cursor: "pointer",
                fontSize: "0.78rem",
              }}
            >
              সেপিয়া
            </button>
          </div>
        </div>
      </div>

      <div style={{ maxWidth: "740px", margin: "0 auto" }}>
        {loading ? (
          <div
            style={{
              background: activeTheme.cardBg,
              border: `1px solid ${activeTheme.border}`,
              borderRadius: "12px",
              padding: "2rem",
              textAlign: "center",
              opacity: 0.8,
            }}
          >
            গল্পটি লোড হচ্ছে...
          </div>
        ) : error || !book ? (
          <div
            style={{
              background: activeTheme.cardBg,
              border: `1px solid ${activeTheme.border}`,
              borderRadius: "12px",
              padding: "2rem",
              textAlign: "center",
              color: "#ef4444",
            }}
          >
            {error || "গল্পটি খুঁজে পাওয়া যায়নি।"}
          </div>
        ) : (
          <article
            style={{
              background: activeTheme.cardBg,
              border: `1px solid ${activeTheme.border}`,
              borderRadius: "12px",
              overflow: "hidden",
              transition: "background 0.25s ease",
            }}
          >
            {book.cover_url && (
              <img
                src={book.cover_url}
                alt={book.title}
                style={{
                  width: "100%",
                  maxHeight: "360px",
                  objectFit: "cover",
                  display: "block",
                }}
              />
            )}

            <div style={{ padding: "1.5rem" }}>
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

              <p
                style={{
                  margin: "0 0 1.5rem",
                  fontSize: "0.95rem",
                  color: activeTheme.accent,
                  borderBottom: `1px solid ${activeTheme.border}`,
                  paddingBottom: "1rem",
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "0.75rem",
                }}
              >
                <span>লেখক: {book.author_name || "অজানা লেখক"}</span>
                <button
                  type="button"
                  onClick={handleCopy}
                  style={{
                    padding: "0.4rem 0.85rem",
                    borderRadius: "8px",
                    border: `1px solid ${activeTheme.accent}`,
                    background: copied ? activeTheme.accent : "transparent",
                    color: copied ? (theme === "dark" ? "#0f172a" : "#ffffff") : activeTheme.accent,
                    cursor: "pointer",
                    fontSize: "0.85rem",
                    fontWeight: 600,
                    transition: "all 0.2s ease",
                  }}
                >
                  {copied ? "✓ কপি হয়েছে!" : "লেখা কপি করুন"}
                </button>
              </p>

              <div
                style={{
                  color: activeTheme.text,
                  fontSize: `${fontSize}px`,
                  lineHeight: 1.85,
                  whiteSpace: "pre-wrap",
                }}
              >
                {book.content}
              </div>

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
                  ) : (
                    <>
                      <span style={{ color: "#ef4444", fontSize: "0.88rem" }}>
                        আপনি কি নিশ্চিতভাবে ডিলিট করতে চান?
                      </span>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={handleDelete}
                        style={{
                          padding: "0.5rem 0.95rem",
                          borderRadius: "8px",
                          border: "none",
                          background: "#ef4444",
                          color: "#ffffff",
                          cursor: deleting ? "not-allowed" : "pointer",
                          fontSize: "0.88rem",
                          fontWeight: 700,
                        }}
                      >
                        {deleting ? "ডিলিট হচ্ছে..." : "হ্যাঁ, ডিলিট করুন"}
                      </button>
                      <button
                        type="button"
                        disabled={deleting}
                        onClick={() => setConfirmDelete(false)}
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
            </div>
          </article>
        )}
      </div>
    </main>
  );
}
