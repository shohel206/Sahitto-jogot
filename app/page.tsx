
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import InstallButton from "@/InstallButton";

interface Book {
  id: string;
  title: string;
  author_name: string | null;
  content: string | null;
  cover_url: string | null;
  created_at?: string;
}

export default function HomePage() {
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [booksError, setBooksError] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUserEmail(data.user?.email ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });

    // Supabase থেকে প্রকাশিত বই ও গল্প লোড করা
    async function fetchBooks() {
      setLoadingBooks(true);
      setBooksError(null);
      try {
        const { data, error } = await supabase
          .from("books")
          .select("id, title, author_name, content, cover_url, created_at")
          .order("created_at", { ascending: false });

        if (error) throw error;
        setBooks((data as Book[]) ?? []);
      } catch (err: unknown) {
        const message =
          err && typeof err === "object" && "message" in err
            ? String((err as { message: unknown }).message)
            : "লেখাগুলো লোড করতে সমস্যা হয়েছে।";
        setBooksError(message);
      } finally {
        setLoadingBooks(false);
      }
    }

    fetchBooks();

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#0f172a",
        color: "#f8fafc",
        padding: "1.5rem",
      }}
    >
      <div style={{ maxWidth: "820px", margin: "0 auto" }}>
        <header
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.75rem",
            justifyContent: "space-between",
            alignItems: "center",
            paddingBottom: "1rem",
            borderBottom: "1px solid #334155",
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: "1.6rem" }}>সাহিত্য জগৎ</h1>
            <p style={{ margin: "0.25rem 0 0", color: "#94a3b8", fontSize: "0.9rem" }}>
              বাংলা সাহিত্য ও বহু-লেখক প্রকাশনা প্ল্যাটফর্ম
            </p>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem", alignItems: "center" }}>
            <InstallButton />

            <Link
              href="/write"
              style={{
                padding: "0.55rem 0.9rem",
                borderRadius: "8px",
                background: "#22c55e",
                color: "#052e16",
                textDecoration: "none",
                fontWeight: 700,
                fontSize: "0.9rem",
              }}
            >
              + লেখা প্রকাশ
            </Link>

            {userEmail ? (
              <button
                type="button"
                onClick={handleSignOut}
                style={{
                  padding: "0.55rem 0.9rem",
                  borderRadius: "8px",
                  border: "1px solid #475569",
                  background: "transparent",
                  color: "#f8fafc",
                  cursor: "pointer",
                  fontSize: "0.9rem",
                }}
              >
                লগআউট
              </button>
            ) : (
              <Link
                href="/auth"
                style={{
                  padding: "0.55rem 0.9rem",
                  borderRadius: "8px",
                  background: "#38bdf8",
                  color: "#0f172a",
                  textDecoration: "none",
                  fontWeight: 700,
                  fontSize: "0.9rem",
                }}
              >
                লগইন
              </Link>
            )}
          </div>
        </header>

        <section style={{ marginTop: "1.5rem" }}>
          <p style={{ color: "#cbd5e1", marginTop: 0 }}>
            {userEmail
              ? "স্বাগতম, " + userEmail + " — আপনি এখন লেখা প্রকাশ করতে পারেন।"
              : "পাঠক হিসেবে ঘুরে দেখুন, অথবা লেখক হিসেবে যুক্ত হতে লগইন করুন।"}
          </p>

          <div
            style={{
              marginTop: "1rem",
              padding: "1.25rem",
              borderRadius: "12px",
              border: "1px solid #334155",
              background: "#1e293b",
            }}
          >
            <h2 style={{ margin: "0 0 1rem", fontSize: "1.15rem" }}>
              প্রকাশিত বই ও গল্প
            </h2>

            {loadingBooks ? (
              <p style={{ margin: 0, color: "#94a3b8", fontSize: "0.95rem" }}>
                লেখাগুলো লোড হচ্ছে...
              </p>
            ) : booksError ? (
              <p style={{ margin: 0, color: "#fca5a5", fontSize: "0.95rem" }}>
                এরর: {booksError}
              </p>
            ) : books.length === 0 ? (
              <p style={{ margin: 0, color: "#94a3b8", fontSize: "0.95rem" }}>
                এখনো কোনো লেখা প্রকাশিত হয়নি। প্রথম লেখাটি প্রকাশ করুন!
              </p>
            ) : (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
                  gap: "1rem",
                }}
              >
                {books.map((book) => (
                  <Link
                    key={book.id}
                    href={`/books/${book.id}`}
                    style={{ textDecoration: "none", color: "inherit", display: "flex" }}
                  >
                    <article
                      style={{
                        background: "#0f172a",
                        border: "1px solid #334155",
                        borderRadius: "10px",
                        overflow: "hidden",
                        display: "flex",
                        flexDirection: "column",
                        width: "100%",
                        cursor: "pointer",
                      }}
                    >
                      {book.cover_url ? (
                        <img
                          src={book.cover_url}
                          alt={book.title}
                          style={{
                            width: "100%",
                            height: "150px",
                            objectFit: "cover",
                            display: "block",
                          }}
                        />
                      ) : (
                        <div
                          style={{
                            width: "100%",
                            height: "150px",
                            background: "linear-gradient(135deg, #1e293b, #334155)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            color: "#38bdf8",
                            fontSize: "2.2rem",
                            fontWeight: 700,
                          }}
                        >
                          {book.title ? book.title.charAt(0) : "স"}
                        </div>
                      )}

                      <div style={{ padding: "0.9rem", flex: 1 }}>
                        <h3 style={{ margin: "0 0 0.35rem", fontSize: "1.05rem", color: "#f8fafc" }}>
                          {book.title}
                        </h3>
                        <p style={{ margin: "0 0 0.6rem", fontSize: "0.85rem", color: "#38bdf8" }}>
                          লেখক: {book.author_name || "অজানা লেখক"}
                        </p>
                        <p
                          style={{
                            margin: 0,
                            fontSize: "0.88rem",
                            color: "#94a3b8",
                            lineHeight: 1.5,
                            display: "-webkit-box",
                            WebkitLineClamp: 3,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                          }}
                        >
                          {book.content}
                        </p>
                      </div>
                    </article>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
