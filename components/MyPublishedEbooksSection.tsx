
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

interface PublishedEbook {
  id: string;
  title: string;
  author_name: string;
  category?: string | null;
  is_paid: boolean;
  price: number;
  original_price?: number | null;
  discount_percent?: number;
  created_at?: string;
}

interface MyPublishedEbooksSectionProps {
  authorName?: string | null;
  userId?: string | null;
}

export default function MyPublishedEbooksSection({
  authorName,
  userId,
}: MyPublishedEbooksSectionProps) {
  const [resolvedAuthor, setResolvedAuthor] = useState((authorName || "").trim());
  const [ebooks, setEbooks] = useState<PublishedEbook[]>([]);
  const [discountDrafts, setDiscountDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadMyEbooks = async (targetName: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/ebooks", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      const list: PublishedEbook[] = Array.isArray(data.ebooks) ? data.ebooks : [];

      const normalized = targetName.trim().toLowerCase();
      const mine = normalized
        ? list.filter((b) => String(b.author_name || "").trim().toLowerCase() === normalized)
        : [];

      setEbooks(mine);
      const nextDrafts: Record<string, string> = {};
      for (const b of mine) {
        nextDrafts[b.id] = String(b.discount_percent ?? 0);
      }
      setDiscountDrafts(nextDrafts);
    } catch {
      setEbooks([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;

    async function resolveAndLoad() {
      let name = (authorName || "").trim();

      if (!name && userId) {
        try {
          const { data: profile } = await supabase
            .from("profiles")
            .select("full_name, username")
            .eq("id", userId)
            .maybeSingle();
          name = String(profile?.full_name || profile?.username || "").trim();
        } catch {
          // প্রোফাইল না পাওয়া গেলে নিচের ফলব্যাক
        }
      }

      if (!name) {
        try {
          const { data } = await supabase.auth.getUser();
          const u = data.user;
          if (u) {
            name = String(
              u.user_metadata?.full_name ||
                u.user_metadata?.name ||
                u.email?.split("@")[0] ||
                ""
            ).trim();
          }
        } catch {
          // ইগনোর
        }
      }

      if (!active) return;
      setResolvedAuthor(name);
      await loadMyEbooks(name);
    }

    resolveAndLoad();
    return () => {
      active = false;
    };
  }, [authorName, userId]);

  const handleDiscountSave = async (book: PublishedEbook) => {
    setStatusMsg(null);
    const percent = Number(discountDrafts[book.id] ?? 0);
    if (!Number.isFinite(percent) || percent < 0 || percent > 90) {
      setStatusMsg({ type: "error", text: "ডিসকাউন্ট ০% থেকে ৯০%-এর মধ্যে দিন।" });
      return;
    }

    setSavingId(book.id);
    try {
      const res = await fetch(`/api/ebooks/${encodeURIComponent(book.id)}/discount`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          author_name: resolvedAuthor || book.author_name,
          discount_percent: percent,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "ডিসকাউন্ট আপডেট করা যায়নি।");

      setStatusMsg({
        type: "success",
        text: `✅ "${book.title}"-এর ডিসকাউন্ট সেভ হয়েছে (নতুন দাম: ৳${data.ebook?.price})।`,
      });
      await loadMyEbooks(resolvedAuthor || book.author_name);
    } catch (err) {
      setStatusMsg({
        type: "error",
        text: err instanceof Error ? err.message : "ডিসকাউন্ট সেভ করা যায়নি।",
      });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section
      id="my-ebooks"
      style={{
        marginTop: "1.25rem",
        padding: "1.15rem",
        borderRadius: "14px",
        border: "1px solid #334155",
        background: "#0f172a",
        color: "#f8fafc",
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: "0.5rem",
          marginBottom: "0.85rem",
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: "1.1rem", color: "#f59e0b" }}>
            📚 আমার প্রকাশিত ইবুকগুলো
          </h2>
          {resolvedAuthor && (
            <div style={{ fontSize: "0.78rem", color: "#94a3b8", marginTop: "2px" }}>
              লেখক: {resolvedAuthor}
            </div>
          )}
        </div>
        <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
          <Link
            href="/ebooks/publish"
            style={{
              padding: "0.42rem 0.75rem",
              borderRadius: "8px",
              background: "#f59e0b",
              color: "#0f172a",
              textDecoration: "none",
              fontWeight: 700,
              fontSize: "0.82rem",
            }}
          >
            + নতুন ইবুক
          </Link>
          <Link
            href="/author/dashboard"
            style={{
              padding: "0.42rem 0.75rem",
              borderRadius: "8px",
              border: "1px solid #38bdf8",
              color: "#38bdf8",
              textDecoration: "none",
              fontWeight: 700,
              fontSize: "0.82rem",
            }}
          >
            আয় ও উইথড্র
          </Link>
        </div>
      </div>

      {statusMsg && (
        <div
          style={{
            padding: "0.65rem 0.85rem",
            borderRadius: "10px",
            marginBottom: "0.85rem",
            fontSize: "0.85rem",
            background:
              statusMsg.type === "success"
                ? "rgba(34,197,94,0.15)"
                : "rgba(239,68,68,0.15)",
            color: statusMsg.type === "success" ? "#86efac" : "#fca5a5",
          }}
        >
          {statusMsg.text}
        </div>
      )}

      {loading ? (
        <p style={{ margin: 0, color: "#94a3b8", fontSize: "0.9rem" }}>
          আপনার প্রকাশিত ইবুকগুলো লোড হচ্ছে...
        </p>
      ) : ebooks.length === 0 ? (
        <p style={{ margin: 0, color: "#94a3b8", fontSize: "0.9rem" }}>
          আপনার নামে এখনো কোনো ইবুক প্রকাশিত হয়নি।
        </p>
      ) : (
        <div style={{ display: "grid", gap: "0.75rem" }}>
          {ebooks.map((book) => (
            <div
              key={book.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "0.75rem",
                padding: "0.85rem",
                borderRadius: "10px",
                background: "#020617",
                border: "1px solid #1e293b",
              }}
            >
              <div>
                <strong style={{ fontSize: "0.95rem" }}>{book.title}</strong>
                <div style={{ fontSize: "0.8rem", color: "#94a3b8", marginTop: "2px" }}>
                  {book.category || "অন্যান্য"} •{" "}
                  {book.is_paid ? (
                    <>
                      বর্তমান দাম: <strong style={{ color: "#fbbf24" }}>৳{book.price}</strong>
                      {book.original_price != null &&
                        Number(book.original_price) > Number(book.price) && (
                          <>
                            {" "}
                            (মূল: <del>৳{book.original_price}</del>)
                          </>
                        )}
                    </>
                  ) : (
                    <span style={{ color: "#86efac" }}>ফ্রি ইবুক</span>
                  )}
                </div>
              </div>

              {book.is_paid && (
                <div style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                  <input
                    type="number"
                    min="0"
                    max="90"
                    value={discountDrafts[book.id] ?? "0"}
                    onChange={(e) =>
                      setDiscountDrafts((prev) => ({ ...prev, [book.id]: e.target.value }))
                    }
                    style={{
                      width: "72px",
                      padding: "0.42rem 0.55rem",
                      borderRadius: "8px",
                      border: "1px solid #334155",
                      background: "#0f172a",
                      color: "#f8fafc",
                      fontSize: "0.85rem",
                    }}
                  />
                  <span style={{ fontSize: "0.82rem", color: "#94a3b8" }}>%</span>
                  <button
                    type="button"
                    disabled={savingId === book.id}
                    onClick={() => handleDiscountSave(book)}
                    style={{
                      padding: "0.45rem 0.75rem",
                      borderRadius: "8px",
                      border: "none",
                      background: "#f59e0b",
                      color: "#0f172a",
                      fontWeight: 700,
                      fontSize: "0.82rem",
                      cursor: "pointer",
                    }}
                  >
                    {savingId === book.id ? "সেভ হচ্ছে..." : "ডিসকাউন্ট সেভ"}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
