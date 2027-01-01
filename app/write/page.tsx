
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const CATEGORIES = ["গল্প", "উপন্যাস", "কবিতা", "প্রবন্ধ", "হরর", "থ্রিলার", "অন্যান্য"];

interface DraftSummary {
  id: string;
  title: string;
  updated_at: string;
}

export default function WritePage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [seriesTitle, setSeriesTitle] = useState("");
  const [chapterNumber, setChapterNumber] = useState("1");
  const [category, setCategory] = useState("গল্প");
  const [tags, setTags] = useState("");
  const [content, setContent] = useState("");
  const [draftId, setDraftId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<DraftSummary[]>([]);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function refreshDrafts(uid: string) {
    const { data: draftRows } = await supabase
      .from("drafts")
      .select("id, title, updated_at")
      .eq("user_id", uid)
      .order("updated_at", { ascending: false });
    setDrafts((draftRows as DraftSummary[]) ?? []);
  }

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) {
        router.push("/auth");
      } else {
        setUserId(data.user.id);
        const savedName =
          data.user.user_metadata?.full_name ||
          data.user.user_metadata?.name ||
          data.user.user_metadata?.username;
        if (savedName) {
          setAuthorName(String(savedName));
        }
        await refreshDrafts(data.user.id);
      }
    });
  }, [router]);

  async function handleSaveDraft() {
    if (!userId) return;
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      const payload = {
        user_id: userId,
        title: title.trim() || "শিরোনামহীন ড্রাফট",
        author_name: authorName.trim(),
        series_title: seriesTitle.trim() || null,
        chapter_number: Math.max(1, Number(chapterNumber) || 1),
        category,
        tags: tags.trim() || null,
        content,
        updated_at: new Date().toISOString(),
      };
      if (draftId) {
        const { error: updErr } = await supabase.from("drafts").update(payload).eq("id", draftId);
        if (updErr) throw updErr;
      } else {
        const { data, error: insErr } = await supabase
          .from("drafts")
          .insert(payload)
          .select("id")
          .single();
        if (insErr) throw insErr;
        setDraftId(data.id);
      }
      await refreshDrafts(userId);
      setSuccess("ড্রাফট সেভ হয়েছে!");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "ড্রাফট সেভ করতে সমস্যা হয়েছে।");
    } finally {
      setLoading(false);
    }
  }

  async function handleLoadDraft(id: string) {
    const { data } = await supabase.from("drafts").select("*").eq("id", id).single();
    if (!data) return;
    setDraftId(data.id);
    setTitle(data.title || "");
    setAuthorName(data.author_name || authorName);
    setSeriesTitle(data.series_title || "");
    setChapterNumber(String(data.chapter_number || 1));
    setCategory(data.category || "গল্প");
    setTags(data.tags || "");
    setContent(data.content || "");
    setSuccess("ড্রাফট লোড হয়েছে।");
  }

  async function handleDeleteDraft(id: string) {
    if (!userId) return;
    await supabase.from("drafts").delete().eq("id", id).eq("user_id", userId);
    if (draftId === id) {
      setDraftId(null);
    }
    await refreshDrafts(userId);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!userId) return;

    setLoading(true);
    setError(null);
    setSuccess(null);

    try {
      let coverUrl: string | null = null;

      if (coverFile) {
        const ext = coverFile.name.split(".").pop() || "jpg";
        const filePath = `${userId}/${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("book-covers")
          .upload(filePath, coverFile);

        if (uploadError) throw uploadError;

        const { data: publicUrlData } = supabase.storage
          .from("book-covers")
          .getPublicUrl(filePath);
        coverUrl = publicUrlData.publicUrl;
      }

      const { error: insertError } = await supabase.from("books").insert({
        title: title.trim(),
        author_name: authorName.trim(),
        series_title: seriesTitle.trim() || null,
        chapter_number: Math.max(1, Number(chapterNumber) || 1),
        category,
        tags: tags.trim() || null,
        content,
        cover_url: coverUrl,
        user_id: userId,
      });

      if (insertError) throw insertError;

      if (draftId) {
        await supabase.from("drafts").delete().eq("id", draftId);
      }

      setSuccess("আপনার লেখা সফলভাবে প্রকাশিত হয়েছে!");
      setTimeout(() => {
        router.push("/");
      }, 900);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "লেখা প্রকাশ করতে সমস্যা হয়েছে।");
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
        padding: "1rem",
        boxSizing: "border-box",
        overflowX: "hidden",
      }}
    >
      <div style={{ maxWidth: "680px", width: "100%", margin: "0 auto", boxSizing: "border-box" }}>
        <Link href="/" style={{ color: "#38bdf8", textDecoration: "none", fontSize: "0.9rem" }}>
          ← হোমে ফিরুন
        </Link>

        <h1 style={{ margin: "0.5rem 0 1.25rem", fontSize: "1.5rem" }}>
          নতুন লেখা / বই প্রকাশ করুন
        </h1>

        {drafts.length > 0 && (
          <div
            style={{
              marginBottom: "1rem",
              padding: "0.85rem 1rem",
              borderRadius: "10px",
              background: "#1e293b",
              border: "1px solid #334155",
              display: "flex",
              flexWrap: "wrap",
              gap: "0.5rem",
              alignItems: "center",
              boxSizing: "border-box",
            }}
          >
            <span style={{ fontSize: "0.85rem", color: "#94a3b8" }}>সংরক্ষিত ড্রাফট:</span>
            {drafts.map((d) => (
              <div key={d.id} style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                <button
                  type="button"
                  onClick={() => handleLoadDraft(d.id)}
                  style={{
                    padding: "0.3rem 0.65rem",
                    borderRadius: "6px",
                    border: "1px solid #38bdf8",
                    background: "#0f172a",
                    color: "#38bdf8",
                    cursor: "pointer",
                    fontSize: "0.82rem",
                  }}
                >
                  {d.title}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteDraft(d.id)}
                  aria-label="ড্রাফট মুছুন"
                  style={{
                    padding: "0.28rem 0.45rem",
                    borderRadius: "6px",
                    border: "1px solid #ef4444",
                    background: "transparent",
                    color: "#fca5a5",
                    cursor: "pointer",
                    fontSize: "0.75rem",
                  }}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          style={{
            background: "#1e293b",
            border: "1px solid #334155",
            borderRadius: "12px",
            padding: "1.1rem",
            display: "grid",
            gap: "1rem",
            width: "100%",
            boxSizing: "border-box",
          }}
        >
          <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem", width: "100%", minWidth: 0 }}>
            শিরোনাম
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="গল্প বা বইয়ের শিরোনাম"
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "0.7rem 0.8rem",
                borderRadius: "8px",
                border: "1px solid #475569",
                background: "#0f172a",
                color: "#f8fafc",
              }}
            />
          </label>

          <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem", width: "100%", minWidth: 0 }}>
            লেখকের নাম
            <input
              type="text"
              required
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="আপনার নাম"
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "0.7rem 0.8rem",
                borderRadius: "8px",
                border: "1px solid #475569",
                background: "#0f172a",
                color: "#f8fafc",
              }}
            />
          </label>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "minmax(0, 2fr) minmax(0, 1fr)",
              gap: "0.75rem",
              width: "100%",
            }}
          >
            <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem", minWidth: 0 }}>
              সিরিজের নাম (ঐচ্ছিক)
              <input
                type="text"
                value={seriesTitle}
                onChange={(e) => setSeriesTitle(e.target.value)}
                placeholder="যেমন: রাতের ডায়েরি"
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "0.7rem 0.8rem",
                  borderRadius: "8px",
                  border: "1px solid #475569",
                  background: "#0f172a",
                  color: "#f8fafc",
                }}
              />
            </label>

            <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem", minWidth: 0 }}>
              পর্ব নম্বর
              <input
                type="number"
                min={1}
                value={chapterNumber}
                onChange={(e) => setChapterNumber(e.target.value)}
                style={{
                  width: "100%",
                  boxSizing: "border-box",
                  padding: "0.7rem 0.8rem",
                  borderRadius: "8px",
                  border: "1px solid #475569",
                  background: "#0f172a",
                  color: "#f8fafc",
                }}
              />
            </label>
          </div>

          <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem", width: "100%", minWidth: 0 }}>
            ক্যাটাগরি
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "0.7rem 0.8rem",
                borderRadius: "8px",
                border: "1px solid #475569",
                background: "#0f172a",
                color: "#f8fafc",
              }}
            >
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem", width: "100%", minWidth: 0 }}>
            ট্যাগ / কি-ওয়ার্ড (কমা দিয়ে লিখুন, ঐচ্ছিক)
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="যেমন: বৃষ্টি, স্মৃতি, রহস্য"
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "0.7rem 0.8rem",
                borderRadius: "8px",
                border: "1px solid #475569",
                background: "#0f172a",
                color: "#f8fafc",
              }}
            />
          </label>

          <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem", width: "100%", minWidth: 0 }}>
            কভার ছবি (ঐচ্ছিক)
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setCoverFile(e.target.files?.[0] ?? null)}
              style={{ color: "#cbd5e1", width: "100%", maxWidth: "100%" }}
            />
          </label>

          <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem", width: "100%", minWidth: 0 }}>
            লেখা
            <textarea
              required
              rows={12}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="এখানে আপনার গল্প, কবিতা বা প্রবন্ধ লিখুন..."
              style={{
                width: "100%",
                boxSizing: "border-box",
                padding: "0.75rem 0.85rem",
                borderRadius: "8px",
                border: "1px solid #475569",
                background: "#0f172a",
                color: "#f8fafc",
                lineHeight: 1.7,
                resize: "vertical",
              }}
            />
          </label>

          {error && <p style={{ margin: 0, color: "#fca5a5", fontSize: "0.9rem" }}>{error}</p>}
          {success && <p style={{ margin: 0, color: "#86efac", fontSize: "0.9rem" }}>{success}</p>}

          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap", width: "100%" }}>
            <button
              type="submit"
              disabled={loading}
              style={{
                flex: "1 1 160px",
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
            <button
              type="button"
              disabled={loading}
              onClick={handleSaveDraft}
              style={{
                flex: "0 1 auto",
                padding: "0.75rem 1.15rem",
                borderRadius: "8px",
                border: "1px solid #38bdf8",
                background: "transparent",
                color: "#38bdf8",
                cursor: "pointer",
                fontWeight: 700,
                fontSize: "0.92rem",
              }}
            >
              ড্রাফট সেভ
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
