"use client";
​import { useEffect, useState } from "react";
​interface BeforeInstallPromptEvent extends Event {
prompt: () => Promise<void>;
userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}
​export default function InstallButton() {
const [promptEvent, setPromptEvent] =
useState<BeforeInstallPromptEvent | null>(null);
const [installed, setInstalled] = useState(false);
const [showGuide, setShowGuide] = useState(false);
const [installing, setInstalling] = useState(false);
​useEffect(() => {
if (typeof window === "undefined") return;
​const isStandalone =
window.matchMedia("(display-mode: standalone)").matches ||
(window.navigator as unknown as { standalone?: boolean }).standalone === true;
​if (isStandalone) {
setInstalled(true);
return;
}
​const onBeforeInstall = (e: Event) => {
e.preventDefault();
setPromptEvent(e as BeforeInstallPromptEvent);
};
​const onAppInstalled = () => {
setInstalled(true);
setPromptEvent(null);
setShowGuide(false);
};
​window.addEventListener("beforeinstallprompt", onBeforeInstall);
window.addEventListener("appinstalled", onAppInstalled);
​return () => {
window.removeEventListener("beforeinstallprompt", onBeforeInstall);
window.removeEventListener("appinstalled", onAppInstalled);
};
}, []);
​if (installed) return null;
​const handleInstallClick = async () => {
if (promptEvent) {
try {
setInstalling(true);
await promptEvent.prompt();
const { outcome } = await promptEvent.userChoice;
if (outcome === "accepted") {
setPromptEvent(null);
setShowGuide(false);
}
} catch {
setShowGuide(true);
} finally {
setInstalling(false);
}
return;
}
​setShowGuide((prev) => !prev);
};
​return (
<div style={{ display: "inline-flex", flexDirection: "column", gap: "8px" }}>
<button
type="button"
onClick={handleInstallClick}
disabled={installing}
style={{
backgroundColor: "#f59e0b",
color: "#0f172a",
border: "none",
padding: "10px 16px",
borderRadius: "10px",
fontWeight: 700,
cursor: installing ? "wait" : "pointer",
fontSize: "14px",
}}
>
{installing ? "ইনস্টল হচ্ছে..." : "অ্যাপ ইনস্টল করুন"}
</button>
​{showGuide && (
<div
style={{
backgroundColor: "#0f172a",
color: "#f8fafc",
border: "1px solid #334155",
borderRadius: "10px",
padding: "12px",
fontSize: "13px",
lineHeight: 1.5,
maxWidth: "320px",
}}
>
<div style={{ fontWeight: 700, marginBottom: "6px", color: "#fbbf24" }}>
ফোনে অ্যাপ হিসেবে রাখার নিয়ম
</div>
<div>• Android (Chrome): মেনু (⋮) → Install app / Add to Home screen</div>
<div>• iPhone (Safari): Share → Add to Home Screen</div>
</div>
)}
</div>
);
}
