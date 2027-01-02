
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// বইটই-এর মতো মোবাইলের নিচে ফিক্সড নেভিগেশন বার
export default function BottomNav() {
  const pathname = usePathname();

  const items = [
    { href: "/", label: "শুরু", icon: "🏠" },
    { href: "/#trending", label: "ট্রেন্ডিং", icon: "🔥" },
    { href: "/ebooks", label: "ব্রাউজ", icon: "📈" },
    { href: "/messages", label: "মেসেজ", icon: "💬" },
    { href: "/profile", label: "প্রোফাইল", icon: "👤" },
  ];

  return (
    <nav
      style={{
        position: "fixed",
        bottom: 0,
        left: 0,
        right: 0,
        height: "64px",
        background: "#0b1120",
        borderTop: "1px solid #1e293b",
        display: "flex",
        justifyContent: "space-around",
        alignItems: "center",
        zIndex: 9998,
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
    >
      {items.map((item) => {
        const isActive =
          item.href === "/"
            ? pathname === "/"
            : item.href === "/#trending"
            ? false
            : pathname.startsWith(item.href);

        return (
          <Link
            key={item.href}
            href={item.href}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: "2px",
              textDecoration: "none",
              padding: "0.35rem 0.75rem",
              borderRadius: "999px",
              background: isActive ? "rgba(56, 189, 248, 0.2)" : "transparent",
              color: isActive ? "#38bdf8" : "#94a3b8",
              fontSize: "0.75rem",
              fontWeight: isActive ? 700 : 500,
              minWidth: "56px",
            }}
          >
            <span style={{ fontSize: "1.15rem", lineHeight: 1 }}>{item.icon}</span>
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
