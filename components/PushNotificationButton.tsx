
"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

function urlBase64ToUint8Array(base64String: string) {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function PushNotificationButton() {
  const [status, setStatus] = useState<"idle" | "enabled" | "error">("idle");
  const [loading, setLoading] = useState(false);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function checkExistingSubscription() {
      try {
        if (
          typeof window === "undefined" ||
          !("serviceWorker" in navigator) ||
          !("PushManager" in window) ||
          !("Notification" in window)
        ) {
          return;
        }

        if (Notification.permission === "granted") {
          const reg = await navigator.serviceWorker.getRegistration("/sw.js");
          if (reg) {
            const sub = await reg.pushManager.getSubscription();
            if (sub && isMounted) {
              setStatus("enabled");
              return;
            }
          }
        }

        // নোটিফিকেশন চালু না থাকলে অ্যাপে ঢোকার সময় পপ-আপ দেখাবে
        if (isMounted) {
          setShowPrompt(true);
        }
      } catch {
        // নীরবে ইগনোর করুন
      }
    }

    checkExistingSubscription();
    return () => {
      isMounted = false;
    };
  }, []);

  async function enablePush() {
    setLoading(true);
    try {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setStatus("error");
        return;
      }

      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setStatus("error");
        return;
      }

      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;

      const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!publicKey) {
        setStatus("error");
        return;
      }

      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(publicKey),
        });
      }

      const { data: userData } = await supabase.auth.getUser();
      const user = userData.user;
      if (!user) {
        setStatus("error");
        return;
      }

      const json = sub.toJSON();
      await supabase.from("push_subscriptions").upsert(
        {
          user_id: user.id,
          endpoint: sub.endpoint,
          p256dh: json.keys?.p256dh || "",
          auth: json.keys?.auth || "",
        },
        { onConflict: "endpoint" }
      );

      setStatus("enabled");
      setShowPrompt(false);
    } catch {
      setStatus("error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={enablePush}
        disabled={loading}
        style={{
          padding: "0.45rem 0.85rem",
          borderRadius: "8px",
          border: "1px solid #38bdf8",
          background: status === "enabled" ? "#22c55e" : "rgba(56, 189, 248, 0.12)",
          color: status === "enabled" ? "#052e16" : "#38bdf8",
          fontWeight: 700,
          fontSize: "0.85rem",
          cursor: loading ? "not-allowed" : "pointer",
        }}
      >
        {loading
          ? "চালু হচ্ছে..."
          : status === "enabled"
          ? "🔔 নোটিফিকেশন চালু"
          : status === "error"
          ? "আবার চেষ্টা করুন"
          : "🔔 কল নোটিফিকেশন চালু করুন"}
      </button>

      {showPrompt && status !== "enabled" && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(0, 0, 0, 0.78)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            padding: "1rem",
          }}
        >
          <div
            style={{
              maxWidth: "360px",
              width: "100%",
              background: "#1e293b",
              border: "1px solid #38bdf8",
              borderRadius: "16px",
              padding: "1.5rem",
              textAlign: "center",
              color: "#f8fafc",
              boxShadow: "0 12px 32px rgba(0, 0, 0, 0.5)",
            }}
          >
            <div style={{ fontSize: "2.2rem", marginBottom: "0.5rem" }}>🔔</div>
            <h3 style={{ margin: "0 0 0.5rem", fontSize: "1.2rem" }}>
              কল ও মেসেজ নোটিফিকেশন
            </h3>
            <p style={{ margin: "0 0 1.25rem", fontSize: "0.9rem", color: "#cbd5e1", lineHeight: 1.5 }}>
              অ্যাপ থেকে বের হয়ে থাকলেও ইনকামিং কল ও মেসেজের নোটিফিকেশন পেতে অনুগ্রহ করে এটি চালু করুন।
            </p>
            <div style={{ display: "flex", gap: "0.65rem", justifyContent: "center" }}>
              <button
                type="button"
                onClick={enablePush}
                disabled={loading}
                style={{
                  flex: 1,
                  padding: "0.65rem 1rem",
                  borderRadius: "10px",
                  border: "none",
                  background: "#22c55e",
                  color: "#052e16",
                  fontWeight: 700,
                  cursor: "pointer",
                  fontSize: "0.95rem",
                }}
              >
                {loading ? "চালু হচ্ছে..." : "চালু করুন"}
              </button>
              <button
                type="button"
                onClick={() => setShowPrompt(false)}
                style={{
                  padding: "0.65rem 1rem",
                  borderRadius: "10px",
                  border: "1px solid #475569",
                  background: "transparent",
                  color: "#cbd5e1",
                  cursor: "pointer",
                  fontSize: "0.9rem",
                }}
              >
                এখন না
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
