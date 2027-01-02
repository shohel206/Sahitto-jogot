
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

interface Summary {
  totalBooks: number;
  totalSalesCount: number;
  approvedSales: number;
  pendingSales: number;
  withdrawnOrLocked: number;
  availableBalance: number;
}

interface AuthorEbook {
  id: string;
  title: string;
  author_name: string;
  price: number;
  original_price?: number | null;
  discount_percent?: number;
  is_paid: boolean;
}

interface SaleItem {
  id: string;
  ebook_title: string;
  buyer_name: string;
  amount: number;
  payment_method: string;
  status: string;
  created_at: string;
}

interface WithdrawalItem {
  id: string;
  payment_method: "bkash" | "nagad";
  payout_number: string;
  amount: number;
  status: "pending" | "paid" | "rejected";
  created_at: string;
}

export default function AuthorDashboardPanel() {
  const [authorName, setAuthorName] = useState("");
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [summary, setSummary] = useState<Summary>({
    totalBooks: 0,
    totalSalesCount: 0,
    approvedSales: 0,
    pendingSales: 0,
    withdrawnOrLocked: 0,
    availableBalance: 0,
  });
  const [myEbooks, setMyEbooks] = useState<AuthorEbook[]>([]);
  const [discountDrafts, setDiscountDrafts] = useState<Record<string, string>>({});
  const [savingBookId, setSavingBookId] = useState<string | null>(null);
  const [salesHistory, setSalesHistory] = useState<SaleItem[]>([]);
  const [withdrawals, setWithdrawals] = useState<WithdrawalItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [paymentMethod, setPaymentMethod] = useState<"bkash" | "nagad">("bkash");
  const [payoutNumber, setPayoutNumber] = useState("");
  const [amount, setAmount] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const numericAmount = Number(amount) || 0;
  const remainingAfterWithdraw = Math.max(0, summary.availableBalance - numericAmount);

  const loadEarnings = async (name = authorName, userId = currentUserId) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (name.trim()) params.set("author_name", name.trim());
      if (userId) params.set("user_id", userId);

      const [earningsRes, ebooksRes] = await Promise.all([
        fetch(`/api/ebooks/earnings?${params.toString()}`, { cache: "no-store" }),
        fetch("/api/ebooks", { cache: "no-store" }),
      ]);
      const data = await earningsRes.json().catch(() => ({}));
      if (earningsRes.ok && data?.summary) {
        setSummary(data.summary);
        setSalesHistory(data.salesHistory || []);
        setWithdrawals(data.withdrawals || []);
      }

      const ebooksData = await ebooksRes.json().catch(() => ({}));
      const list: AuthorEbook[] = Array.isArray(ebooksData.ebooks) ? ebooksData.ebooks : [];
      const targetName = name.trim().toLowerCase();
      const filtered = targetName
        ? list.filter((b) => String(b.author_name || "").trim().toLowerCase() === targetName)
        : list;

      setMyEbooks(filtered);
      const drafts: Record<string, string> = {};
      for (const b of filtered) {
        drafts[b.id] = String(b.discount_percent ?? 0);
      }
      setDiscountDrafts(drafts);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    async function initAuthor() {
      try {
        const { data } = await supabase.auth.getUser();
        const user = data.user;
        if (!active) return;
        if (user) {
          setCurrentUserId(user.id);
          const { data: profile } = await supabase
            .from("profiles")
            .select("full_name, display_name")
            .eq("id", user.id)
            .maybeSingle();

          const resolvedName = String(
            profile?.full_name ||
              profile?.display_name ||
              user.user_metadata?.full_name ||
              user.user_metadata?.name ||
              user.email?.split("@")[0] ||
              ""
          ).trim();

          setAuthorName(resolvedName);
          await loadEarnings(resolvedName, user.id);
          return;
        }
      } catch {
        // লগইন না থাকলে খালি রেখে হিসাব দেখুন বাটন দিয়ে সার্চ করা যাবে
      }
      await loadEarnings("", null);
    }
    initAuthor();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveDiscount = async (ebook: AuthorEbook) => {
    setMessage(null);
    const percent = Number(discountDrafts[ebook.id] ?? 0);
    if (!Number.isFinite(percent) || percent < 0 || percent > 90) {
      setMessage({ type: "error", text: "ডিসকাউন্ট ০% থেকে ৯০%-এর মধ্যে দিন।" });
      return;
    }

    setSavingBookId(ebook.id);
    try {
      const res = await fetch(`/api/ebooks/${encodeURIComponent(ebook.id)}/discount`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          author_name: authorName.trim(),
          discount_percent: percent,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "ডিসকাউন্ট আপডেট করা যায়নি।");

      setMessage({
        type: "success",
        text: `✅ "${ebook.title}"-এর ডিসকাউন্ট আপডেট হয়েছে (নতুন দাম: ৳${data.ebook?.price})।`,
      });
      await loadEarnings(authorName, currentUserId);
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "ডিসকাউন্ট সেভ করা যায়নি।",
      });
    } finally {
      setSavingBookId(null);
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    const numAmount = Number(amount);

    if (!authorName.trim() || !payoutNumber.trim() || !(numAmount > 0)) {
      setMessage({ type: "error", text: "লেখকের নাম, বিকাশ/নগদ নম্বর ও টাকার পরিমাণ দিন।" });
      return;
    }

    if (numAmount < 500) {
      setMessage({ type: "error", text: "সর্বনিম্ন উইথড্র পরিমাণ ৳৫০০।" });
      return;
    }

    if (numAmount > 20000) {
      setMessage({ type: "error", text: "সর্বোচ্চ উইথড্র পরিমাণ ৳২০,০০০।" });
      return;
    }

    if (numAmount > summary.availableBalance) {
      setMessage({
        type: "error",
        text: `উত্তোলনযোগ্য ব্যালেন্স (৳${summary.availableBalance}) এর বেশি টাকা উইথড্র করা যাবে না।`,
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/ebooks/earnings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          author_name: authorName.trim(),
          payment_method: paymentMethod,
          payout_number: payoutNumber.trim(),
          amount: numAmount,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "উইথড্র রিকোয়েস্ট পাঠানো যায়নি।");

      setMessage({ type: "success", text: "✅ উইথড্র রিকোয়েস্ট জমা হয়েছে! অ্যাডমিন পেমেন্ট পাঠিয়ে Paid মার্ক করবেন।" });
      setAmount("");
      await loadEarnings(authorName, currentUserId);
    } catch (err) {
      setMessage({ type: "error", text: err instanceof Error ? err.message : "ত্রুটি হয়েছে।" });
    } finally {
      setSubmitting(false);
    }
  };

  const cardStyle = {
    background: "#020617",
    border: "1px solid #1e293b",
    borderRadius: "12px",
    padding: "14px",
  };

  return (
    <div style={{ background: "#0f172a", color: "#f8fafc", border: "1px solid #334155", borderRadius: "16px", padding: "20px" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "16px" }}>
        <h1 style={{ margin: 0, fontSize: "22px", color: "#f59e0b" }}>💼 লেখকের আয় ও উইথড্র ড্যাশবোর্ড</h1>
        <Link href="/ebooks/publish" style={{ color: "#38bdf8", textDecoration: "none", fontSize: "14px" }}>
          + নতুন ইবুক প্রকাশ
        </Link>
      </div>

      <div style={{ display: "flex", gap: "8px", marginBottom: "18px", flexWrap: "wrap" }}>
        <input
          type="text"
          value={authorName}
          onChange={(e) => setAuthorName(e.target.value)}
          placeholder="আপনার লেখকের নাম লিখুন"
          style={{ flex: 1, minWidth: "200px", padding: "10px 12px", borderRadius: "10px", border: "1px solid #334155", background: "#020617", color: "#f8fafc" }}
        />
        <button
          type="button"
          onClick={() => loadEarnings(authorName, currentUserId)}
          style={{ padding: "10px 16px", borderRadius: "10px", border: "none", background: "#38bdf8", color: "#0f172a", fontWeight: 700, cursor: "pointer" }}
        >
          হিসাব দেখুন
        </button>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: "12px", marginBottom: "20px" }}>
        <div style={cardStyle}>
          <div style={{ fontSize: "12px", color: "#94a3b8" }}>উত্তোলনযোগ্য ব্যালেন্স</div>
          <div style={{ fontSize: "22px", fontWeight: 700, color: "#86efac", marginTop: "4px" }}>৳{summary.availableBalance}</div>
        </div>
        <div style={cardStyle}>
          <div style={{ fontSize: "12px", color: "#94a3b8" }}>মোট অনুমোদিত বিক্রি</div>
          <div style={{ fontSize: "22px", fontWeight: 700, color: "#f59e0b", marginTop: "4px" }}>৳{summary.approvedSales}</div>
        </div>
        <div style={cardStyle}>
          <div style={{ fontSize: "12px", color: "#94a3b8" }}>পেন্ডিং বিক্রি</div>
          <div style={{ fontSize: "22px", fontWeight: 700, color: "#fde047", marginTop: "4px" }}>৳{summary.pendingSales}</div>
        </div>
        <div style={cardStyle}>
          <div style={{ fontSize: "12px", color: "#94a3b8" }}>উইথড্র / লকড</div>
          <div style={{ fontSize: "22px", fontWeight: 700, color: "#cbd5e1", marginTop: "4px" }}>৳{summary.withdrawnOrLocked}</div>
        </div>
      </div>

      <div style={{ ...cardStyle, marginBottom: "20px" }}>
        <h3 style={{ margin: "0 0 10px 0", fontSize: "15px", color: "#fde68a" }}>
          🏷️ আমার প্রকাশিত ইবুকে ডিসকাউন্ট দিন (০% দিলে ডিসকাউন্ট বন্ধ হবে)
        </h3>
        {loading ? (
          <p style={{ color: "#94a3b8", fontSize: "13px" }}>বইগুলো লোড হচ্ছে...</p>
        ) : myEbooks.length === 0 ? (
          <p style={{ color: "#94a3b8", fontSize: "13px" }}>এই লেখকের নামে কোনো ইবুক পাওয়া যায়নি।</p>
        ) : (
          <div style={{ display: "grid", gap: "10px" }}>
            {myEbooks.map((book) => (
              <div
                key={book.id}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  flexWrap: "wrap",
                  gap: "10px",
                  padding: "10px 12px",
                  borderRadius: "10px",
                  background: "#0f172a",
                  border: "1px solid #1e293b",
                }}
              >
                <div>
                  <strong style={{ fontSize: "14px" }}>{book.title}</strong>
                  <div style={{ fontSize: "12px", color: "#94a3b8", marginTop: "2px" }}>
                    {book.is_paid ? (
                      <>
                        বর্তমান দাম: <strong style={{ color: "#fbbf24" }}>৳{book.price}</strong>
                        {book.original_price != null && Number(book.original_price) > Number(book.price) && (
                          <> (মূল: <del>৳{book.original_price}</del>)</>
                        )}
                      </>
                    ) : (
                      <span style={{ color: "#86efac" }}>ফ্রি ইবুক</span>
                    )}
                  </div>
                </div>

                {book.is_paid && (
                  <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                    <input
                      type="number"
                      min="0"
                      max="90"
                      value={discountDrafts[book.id] ?? "0"}
                      onChange={(e) =>
                        setDiscountDrafts((prev) => ({ ...prev, [book.id]: e.target.value }))
                      }
                      style={{
                        width: "84px",
                        padding: "7px 9px",
                        borderRadius: "8px",
                        border: "1px solid #334155",
                        background: "#020617",
                        color: "#f8fafc",
                        fontSize: "13px",
                      }}
                    />
                    <span style={{ fontSize: "12px", color: "#94a3b8" }}>%</span>
                    <button
                      type="button"
                      disabled={savingBookId === book.id}
                      onClick={() => handleSaveDiscount(book)}
                      style={{
                        padding: "7px 12px",
                        borderRadius: "8px",
                        border: "none",
                        background: "#f59e0b",
                        color: "#0f172a",
                        fontWeight: 700,
                        fontSize: "12px",
                        cursor: "pointer",
                      }}
                    >
                      {savingBookId === book.id ? "সেভ হচ্ছে..." : "সেভ করুন"}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={handleWithdraw} style={{ ...cardStyle, marginBottom: "20px", display: "grid", gap: "10px" }}>
        <strong style={{ color: "#fde68a", fontSize: "15px" }}>💸 টাকা উইথড্র করুন (সর্বনিম্ন ৳৫০০, সর্বোচ্চ ৳২০,০০০)</strong>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))", gap: "10px" }}>
          <select
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as "bkash" | "nagad")}
            style={{ padding: "10px 12px", borderRadius: "10px", border: "1px solid #334155", background: "#0f172a", color: "#f8fafc" }}
          >
            <option value="bkash">বিকাশ (bKash)</option>
            <option value="nagad">নগদ (Nagad)</option>
          </select>
          <input
            type="text"
            placeholder="যে নম্বরে টাকা নেবেন (01XXXXXXXXX)"
            value={payoutNumber}
            onChange={(e) => setPayoutNumber(e.target.value)}
            required
            style={{ padding: "10px 12px", borderRadius: "10px", border: "1px solid #334155", background: "#0f172a", color: "#f8fafc" }}
          />
          <input
            type="number"
            min="500"
            max="20000"
            placeholder="টাকার পরিমাণ (৫০০ - ২০০০০)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            style={{ padding: "10px 12px", borderRadius: "10px", border: "1px solid #334155", background: "#0f172a", color: "#f8fafc" }}
          />
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "8px",
            fontSize: "13px",
            color: "#cbd5e1",
            background: "#0f172a",
            border: "1px solid #1e293b",
            borderRadius: "8px",
            padding: "8px 12px",
          }}
        >
          <span>বর্তমান উত্তোলনযোগ্য ব্যালেন্স: <strong style={{ color: "#86efac" }}>৳{summary.availableBalance}</strong></span>
          <span>উইথড্রর পর অবশিষ্ট থাকবে: <strong style={{ color: remainingAfterWithdraw === 0 && numericAmount > summary.availableBalance ? "#fca5a5" : "#fde68a" }}>৳{remainingAfterWithdraw}</strong></span>
        </div>

        {message && (
          <div
            style={{
              padding: "10px 12px",
              borderRadius: "10px",
              fontSize: "13px",
              background: message.type === "success" ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)",
              color: message.type === "success" ? "#86efac" : "#fca5a5",
            }}
          >
            {message.text}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          style={{ padding: "11px", borderRadius: "10px", border: "none", background: "#22c55e", color: "#052e16", fontWeight: 700, cursor: "pointer" }}
        >
          {submitting ? "পাঠানো হচ্ছে..." : "উইথড্র রিকোয়েস্ট পাঠান"}
        </button>
      </form>

      {loading ? (
        <p style={{ color: "#94a3b8" }}>হিসাব লোড হচ্ছে...</p>
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "14px" }}>
          <div style={cardStyle}>
            <h3 style={{ margin: "0 0 10px 0", fontSize: "15px", color: "#38bdf8" }}>বই বিক্রির হিসাব</h3>
            {salesHistory.length === 0 ? (
              <p style={{ color: "#94a3b8", fontSize: "13px" }}>কোনো বিক্রি পাওয়া যায়নি।</p>
            ) : (
              salesHistory.map((s) => (
                <div key={s.id} style={{ borderBottom: "1px solid #1e293b", padding: "8px 0", fontSize: "13px" }}>
                  <strong>{s.ebook_title}</strong> — ৳{s.amount} ({s.status})<br />
                  <span style={{ color: "#94a3b8" }}>ক্রেতা: {s.buyer_name} • {s.payment_method}</span>
                </div>
              ))
            )}
          </div>

          <div style={cardStyle}>
            <h3 style={{ margin: "0 0 10px 0", fontSize: "15px", color: "#f59e0b" }}>উইথড্র হিস্ট্রি</h3>
            {withdrawals.length === 0 ? (
              <p style={{ color: "#94a3b8", fontSize: "13px" }}>কোনো উইথড্র রিকোয়েস্ট নেই।</p>
            ) : (
              withdrawals.map((w) => (
                <div key={w.id} style={{ borderBottom: "1px solid #1e293b", padding: "8px 0", fontSize: "13px" }}>
                  <strong>৳{w.amount}</strong> → {w.payment_method} ({w.payout_number})<br />
                  <span style={{ color: "#94a3b8" }}>স্ট্যাটাস: {w.status}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
