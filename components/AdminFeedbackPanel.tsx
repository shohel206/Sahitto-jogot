
"use client";

import { useEffect, useState } from "react";

interface FeedbackItem {
  id: string;
  category: "suggestion" | "complaint";
  name: string;
  contact: string | null;
  message: string;
  status: "unread" | "reviewed" | "resolved";
  created_at: string;
}

export default function AdminFeedbackPanel() {
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "suggestion" | "complaint">("all");

  const loadFeedbacks = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/feedback", { cache: "no-store" });
      const data = await res.json();
      setItems(Array.isArray(data.feedbacks) ? data.feedbacks : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFeedbacks();
  }, []);

  const updateStatus = async (id: string, status: FeedbackItem["status"]) => {
    const res = await fetch("/api/feedback", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      setItems((prev) => prev.map((item) => (item.id === id ? { ...item, status } : item)));
    }
  };

  const filtered = items.filter((item) => (filter === "all" ? true : item.category === filter));

  return (
    <div style={{ background: "#0f172a", color: "#f8fafc", padding: "20px", borderRadius: "16px", border: "1px solid #334155" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "16px" }}>
        <h2 style={{ margin: 0, fontSize: "18px", color: "#f59e0b" }}>অভিযোগ ও পরামর্শ (অ্যাডমিন)</h2>
        <div style={{ display: "flex", gap: "8px" }}>
          {(["all", "suggestion", "complaint"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              style={{
                padding: "6px 12px",
                borderRadius: "8px",
                border: "1px solid #475569",
                background: filter === tab ? "#f59e0b" : "transparent",
                color: filter === tab ? "#0f172a" : "#e2e8f0",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              {tab === "all" ? "সব" : tab === "suggestion" ? "পরামর্শ" : "অভিযোগ"}
            </button>
          ))}
          <button
            type="button"
            onClick={loadFeedbacks}
            style={{ padding: "6px 12px", borderRadius: "8px", border: "1px solid #334155", background: "#020617", color: "#cbd5e1", cursor: "pointer" }}
          >
            রিফ্রেশ
          </button>
        </div>
      </div>

      {loading ? (
        <p style={{ color: "#94a3b8" }}>লোড হচ্ছে...</p>
      ) : filtered.length === 0 ? (
        <p style={{ color: "#94a3b8" }}>কোনো মতামত পাওয়া যায়নি।</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {filtered.map((item) => (
            <div
              key={item.id}
              style={{
                background: "#020617",
                border: "1px solid #1e293b",
                borderRadius: "12px",
                padding: "14px",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", marginBottom: "8px" }}>
                <strong>
                  {item.category === "complaint" ? "🛠️ অভিযোগ" : "💡 পরামর্শ"} — {item.name}
                </strong>
                <span style={{ fontSize: "12px", color: "#94a3b8" }}>
                  {new Date(item.created_at).toLocaleString("bn-BD")}
                </span>
              </div>
              {item.contact && (
                <div style={{ fontSize: "13px", color: "#cbd5e1", marginBottom: "6px" }}>
                  যোগাযোগ: {item.contact}
                </div>
              )}
              <p style={{ margin: "0 0 10px 0", lineHeight: 1.5, color: "#e2e8f0" }}>{item.message}</p>
              <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
                <span style={{ fontSize: "12px", color: "#f59e0b" }}>স্ট্যাটাস: {item.status}</span>
                <button
                  type="button"
                  onClick={() => updateStatus(item.id, "reviewed")}
                  style={{ padding: "4px 10px", borderRadius: "6px", border: "1px solid #475569", background: "transparent", color: "#e2e8f0", cursor: "pointer" }}
                >
                  দেখেছি
                </button>
                <button
                  type="button"
                  onClick={() => updateStatus(item.id, "resolved")}
                  style={{ padding: "4px 10px", borderRadius: "6px", border: "none", background: "#22c55e", color: "#052e16", fontWeight: 600, cursor: "pointer" }}
                >
                  সমাধান হয়েছে
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
