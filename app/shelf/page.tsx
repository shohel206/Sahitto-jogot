
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import EbookReader from "@/components/EbookReader";
import BottomNav from "@/components/BottomNav";

interface ShelfBook {
  id: string;
  order_id: string;
  title: string;
  author_name: string;
  category: string | null;
  cover_url: string | null;
  is_paid: boolean;
  price: number;
  order_status: "pending" | "approved" | "rejected" | string;
  purchased_at: string;
  content?: string;
}

export default function ShelfPage() {
  const [books, setBooks] = useState<ShelfBook[]>([]);
  const [loading, setLoading] = useState(true);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userLabel, setUserLabel] = useState<string>("সাহিত্য জগৎ পাঠক");
  const [readingBook, setReadingBook] = useState<ShelfBook | null>(null);

  useEffect(() => {
    let active = true;

    async function loadShelf() {
      setLoading(true);
      try {
        const { data } = await supabase.auth.getUser();
        const user = data.user;

        if (!user) {
          if (active) {
            setUserEmail(null);
            setBooks([]);
          }
          return;
        }

        const email = user.email || "";
        const phone = user.phone || String(user.user_metadata?.phone || "");
        const name = String(
          user.user_metadata?.full_name ||
            user.user_metadata?.name ||
            email.split("@")[0] ||
            phone ||
            "সাহিত্য জগৎ পাঠক"
        );

        if (active) {
          setUserEmail(email || phone || "logged-in");
          setUserLabel(name);
        }

        const params = new URLSearchParams();
        params.set("user_id", user.id);
        if (email) params.set("email", email);
        if (phone) params.set("phone", phone);

        const res = await fetch(`/api/ebooks/shelf?${params.toString()}`, {
          cache: "no-store",
        });
        const json = await res.json().catch(() => ({}));
        if (active) {
          setBooks(Array.isArray(json.books) ? json.books : []);
        }
      } catch {
        if (active) setBooks([]);
      } finally {
        if (active) setLoading(false);
      }
    }

    loadShelf();
    return () => {
      active = false;
    };
  }, []);

  if (readingBook) {
    return (
      <main
        style={{
          maxWidth: "820px",
          margin: "0 auto",
          padding: "20px 16px",
          background: "#090d16",
          minHeight: "100vh",
        }}
      >
        <EbookReader
          title={readingBook.title}
          authorName={readingBook.author_name}
          content={readingBook.content || "বইটির লেখা লোড করা যায়নি।"}
          isPaid={readingBook.is_paid}
          readerLabel={userLabel}
          onClose={() => setReadingBook(null)}
        />
      </main>
    );
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "#090d16",
        color: "#f8fafc",
        paddingBottom: "88px",
      }}
    >
      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 20,
          background: "#090d16",
          borderBottom: "1px solid #1e293b",
          padding: "14px 16px",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <h1 style={{ margin: 0, fontSize: "21px", fontWeight: 700, color: "#f59e0b" }}>
          🎒 বইঝুলি
        </h1>
        <Link
          href="/ebooks"
          style={{
            padding: "6px 12px",
            borderRadius: "999px",
            border: "1px solid #334155",
            background: "#0f172a",
            color: "#38bdf8",
            textDecoration: "none",
            fontSize: "12px",
            fontWeight: 700,
          }}
        >
          📚 বই ব্রাউজ করুন
        </Link>
      </header>

      <main style={{ maxWidth: "1020px", margin: "0 auto", padding: "16px" }}>
        {loading ? (
          <p style={{ color: "#94a3b8" }}>আপনার বইঝুলি লোড হচ্ছে...</p>
        ) : !userEmail ? (
          <div
            style={{
              marginTop: "28px",
              padding: "28px 18px",
              borderRadius: "16px",
              border: "1px dashed #334155",
              background: "#0f172a",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "34px", marginBottom: "8px" }}>📖</div>
            <h2 style={{ margin: "0 0 8px", fontSize: "17px" }}>
              আপনার কেনা বইগুলো দেখতে লগইন করুন
            </h2>
            <p style={{ margin: "0 0 16px", fontSize: "13px", color: "#94a3b8" }}>
              লগইন করলে আপনার নিজের কেনা সব ইবুক এই বইঝুলিতে সংরক্ষিত থাকবে।
            </p>
            <Link
              href="/auth"
              style={{
                display: "inline-block",
                padding: "10px 22px",
                borderRadius: "999px",
                background: "#38bdf8",
                color: "#0f172a",
                textDecoration: "none",
                fontWeight: 700,
                fontSize: "14px",
              }}
            >
              লগইন করুন
            </Link>
          </div>
        ) : books.length === 0 ? (
          <div
            style={{
              marginTop: "28px",
              padding: "32px 18px",
              borderRadius: "16px",
              border: "1px dashed #334155",
              background: "#0f172a",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: "36px", marginBottom: "10px" }}>📖</div>
            <h2 style={{ margin: "0 0 8px", fontSize: "18px" }}>
              আপনার বইঝুলিতে এখনো কোনো কেনা বই নেই
            </h2>
            <p style={{ margin: "0 0 18px", fontSize: "13px", color: "#94a3b8", lineHeight: 1.6 }}>
              আপনার কেনা ও অ্যাডমিন কর্তৃক Approve হওয়া সব ইবুক এখানে জমা থাকবে।
            </p>
            <Link
              href="/ebooks"
              style={{
                display: "inline-block",
                padding: "10px 22px",
                borderRadius: "999px",
                border: "1px solid #475569",
                background: "#1e293b",
                color: "#f8fafc",
                textDecoration: "none",
                fontWeight: 700,
                fontSize: "14px",
              }}
            >
              ইবুক ব্রাউজ করুন
            </Link>
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: "12px",
            }}
          >
            {books.map((book) => {
              const isApproved = book.order_status === "approved";
              const isPending = book.order_status === "pending";

              return (
                <article
                  key={book.id}
                  onClick={() => {
                    if (isApproved) setReadingBook(book);
                  }}
                  style={{
                    cursor: isApproved ? "pointer" : "default",
                    display: "flex",
                    flexDirection: "column",
                    gap: "6px",
                    opacity: isApproved ? 1 : 0.78,
                  }}
                >
                  <div
                    style={{
                      position: "relative",
                      aspectRatio: "3 / 4.35",
                      borderRadius: "8px",
                      overflow: "hidden",
                      border: "1px solid #1e293b",
                      background: "#0f172a",
                    }}
                  >
                    {book.cover_url ? (
                      <img
                        src={book.cover_url}
                        alt={book.title}
                        style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                      />
                    ) : (
                      <div
                        style={{
                          padding: "10px",
                          textAlign: "center",
                          color: "#fbbf24",
                          fontSize: "12px",
                        }}
                      >
                        {book.title}
                      </div>
                    )}

                    <span
                      style={{
                        position: "absolute",
                        left: 0,
                        bottom: "10px",
                        padding: "2px 8px",
                        borderTopRightRadius: "6px",
                        borderBottomRightRadius: "6px",
                        fontSize: "10px",
                        fontWeight: 800,
                        background: isApproved
                          ? "#16a34a"
                          : isPending
                          ? "#eab308"
                          : "#dc2626",
                        color: isPending ? "#0f172a" : "#fff",
                      }}
                    >
                      {isApproved
                        ? "পড়তে ট্যাপ করুন"
                        : isPending
                        ? "যাচাই চলছে..."
                        : "বাতিল"}
                    </span>
                  </div>

                  <h2 style={{ margin: 0, fontSize: "13px", fontWeight: 700, lineHeight: 1.3 }}>
                    {book.title}
                  </h2>
                  <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                    {book.author_name}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
