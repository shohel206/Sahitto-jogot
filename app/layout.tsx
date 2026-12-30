import type { Metadata } from "next";
import Script from "next/script";

export const metadata: Metadata = {
  title: "সাহিত্য জগৎ | Sahitto Jogot",
  description: "বাংলা সাহিত্য ও বহু-লেখক প্রকাশনা প্ল্যাটফর্ম",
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
        <Script id="register-sw" strategy="afterInteractive">
          {`
            if ('serviceWorker' in navigator) {
              window.addEventListener('load', () => {
                navigator.serviceWorker.register('/sw.js');
              });
            }
          `}
        </Script>
      </body>
    </html>
  );
}
