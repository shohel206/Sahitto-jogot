
"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

const CATEGORIES = ["উপন্যাস", "ছোটগল্প", "কবিতা", "প্রবন্ধ", "ইসলামিক", "ভ্রমণ", "অন্যান্য"];

export default function PublishEbookPage() {
  const [title, setTitle] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [category, setCategory] = useState("উপন্যাস");
  const [description, setDescription] = useState("");
  const [coverUrl, setCoverUrl] = useState("");
  const [uploadingCover, setUploadingCover] = useState(false);
  const [generatingCover, setGeneratingCover] = useState(false);
  const [isPaid, setIsPaid] = useState(false);
  const [price, setPrice] = useState("");
  const [discountPercent, setDiscountPercent] = useState("0");
  const [content, setContent] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // লেখকের দেওয়া ডিসকাউন্ট (%) অনুযায়ী চূড়ান্ত বিক্রয়মূল্য হিসাব
  const basePrice = Math.max(0, Number(price) || 0);
  const clampedDiscount = Math.min(90, Math.max(0, Number(discountPercent) || 0));
  const finalPrice =
    isPaid && basePrice > 0
      ? Math.max(1, Math.round(basePrice * (1 - clampedDiscount / 100)))
      : 0;

  const wrapCanvasText = (
    ctx: CanvasRenderingContext2D,
    text: string,
    maxWidth: number,
    maxLines: number
  ) => {
    const words = text.trim().split(/\s+/).filter(Boolean);
    const lines: string[] = [];
    let current = "";

    for (const word of words) {
      const testLine = current ? `${current} ${word}` : word;
      if (ctx.measureText(testLine).width <= maxWidth) {
        current = testLine;
      } else {
        if (current) lines.push(current);
        current = word;
        if (lines.length >= maxLines) break;
      }
    }
    if (current && lines.length < maxLines) {
      lines.push(current);
    }
    return lines;
  };

  const handleGenerateAutoCover = async () => {
    if (!title.trim() && !description.trim()) {
      setStatus({
        type: "error",
        text: "অটো প্রচ্ছদ বানাতে আগে ইবুকের নাম বা সংক্ষিপ্ত বিবরণ লিখুন।",
      });
      return;
    }

    setGeneratingCover(true);
    setStatus(null);

    try {
      const palettes: Record<string, { bgTop: string; bgBottom: string; accent: string; glow: string }> = {
        উপন্যাস: { bgTop: "#0f172a", bgBottom: "#1e1b4b", accent: "#f59e0b", glow: "rgba(245,158,11,0.22)" },
        ছোটগল্প: { bgTop: "#042f2e", bgBottom: "#0f172a", accent: "#2dd4bf", glow: "rgba(45,212,191,0.22)" },
        কবিতা: { bgTop: "#3b0764", bgBottom: "#0f172a", accent: "#f472b6", glow: "rgba(244,114,182,0.22)" },
        প্রবন্ধ: { bgTop: "#172554", bgBottom: "#0f172a", accent: "#38bdf8", glow: "rgba(56,189,248,0.22)" },
        ইসলামিক: { bgTop: "#052e16", bgBottom: "#0f172a", accent: "#fde047", glow: "rgba(253,224,71,0.22)" },
        ভ্রমণ: { bgTop: "#431407", bgBottom: "#0f172a", accent: "#fb923c", glow: "rgba(251,146,60,0.22)" },
        অন্যান্য: { bgTop: "#1e293b", bgBottom: "#020617", accent: "#f59e0b", glow: "rgba(245,158,11,0.2)" },
      };

      const palette = palettes[category] || palettes["অন্যান্য"];
      const canvas = document.createElement("canvas");
      canvas.width = 800;
      canvas.height = 1120;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Canvas তৈরি করা যায়নি।");

      const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      grad.addColorStop(0, palette.bgTop);
      grad.addColorStop(1, palette.bgBottom);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.strokeStyle = palette.accent;
      ctx.lineWidth = 4;
      ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);

      ctx.fillStyle = palette.accent;
      ctx.font = "bold 28px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`✦ ${category} ✦`, canvas.width / 2, 130);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 68px sans-serif";
      const titleLines = wrapCanvasText(ctx, title.trim() || "শিরোনামহীন ইবুক", 660, 3);
      let yPos = 290;
      for (const line of titleLines) {
        ctx.fillText(line, canvas.width / 2, yPos);
        yPos += 90;
      }

      ctx.fillStyle = palette.accent;
      ctx.font = "bold 36px sans-serif";
      ctx.fillText(authorName.trim() || "সাহিত্য জগৎ লেখক", canvas.width / 2, canvas.height - 125);

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob((b) => resolve(b), "image/png")
      );
      if (!blob) throw new Error("ছবি তৈরি করা যায়নি।");

      const filePath = `covers/auto-${Date.now()}-${Math.random().toString(36).slice(2)}.png`;
      const { error: uploadError } = await supabase.storage
        .from("ebooks")
        .upload(filePath, blob, { contentType: "image/png", cacheControl: "3600", upsert: false });

      if (!uploadError) {
        const { data } = supabase.storage.from("ebooks").getPublicUrl(filePath);
        if (data?.publicUrl) {
          setCoverUrl(data.publicUrl);
          setStatus({ type: "success", text: "✨ অটো প্রচ্ছদ তৈরি ও আপলোড হয়েছে!" });
          return;
        }
      }

      setCoverUrl(canvas.toDataURL("image/png"));
      setStatus({ type: "success", text: "✨ অটো প্রচ্ছদ তৈরি হয়েছে!" });
    } catch (err) {
      setStatus({
        type: "error",
        text: err instanceof Error ? err.message : "অটো প্রচ্ছদ তৈরি করা যায়নি।",
      });
    } finally {
      setGeneratingCover(false);
    }
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingCover(true);
    setStatus(null);
    try {
      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const filePath = `covers/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from("ebooks")
        .upload(filePath, file, { cacheControl: "3600", upsert: false });
      if (uploadError) throw new Error(uploadError.message);

      const { data } = supabase.storage.from("ebooks").getPublicUrl(filePath);
      setCoverUrl(data.publicUrl);
      setStatus({ type: "success", text: "✅ প্রচ্ছদের ছবি আপলোড হয়েছে!" });
    } catch (err) {
      setStatus({
        type: "error",
        text: err instanceof Error ? err.message : "ছবি আপলোড করা যায়নি।",
      });
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      setStatus({ type: "error", text: "ইবুকের নাম এবং মূল লেখা অবশ্যই দিতে হবে।" });
      return;
    }

    setSubmitting(true);
    setStatus(null);

    try {
      const res = await fetch("/api/ebooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          author_name: authorName.trim() || "অজানা লেখক",
          category,
          description: description.trim(),
          cover_url: coverUrl.trim() || null,
          is_paid: isPaid,
          price: isPaid ? finalPrice : 0,
          original_price: isPaid && clampedDiscount > 0 ? basePrice : null,
          discount_percent: isPaid ? clampedDiscount : 0,
          content: content.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "প্রকাশ করা যায়নি।");

      setStatus({ type: "success", text: "🎉 আপনার ইবুক সফলভাবে প্রকাশিত হয়েছে!" });
      setTitle("");
      setDescription("");
      setCoverUrl("");
      setPrice("");
      setDiscountPercent("0");
      setContent("");
    } catch (err) {
      setStatus({
        type: "error",
        text: err instanceof Error ? err.message : "এই মুহূর্তে প্রকাশ করা যাচ্ছে না।",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const inputStyle = {
    width: "100%",
    boxSizing: "border-box" as const,
    padding: "10px 12px",
    borderRadius: "10px",
    border: "1px solid #334155",
    background: "#020617",
    color: "#f8fafc",
    fontSize: "14px",
  };

  return (
    <main style={{ maxWidth: "760px", margin: "0 auto", padding: "24px 16px", color: "#f8fafc" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "10px", marginBottom: "16px" }}>
        <h1 style={{ margin: 0, fontSize: "22px", color: "#f59e0b" }}>📝 নতুন ইবুক প্রকাশ করুন</h1>
        <Link href="/ebooks" style={{ color: "#38bdf8", textDecoration: "none", fontSize: "14px" }}>
          ← সব ইবুক দেখুন
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        style={{
          background: "#0f172a",
          border: "1px solid #334155",
          borderRadius: "16px",
          padding: "20px",
          display: "flex",
          flexDirection: "column",
          gap: "12px",
        }}
      >
        <div>
          <label style={{ display: "block", fontSize: "13px", color: "#cbd5e1", marginBottom: "6px" }}>ইবুকের নাম *</label>
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} required style={inputStyle} />
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "12px" }}>
          <div>
            <label style={{ display: "block", fontSize: "13px", color: "#cbd5e1", marginBottom: "6px" }}>লেখকের নাম</label>
            <input type="text" value={authorName} onChange={(e) => setAuthorName(e.target.value)} style={inputStyle} />
          </div>
          <div>
            <label style={{ display: "block", fontSize: "13px", color: "#cbd5e1", marginBottom: "6px" }}>বিভাগ</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} style={inputStyle}>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label style={{ display: "block", fontSize: "13px", color: "#cbd5e1", marginBottom: "6px" }}>সংক্ষিপ্ত বিবরণ</label>
          <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} style={inputStyle} />
        </div>

        <div>
          <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "8px" }}>
            <label style={{ padding: "8px 12px", borderRadius: "8px", border: "1px dashed #f59e0b", color: "#fde68a", fontSize: "13px", cursor: "pointer" }}>
              {uploadingCover ? "আপলোড হচ্ছে..." : "🖼️ নিজের প্রচ্ছদ আপলোড"}
              <input type="file" accept="image/*" onChange={handleCoverUpload} style={{ display: "none" }} />
            </label>
            <button type="button" onClick={handleGenerateAutoCover} style={{ padding: "8px 12px", borderRadius: "8px", border: "1px solid #38bdf8", background: "rgba(56,189,248,0.16)", color: "#7dd3fc", fontSize: "13px", cursor: "pointer" }}>
              {generatingCover ? "তৈরি হচ্ছে..." : "✨ অটো প্রচ্ছদ তৈরি"}
            </button>
          </div>
          <input type="url" placeholder="অথবা প্রচ্ছদের লিংক" value={coverUrl} onChange={(e) => setCoverUrl(e.target.value)} style={inputStyle} />
        </div>

        <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
          <button type="button" onClick={() => setIsPaid(false)} style={{ padding: "8px 14px", borderRadius: "8px", border: !isPaid ? "1px solid #22c55e" : "1px solid #334155", background: "#020617", color: "#86efac", fontWeight: 700, cursor: "pointer" }}>
            ফ্রি ইবুক
          </button>
          <button type="button" onClick={() => setIsPaid(true)} style={{ padding: "8px 14px", borderRadius: "8px", border: isPaid ? "1px solid #f59e0b" : "1px solid #334155", background: "#020617", color: "#f59e0b", fontWeight: 700, cursor: "pointer" }}>
            পেইড ইবুক (৳)
          </button>

          {isPaid && (
            <>
              <input
                type="number"
                min="1"
                placeholder="মূল দাম (টাকায়)"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
                style={{ ...inputStyle, width: "140px" }}
              />
              <input
                type="number"
                min="0"
                max="90"
                placeholder="ডিসকাউন্ট %"
                value={discountPercent}
                onChange={(e) => setDiscountPercent(e.target.value)}
                style={{ ...inputStyle, width: "130px" }}
              />
            </>
          )}
        </div>

        {isPaid && basePrice > 0 && (
          <div
            style={{
              fontSize: "13px",
              color: "#fde68a",
              background: "#020617",
              padding: "8px 12px",
              borderRadius: "8px",
              border: "1px solid #1e293b",
            }}
          >
            {clampedDiscount > 0 ? (
              <>
                আসল দাম: <del style={{ color: "#94a3b8" }}>৳{basePrice}</del> → ডিসকাউন্ট ({clampedDiscount}%) পর বিক্রি হবে:{" "}
                <strong style={{ color: "#86efac" }}>৳{finalPrice}</strong>
              </>
            ) : (
              <>
                বিক্রয়মূল্য: <strong>৳{basePrice}</strong> (কোনো ডিসকাউন্ট নেই)
              </>
            )}
          </div>
        )}

        <div>
          <label style={{ display: "block", fontSize: "13px", color: "#cbd5e1", marginBottom: "6px" }}>ইবুকের সম্পূর্ণ লেখা *</label>
          <textarea rows={8} value={content} onChange={(e) => setContent(e.target.value)} required style={{ ...inputStyle, lineHeight: 1.7 }} />
        </div>

        {status && (
          <div style={{ padding: "10px 12px", borderRadius: "10px", fontSize: "13px", background: status.type === "success" ? "rgba(34,197,94,0.15)" : "rgba(239,68,68,0.15)", color: status.type === "success" ? "#86efac" : "#fca5a5" }}>
            {status.text}
          </div>
        )}

        <button type="submit" disabled={submitting} style={{ padding: "12px", borderRadius: "10px", border: "none", background: "#f59e0b", color: "#0f172a", fontWeight: 700, fontSize: "15px", cursor: "pointer" }}>
          {submitting ? "প্রকাশ হচ্ছে..." : "ইবুক প্রকাশ করুন"}
        </button>
      </form>
    </main>
  );
}
