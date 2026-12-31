
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

interface ReportItem {
  id: string;
  target_type: string;
  target_id: string;
  reason: string;
  status: "pending" | "reviewed" | "dismissed";
  created_at: string;
}

export default function ModerationPage() {
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [loading, setLoading] = useState(true);

  async function loadReports() {
    setLoading(true);
    const { data } = await supabase
      .from("reports")
      .select("id, target_type, target_id, reason, status, created_at")
      .order("created_at", { ascending: false });
    setReports((data as ReportItem[]) ?? []);
    setLoading(false);
  }

  useEffect(() => {
    loadReports();
  }, []);

  async function updateStatus(id: string, status: "reviewed" | "dismissed") {
    await supabase.from("reports").update({ status }).eq("id", id);
    setReports((prev) => prev.map((r) => (r.id === id ? { ...r, status } : r)));
  }

  return (
    <main style={{ minHeight: "100vh", background: "#0f172a", color: "#f8fafc", padding: "1.5rem" }}>
      <div style={{ maxWidth: "780px", margin: "0 auto" }}>
        <Link href="/profile" style={{ color: "#38bdf8", textDecoration: "none", fontSize: "0.9rem" }}>
          ← প্রোফাইলে ফিরুন
        </Link>
        <h1 style={{ margin: "0.6rem 0 1.25rem", fontSize: "1.5rem" }}>মডারেশন ও রিপোর্ট প্যানেল</h1>

        {loading ? (
          <p style={{ color: "#94a3b8" }}>রিপোর্টগুলো লোড হচ্ছে...</p>
        ) : reports.length === 0 ? (
          <p style={{ color: "#94a3b8" }}>কোনো রিপোর্ট নেই।</p>
        ) : (
          <div style={{ display: "grid", gap: "0.85rem" }}>
            {reports.map((r) => (
              <div
                key={r.id}
                style={{
                  background: "#1e293b",
                  border: "1px solid #334155",
                  borderRadius: "10px",
                  padding: "1rem",
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  gap: "0.75rem",
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, color: "#f59e0b" }}>
                    {r.target_type.toUpperCase()} • স্ট্যাটাস: {r.status}
                  </div>
                  <div style={{ marginTop: "0.35rem" }}>{r.reason}</div>
                  {r.target_type === "book" && (
                    <Link href={`/books/${r.target_id}`} style={{ color: "#38bdf8", fontSize: "0.85rem" }}>
                      লেখাটি দেখুন →
                    </Link>
                  )}
                </div>
                <div style={{ display: "flex", gap: "0.5rem", alignItems: "center" }}>
                  <button
                    type="button"
                    onClick={() => updateStatus(r.id, "reviewed")}
                    style={{ padding: "0.4rem 0.8rem", borderRadius: "6px", border: "none", background: "#22c55e", color: "#052e16", fontWeight: 700, cursor: "pointer" }}
                  >
                    রিভিউড
                  </button>
                  <button
                    type="button"
                    onClick={() => updateStatus(r.id, "dismissed")}
                    style={{ padding: "0.4rem 0.8rem", borderRadius: "6px", border: "1px solid #64748b", background: "transparent", color: "#cbd5e1", cursor: "pointer" }}
                  >
                    বাতিল
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
