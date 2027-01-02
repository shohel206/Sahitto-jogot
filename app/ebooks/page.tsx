
"use client";

import { useEffect, useState } from "react";
import EbookReader from "@/components/EbookReader";
import EbookPurchaseModal from "@/components/EbookPurchaseModal";

interface EbookItem {
  id: string;
  author_name: string;
  title: string;
  description: string | null;
  category: string;
  cover_url: string | null;
  is_paid: boolean;
  price: number;
  content?: string;
}

export default function EbooksPage() {
  const [ebooks, setEbooks] = useState<EbookItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [readingBook, setReadingBook] = useState<EbookItem | null>(null);
  const [buyingBook, setBuyingBook] = useState<EbookItem | null>(null);

  useEffect(() => {
    fetch("/api/ebooks", { cache: "no-store" })
      .then((res) => res.json())
      .then((data) => {
        setEbooks(Array.isArray(data.ebooks) ? data.ebooks : []);
      })
      .catch(() => setEbooks([]))
      .finally(() => setLoading(false));
  }, []);

  if (readingBook) {
    return (
      <main style={{ maxWidth: "820px", margin: "0 auto", padding: "20px 16px" }}>
        <EbookReader
          title={readingBook.title}
          authorName={readingBook.author_name}
          content={
            readingBook.content ||
            "এই বইটির সম্পূর্ণ লেখা পড়তে আপনার পেমেন্ট অ্যাডমিন কর্তৃক Approve হওয়া প্রয়োজন।"
          }
          isPaid={readingBook.is_paid}
          readerLabel="সাহিত্য জগৎ পাঠক"
          onClose={() => setReadingBook(null)}
        />
      </main>
    );
  }

  return (
    <main style={{ maxWidth: "960px", margin: "0 auto", padding: "24px 16px", color: "#f8fafc" }}>
      <h1 style={{ margin: "0 0 8px 0", color: "#f59e0b", fontSize: "24px" }}>📚 সাহিত্য জগৎ ইবুক</h1>
      <p style={{ margin: "0 0 20px 0", color: "#94a3b8", fontSize: "14px" }}>
        ফ্রি ও পেইড ইবুক পড়ুন। পেইড ইবুকগুলো কপি-ব্লক এবং ওয়াটারমার্ক দ্বারা সুরক্ষিত।
      </p>

      {loading ? (
        <p style={{ color: "#94a3b8" }}>ইবুক লোড হচ্ছে...</p>
      ) : ebooks.length === 0 ? (
        <div
          style={{
            background: "#0f172a",
            border: "1px solid #334155",
            borderRadius: "14px",
            padding: "24px",
            textAlign: "center",
            color: "#94a3b8",
          }}
        >
          এখনো কোনো ইবুক প্রকাশ করা হয়নি।
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
            gap: "16px",
          }}
        >
          {ebooks.map((book) => (
            <div
              key={book.id}
              style={{
                background: "#0f172a",
                border: "1px solid #334155",
                borderRadius: "14px",
                padding: "16px",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              <div>
                <h2 style={{ margin: "0 0 4px 0", fontSize: "17px", color: "#f8fafc" }}>
                  {book.title}
                </h2>
                <div style={{ fontSize: "13px", color: "#94a3b8" }}>
                  লেখক: {book.author_name} • {book.category}
                </div>
              </div>

              {book.description && (
                <p style={{ margin: 0, fontSize: "13.5px", color: "#cbd5e1", lineHeight: 1.5 }}>
                  {book.description}
                </p>
              )}

              <div style={{ marginTop: "auto", display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "8px" }}>
                <span
                  style={{
                    fontWeight: 700,
                    fontSize: "14px",
                    color: book.is_paid ? "#f59e0b" : "#86efac",
                  }}
                >
                  {book.is_paid ? `৳${book.price}` : "ফ্রি"}
                </span>

                {book.is_paid ? (
                  <button
                    type="button"
                    onClick={() => setBuyingBook(book)}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "8px",
                      border: "none",
                      background: "#f59e0b",
                      color: "#0f172a",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    কিনুন (বিকাশ/নগদ)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setReadingBook(book)}
                    style={{
                      padding: "8px 14px",
                      borderRadius: "8px",
                      border: "1px solid #38bdf8",
                      background: "rgba(56,189,248,0.12)",
                      color: "#38bdf8",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    পড়ুন
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {buyingBook && (
        <EbookPurchaseModal
          ebookId={buyingBook.id}
          title={buyingBook.title}
          price={buyingBook.price}
          onClose={() => setBuyingBook(null)}
        />
      )}
    </main>
  );
}
