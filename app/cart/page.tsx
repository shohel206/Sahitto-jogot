
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import BottomNav from "@/components/BottomNav";
import EbookPurchaseModal from "@/components/EbookPurchaseModal";

interface CartItem {
  id: string;
  title: string;
  author_name: string;
  description: string | null;
  category: string;
  cover_url: string | null;
  is_paid: boolean;
  price: number;
}

const CART_KEY = "sahitto_boijhuli_cart";

function toBanglaNumber(num: number): string {
  const map: Record<string, string> = {
    "0": "০",
    "1": "১",
    "2": "২",
    "3": "৩",
    "4": "৪",
    "5": "৫",
    "6": "৬",
    "7": "৭",
    "8": "৮",
    "9": "৯",
  };
  return String(num).replace(/\d/g, (d) => map[d] || d);
}

export default function CartPage() {
  const [items, setItems] = useState<CartItem[]>([]);
  const [buyingBook, setBuyingBook] = useState<CartItem | null>(null);

  const loadCart = () => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      setItems(Array.isArray(parsed) ? parsed : []);
    } catch {
      setItems([]);
    }
  };

  useEffect(() => {
    loadCart();
    window.addEventListener("storage", loadCart);
    window.addEventListener("focus", loadCart);
    return () => {
      window.removeEventListener("storage", loadCart);
      window.removeEventListener("focus", loadCart);
    };
  }, []);

  const removeFromCart = (id: string) => {
    setItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      try {
        localStorage.setItem(CART_KEY, JSON.stringify(next));
        window.dispatchEvent(new Event("storage"));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const totalAmount = items.reduce(
    (sum, item) => sum + (item.is_paid ? Number(item.price || 0) : 0),
    0
  );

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
        <h1 style={{ margin: 0, fontSize: "20px", fontWeight: 700, color: "#38bdf8" }}>
          🛒 কার্ট ({toBanglaNumber(items.length)})
        </h1>
        <div style={{ display: "flex", gap: "8px" }}>
          <Link
            href="/shelf"
            style={{
              padding: "6px 12px",
              borderRadius: "999px",
              border: "1px solid #334155",
              background: "#0f172a",
              color: "#fde68a",
              textDecoration: "none",
              fontSize: "12px",
              fontWeight: 700,
            }}
          >
            🎒 বইঝুলি
          </Link>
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
            + বই যোগ করুন
          </Link>
        </div>
      </header>

      <main style={{ maxWidth: "780px", margin: "0 auto", padding: "16px" }}>
        {items.length === 0 ? (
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
            <div style={{ fontSize: "36px", marginBottom: "10px" }}>🛒</div>
            <h2 style={{ margin: "0 0 8px", fontSize: "18px" }}>আপনার কার্ট খালি</h2>
            <p style={{ margin: "0 0 18px", fontSize: "13px", color: "#94a3b8" }}>
              ইবুক ব্রাউজ করে যে বইগুলো কিনতে চান, সেগুলো কার্টে যোগ করুন।
            </p>
            <Link
              href="/ebooks"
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
              ইবুক দেখুন
            </Link>
          </div>
        ) : (
          <>
            <div style={{ display: "grid", gap: "12px", marginBottom: "18px" }}>
              {items.map((book) => (
                <div
                  key={book.id}
                  style={{
                    display: "flex",
                    gap: "12px",
                    alignItems: "center",
                    background: "#0f172a",
                    border: "1px solid #1e293b",
                    borderRadius: "14px",
                    padding: "12px",
                  }}
                >
                  <div
                    style={{
                      width: "58px",
                      height: "78px",
                      borderRadius: "8px",
                      overflow: "hidden",
                      background: "#020617",
                      flexShrink: 0,
                    }}
                  >
                    {book.cover_url ? (
                      <img
                        src={book.cover_url}
                        alt={book.title}
                        style={{ width: "100%", height: "100%", objectFit: "cover" }}
                      />
                    ) : null}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: "15px" }}>{book.title}</div>
                    <div style={{ fontSize: "12px", color: "#94a3b8" }}>{book.author_name}</div>
                    <div style={{ fontSize: "13px", color: "#fbbf24", fontWeight: 700, marginTop: "4px" }}>
                      {book.is_paid ? `৳${toBanglaNumber(Number(book.price || 0))}` : "ফ্রি"}
                    </div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                    {book.is_paid && (
                      <button
                        type="button"
                        onClick={() => setBuyingBook(book)}
                        style={{
                          padding: "7px 12px",
                          borderRadius: "8px",
                          border: "none",
                          background: "#22c55e",
                          color: "#052e16",
                          fontWeight: 700,
                          fontSize: "12px",
                          cursor: "pointer",
                        }}
                      >
                        কিনুন
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => removeFromCart(book.id)}
                      style={{
                        padding: "7px 12px",
                        borderRadius: "8px",
                        border: "1px solid #ef4444",
                        background: "rgba(239,68,68,0.12)",
                        color: "#fca5a5",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      সরান
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div
              style={{
                background: "#0f172a",
                border: "1px solid #334155",
                borderRadius: "14px",
                padding: "16px",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <div style={{ fontSize: "12px", color: "#94a3b8" }}>মোট মূল্য</div>
                <div style={{ fontSize: "20px", fontWeight: 800, color: "#86efac" }}>
                  ৳{toBanglaNumber(totalAmount)}
                </div>
              </div>
              <div style={{ fontSize: "12px", color: "#94a3b8" }}>
                কেনার পর বইঝুলিতে যুক্ত হবে
              </div>
            </div>
          </>
        )}
      </main>

      {buyingBook && (
        <EbookPurchaseModal
          ebookId={buyingBook.id}
          title={buyingBook.title}
          price={buyingBook.price}
          onClose={() => setBuyingBook(null)}
          onSuccess={() => {
            const purchasedId = buyingBook.id;
            removeFromCart(purchasedId);
            setBuyingBook(null);
          }}
        />
      )}

      <BottomNav />
    </div>
  );
}
