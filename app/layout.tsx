import type { Metadata } from "next";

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
      </body>
    </html>
  );
}
