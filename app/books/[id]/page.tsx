
// ... existing code ...
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // এডিট মোড স্টেট
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editAuthor, setEditAuthor] = useState("");
  const [editContent, setEditContent] = useState("");
  const [saving, setSaving] = useState(false);

  // রিডার মোড স্টেট
  const [fontSize, setFontSize] = useState<number>(18);
  const [theme, setTheme] = useState<ReaderTheme>("dark");
// ... existing code ...
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  function startEditing() {
    if (!book) return;
    setEditTitle(book.title || "");
    setEditAuthor(book.author_name || "");
    setEditContent(book.content || "");
    setIsEditing(true);
    setError(null);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!book) return;
    setSaving(true);
    setError(null);
    try {
      const { data, error: updateError } = await supabase
        .from("books")
        .update({
          title: editTitle.trim(),
          author_name: editAuthor.trim(),
          content: editContent,
        })
        .eq("id", book.id)
        .select("id, title, author_name, content, cover_url, user_id, created_at")
        .single();

      if (updateError) throw updateError;
      setBook(data as Book);
      setIsEditing(false);
    } catch (err: unknown) {
      const message =
        err && typeof err === "object" && "message" in err
          ? String((err as { message: unknown }).message)
          : "আপডেট করতে সমস্যা হয়েছে।";
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  const isAuthor = Boolean(currentUserId && book?.user_id && currentUserId === book.user_id);
// ... existing code ...
            <div style={{ padding: "1.5rem" }}>
              {isEditing ? (
                <form onSubmit={handleSaveEdit} style={{ display: "grid", gap: "1rem" }}>
                  <h2 style={{ margin: 0, fontSize: "1.25rem", color: activeTheme.title }}>
                    লেখা সম্পাদনা করুন
                  </h2>

                  <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
                    শিরোনাম
                    <input
                      type="text"
                      required
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      style={{
                        padding: "0.65rem 0.8rem",
                        borderRadius: "8px",
                        border: `1px solid ${activeTheme.border}`,
                        background: activeTheme.bg,
                        color: activeTheme.title,
                        fontSize: "0.95rem",
                      }}
                    />
                  </label>

                  <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
                    লেখকের নাম
                    <input
                      type="text"
                      required
                      value={editAuthor}
                      onChange={(e) => setEditAuthor(e.target.value)}
                      style={{
                        padding: "0.65rem 0.8rem",
                        borderRadius: "8px",
                        border: `1px solid ${activeTheme.border}`,
                        background: activeTheme.bg,
                        color: activeTheme.title,
                        fontSize: "0.95rem",
                      }}
                    />
                  </label>

                  <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
                    মূল লেখা
                    <textarea
                      required
                      rows={12}
                      value={editContent}
                      onChange={(e) => setEditContent(e.target.value)}
                      style={{
                        padding: "0.75rem 0.85rem",
                        borderRadius: "8px",
                        border: `1px solid ${activeTheme.border}`,
                        background: activeTheme.bg,
                        color: activeTheme.text,
                        fontSize: `${fontSize}px`,
                        lineHeight: 1.75,
                        resize: "vertical",
                      }}
                    />
                  </label>

                  <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
                    <button
                      type="submit"
                      disabled={saving}
                      style={{
                        padding: "0.6rem 1.2rem",
                        borderRadius: "8px",
                        border: "none",
                        background: "#22c55e",
                        color: "#052e16",
                        fontWeight: 700,
                        cursor: saving ? "not-allowed" : "pointer",
                        fontSize: "0.92rem",
                      }}
                    >
                      {saving ? "সেভ হচ্ছে..." : "পরিবর্তন সেভ করুন"}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setIsEditing(false)}
                      style={{
                        padding: "0.6rem 1.1rem",
                        borderRadius: "8px",
                        border: `1px solid ${activeTheme.border}`,
                        background: "transparent",
                        color: activeTheme.text,
                        cursor: "pointer",
                        fontSize: "0.92rem",
                      }}
                    >
                      বাতিল
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <h1
                    style={{
                      margin: "0 0 0.5rem",
                      fontSize: "1.7rem",
                      lineHeight: 1.35,
                      color: activeTheme.title,
                    }}
                  >
                    {book.title}
                  </h1>
// ... existing code ...
              {isAuthor && (
                <div
                  style={{
                    marginTop: "2rem",
                    paddingTop: "1rem",
                    borderTop: `1px solid ${activeTheme.border}`,
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "0.75rem",
                    alignItems: "center",
                    justifyContent: "flex-end",
                  }}
                >
                  {!confirmDelete ? (
                    <>
                      <button
                        type="button"
                        onClick={startEditing}
                        style={{
                          padding: "0.55rem 1rem",
                          borderRadius: "8px",
                          border: `1px solid ${activeTheme.accent}`,
                          background: "transparent",
                          color: activeTheme.accent,
                          cursor: "pointer",
                          fontSize: "0.9rem",
                          fontWeight: 600,
                        }}
                      >
                        এডিট করুন
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDelete(true)}
                        style={{
                          padding: "0.55rem 1rem",
                          borderRadius: "8px",
                          border: "1px solid #ef4444",
                          background: "transparent",
                          color: "#ef4444",
                          cursor: "pointer",
                          fontSize: "0.9rem",
                          fontWeight: 600,
                        }}
                      >
                        গল্পটি ডিলিট করুন
                      </button>
                    </>
                  ) : (
// ... existing code ...
                    </>
                  )}
                </div>
              )}
                </>
              )}
            </div>
          </article>
// ... existing code ...
