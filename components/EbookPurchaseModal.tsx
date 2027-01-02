
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

interface EbookPurchaseModalProps {
  ebookId: string;
  title: string;
  price: number;
  userId?: string | null;
  bkashNumber?: string;
  nagadNumber?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export default function EbookPurchaseModal({
  ebookId,
  title,
  price,
  userId = null,
  bkashNumber = "01857732876",
  nagadNumber = "01683393796",
  onClose,
  onSuccess,
}: EbookPurchaseModalProps) {
  const [paymentMethod, setPaymentMethod] = useState<"bkash" | "nagad">("bkash");
  const [buyerName, setBuyerName] = useState("");
  const [buyerContact, setBuyerContact] = useState("");
  const [senderNumber, setSenderNumber] = useState("");
  const [trxId, setTrxId] = useState("");
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // লগইন করা ইউজারের নাম ও ইমেইল/ফোন অটো-ফিল করা
  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(({ data }) => {
      if (!active || !data.user) return;
      const u = data.user;
      const metaName = String(u.user_metadata?.full_name || u.user_metadata?.name || "").trim();
      const contact = String(u.email || u.phone || u.user_metadata?.phone || "").trim();
      if (metaName) setBuyerName((prev) => prev || metaName);
      if (contact) setBuyerContact((prev) => prev || contact);
    });
    return () => {
      active = false;
    };
  }, []);

  const activeNumber = paymentMethod === "bkash" ? bkashNumber : nagadNumber;

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard?.writeText?.(activeNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyerName.trim() || !buyerContact.trim() || !senderNumber.trim() || !trxId.trim()) {
      setStatus({ type: "error", text: "অনুগ্রহ করে সব ঘর পূরণ করুন।" });
      return;
    }

    setSubmitting(true);
    setStatus(null);

    try {
      // বর্তমান সেশন থেকে Bearer token এবং ইউজারের তথ্য নেওয়া
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData?.session?.access_token || "";
      const sessionUser = sessionData?.session?.user || null;

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (accessToken) {
        headers.Authorization = `Bearer ${accessToken}`;
      }

      const authEmail = String(sessionUser?.email || "").trim();
      const authPhone = String(
        sessionUser?.phone || sessionUser?.user_metadata?.phone || ""
      ).trim();
      const resolvedUserId = sessionUser?.id || userId || null;
      const resolvedContact = buyerContact.trim() || authEmail || authPhone;

      const res = await fetch("/api/ebooks/orders", {
        method: "POST",
        headers,
        body: JSON.stringify({
          ebook_id: ebookId,
          user_id: resolvedUserId,
          buyer_email: authEmail || null,
          buyer_phone: authPhone || null,
          buyer_name: buyerName.trim(),
          buyer_contact: resolvedContact,
          payment_method: paymentMethod,
          sender_number: senderNumber.trim(),
          trx_id: trxId.trim(),
          amount: price,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || "অর্ডার জমা দেওয়া যায়নি।");
      }

      setStatus({
        type: "success",
        text: "পেমেন্ট তথ্য জমা হয়েছে! আপনি Send Money যাচাই করে Approve করলেই লেখকের ড্যাশবোর্ডে টাকা জমা হবে।",
      });
      setSenderNumber("");
      setTrxId("");
      onSuccess?.();
    } catch (err) {
      setStatus({
        type: "error",
        text: err instanceof Error ? err.message : "এই মুহূর্তে জমা দেওয়া যাচ্ছে না।",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 10000,
        backgroundColor: "rgba(0,0,0,0.75)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: "#0f172a",
          color: "#f8fafc",
          border: "1px solid #334155",
          borderRadius: "16px",
          padding: "20px",
          width: "100%",
          maxWidth: "430px",
          boxShadow: "0 24px 48px rgba(0,0,0,0.55)",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
          <h2 style={{ margin: 0, fontSize: "18px", color: "#f59e0b" }}>ইবুক কিনুন (৳{price})</h2>
          <button
            type="button"
            onClick={onClose}
            style={{ background: "transparent", border: "none", color: "#94a3b8", fontSize: "20px", cursor: "pointer" }}
          >
            ✕
          </button>
        </div>

        <p style={{ margin: "0 0 14px 0", fontSize: "14px", color: "#cbd5e1" }}>
          বই: <strong>{title}</strong>
        </p>

        <div style={{ display: "flex", gap: "8px", marginBottom: "12px" }}>
          <button
            type="button"
            onClick={() => setPaymentMethod("bkash")}
            style={{
              flex: 1,
              padding: "9px",
              borderRadius: "10px",
              border: paymentMethod === "bkash" ? "1px solid #e2136e" : "1px solid #334155",
              background: paymentMethod === "bkash" ? "rgba(226,19,110,0.18)" : "#020617",
              color: paymentMethod === "bkash" ? "#f472b6" : "#cbd5e1",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            বিকাশ (পার্সোনাল)
          </button>
          <button
            type="button"
            onClick={() => setPaymentMethod("nagad")}
            style={{
              flex: 1,
              padding: "9px",
              borderRadius: "10px",
              border: paymentMethod === "nagad" ? "1px solid #f97316" : "1px solid #334155",
              background: paymentMethod === "nagad" ? "rgba(249,115,22,0.18)" : "#020617",
              color: paymentMethod === "nagad" ? "#fb923c" : "#cbd5e1",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            নগদ (পার্সোনাল)
          </button>
        </div>

        {/* পেমেন্ট নম্বর নির্দেশনা */}
        <div
          style={{
            background: "#020617",
            border: "1px dashed #f59e0b",
            borderRadius: "10px",
            padding: "10px 12px",
            fontSize: "13px",
            color: "#fde68a",
            marginBottom: "14px",
            lineHeight: 1.5,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <div>
            নিচের নম্বরে <strong>Send Money</strong> করে <strong>৳{price}</strong> পাঠান:<br />
            {paymentMethod === "bkash" ? `বিকাশ (পার্সোনাল): ${bkashNumber}` : `নগদ (পার্সোনাল): ${nagadNumber}`}
          </div>
          <button
            type="button"
            onClick={handleCopyNumber}
            style={{
              padding: "6px 10px",
              borderRadius: "8px",
              border: "1px solid #475569",
              background: "#0f172a",
              color: "#f8fafc",
              fontSize: "12px",
              cursor: "pointer",
              whiteSpace: "nowrap",
            }}
          >
            {copied ? "কপি হয়েছে" : "কপি"}
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
          <input
            type="text"
            placeholder="আপনার নাম"
            value={buyerName}
            onChange={(e) => setBuyerName(e.target.value)}
            required
            style={{ padding: "10px 12px", borderRadius: "10px", border: "1px solid #334155", background: "#020617", color: "#f8fafc" }}
          />
          <input
            type="text"
            placeholder="আপনার ফোন নম্বর বা ইমেইল"
            value={buyerContact}
            onChange={(e) => setBuyerContact(e.target.value)}
            required
            style={{ padding: "10px 12px", borderRadius: "10px", border: "1px solid #334155", background: "#020617", color: "#f8fafc" }}
          />
          <input
            type="text"
            placeholder={`যে ${paymentMethod === "bkash" ? "বিকাশ" : "নগদ"} নম্বর থেকে টাকা পাঠিয়েছেন`}
            value={senderNumber}
            onChange={(e) => setSenderNumber(e.target.value)}
            required
            style={{ padding: "10px 12px", borderRadius: "10px", border: "1px solid #334155", background: "#020617", color: "#f8fafc" }}
          />
          <input
            type="text"
            placeholder="Transaction ID (TrxID)"
            value={trxId}
            onChange={(e) => setTrxId(e.target.value)}
            required
            style={{ padding: "10px 12px", borderRadius: "10px", border: "1px solid #334155", background: "#020617", color: "#f8fafc" }}
          />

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
              marginTop: "4px",
              padding: "11px",
              borderRadius: "10px",
              border: "none",
              background: "#f59e0b",
              color: "#0f172a",
              fontWeight: 700,
              cursor: submitting ? "not-allowed" : "pointer",
              opacity: submitting ? 0.7 : 1,
            }}
          >
            {submitting ? "জমা হচ্ছে..." : "পেমেন্ট তথ্য জমা দিন"}
          </button>
        </form>
      </div>
    </div>
  );
}
