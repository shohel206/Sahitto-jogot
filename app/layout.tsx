```react
import type { Metadata } from "next";
import Script from "next/script";

export const metadata: Metadata = {
  title: "সাহিত্য জগৎ | Sahitto Jogot",
  description: "বাংলা সাহিত্য ও বহু-লেখক প্রকাশনা প্ল্যাটফর্ম",
  manifest: "/manifest.webmanifest",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="bn">
      <body style={{ margin: 0, fontFamily: "sans-serif" }}>
        {children}
        <Script
          id="register-sw"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html:
              "if ('serviceWorker' in navigator) { window.addEventListener('load', function() { navigator.serviceWorker.register('/sw.js'); }); }",
          }}
        />
      </body>
    </html>
  );
}
```
