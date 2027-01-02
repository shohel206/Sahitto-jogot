
"use client";

import { useEffect, useState } from "react";

interface EbookOrder {
  id: string;
  ebook_id: string;
  buyer_name: string;
  buyer_contact: string;
  payment_method: "bkash" | "nagad";
  sender_number: string;
  trx_id: string;
  amount: number;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  ebooks?: {
    title?: string;
    author_name?: string;
  } | null;
}

export default function AdminEbookOrdersPanel() {
  const [orders, setOrders] = useState<EbookOrder[]>([]);
  const [loading, setLoading] = useState(true);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/ebooks/orders", { cache: "no-store" });
      const data = await res.json();
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const updateOrderStatus = async (id: string, status: EbookOrder["status"]) => {
    const res = await fetch("/api/ebooks/orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status }),
    });
    if (res.ok) {
      setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status } : o)));
    }
  };

  return (
    <div style={{ background: "#0f172a", color: "#f8fafc", padding: "20px", borderRadius: "16px", border: "1px solid #334155" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px", gap: "10px", flexWrap: "wrap" }}>
        <h2 style={{ margin: 0, fontSize: "18px", color: "#f59e0b" }}>ইবুক পেমেন্ট অর্ডার (বিকাশ/নগদ)</h2>
        <button
          type="button"
          onClick={loadOrders}
          style={{ padding: "6px 12px", borderRadius: "8px", border: "1px solid #475569", background: "#020617", color: "#cbd5e1", cursor: "pointer" }}
        >
          রিফ্রেশ
        </button>
      </div>

      {loading ? (
        <p style={{ color: "#94a3b8" }}>লোড হচ্ছে...</p>
      ) : orders.length === 0 ? (
        <p style={{ color: "#94a3b8" }}>এখনো কোনো ইবুক অর্ডার আসেনি।</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
          {orders.map((order) => (
            <div
              key={order.id}
              style={{ background: "#020617", border: "1px solid #1e293b", borderRadius: "12px", padding: "14px" }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: "8px", marginBottom: "6px" }}>
                <strong>{order.ebooks?.title || "ইবুক"} — ৳{order.amount}</strong>
                <span style={{ fontSize: "12px", color: "#94a3b8" }}>
                  {new Date(order.created_at).toLocaleString("bn-BD")}
                </span>
              </div>
              <div style={{ fontSize: "13px", color: "#cbd5e1", lineHeight: 1.6, marginBottom: "10px" }}>
                ক্রেতা: {order.buyer_name} ({order.buyer_contact})<br />
                মাধ্যম: <strong>{order.payment_method === "bkash" ? "বিকাশ" : "নগদ"}</strong> | নম্বর: {order.sender_number}<br />
                TrxID: <strong style={{ color: "#f59e0b" }}>{order.trx_id}</strong>
              </div>
              <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                <span style={{ fontSize: "12px", color: order.status === "approved" ? "#86efac" : order.status === "rejected" ? "#fca5a5" : "#fde047" }}>
                  স্ট্যাটাস: {order.status}
                </span>
                <button
                  type="button"
                  onClick={() => updateOrderStatus(order.id, "approved")}
                  style={{ padding: "5px 12px", borderRadius: "6px", border: "none", background: "#22c55e", color: "#052e16", fontWeight: 700, cursor: "pointer" }}
                >
                  Approve
                </button>
                <button
                  type="button"
                  onClick={() => updateOrderStatus(order.id, "rejected")}
                  style={{ padding: "5px 12px", borderRadius: "6px", border: "1px solid #ef4444", background: "transparent", color: "#fca5a5", cursor: "pointer" }}
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
