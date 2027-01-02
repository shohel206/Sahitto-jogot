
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
  const [activeTab, setActiveTab] = useState<"all" | "paid" | "free">("all");
  const [selectedBook, setSelectedBook] = useState<EbookItem | null>(null);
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

  const filteredBooks = ebooks.filter((book) => {
    if (activeTab === "paid") return book.is_paid;
    if (activeTab === "free") return !book.is_paid;
    return true;
  });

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

  const filteredBooks = ebooks.filter((book) => {
    if (activeTab === "paid") return book.is_paid;
    if (activeTab === "free") return !book.is_paid;
    return true;
  });

  return (
    <main style={{ maxWidth: "1020px", margin: "0 auto", padding: "20px 14px", color: "#f8fafc" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "12px", marginBottom: "14px", flexWrap: "wrap" }}>
        <div>
          <h1 style={{ margin: 0, color: "#f59e0b", fontSize: "23px" }}>📚 ব্রাউজ — সাহিত্য জগৎ ইবুক</h1>
          <p style={{ margin: "4px 0 0 0", color: "#94a3b8", fontSize: "13px" }}>
            প্রচ্ছদে ক্লিক করে সিনোপসিস দেখুন। পেইড বই কিনুন, ফ্রি বই সরাসরি পড়ুন।
          </p>
        </div>
      </div>

      {/* ফিল্টার ট্যাব */}
      <div
        style={{
          display: "flex",
          gap: "8px",
          borderBottom: "1px solid #1e293b",
          paddingBottom: "10px",
          marginBottom: "18px",
          overflowX: "auto",
        }}
      >
        {[
          { key: "all", label: "সব ইবুক" },
          { key: "paid", label: "পেইড বেস্টসেলার" },
          { key: "free", label: "ফ্রি ইবুক" },
        ].map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key as "all" | "paid" | "free")}
              style={{
                padding: "8px 14px",
                borderRadius: "999px",
                border: active ? "1px solid #f59e0b" : "1px solid #334155",
                background: active ? "rgba(245,158,11,0.18)" : "#0f172a",
                color: active ? "#fbbf24" : "#cbd5e1",
                fontWeight: 700,
                fontSize: "13px",
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <p style={{ color: "#94a3b8" }}>ইবুক লোড হচ্ছে...</p>
      ) : filteredBooks.length === 0 ? (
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
          এই বিভাগে কোনো ইবুক পাওয়া যায়নি।
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
            gap: "16px",
          }}
        >
          {filteredBooks.map((book) => (
            <article
              key={book.id}
              onClick={() => setSelectedBook(book)}
              style={{
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <div
                style={{
                  position: "relative",
                  aspectRatio: "3 / 4.2",
                  borderRadius: "10px",
                  overflow: "hidden",
                  border: "1px solid #334155",
                  background: "linear-gradient(160deg, #1e293b 0%, #020617 100%)",
                  boxShadow: "0 10px 24px rgba(0,0,0,0.35)",
                }}
              >
                {book.cover_url ? (
                  <img
                    src={book.cover_url}
                    alt={book.title}
                    style={{
                      width: "100%",
                      height: "100%",
                      objectFit: "cover",
                      display: "block",
                    }}
                  />
                ) : (
                  <div
                    style={{
                      height: "100%",
                      padding: "12px",
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      textAlign: "center",
                    }}
                  >
                    <span style={{ fontSize: "11px", color: "#fbbf24" }}>{book.category}</span>
                    <strong style={{ fontSize: "15px", color: "#f8fafc", lineHeight: 1.35 }}>
                      {book.title}
                    </strong>
                    <span style={{ fontSize: "11px", color: "#94a3b8" }}>{book.author_name}</span>
                  </div>
                )}

                <span
                  style={{
                    position: "absolute",
                    left: "8px",
                    bottom: "8px",
                    padding: "3px 8px",
                    borderRadius: "6px",
                    fontSize: "12px",
                    fontWeight: 800,
                    background: book.is_paid ? "#ea580c" : "#16a34a",
                    color: "#ffffff",
                    boxShadow: "0 4px 10px rgba(0,0,0,0.45)",
                  }}
                >
                  {book.is_paid ? `৳${book.price}` : "ফ্রি"}
                </span>
              </div>

              <div>
                <h2
                  style={{
                    margin: 0,
                    fontSize: "14px",
                    fontWeight: 700,
                    color: "#f8fafc",
                    lineHeight: 1.35,
                    display: "-webkit-box",
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: "vertical",
                    overflow: "hidden",
                  }}
                >
                  {book.title}
                </h2>
                <div
                  style={{
                    marginTop: "2px",
                    fontSize: "12px",
                    color: "#94a3b8",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {book.author_name}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* সিনোপসিস মোডাল */}
      {selectedBook && (
        <div
          onClick={() => setSelectedBook(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(0,0,0,0.78)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "520px",
              background: "#0f172a",
              border: "1px solid #334155",
              borderRadius: "16px",
              padding: "20px",
              color: "#f8fafc",
              maxHeight: "88vh",
              overflowY: "auto",
            }}
          >
            <div style={{ display: "flex", gap: "14px", marginBottom: "14px" }}>
              <div
                style={{
                  width: "105px",
                  minWidth: "105px",
                  aspectRatio: "3 / 4.2",
                  borderRadius: "10px",
                  overflow: "hidden",
                  border: "1px solid #334155",
                  background: "#020617",
                }}
              >
                {selectedBook.cover_url ? (
                  <img
                    src={selectedBook.cover_url}
                    alt={selectedBook.title}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                ) : (
                  <div style={{ padding: "8px", fontSize: "12px", color: "#fbbf24", textAlign: "center" }}>
                    {selectedBook.title}
                  </div>
                )}
              </div>

              <div style={{ flex: 1 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "8px" }}>
                  <h2 style={{ margin: 0, fontSize: "19px", color: "#f59e0b" }}>{selectedBook.title}</h2>
                  <button
                    type="button"
                    onClick={() => setSelectedBook(null)}
                    style={{ background: "transparent", border: "none", color: "#94a3b8", fontSize: "20px", cursor: "pointer" }}
                  >
                    ✕
                  </button>
                </div>
                <p style={{ margin: "6px 0", fontSize: "13px", color: "#cbd5e1" }}>
                  লেখক: <strong>{selectedBook.author_name}</strong>
                </p>
                <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", alignItems: "center" }}>
                  <span style={{ padding: "3px 8px", borderRadius: "6px", fontSize: "12px", background: "#1e293b", color: "#38bdf8" }}>
                    {selectedBook.category}
                  </span>
                  <span
                    style={{
                      padding: "3px 8px",
                      borderRadius: "6px",
                      fontSize: "12px",
                      fontWeight: 700,
                      background: selectedBook.is_paid ? "rgba(245,158,11,0.18)" : "rgba(34,197,94,0.18)",
                      color: selectedBook.is_paid ? "#fbbf24" : "#86efac",
                    }}
                  >
                    {selectedBook.is_paid ? `৳${selectedBook.price}` : "ফ্রি"}
                  </span>
                </div>
              </div>
            </div>

            <div
              style={{
                background: "#020617",
                border: "1px solid #1e293b",
                borderRadius: "12px",
                padding: "14px",
                marginBottom: "16px",
              }}
            >
              <strong style={{ display: "block", fontSize: "13px", color: "#94a3b8", marginBottom: "6px" }}>
                সিনোপসিস (বইয়ের সারসংক্ষেপ)
              </strong>
              <p style={{ margin: 0, fontSize: "14px", color: "#e2e8f0", lineHeight: 1.7 }}>
                {selectedBook.description || "এই ইবুকটির সিনোপসিস এখনো যুক্ত করা হয়নি।"}
              </p>
            </div>

            <div style={{ display: "flex", gap: "10px", justifyContent: "flex-end", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => setSelectedBook(null)}
                style={{
                  padding: "10px 14px",
                  borderRadius: "10px",
                  border: "1px solid #475569",
                  background: "transparent",
                  color: "#cbd5e1",
                  cursor: "pointer",
                }}
              >
                বন্ধ করুন
              </button>

              {selectedBook.is_paid ? (
                <button
                  type="button"
                  onClick={() => {
                    const bookToBuy = selectedBook;
                    setSelectedBook(null);
                    setBuyingBook(bookToBuy);
                  }}
                  style={{
                    padding: "10px 18px",
                    borderRadius: "10px",
                    border: "none",
                    background: "#f59e0b",
                    color: "#0f172a",
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  ৳{selectedBook.price} দিয়ে কিনুন (বিকাশ/নগদ)
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const bookToRead = selectedBook;
                    setSelectedBook(null);
                    setReadingBook(bookToRead);
                  }}
                  style={{
                    padding: "10px 18px",
                    borderRadius: "10px",
                    border: "none",
                    background: "#22c55e",
                    color: "#052e16",
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  ফ্রিতে পড়ুন
                </button>
              )}
            </div>
          </div>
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
