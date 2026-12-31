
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
      // পুরোনো ব্রাউজারের জন্য ফলব্যাক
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
        background: "#0f172a",
        color: "#f8fafc",
        padding: "1.5rem",
      }}
    >
      <div style={{ maxWidth: "740px", margin: "0 auto" }}>
        <Link
          href="/"
          style={{
            display: "inline-block",
            color: "#38bdf8",
            textDecoration: "none",
            fontSize: "0.95rem",
            marginBottom: "1.25rem",
          }}
        >
          ← হোমে ফিরুন
        </Link>

        {loading ? (
          <div
            style={{
              background: "#1e293b",
              border: "1px solid #334155",
              borderRadius: "12px",
              padding: "2rem",
              textAlign: "center",
              color: "#94a3b8",
            }}
          >
            গল্পটি লোড হচ্ছে...
          </div>
        ) : error || !book ? (
          <div
            style={{
              background: "#1e293b",
              border: "1px solid #334155",
              borderRadius: "12px",
              padding: "2rem",
              textAlign: "center",
              color: "#fca5a5",
            }}
          >
            {error || "গল্পটি খুঁজে পাওয়া যায়নি।"}
          </div>
        ) : (
          <article
            style={{
              background: "#1e293b",
              border: "1px solid #334155",
              borderRadius: "12px",
              overflow: "hidden",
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
                  color: "#f8fafc",
                }}
              >
                {book.title}
              </h1>

              <p
                style={{
                  margin: "0 0 1.5rem",
                  fontSize: "0.95rem",
                  color: "#38bdf8",
                  borderBottom: "1px solid #334155",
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
                    border: "1px solid #38bdf8",
                    background: copied ? "#38bdf8" : "transparent",
                    color: copied ? "#0f172a" : "#38bdf8",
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
                  color: "#e2e8f0",
                  fontSize: "1.08rem",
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
                    borderTop: "1px solid #334155",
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
                        color: "#fca5a5",
                        cursor: "pointer",
                        fontSize: "0.9rem",
                        fontWeight: 600,
                      }}
                    >
                      গল্পটি ডিলিট করুন
                    </button>
                  ) : (
                    <>
                      <span style={{ color: "#fca5a5", fontSize: "0.88rem" }}>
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
                          border: "1px solid #475569",
                          background: "transparent",
                          color: "#cbd5e1",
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
