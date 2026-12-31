
// ... existing code ...
  const [seriesTitle, setSeriesTitle] = useState("");
  const [chapterNumber, setChapterNumber] = useState("1");
  const [category, setCategory] = useState("গল্প");
  const [tags, setTags] = useState("");
  const [content, setContent] = useState("");
  const [draftId, setDraftId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<{ id: string; title: string; updated_at: string }[]>([]);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  async function refreshDrafts(uid: string) {
    const { data: draftRows } = await supabase
      .from("drafts")
      .select("id, title, updated_at")
      .eq("user_id", uid)
      .order("updated_at", { ascending: false });
    setDrafts((draftRows as { id: string; title: string; updated_at: string }[]) ?? []);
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
        const { data: draftRows } = await supabase
          .from("drafts")
          .select("id, title, updated_at")
          .eq("user_id", data.user.id)
          .order("updated_at", { ascending: false });
        setDrafts((draftRows as { id: string; title: string; updated_at: string }[]) ?? []);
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
// ... existing code ...
      const { error: insertError } = await supabase.from("books").insert({
        title,
        author_name: authorName,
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
// ... existing code ...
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
// ... existing code ...
          <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
            ট্যাগ / কি-ওয়ার্ড (কমা দিয়ে লিখুন, ঐচ্ছিক)
            <input
              type="text"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="যেমন: বৃষ্টি, স্মৃতি, রহস্য"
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
            কভার ছবি (ঐচ্ছিক)
// ... existing code ...
          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <button
              type="submit"
              disabled={loading}
              style={{
                flex: 1,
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
