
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

        if (Notification.permission !== "granted") {
          return;
        }

        const reg = await navigator.serviceWorker.getRegistration("/sw.js");
        if (!reg) return;

        const sub = await reg.pushManager.getSubscription();
        if (sub && isMounted) {
          setStatus("enabled");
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
    } catch {
      setStatus("error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <button
      type="button"
      onClick={enablePush}
      disabled={loading || status === "enabled"}
      style={{
        padding: "0.45rem 0.85rem",
        borderRadius: "8px",
        border: "1px solid #38bdf8",
        background: status === "enabled" ? "#22c55e" : "rgba(56, 189, 248, 0.12)",
        color: status === "enabled" ? "#052e16" : "#38bdf8",
        fontWeight: 700,
        fontSize: "0.85rem",
        cursor: status === "enabled" ? "default" : "pointer",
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
  );
}
