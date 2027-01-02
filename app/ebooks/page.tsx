
"use client";

import React, { useEffect, useMemo, useState } from "react";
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
  original_price?: number | null;
  discount_percent?: number;
  content?: string;
  created_at?: string;
}

type BrowseTab =
  | "all"
  | "weekly"
  | "monthly"
  | "bestseller"
  | "new"
  | "categories"
  | "discount"
  | "budget";

type AllSubFilter = "all" | "paid" | "free";

const CART_KEY = "sahitto_boijhuli_cart";

const TABS: Array<{ key: BrowseTab; label: string }> = [
  { key: "all", label: "সব ইবুক" },
  { key: "weekly", label: "সপ্তাহে জনপ্রিয়" },
  { key: "monthly", label: "মাসে জনপ্রিয়" },
  { key: "bestseller", label: "বেস্ট সেলার" },
  { key: "new", label: "নতুন বই" },
  { key: "categories", label: "ক্যাটাগরি" },
  { key: "discount", label: "ডিসকাউন্ট" },
  { key: "budget", label: "স্বল্পদামী (৳১০)" },
];

export default function EbooksPage() {
  const [ebooks, setEbooks] = useState<EbookItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<BrowseTab>("all");
  const [showAllSubTabs, setShowAllSubTabs] = useState(true);
  const [allSubFilter, setAllSubFilter] = useState<AllSubFilter>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("সব");
  const [selectedBook, setSelectedBook] = useState<EbookItem | null>(null);
  const [readingBook, setReadingBook] = useState<EbookItem | null>(null);
  const [buyingBook, setBuyingBook] = useState<EbookItem | null>(null);
  const [modalError, setModalError] = useState(false);
  const [cartNotice, setCartNotice] = useState<string | null>(null);
  const [cartIds, setCartIds] = useState<string[]>([]);

  const [pullStartY, setPullStartY] = useState<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<"bkash" | "nagad">("bkash");
  const [buyerName, setBuyerName] = useState("");
  const [buyerContact, setBuyerContact] = useState("");
  const [senderNumber, setSenderNumber] = useState("");
  const [trxId, setTrxId] = useState("");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderStatus, setOrderStatus] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const syncCartIds = () => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const list: EbookItem[] = raw ? JSON.parse(raw) : [];
      setCartIds(Array.isArray(list) ? list.map((item) => item.id) : []);
    } catch {
      setCartIds([]);
    }
  };

  const loadEbooks = async (isManualRefresh = false) => {
    if (isManualRefresh) setRefreshing(true);
    try {
      const res = await fetch("/api/ebooks", { cache: "no-store" });
      const data = await res.json();
      setEbooks(Array.isArray(data.ebooks) ? data.ebooks : []);
    } catch {
      setEbooks([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setPullDistance(0);
      setPullStartY(null);
    }
  };

  const handleShareBook = async (book: EbookItem) => {
    const shareUrl = `${window.location.origin}/ebooks?book=${encodeURIComponent(book.id)}`;
    const shareText = `“${book.title}” — ${book.author_name} | সাহিত্য জগৎ`;
    try {
      if (navigator.share) {
        await navigator.share({ title: book.title, text: shareText, url: shareUrl });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
        setCartNotice("✅ বইয়ের লিংক কপি হয়েছে!");
        setTimeout(() => setCartNotice(null), 2400);
      }
    } catch {
      // ignore
    }
  };

  const handleGiftBook = (book: EbookItem) => {
    setCartNotice(
      `🎁 “${book.title}” গিফট পাঠাতে এখনই কিনুন বাটনে ক্লিক করে বন্ধুর নম্বর/ইমেইল দিন।`
    );
    setTimeout(() => setCartNotice(null), 3200);
  };

  const handleReadSample = (book: EbookItem) => {
    const sampleContent = book.content
      ? book.content.slice(0, 600) +
        (book.content.length > 600 ? "\n\n... (সম্পূর্ণ পড়তে বইটি কিনুন)" : "")
      : `${book.description || "এই বইটির সংক্ষিপ্ত নমুনা।"}\n\n... (সম্পূর্ণ পড়তে বইটি কিনুন)`;
    setSelectedBook(null);
    setReadingBook({ ...book, content: sampleContent, is_paid: false });
  };

  const handleAddToBoijhuli = (book: EbookItem) => {
    try {
      const raw = localStorage.getItem(CART_KEY);
      const list: EbookItem[] = raw ? JSON.parse(raw) : [];
      const exists = list.some((item) => item.id === book.id);

      let nextList: EbookItem[];
      if (exists) {
        nextList = list.filter((item) => item.id !== book.id);
        setCartNotice(`🗑️ "${book.title}" কার্ট থেকে সরানো হয়েছে।`);
      } else {
        nextList = [
          {
            id: book.id,
            title: book.title,
            author_name: book.author_name,
            description: book.description,
            category: book.category,
            cover_url: book.cover_url,
            is_paid: book.is_paid,
            price: book.price,
          },
          ...list,
        ];
        setCartNotice(`✅ "${book.title}" কার্টে যোগ হয়েছে!`);
      }

      localStorage.setItem(CART_KEY, JSON.stringify(nextList));
      setCartIds(nextList.map((item) => item.id));
      window.dispatchEvent(new Event("storage"));
      setTimeout(() => setCartNotice(null), 2600);
    } catch {
      setCartNotice("কার্ট আপডেট করা যায়নি।");
    }
  };

  useEffect(() => {
    loadEbooks(false);
    syncCartIds();
    window.addEventListener("storage", syncCartIds);
    window.addEventListener("focus", syncCartIds);
    return () => {
      window.removeEventListener("storage", syncCartIds);
      window.removeEventListener("focus", syncCartIds);
    };
  }, []);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (window.scrollY <= 2 && e.touches.length === 1) {
      setPullStartY(e.touches[0].clientY);
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (pullStartY === null || window.scrollY > 2) return;
    const delta = e.touches[0].clientY - pullStartY;
    if (delta > 0) {
      setPullDistance(Math.min(delta * 0.55, 96));
    }
  };

  const handleTouchEnd = () => {
    if (pullDistance >= 52 && !refreshing) {
      loadEbooks(true);
    } else {
      setPullDistance(0);
      setPullStartY(null);
    }
  };

  const categories = useMemo(() => {
    const map = new Map<string, number>();
    for (const b of ebooks) {
      const cat = b.category || "অন্যান্য";
      map.set(cat, (map.get(cat) || 0) + 1);
    }
    return Array.from(map.entries());
  }, [ebooks]);

  const displayedBooks = useMemo(() => {
    const list = [...ebooks];
    switch (activeTab) {
      case "all":
        if (allSubFilter === "paid") return list.filter((b) => b.is_paid);
        if (allSubFilter === "free") return list.filter((b) => !b.is_paid);
        return list;
      case "discount":
        return list.filter(
          (b) =>
            b.is_paid &&
            (Number(b.discount_percent || 0) > 0 ||
              (b.original_price != null && Number(b.original_price) > Number(b.price)))
        );
      case "budget":
        return list.filter(
          (b) => b.is_paid && Number(b.price || 0) > 0 && Number(b.price || 0) <= 10
        );
      case "bestseller":
        return list
          .filter((b) => b.is_paid)
          .sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
      case "new":
        return list.sort((a, b) =>
          String(b.created_at || "").localeCompare(String(a.created_at || ""))
        );
      case "monthly":
        return [...list].reverse();
      case "categories":
        if (selectedCategory === "সব") return list;
        return list.filter((b) => (b.category || "অন্যান্য") === selectedCategory);
      default:
        return list;
    }
  }, [ebooks, activeTab, allSubFilter, selectedCategory]);

  const handleFallbackOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyingBook) return;
    setSubmittingOrder(true);
    setOrderStatus(null);
    try {
      const res = await fetch("/api/ebooks/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ebook_id: buyingBook.id,
          buyer_name: buyerName.trim(),
          buyer_contact: buyerContact.trim(),
          payment_method: paymentMethod,
          sender_number: senderNumber.trim(),
          trx_id: trxId.trim(),
          amount: buyingBook.price,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "অর্ডার জমা দেওয়া যায়নি।");
      setOrderStatus({
        type: "success",
        text: "✅ পেমেন্ট তথ্য জমা হয়েছে! অ্যাডমিন যাচাই করে Approve করলেই বই পড়তে পারবেন।",
      });
      setSenderNumber("");
      setTrxId("");
    } catch (err) {
      setOrderStatus({
        type: "error",
        text: err instanceof Error ? err.message : "জমা দেওয়া যায়নি।",
      });
    } finally {
      setSubmittingOrder(false);
    }
  };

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
    <div
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={{
        minHeight: "100vh",
        background: "#090d16",
        color: "#f8fafc",
        paddingBottom: "88px",
        overscrollBehaviorY: "contain",
      }}
    >
      {(pullDistance > 0 || refreshing) && (
        <div
          style={{
            height: `${refreshing ? 46 : pullDistance}px`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: "12px",
            color: "#38bdf8",
            background: "#0b1220",
            transition: pullStartY === null ? "height 0.2s ease" : "none",
          }}
        >
          {refreshing
            ? "🔄 রিফ্রেশ হচ্ছে..."
            : pullDistance >= 52
            ? "⬆️ ছেড়ে দিন, রিফ্রেশ হবে"
            : "⬇️ নিচে টানুন রিফ্রেশ করতে"}
        </div>
      )}

      <header
        style={{
          position: "sticky",
          top: 0,
          zIndex: 20,
          background: "#090d16",
          borderBottom: "1px solid #1e293b",
        }}
      >
        <div
          style={{
            padding: "14px 16px 8px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h1 style={{ margin: 0, fontSize: "21px", fontWeight: 700, color: "#f59e0b" }}>
            ব্রাউজ
          </h1>
          <button
            type="button"
            onClick={() => loadEbooks(true)}
            disabled={refreshing}
            style={{
              padding: "6px 11px",
              borderRadius: "999px",
              border: "1px solid #334155",
              background: "#0f172a",
              color: "#38bdf8",
              fontSize: "12px",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {refreshing ? "রিফ্রেশ হচ্ছে..." : "🔄 রিফ্রেশ"}
          </button>
        </div>

        <div style={{ display: "flex", gap: "18px", padding: "0 16px", overflowX: "auto" }}>
          {TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setActiveTab(tab.key);
                  setShowAllSubTabs(tab.key === "all");
                }}
                style={{
                  background: "transparent",
                  border: "none",
                  borderBottom: isActive ? "2.5px solid #38bdf8" : "2.5px solid transparent",
                  color: isActive ? "#f8fafc" : "#94a3b8",
                  fontWeight: isActive ? 700 : 500,
                  fontSize: "14px",
                  padding: "10px 2px",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === "all" && showAllSubTabs && (
          <div style={{ display: "flex", gap: "8px", padding: "8px 16px 10px", background: "#0b1220" }}>
            {(["all", "paid", "free"] as const).map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => setAllSubFilter(sub)}
                style={{
                  padding: "5px 12px",
                  borderRadius: "999px",
                  border: allSubFilter === sub ? "1px solid #38bdf8" : "1px solid #334155",
                  background: allSubFilter === sub ? "rgba(56,189,248,0.16)" : "#0f172a",
                  color: "#f8fafc",
                  fontSize: "12px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {sub === "all" ? "সব" : sub === "paid" ? "পেইড" : "ফ্রি"}
              </button>
            ))}
          </div>
        )}

        {activeTab === "categories" && (
          <div
            style={{
              display: "flex",
              gap: "8px",
              padding: "8px 16px 10px",
              background: "#0b1220",
              overflowX: "auto",
            }}
          >
            <button
              type="button"
              onClick={() => setSelectedCategory("সব")}
              style={{
                padding: "5px 12px",
                borderRadius: "999px",
                border: selectedCategory === "সব" ? "1px solid #38bdf8" : "1px solid #334155",
                background: "#0f172a",
                color: "#f8fafc",
                fontSize: "12px",
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              সব ({ebooks.length})
            </button>
            {categories.map(([cat, count]) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                style={{
                  padding: "5px 12px",
                  borderRadius: "999px",
                  border: selectedCategory === cat ? "1px solid #38bdf8" : "1px solid #334155",
                  background: "#0f172a",
                  color: "#f8fafc",
                  fontSize: "12px",
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                }}
              >
                {cat} ({count})
              </button>
            ))}
          </div>
        )}
      </header>

      <main style={{ maxWidth: "1020px", margin: "0 auto", padding: "14px" }}>
        {cartNotice && (
          <div
            style={{
              position: "fixed",
              bottom: "76px",
              left: "50%",
              transform: "translateX(-50%)",
              zIndex: 10001,
              background: "#0f172a",
              border: "1px solid #f59e0b",
              color: "#fde68a",
              padding: "9px 16px",
              borderRadius: "999px",
              fontSize: "13px",
              fontWeight: 700,
              boxShadow: "0 10px 28px rgba(0,0,0,0.45)",
              whiteSpace: "nowrap",
            }}
          >
            {cartNotice}
          </div>
        )}

        {loading ? (
          <p style={{ color: "#94a3b8" }}>ইবুক লোড হচ্ছে...</p>
        ) : displayedBooks.length === 0 ? (
          <div
            style={{
              background: "#0f172a",
              border: "1px solid #1e293b",
              borderRadius: "14px",
              padding: "28px",
              textAlign: "center",
              color: "#94a3b8",
            }}
          >
            এই বিভাগে এখনো কোনো ইবুক নেই।
          </div>
        ) : (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
              gap: "12px",
            }}
          >
            {displayedBooks.map((book) => {
              const discountPct = Number(book.discount_percent || 0);
              const currentPrice = Number(book.price || 0);
              const rawOriginal =
                book.original_price != null && Number(book.original_price) > 0
                  ? Number(book.original_price)
                  : discountPct > 0 && discountPct < 100 && currentPrice > 0
                  ? Math.round(currentPrice / (1 - discountPct / 100))
                  : null;
              const hasDiscount =
                book.is_paid &&
                (discountPct > 0 || (rawOriginal != null && rawOriginal > currentPrice));

              return (
                <article
                  key={book.id}
                  onClick={() => setSelectedBook(book)}
                  style={{ cursor: "pointer", display: "flex", flexDirection: "column", gap: "6px" }}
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
                        fontSize: "11px",
                        fontWeight: 800,
                        background: book.is_paid ? "#ea580c" : "#16a34a",
                        color: "#fff",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "5px",
                      }}
                    >
                      {book.is_paid ? (
                        hasDiscount && rawOriginal != null && rawOriginal > currentPrice ? (
                          <>
                            <span>{currentPrice.toLocaleString("bn-BD")}৳</span>
                            <del style={{ opacity: 0.85, fontWeight: 600 }}>
                              {rawOriginal.toLocaleString("bn-BD")}৳
                            </del>
                          </>
                        ) : (
                          <span>{currentPrice.toLocaleString("bn-BD")}৳</span>
                        )
                      ) : (
                        "ফ্রি"
                      )}
                    </span>

                    {hasDiscount && (
                      <span
                        style={{
                          position: "absolute",
                          right: "6px",
                          top: "6px",
                          padding: "2px 6px",
                          borderRadius: "6px",
                          fontSize: "10px",
                          fontWeight: 800,
                          background: "#dc2626",
                          color: "#fff",
                        }}
                      >
                        -{discountPct || 10}%
                      </span>
                    )}
                  </div>

                  <h2 style={{ margin: 0, fontSize: "13px", fontWeight: 700, lineHeight: 1.3 }}>
                    {book.title}
                  </h2>
                  <div style={{ fontSize: "11px", color: "#94a3b8" }}>{book.author_name}</div>
                </article>
              );
            })}
          </div>
        )}

        {selectedBook && (
          <div
            onClick={() => setSelectedBook(null)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 9999,
              background: "rgba(0,0,0,0.88)",
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              padding: "10px",
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: "100%",
                maxWidth: "520px",
                maxHeight: "90vh",
                overflowY: "auto",
                background: "#0f172a",
                border: "1px solid #334155",
                borderRadius: "20px",
                padding: "18px 16px 20px",
                color: "#f8fafc",
                position: "relative",
              }}
            >
              <button
                type="button"
                onClick={() => setSelectedBook(null)}
                style={{
                  position: "absolute",
                  top: "14px",
                  right: "14px",
                  background: "rgba(15,23,42,0.8)",
                  border: "1px solid #334155",
                  color: "#cbd5e1",
                  borderRadius: "999px",
                  width: "32px",
                  height: "32px",
                  fontSize: "16px",
                  cursor: "pointer",
                }}
              >
                ✕
              </button>

              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  textAlign: "center",
                  marginBottom: "14px",
                }}
              >
                <div
                  style={{
                    width: "130px",
                    aspectRatio: "3 / 4.3",
                    borderRadius: "10px",
                    overflow: "hidden",
                    border: "2px solid #f59e0b",
                    background: "#020617",
                    marginBottom: "12px",
                    boxShadow: "0 10px 28px rgba(0,0,0,0.5)",
                  }}
                >
                  {selectedBook.cover_url ? (
                    <img
                      src={selectedBook.cover_url}
                      alt={selectedBook.title}
                      style={{ width: "100%", height: "100%", objectFit: "cover" }}
                    />
                  ) : (
                    <div style={{ padding: "12px", fontSize: "13px", color: "#fbbf24" }}>
                      {selectedBook.title}
                    </div>
                  )}
                </div>

                <h2 style={{ margin: "0 0 4px", fontSize: "20px", fontWeight: 800, color: "#f8fafc" }}>
                  {selectedBook.title}
                </h2>
                <div style={{ fontSize: "14px", color: "#cbd5e1", marginBottom: "8px" }}>
                  {selectedBook.author_name}
                </div>
                <div
                  style={{
                    display: "flex",
                    gap: "6px",
                    flexWrap: "wrap",
                    justifyContent: "center",
                    marginBottom: "8px",
                  }}
                >
                  <span
                    style={{
                      padding: "3px 10px",
                      borderRadius: "999px",
                      background: "#fef3c7",
                      color: "#78350f",
                      fontSize: "11px",
                      fontWeight: 700,
                    }}
                  >
                    {selectedBook.category || "অন্যান্য"}
                  </span>
                </div>
                <div style={{ fontSize: "22px", fontWeight: 800, color: "#f8fafc" }}>
                  {selectedBook.is_paid ? (
                    <>
                      <span>{Number(selectedBook.price || 0).toLocaleString("bn-BD")}৳</span>
                      {selectedBook.original_price != null &&
                        Number(selectedBook.original_price) > Number(selectedBook.price) && (
                          <del
                            style={{
                              marginLeft: "8px",
                              fontSize: "14px",
                              color: "#94a3b8",
                              fontWeight: 600,
                            }}
                          >
                            {Number(selectedBook.original_price).toLocaleString("bn-BD")}৳
                          </del>
                        )}
                    </>
                  ) : (
                    <span style={{ color: "#86efac", fontSize: "18px" }}>ফ্রি ইবুক</span>
                  )}
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: "8px",
                  padding: "12px 0",
                  borderTop: "1px solid #1e293b",
                  borderBottom: "1px solid #1e293b",
                  marginBottom: "14px",
                }}
              >
                {(() => {
                  const inCart = cartIds.includes(selectedBook.id);
                  return (
                    <button
                      type="button"
                      onClick={() => handleAddToBoijhuli(selectedBook)}
                      style={{
                        background: "transparent",
                        border: "none",
                        color: inCart ? "#fca5a5" : "#cbd5e1",
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        gap: "5px",
                        fontSize: "12px",
                        fontWeight: inCart ? 700 : 500,
                        cursor: "pointer",
                      }}
                    >
                      <span style={{ fontSize: "20px" }}>{inCart ? "🗑️" : "🛒"}</span>
                      <span>{inCart ? "কার্ট থেকে সরান" : "কার্টে যোগ করুন"}</span>
                    </button>
                  );
                })()}

                <button
                  type="button"
                  onClick={() => handleGiftBook(selectedBook)}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "#cbd5e1",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "5px",
                    fontSize: "12px",
                    cursor: "pointer",
                  }}
                >
                  <span style={{ fontSize: "20px" }}>🎁</span>
                  <span>গিফট পাঠান</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleShareBook(selectedBook)}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "#cbd5e1",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    gap: "5px",
                    fontSize: "12px",
                    cursor: "pointer",
                  }}
                >
                  <span style={{ fontSize: "20px" }}>🔗</span>
                  <span>শেয়ার করুন</span>
                </button>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "10px",
                  marginBottom: "16px",
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (selectedBook.is_paid) {
                      handleReadSample(selectedBook);
                    } else {
                      const b = selectedBook;
                      setSelectedBook(null);
                      setReadingBook(b);
                    }
                  }}
                  style={{
                    padding: "12px 10px",
                    borderRadius: "999px",
                    border: "none",
                    background: "#dbeafe",
                    color: "#0f172a",
                    fontWeight: 800,
                    fontSize: "14px",
                    cursor: "pointer",
                  }}
                >
                  {selectedBook.is_paid ? "একটু পড়ুন" : "📖 ফ্রিতে পড়ুন"}
                </button>

                {selectedBook.is_paid ? (
                  <button
                    type="button"
                    onClick={() => {
                      const b = selectedBook;
                      setSelectedBook(null);
                      setModalError(false);
                      setOrderStatus(null);
                      setBuyingBook(b);
                    }}
                    style={{
                      padding: "12px 10px",
                      borderRadius: "999px",
                      border: "none",
                      background: "#38bdf8",
                      color: "#0f172a",
                      fontWeight: 800,
                      fontSize: "14px",
                      cursor: "pointer",
                    }}
                  >
                    এখনই কিনুন
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleAddToBoijhuli(selectedBook)}
                    style={{
                      padding: "12px 10px",
                      borderRadius: "999px",
                      border: "none",
                      background: cartIds.includes(selectedBook.id) ? "#ef4444" : "#22c55e",
                      color: cartIds.includes(selectedBook.id) ? "#fff" : "#052e16",
                      fontWeight: 800,
                      fontSize: "14px",
                      cursor: "pointer",
                    }}
                  >
                    {cartIds.includes(selectedBook.id) ? "কার্ট থেকে সরান" : "কার্টে যোগ করুন"}
                  </button>
                )}
              </div>

              <div
                style={{
                  background: "#020617",
                  border: "1px solid #1e293b",
                  borderRadius: "12px",
                  padding: "12px",
                }}
              >
                <div style={{ fontSize: "14px", fontWeight: 700, color: "#f8fafc", marginBottom: "6px" }}>
                  বইটি সম্পর্কে
                </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: "13px",
                    color: "#cbd5e1",
                    lineHeight: 1.75,
                    whiteSpace: "pre-line",
                  }}
                >
                  {selectedBook.description || "এই ইবুকটির সিনোপসিস এখনো যুক্ত করা হয়নি।"}
                </p>
              </div>
            </div>
          </div>
        )}

        {buyingBook && !modalError && (
          <EbookPurchaseModal
            ebookId={buyingBook.id}
            title={buyingBook.title}
            price={buyingBook.price}
            onClose={() => setBuyingBook(null)}
          />
        )}

        {buyingBook && modalError && (
          <div
            onClick={() => setBuyingBook(null)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 10000,
              background: "rgba(0,0,0,0.82)",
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
                maxWidth: "430px",
                background: "#0f172a",
                border: "1px solid #334155",
                borderRadius: "16px",
                padding: "20px",
                color: "#f8fafc",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "10px",
                }}
              >
                <h2 style={{ margin: 0, fontSize: "18px", color: "#f59e0b" }}>
                  ইবুক কিনুন (৳{buyingBook.price})
                </h2>
                <button
                  type="button"
                  onClick={() => setBuyingBook(null)}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "#94a3b8",
                    fontSize: "20px",
                    cursor: "pointer",
                  }}
                >
                  ✕
                </button>
              </div>
              <p style={{ margin: "0 0 12px", fontSize: "13px", color: "#fde68a" }}>
                বিকাশ (পার্সোনাল): <strong>01857732876</strong> • নগদ (পার্সোনাল):{" "}
                <strong>01683393796</strong>
              </p>
              <form
                onSubmit={handleFallbackOrderSubmit}
                style={{ display: "flex", flexDirection: "column", gap: "10px" }}
              >
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as "bkash" | "nagad")}
                  style={{
                    padding: "10px",
                    borderRadius: "10px",
                    border: "1px solid #334155",
                    background: "#020617",
                    color: "#f8fafc",
                  }}
                >
                  <option value="bkash">বিকাশ (01857732876)</option>
                  <option value="nagad">নগদ (01683393796)</option>
                </select>
                <input
                  type="text"
                  placeholder="আপনার নাম"
                  value={buyerName}
                  onChange={(e) => setBuyerName(e.target.value)}
                  required
                  style={{
                    padding: "10px",
                    borderRadius: "10px",
                    border: "1px solid #334155",
                    background: "#020617",
                    color: "#f8fafc",
                  }}
                />
                <input
                  type="text"
                  placeholder="ফোন বা ইমেইল"
                  value={buyerContact}
                  onChange={(e) => setBuyerContact(e.target.value)}
                  required
                  style={{
                    padding: "10px",
                    borderRadius: "10px",
                    border: "1px solid #334155",
                    background: "#020617",
                    color: "#f8fafc",
                  }}
                />
                <input
                  type="text"
                  placeholder="যে নম্বর থেকে টাকা পাঠিয়েছেন"
                  value={senderNumber}
                  onChange={(e) => setSenderNumber(e.target.value)}
                  required
                  style={{
                    padding: "10px",
                    borderRadius: "10px",
                    border: "1px solid #334155",
                    background: "#020617",
                    color: "#f8fafc",
                  }}
                />
                <input
                  type="text"
                  placeholder="Transaction ID (TrxID)"
                  value={trxId}
                  onChange={(e) => setTrxId(e.target.value)}
                  required
                  style={{
                    padding: "10px",
                    borderRadius: "10px",
                    border: "1px solid #334155",
                    background: "#020617",
                    color: "#f8fafc",
                  }}
                />
                {orderStatus && (
                  <div
                    style={{
                      padding: "10px",
                      borderRadius: "10px",
                      fontSize: "13px",
                      background:
                        orderStatus.type === "success"
                          ? "rgba(34,197,94,0.15)"
                          : "rgba(239,68,68,0.15)",
                      color: orderStatus.type === "success" ? "#86efac" : "#fca5a5",
                    }}
                  >
                    {orderStatus.text}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={submittingOrder}
                  style={{
                    padding: "11px",
                    borderRadius: "10px",
                    border: "none",
                    background: "#f59e0b",
                    color: "#0f172a",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {submittingOrder ? "জমা হচ্ছে..." : "পেমেন্ট তথ্য জমা দিন"}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
