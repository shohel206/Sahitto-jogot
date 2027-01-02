"use client";

import { useEffect, useState } from "react";

interface VersionInfo {
  versionCode: number;
  versionName: string;
  apkUrl: string;
  notes?: string;
  forceUpdate?: boolean;
}

const CURRENT_APP_VERSION_CODE = 9;

export default function UpdatePopup() {
  const [updateInfo, setUpdateInfo] = useState<VersionInfo | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const hiddenVersion = sessionStorage.getItem("dismissed_apk_version");

    fetch("/version.json", { cache: "no-store" })
      .then((res) => res.json())
      .then((data: VersionInfo) => {
        if (!data || !data.versionName || !data.versionCode) return;
        if (data.versionCode <= CURRENT_APP_VERSION_CODE) return;
        if (hiddenVersion === data.versionName && !data.forceUpdate) return;

        const isAndroid = /Android/i.test(navigator.userAgent);
        if (isAndroid) {
          setUpdateInfo(data);
        }
      })
      .catch(() => {});
  }, []);

  if (!updateInfo || dismissed) return null;

  const handleLater = () => {
    sessionStorage.setItem("dismissed_apk_version", updateInfo.versionName);
    setDismissed(true);
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        backgroundColor: "rgba(0, 0, 0, 0.65)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "16px",
      }}
    >
      <div
        style={{
          backgroundColor: "#0f172a",
          color: "#f8fafc",
          border: "1px solid #334155",
          borderRadius: "16px",
          padding: "20px",
          width: "100%",
          maxWidth: "360px",
          boxShadow: "0 20px 40px rgba(0,0,0,0.4)",
          textAlign: "center",
        }}
      >
        <h2
          style={{
            fontSize: "18px",
            fontWeight: 700,
            color: "#f59e0b",
            margin: "0 0 8px 0",
          }}
        >
          নতুন আপডেট এসেছে (v{updateInfo.versionName})
        </h2>
        <p
          style={{
            fontSize: "14px",
            color: "#cbd5e1",
            lineHeight: 1.5,
            margin: "0 0 20px 0",
          }}
        >
          {updateInfo.notes || "অ্যাপের নতুন ভার্সন পাওয়া গেছে। সেরা অভিজ্ঞতার জন্য এখনই আপডেট করুন।"}
        </p>

        <div style={{ display: "flex", gap: "10px", justifyContent: "center" }}>
          {!updateInfo.forceUpdate && (
            <button
              type="button"
              onClick={handleLater}
              style={{
                flex: 1,
                padding: "10px 14px",
                borderRadius: "10px",
                border: "1px solid #475569",
                backgroundColor: "transparent",
                color: "#e2e8f0",
                fontWeight: 600,
                cursor: "pointer",
              }}
            >
              পরে
            </button>
          )}
          <a
            href={updateInfo.apkUrl}
            target="_blank"
            rel="noopener noreferrer"
            style={{
              flex: 1,
              padding: "10px 14px",
              borderRadius: "10px",
              backgroundColor: "#f59e0b",
              color: "#0f172a",
              fontWeight: 700,
              textDecoration: "none",
              display: "inline-block",
            }}
          >
            আপডেট করুন
          </a>
        </div>
      </div>
    </div>
  );
}
