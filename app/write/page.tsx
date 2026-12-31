
"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const CATEGORIES = ["গল্প", "উপন্যাস", "কবিতা", "প্রবন্ধ", "হরর", "থ্রিলার", "অন্যান্য"];

export default function WritePage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [seriesTitle, setSeriesTitle] = useState("");
  const [chapterNumber, setChapterNumber] = useState("1");
  const [category, setCategory] = useState("গল্প");
  const [content, setContent] = useState("");
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (!data.user) {
        router.push("/auth");
      } else {
        setUserId(data.user.id);
        // প্রোফাইলে সেট করা নাম থাকলে স্বয়ংক্রিয়ভাবে লেখকের ঘরে বসিয়ে দেওয়া
        const savedName =
          data.user.user_metadata?.full_name ||
          data.user.user_metadata?.name ||
          data.user.user_metadata?.username;
        if (savedName) {
          setAuthorName(String(savedName));
        }
      }
    });
  }, [router]);

  async function handlePublish(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      let coverUrl: string | null = null;

      if (coverFile) {
        const fileExt = coverFile.name.split(".").pop();
        const fileName = userId + "-" + Date.now() + "." + fileExt;

        const { error: uploadError } = await supabase.storage
          .from("book-covers")
          .upload(fileName, coverFile, { upsert: true });

        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage
          .from("book-covers")
          .getPublicUrl(fileName);

        coverUrl = publicUrlData.publicUrl;
      }

      const { error: insertError } = await supabase.from("books").insert({
        title,
        author_name: authorName,
        series_title: seriesTitle.trim() || null,
        chapter_number: Math.max(1, Number(chapterNumber) || 1),
        category,
        content,
        cover_url: coverUrl,
        user_id: userId,
      });

      if (insertError) throw insertError;

      setSuccess("আপনার লেখাটি সফলভাবে প্রকাশিত হয়েছে!");
      setTitle("");
      setSeriesTitle("");
      setChapterNumber("1");
      setCategory("গল্প");
      setContent("");
      setCoverFile(null);
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "প্রকাশ করতে সমস্যা হয়েছে।";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        background: "#0f172a",
        color: "#f8fafc",
        padding: "1.5rem",
      }}
    >
      <div style={{ maxWidth: "700px", margin: "0 auto" }}>
        <Link
          href="/"
          style={{ color: "#94a3b8", textDecoration: "none", fontSize: "0.9rem" }}
        >
          ← হোমে ফিরুন
        </Link>

        <h1 style={{ margin: "0.5rem 0 1.25rem", fontSize: "1.5rem" }}>
          নতুন লেখা / বই প্রকাশ করুন
        </h1>

        <form
          onSubmit={handlePublish}
          style={{
            display: "grid",
            gap: "1rem",
            background: "#1e293b",
            border: "1px solid #334155",
            borderRadius: "12px",
            padding: "1.5rem",
          }}
        >
          <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
            বই বা গল্পের শিরোনাম
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="শিরোনাম লিখুন"
              style={{
                padding: "0.7rem 0.8rem",
                borderRadius: "8px",
                border: "1px solid #475569",
                background: "#0f172a",
                color: "#f8fafc",
              }}
            />
          </label>

          <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
            লেখকের নাম
            <input
              type="text"
              required
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="আপনার নাম"
              style={{
                padding: "0.7rem 0.8rem",
                borderRadius: "8px",
                border: "1px solid #475569",
                background: "#0f172a",
                color: "#f8fafc",
              }}
            />
          </label>

          <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
            ক্যাটাগরি
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{
                padding: "0.7rem 0.8rem",
                borderRadius: "8px",
                border: "1px solid #475569",
                background: "#0f172a",
                color: "#f8fafc",
                fontSize: "0.95rem",
              }}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "0.75rem" }}>
            <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
              ধারাবাহিক / সিরিজের নাম (ঐচ্ছিক)
              <input
                type="text"
                value={seriesTitle}
                onChange={(e) => setSeriesTitle(e.target.value)}
                placeholder="যেমন: রাতের রহস্য"
                style={{
                  padding: "0.7rem 0.8rem",
                  borderRadius: "8px",
                  border: "1px solid #475569",
                  background: "#0f172a",
                  color: "#f8fafc",
                }}
              />
            </label>

            <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
              পর্ব নম্বর
              <input
                type="number"
                min={1}
                value={chapterNumber}
                onChange={(e) => setChapterNumber(e.target.value)}
                style={{
                  padding: "0.7rem 0.8rem",
                  borderRadius: "8px",
                  border: "1px solid #475569",
                  background: "#0f172a",
                  color: "#f8fafc",
                }}
              />
            </label>
          </div>

          <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
            কভার ছবি (ঐচ্ছিক)
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
              style={{
                padding: "0.5rem",
                borderRadius: "8px",
                border: "1px solid #475569",
                background: "#0f172a",
                color: "#cbd5e1",
              }}
            />
          </label>

          <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
            মূল লেখা
            <textarea
              required
              rows={8}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="এখানে আপনার গল্প বা লেখাটি লিখুন..."
              style={{
                padding: "0.7rem 0.8rem",
                borderRadius: "8px",
                border: "1px solid #475569",
                background: "#0f172a",
                color: "#f8fafc",
                resize: "vertical",
              }}
            />
          </label>

          {error && (
            <p style={{ margin: 0, color: "#fca5a5", fontSize: "0.88rem" }}>
              {error}
            </p>
          )}
          {success && (
            <p style={{ margin: 0, color: "#86efac", fontSize: "0.88rem" }}>
              {success}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              padding: "0.75rem",
              borderRadius: "8px",
              border: "none",
              cursor: loading ? "not-allowed" : "pointer",
              background: "#22c55e",
              color: "#052e16",
              fontWeight: 700,
              fontSize: "0.95rem",
            }}
          >
            {loading ? "প্রকাশ হচ্ছে..." : "প্রকাশ করুন"}
          </button>
        </form>
      </div>
    </main>
  );
}
