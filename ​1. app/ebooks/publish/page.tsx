
"use client";

import { useState } from "react";
import Link from "next/link";

const CATEGORIES = ["উপন্যাস", "ছোটগল্প", "কবিতা", "প্রবন্ধ", "ইসলামিক", "ভ্রমণ", "অন্যান্য"];

export default function PublishEbookPage() {
  const [title, setTitle] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [category, setCategory] = useState("উপন্যাস");
  const [description, setDescription] = useState("");
  const [isPaid, setIsPaid] = useState(false);
  const [price, setPrice] = useState("");
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setStatus({ type: "error", text: "ইবুকের নাম এবং মূল লেখা অবশ্যই দিতে হবে।" });
      return;
    }

    setSubmitting(true);
    setStatus(null);

    try {
      const res = await fetch("/api/ebooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          author_name: authorName.trim() || "অজানা লেখক",
          category,
          description: description.trim(),
          is_paid: isPaid,
          price: isPaid ? Number(price || 0) : 0,
          content: content.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "প্রকাশ করা যায়নি।");
      }

      setStatus({ type: "success", text: "🎉 আপনার ইবুক সফলভাবে প্রকাশিত হয়েছে!" });
      setTitle("");
      setDescription("");
      setPrice("");
      setContent("");
    } catch (err) {
      setStatus({
        type: "error",
        text: err instanceof Error ? err.message : "এই মুহূর্তে প্রকাশ করা যাচ্ছে না।",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = {
    width: "100%",
    boxSizing: "border-box" as const,
    padding: "10px 12px",
    borderRadius: "10px",
    border: "1px solid #334155",
    background: "#020617",
    color: "#f8fafc",
    fontSize: "14px",
  };

  return (
    <main style={{ maxWidth: "760px", margin: "0 auto", padding: "24px 16px", color: "#f8fafc" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "16px" }}>
        <h1 style={{ margin: 0, fontSize: "22px", color: "#f59e0b" }}>📝 নতুন ইবুক প্রকাশ করুন</h1>
        <Link href="/ebooks" style={{ color: "#38bdf8", textDecoration: "none", fontSize: "14px" }}>
          ← সব ইবুক দেখুন
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        style={{
          background: "#0f172a",
          border: "1px solid #334155",
          borderRadius: "16px",
          padding: "20px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <div>
          <label style={{ display: "block", fontSize: "13px", color: "#cbd5e1", marginBottom: "6px" }}>
            ইবুকের নাম *
          </label>
          <input
            type="text"
            placeholder="যেমন: রাতের জোনাকি"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            style={inputStyle}
          />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
          <div>
            <label style={{ display: "block", fontSize: "13px", color: "#cbd5e1", marginBottom: "6px" }}>
              লেখকের নাম
            </label>
            <input
              type="text"
              placeholder="আপনার নাম"
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              style={inputStyle}
            />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "13px", color: "#cbd5e1", marginBottom: "6px" }}>
              বিভাগ
            </label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} style={inputStyle}>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label style={{ display: "block", fontSize: "13px", color: "#cbd5e1", marginBottom: "6px" }}>
            সংক্ষিপ্ত বিবরণ
          </label>
          <textarea
            rows={2}
            placeholder="বইটি সম্পর্কে ২-৩ লাইন লিখুন..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            style={inputStyle}
          />
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setIsPaid(false)}
            style={{
              padding: "8px 14px",
              borderRadius: "8px",
              border: !isPaid ? "1px solid #22c55e" : "1px solid #334155",
              background: !isPaid ? "rgba(34,197,94,0.16)" : "#020617",
              color: !isPaid ? "#86efac" : "#cbd5e1",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            ফ্রি ইবুক
          </button>
          <button
            type="button"
            onClick={() => setIsPaid(true)}
            style={{
              padding: "8px 14px",
              borderRadius: "8px",
              border: isPaid ? "1px solid #f59e0b" : "1px solid #334155",
              background: isPaid ? "rgba(245,158,11,0.16)" : "#020617",
              color: isPaid ? "#f59e0b" : "#cbd5e1",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            পেইড ইবুক (৳)
          </button>

          {isPaid && (
            <input
              type="number"
              min="1"
              placeholder="দাম (টাকায়)"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              required
              style={{ ...inputStyle, width: "140px" }}
            />
          )}
        </div>

        <div>
          <label style={{ display: "block", fontSize: "13px", color: "#cbd5e1", marginBottom: "6px" }}>
            ইবুকের সম্পূর্ণ লেখা *
          </label>
          <textarea
            rows={10}
            placeholder="এখানে আপনার ইবুকের পুরো লেখা বা অধ্যায়গুলো পেস্ট করুন..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
            style={{ ...inputStyle, resize: "vertical", lineHeight: 1.7 }}
          />
        </div>

        {status && (
          <div
            style={{
              padding: "10px 12px",
              borderRadius: "10px",
              fontSize: "13px",
              background: status.type === "success" ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)",
              color: status.type === "success" ? "#86efac" : "#fca5a5",
              border: status.type === "success" ? "1px solid rgba(34,197,94,0.4)" : "1px solid rgba(239,68,68,0.4)",
            }}
          >
            {status.text}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          style={{
            padding: "12px",
            borderRadius: "10px",
            border: "none",
            background: "#f59e0b",
            color: "#0f172a",
            fontWeight: 700,
            fontSize: "15px",
            cursor: submitting ? "not-allowed" : "pointer",
            opacity: submitting ? 0.7 : 1,
          }}
        >
          {submitting ? "প্রকাশ হচ্ছে..." : "ইবুক প্রকাশ করুন"}
        </button>
      </form>
    </main>
  );
}
