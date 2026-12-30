
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface Book {
  id: string;
  title: string;
  author_name: string | null;
  content: string | null;
  cover_url: string | null;
  created_at?: string;
}

export default function BookDetailPage() {
  const params = useParams();
  const id = params?.id as string;

  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;

    async function fetchBook() {
      setLoading(true);
      setError(null);
      try {
        const { data, error: fetchError } = await supabase
          .from("books")
          .select("id, title, author_name, content, cover_url, created_at")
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
                }}
              >
                লেখক: {book.author_name || "অজানা লেখক"}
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
            </div>
          </article>
        )}
      </div>
    </main>
  );
}
