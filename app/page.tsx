
"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import InstallButton from "@/InstallButton";
import NotificationBell from "@/components/NotificationBell";
import AppMenuDrawer from "@/components/AppMenuDrawer";
import BottomNav from "@/components/BottomNav";
import WelcomePetalSplash from "@/components/WelcomePetalSplash";

interface Book {
  id: string;
  title: string;
  author_name: string | null;
  category?: string | null;
  content: string | null;
  cover_url: string | null;
  likes_count?: number | null;
  views_count?: number | null;
  created_at?: string;
}

const PAGE_SIZE = 12;
const CATEGORIES = ["সব", "গল্প", "উপন্যাস", "কবিতা", "প্রবন্ধ", "হরর", "থ্রিলার", "অন্যান্য"];

function getReadingTime(content: string | null): number {
  if (!content) return 1;
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 180));
}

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

export default function HomePage() {
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [userName, setUserName] = useState<string | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [trendingBooks, setTrendingBooks] = useState<Book[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("সব");
  const [feedMode, setFeedMode] = useState<"all" | "following">("all");
  const [sortBy, setSortBy] = useState<"latest" | "popular" | "views">("latest");
  const [loadingBooks, setLoadingBooks] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [page, setPage] = useState(0);
  const [booksError, setBooksError] = useState<string | null>(null);

  // নিচে টান দিলে রিফ্রেশ (Pull-to-Refresh) স্টেট
  const [pullStartY, setPullStartY] = useState<number | null>(null);
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [cartCount, setCartCount] = useState(0);

  function applyUser(
    user: { id: string; email?: string | null; user_metadata?: Record<string, unknown> } | null
  ) {
    if (!user) {
      setUserId(null);
      setUserEmail(null);
      setUserName(null);
      return;
    }
    setUserId(user.id);
    setUserEmail(user.email ?? null);
    const metaName =
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.user_metadata?.username;
    setUserName(metaName ? String(metaName) : null);
  }

  async function fetchTrending() {
    try {
      const { data } = await supabase
        .from("books")
        .select(
          "id, title, author_name, category, content, cover_url, likes_count, views_count, created_at"
        )
        .order("likes_count", { ascending: false })
        .limit(5);
      setTrendingBooks((data as Book[]) ?? []);
    } catch {
      // ট্রেন্ডিং লোড ব্যর্থ হলে আগের স্টেট রাখা হবে
    }
  }

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      applyUser(data.user ?? null);
    });

    fetchTrending();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      applyUser(session?.user ?? null);
    });

    const updateCartCount = () => {
      try {
        const raw = localStorage.getItem("sahitto_boijhuli_cart");
        const parsed = raw ? JSON.parse(raw) : [];
        setCartCount(Array.isArray(parsed) ? parsed.length : 0);
      } catch {
        setCartCount(0);
      }
    };

    updateCartCount();
    window.addEventListener("storage", updateCartCount);
    window.addEventListener("focus", updateCartCount);

    return () => {
      listener.subscription.unsubscribe();
      window.removeEventListener("storage", updateCartCount);
      window.removeEventListener("focus", updateCartCount);
    };
  }, []);

  async function handleShareApp() {
    if (typeof window === "undefined") return;
    const url = window.location.origin;
    const text = "“সাহিত্য জগৎ” — বাংলা গল্প, উপন্যাস ও কবিতার চমৎকার প্ল্যাটফর্ম! আপনিও ঘুরে আসুন:";
    try {
      if (navigator.share) {
        await navigator.share({
          title: "সাহিত্য জগৎ",
          text,
          url,
        });
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`);
      }
    } catch {
      // ইউজার শেয়ার বাতিল করলে কিছু করার নেই
    }
  }

  async function fetchBooks(
    pageIndex: number,
    query: string,
    category: string,
    sort: "latest" | "popular" | "views",
    mode: "all" | "following",
    append: boolean
  ) {
    if (append) {
      setLoadingMore(true);
    } else {
      setLoadingBooks(true);
    }
    setBooksError(null);

    try {
      const from = pageIndex * PAGE_SIZE;
      const to = from + PAGE_SIZE - 1;

      let followingIds: string[] = [];
      if (mode === "following") {
        if (!userId) {
          setBooks([]);
          setHasMore(false);
          setLoadingBooks(false);
          return;
        }
        const { data: fRows } = await supabase
          .from("follows")
          .select("following_id")
          .eq("follower_id", userId);
        followingIds = (fRows ?? []).map((r) => String(r.following_id));
        if (followingIds.length === 0) {
          setBooks([]);
          setHasMore(false);
          setLoadingBooks(false);
          return;
        }
      }

      const orderCol =
        sort === "popular"
          ? "likes_count"
          : sort === "views"
          ? "views_count"
          : "created_at";

      let dbQuery = supabase
        .from("books")
        .select(
          "id, title, author_name, category, content, cover_url, likes_count, views_count, created_at"
        )
        .order(orderCol, { ascending: false })
        .range(from, to);

      if (mode === "following" && followingIds.length > 0) {
        dbQuery = dbQuery.in("user_id", followingIds);
      }

      if (category && category !== "সব") {
        dbQuery = dbQuery.eq("category", category);
      }

      const trimmed = query.trim();
      if (trimmed) {
        dbQuery = dbQuery.or(
          `title.ilike.%${trimmed}%,author_name.ilike.%${trimmed}%`
        );
      }

      const { data, error } = await dbQuery;
      if (error) throw error;

      const fetched = (data as Book[]) ?? [];
      setBooks((prev) => (append ? [...prev, ...fetched] : fetched));
      setHasMore(fetched.length === PAGE_SIZE);
      setPage(pageIndex);
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "লেখাগুলো লোড করতে সমস্যা হয়েছে।";
      setBooksError(message);
    } finally {
      setLoadingBooks(false);
      setLoadingMore(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchBooks(0, searchQuery, selectedCategory, sortBy, feedMode, false);
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, selectedCategory, sortBy, feedMode, userId]);

  function handleLoadMore() {
    fetchBooks(page + 1, searchQuery, selectedCategory, sortBy, feedMode, true);
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  async function refreshHomeData() {
    setRefreshing(true);
    try {
      await Promise.all([
        fetchTrending(),
        fetchBooks(0, searchQuery, selectedCategory, sortBy, feedMode, false),
      ]);
    } finally {
      setRefreshing(false);
      setPullDistance(0);
      setPullStartY(null);
    }
  }

  function handleTouchStart(e: React.TouchEvent<HTMLElement>) {
    if (window.scrollY <= 2 && e.touches.length === 1) {
      setPullStartY(e.touches[0].clientY);
    }
  }

  function handleTouchMove(e: React.TouchEvent<HTMLElement>) {
    if (pullStartY === null || window.scrollY > 2) return;
    const delta = e.touches[0].clientY - pullStartY;
    if (delta > 0) {
      setPullDistance(Math.min(delta * 0.55, 96));
    }
  }

  function handleTouchEnd() {
    if (pullDistance >= 52 && !refreshing) {
      refreshHomeData();
    } else {
      setPullDistance(0);
      setPullStartY(null);
    }
  }

  return (
    <main
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      style={{
        minHeight: "100vh",
        background: "#0f172a",
        color: "#f8fafc",
        padding: "1.5rem",
        paddingBottom: "5.5rem",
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
            fontSize: "0.82rem",
            color: "#38bdf8",
            background: "#0b1220",
            borderRadius: "10px",
            marginBottom: "0.75rem",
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

      <div style={{ maxWidth: "820px", margin: "0 auto" }}>
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            paddingBottom: "0.9rem",
            borderBottom: "1px solid #334155",
            gap: "0.75rem",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.7rem", minWidth: 0 }}>
            <img
              src="/logo.svg"
              alt="সাহিত্য জগৎ লোগো"
              width={44}
              height={44}
              style={{
                borderRadius: "12px",
                flexShrink: 0,
                border: "1px solid rgba(56, 189, 248, 0.45)",
              }}
            />
            <div style={{ minWidth: 0 }}>
              <h1 style={{ margin: 0, fontSize: "1.45rem" }}>সাহিত্য জগৎ</h1>
              <p style={{ margin: "0.15rem 0 0", color: "#94a3b8", fontSize: "0.78rem" }}>
                বাংলা সাহিত্য ও বহু-লেখক প্রকাশনা প্ল্যাটফর্ম
              </p>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
              gap: "0.45rem",
              flexShrink: 0,
            }}
          >
            <Link
              href="/shelf"
              aria-label="বইঝুলি কার্ট"
              style={{
                position: "relative",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "36px",
                height: "36px",
                borderRadius: "10px",
                border: "1px solid #334155",
                background: "#1e293b",
                color: "#f8fafc",
                textDecoration: "none",
                fontSize: "1.05rem",
              }}
            >
              🛒
              {cartCount > 0 && (
                <span
                  style={{
                    position: "absolute",
                    top: "-6px",
                    right: "-6px",
                    minWidth: "18px",
                    height: "18px",
                    padding: "0 4px",
                    borderRadius: "999px",
                    background: "#ef4444",
                    color: "#ffffff",
                    fontSize: "0.68rem",
                    fontWeight: 800,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    lineHeight: 1,
                  }}
                >
                  {toBanglaNumber(cartCount)}
                </span>
              )}
            </Link>

            <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
              {!userEmail && (
                <Link
                  href="/auth"
                  style={{
                    padding: "0.45rem 0.8rem",
                    borderRadius: "8px",
                    background: "#38bdf8",
                    color: "#0f172a",
                    textDecoration: "none",
                    fontWeight: 700,
                    fontSize: "0.85rem",
                  }}
                >
                  লগইন
                </Link>
              )}
              <NotificationBell userId={userId} />
              <AppMenuDrawer
                userEmail={userEmail}
                onSignOut={handleSignOut}
                onShareApp={handleShareApp}
              />
            </div>
          </div>
        </header>

        <section style={{ marginTop: "1.25rem" }}>
          <div style={{ marginBottom: "0.85rem" }}>
            <InstallButton />
          </div>

          {/* বইটই স্টাইল রাউন্ডেড সার্চ বার */}
          <div style={{ marginBottom: "1rem" }}>
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="🔍 বই, গল্প, লেখক ইত্যাদি খুঁজুন..."
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "0.85rem 1.2rem",
                borderRadius: "999px",
                border: "1px solid #334155",
                background: "#1e293b",
                color: "#f8fafc",
                fontSize: "0.95rem",
                outline: "none",
              }}
            />
          </div>

          {/* ফিচার্ড ব্যানার / প্রোমো কার্ড */}
          <div
            style={{
              marginBottom: "1.25rem",
              padding: "1.25rem 1.4rem",
              borderRadius: "16px",
              background: "linear-gradient(135deg, #0284c7 0%, #6366f1 100%)",
              color: "#ffffff",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: "1rem",
              flexWrap: "wrap",
            }}
          >
            <div>
              <div style={{ fontSize: "0.8rem", fontWeight: 700, opacity: 0.9 }}>
                ✨ সাহিত্য জগৎ বিশেষ
              </div>
              <h2 style={{ margin: "0.25rem 0", fontSize: "1.25rem" }}>
                আপনার লেখা ছড়িয়ে দিন হাজারো পাঠকের কাছে
              </h2>
              <p style={{ margin: 0, fontSize: "0.86rem", opacity: 0.92 }}>
                গল্প, কবিতা বা ধারাবাহিক উপন্যাস লিখে আজই প্রকাশ করুন।
              </p>
            </div>
            <Link
              href="/write"
              style={{
                padding: "0.55rem 1.1rem",
                borderRadius: "999px",
                background: "#ffffff",
                color: "#0f172a",
                textDecoration: "none",
                fontWeight: 800,
                fontSize: "0.88rem",
              }}
            >
              ✍️ লেখা শুরু করুন
            </Link>
          </div>

          {/* বইটই স্টাইল ট্রেন্ডিং র‍্যাংকিং লিস্ট (১, ২, ৩...) */}
          {trendingBooks.length > 0 && !searchQuery.trim() && (
            <div
              id="trending"
              style={{
                marginBottom: "1.25rem",
                padding: "1.1rem 1.25rem",
                borderRadius: "14px",
                border: "1px solid #334155",
                background: "#1e293b",
              }}
            >
              <h2 style={{ margin: "0 0 0.85rem", fontSize: "1.15rem" }}>
                ⚡ ট্রেন্ডিং লেখাগুলো
              </h2>
              <div style={{ display: "grid", gap: "0.75rem" }}>
                {trendingBooks.map((tb, idx) => (
                  <Link
                    key={tb.id}
                    href={`/books/${tb.id}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "0.85rem",
                      textDecoration: "none",
                      color: "inherit",
                      padding: "0.55rem",
                      borderRadius: "10px",
                      background: "#0f172a",
                      border: "1px solid #334155",
                    }}
                  >
                    <div
                      style={{
                        width: "30px",
                        textAlign: "center",
                        fontSize: "1.5rem",
                        fontWeight: 900,
                        color: idx === 0 ? "#fbbf24" : idx === 1 ? "#cbd5e1" : "#38bdf8",
                        flexShrink: 0,
                      }}
                    >
                      {toBanglaNumber(idx + 1)}
                    </div>
                    {tb.cover_url ? (
                      <img
                        src={tb.cover_url}
                        alt={tb.title}
                        style={{
                          width: "52px",
                          height: "68px",
                          objectFit: "cover",
                          borderRadius: "8px",
                          flexShrink: 0,
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: "52px",
                          height: "68px",
                          borderRadius: "8px",
                          background: "linear-gradient(135deg, #1e293b, #334155)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          color: "#38bdf8",
                          fontWeight: 800,
                          fontSize: "1.2rem",
                          flexShrink: 0,
                        }}
                      >
                        {tb.title ? tb.title.charAt(0) : "স"}
                      </div>
                    )}
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: "0.98rem",
                          color: "#f8fafc",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {tb.title}
                      </div>
                      <div style={{ fontSize: "0.82rem", color: "#94a3b8", marginTop: "2px" }}>
                        {tb.author_name || "অজানা লেখক"}
                      </div>
                      <div style={{ fontSize: "0.78rem", color: "#fbbf24", marginTop: "4px" }}>
                        ❤️ {tb.likes_count || 0} &nbsp;•&nbsp; 👁️ {tb.views_count || 0}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          <p style={{ color: "#cbd5e1", marginTop: 0 }}>
            {userEmail
              ? `স্বাগত, ${userName || userEmail} — আপনি এখন লেখা প্রকাশ করতে পারেন।`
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
            <div style={{ display: "flex", gap: "0.5rem", marginBottom: "1rem", flexWrap: "wrap" }}>
              <button
                type="button"
                onClick={() => setFeedMode("all")}
                style={{
                  padding: "0.45rem 1rem",
                  borderRadius: "999px",
                  border: `1px solid ${feedMode === "all" ? "#38bdf8" : "#475569"}`,
                  background: feedMode === "all" ? "#38bdf8" : "#0f172a",
                  color: feedMode === "all" ? "#0f172a" : "#cbd5e1",
                  fontWeight: 700,
                  fontSize: "0.88rem",
                  cursor: "pointer",
                }}
              >
                📚 সকল লেখা
              </button>
              <button
                type="button"
                onClick={() => setFeedMode("following")}
                style={{
                  padding: "0.45rem 1rem",
                  borderRadius: "999px",
                  border: `1px solid ${feedMode === "following" ? "#22c55e" : "#475569"}`,
                  background: feedMode === "following" ? "#22c55e" : "#0f172a",
                  color: feedMode === "following" ? "#052e16" : "#cbd5e1",
                  fontWeight: 700,
                  fontSize: "0.88rem",
                  cursor: "pointer",
                }}
              >
                👥 যাদের ফলো করি
              </button>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "0.75rem",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "1rem",
              }}
            >
              <h2 style={{ margin: 0, fontSize: "1.15rem" }}>
                {feedMode === "following" ? "প্রিয় লেখকদের লেখা" : "প্রকাশিত বই ও গল্প"}
              </h2>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
                <button
                  type="button"
                  onClick={refreshHomeData}
                  disabled={refreshing}
                  style={{
                    padding: "0.48rem 0.75rem",
                    borderRadius: "8px",
                    border: "1px solid #38bdf8",
                    background: "#0f172a",
                    color: "#38bdf8",
                    fontSize: "0.85rem",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  {refreshing ? "রিফ্রেশ হচ্ছে..." : "🔄 রিফ্রেশ"}
                </button>
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as "latest" | "popular" | "views")}
                  style={{
                    padding: "0.5rem 0.7rem",
                    borderRadius: "8px",
                    border: "1px solid #475569",
                    background: "#0f172a",
                    color: "#f8fafc",
                    fontSize: "0.88rem",
                  }}
                >
                  <option value="latest">নতুন লেখা</option>
                  <option value="popular">জনপ্রিয় (লাইক)</option>
                  <option value="views">সর্বাধিক পঠিত</option>
                </select>
              </div>
            </div>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "0.5rem",
                marginBottom: "1.25rem",
              }}
            >
              {CATEGORIES.map((cat) => {
                const active = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    style={{
                      padding: "0.38rem 0.85rem",
                      borderRadius: "999px",
                      border: `1px solid ${active ? "#38bdf8" : "#475569"}`,
                      background: active ? "#38bdf8" : "#0f172a",
                      color: active ? "#0f172a" : "#cbd5e1",
                      cursor: "pointer",
                      fontSize: "0.85rem",
                      fontWeight: active ? 700 : 500,
                    }}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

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
                {feedMode === "following"
                  ? "আপনি এখনো কাউকে ফলো করেননি বা তাদের কোনো নতুন লেখা নেই।"
                  : searchQuery.trim()
                  ? "এই নামে কোনো লেখা পাওয়া যায়নি।"
                  : "এই ক্যাটাগরিতে এখনো কোনো লেখা প্রকাশিত হয়নি।"}
              </p>
            ) : (
              <>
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
                          {book.category && (
                            <span
                              style={{
                                display: "inline-block",
                                marginBottom: "0.4rem",
                                padding: "0.18rem 0.55rem",
                                borderRadius: "999px",
                                background: "#1e293b",
                                border: "1px solid #334155",
                                color: "#38bdf8",
                                fontSize: "0.75rem",
                                fontWeight: 600,
                              }}
                            >
                              {book.category}
                            </span>
                          )}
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

                          <div
                            style={{
                              marginTop: "0.75rem",
                              paddingTop: "0.6rem",
                              borderTop: "1px solid #1e293b",
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              fontSize: "0.78rem",
                              color: "#94a3b8",
                            }}
                          >
                            <span>
                              ❤️ {book.likes_count || 0} &nbsp;•&nbsp; 👁️ {book.views_count || 0}
                            </span>
                            <span>~{getReadingTime(book.content)} মিনিট</span>
                          </div>
                        </div>
                      </article>
                    </Link>
                  ))}
                </div>

                {hasMore && (
                  <div style={{ textAlign: "center", marginTop: "1.5rem" }}>
                    <button
                      type="button"
                      onClick={handleLoadMore}
                      disabled={loadingMore}
                      style={{
                        padding: "0.65rem 1.5rem",
                        borderRadius: "8px",
                        border: "1px solid #38bdf8",
                        background: "transparent",
                        color: "#38bdf8",
                        cursor: loadingMore ? "not-allowed" : "pointer",
                        fontSize: "0.92rem",
                        fontWeight: 600,
                      }}
                    >
                      {loadingMore ? "লোড হচ্ছে..." : "আরও লেখা দেখুন"}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </section>
      </div>
      <WelcomePetalSplash userName={userName} userEmail={userEmail} />
      <BottomNav />
    </main>
  );
}
