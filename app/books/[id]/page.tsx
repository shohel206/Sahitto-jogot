
// ... existing code ...
  const [seriesBooks, setSeriesBooks] = useState<
    { id: string; title: string; chapter_number?: number | null }[]
  >([]);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [reportReason, setReportReason] = useState("");
  const [showReportBox, setShowReportBox] = useState(false);
  const [reportSent, setReportSent] = useState(false);
  const [repliesByComment, setRepliesByComment] = useState<
    Record<string, { id: string; author_name: string; content: string; user_id: string }[]>
  >({});
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
// ... existing code ...
  useEffect(() => {
    function onScroll() {
      const el = document.documentElement;
      const total = el.scrollHeight - el.clientHeight;
      if (total <= 0) return setScrollProgress(0);
      setScrollProgress(Math.min(100, Math.max(0, (el.scrollTop / total) * 100)));
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);
// ... existing code ...
        // রিডিং হিস্ট্রি রেকর্ড করা
        const { data: userData } = await supabase.auth.getUser();
        if (userData.user) {
          await supabase
            .from("reading_history")
            .upsert({ user_id: userData.user.id, book_id: bookId, read_at: new Date().toISOString() }, { onConflict: "user_id,book_id" });
// ... existing code ...
        const loadedComments = (commentsData as CommentItem[]) ?? [];
        setComments(loadedComments);

        if (loadedComments.length > 0) {
          const ids = loadedComments.map((c) => c.id);
          const { data: repliesData } = await supabase
            .from("comment_replies")
            .select("id, comment_id, author_name, content, user_id")
            .in("comment_id", ids)
            .order("created_at", { ascending: true });

          const grouped: Record<string, { id: string; author_name: string; content: string; user_id: string }[]> = {};
          for (const r of repliesData ?? []) {
            if (!grouped[r.comment_id]) grouped[r.comment_id] = [];
            grouped[r.comment_id].push(r);
          }
          setRepliesByComment(grouped);
        }
// ... existing code ...
  function handleToggleSpeech() {
    if (!book?.content || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(`${book.title}. ${book.content}`);
    utter.lang = "bn-BD";
    utter.onend = () => setIsSpeaking(false);
    utter.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utter);
  }

  function handleDownloadTxt() {
    if (!book) return;
    const text = `${book.title}\nলেখক: ${book.author_name || "অজানা লেখক"}\n\n${book.content || ""}`;
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${book.title || "story"}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleSubmitReport(e: React.FormEvent) {
    e.preventDefault();
    if (!book || !currentUserId || !reportReason.trim()) return;
    await supabase.from("reports").insert({
      reporter_id: currentUserId,
      target_type: "book",
      target_id: book.id,
      reason: reportReason.trim(),
    });
    setReportReason("");
    setShowReportBox(false);
    setReportSent(true);
    setTimeout(() => setReportSent(false), 3000);
  }

  async function handleAddReply(commentId: string) {
    const text = (replyDrafts[commentId] || "").trim();
    if (!text || !currentUserId || !currentUserName) return;
    const { data } = await supabase
      .from("comment_replies")
      .insert({ comment_id: commentId, user_id: currentUserId, author_name: currentUserName, content: text })
      .select("id, comment_id, author_name, content, user_id")
      .single();
    if (data) {
      setRepliesByComment((prev) => ({
        ...prev,
        [commentId]: [...(prev[commentId] || []), data],
      }));
      setReplyDrafts((prev) => ({ ...prev, [commentId]: "" }));
    }
  }
// ... existing code ...
          <Link
            href="/"
            style={{
              color: activeTheme.accent,
              textDecoration: "none",
              fontSize: "0.9rem",
              fontWeight: 600,
            }}
          >
            ← হোম
          </Link>

          <div
            style={{
              position: "absolute",
              left: 0,
              bottom: 0,
              height: "3px",
              width: `${scrollProgress}%`,
              background: activeTheme.accent,
              transition: "width 0.1s linear",
            }}
          />
// ... existing code ...
                      <p style={{ margin: 0, color: activeTheme.accent, fontSize: "0.95rem" }}>
                        লেখক:{" "}
                        {book.user_id ? (
                          <Link href={`/authors/${book.user_id}`} style={{ color: activeTheme.accent, textDecoration: "underline" }}>
                            {book.author_name || "অজানা লেখক"}
                          </Link>
                        ) : (
                          book.author_name || "অজানা লেখক"
                        )}
                        {book.category ? ` • ${book.category}` : ""}
                        {` • 👁️ ${book.views_count || 0} • ~${readingMinutes} মিনিট`}
                      </p>

                      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                        <button type="button" onClick={handleToggleSpeech} style={{ padding: "0.45rem 0.85rem", borderRadius: "8px", border: `1px solid ${activeTheme.border}`, background: "transparent", color: activeTheme.text, cursor: "pointer", fontSize: "0.85rem", fontWeight: 600 }}>
                          {isSpeaking ? "⏹️ থামুন" : "🔊 শুনুন"}
                        </button>
                        <button type="button" onClick={handleDownloadTxt} style={{ padding: "0.45rem 0.85rem", borderRadius: "8px", border: `1px solid ${activeTheme.border}`, background: "transparent", color: activeTheme.text, cursor: "pointer", fontSize: "0.85rem", fontWeight: 600 }}>
                          ⬇️ .txt
                        </button>
                        {currentUserId && (
                          <button type="button" onClick={() => setShowReportBox((v) => !v)} style={{ padding: "0.45rem 0.85rem", borderRadius: "8px", border: "1px solid #f59e0b", background: "transparent", color: "#f59e0b", cursor: "pointer", fontSize: "0.85rem", fontWeight: 600 }}>
                            🚩 রিপোর্ট
                          </button>
                        )}
// ... existing code ...
                    {showReportBox && (
                      <form onSubmit={handleSubmitReport} style={{ marginBottom: "1rem", padding: "0.85rem", borderRadius: "8px", background: activeTheme.bg, border: `1px solid ${activeTheme.border}`, display: "grid", gap: "0.5rem" }}>
                        <input
                          type="text"
                          required
                          value={reportReason}
                          onChange={(e) => setReportReason(e.target.value)}
                          placeholder="রিপোর্টের কারণ লিখুন..."
                          style={{ padding: "0.55rem 0.75rem", borderRadius: "6px", border: `1px solid ${activeTheme.border}`, background: activeTheme.card, color: activeTheme.text }}
                        />
                        <button type="submit" style={{ justifySelf: "start", padding: "0.4rem 0.9rem", borderRadius: "6px", border: "none", background: "#f59e0b", color: "#0f172a", fontWeight: 700, cursor: "pointer" }}>
                          রিপোর্ট পাঠান
                        </button>
                      </form>
                    )}
                    {reportSent && (
                      <p style={{ color: "#22c55e", fontSize: "0.88rem", marginTop: 0 }}>রিপোর্টটি মডারেশনের জন্য পাঠানো হয়েছে।</p>
                    )}
// ... existing code ...
                          <p
                            style={{
                              margin: 0,
                              color: activeTheme.text,
                              fontSize: "0.95rem",
                              lineHeight: 1.6,
                              whiteSpace: "pre-wrap",
                            }}
                          >
                            {c.content}
                          </p>

                          {(repliesByComment[c.id] || []).length > 0 && (
                            <div style={{ marginTop: "0.65rem", paddingLeft: "0.85rem", borderLeft: `2px solid ${activeTheme.border}`, display: "grid", gap: "0.4rem" }}>
                              {(repliesByComment[c.id] || []).map((r) => (
                                <div key={r.id} style={{ fontSize: "0.86rem" }}>
                                  <strong style={{ color: activeTheme.accent }}>{r.author_name}: </strong>
                                  <span>{r.content}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          {currentUserId && (
                            <div style={{ display: "flex", gap: "0.45rem", marginTop: "0.6rem" }}>
                              <input
                                type="text"
                                value={replyDrafts[c.id] || ""}
                                onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [c.id]: e.target.value }))}
                                placeholder="রিপ্লাই লিখুন..."
                                style={{ flex: 1, padding: "0.35rem 0.65rem", borderRadius: "6px", border: `1px solid ${activeTheme.border}`, background: activeTheme.card, color: activeTheme.text, fontSize: "0.84rem" }}
                              />
                              <button
                                type="button"
                                onClick={() => handleAddReply(c.id)}
                                style={{ padding: "0.35rem 0.75rem", borderRadius: "6px", border: "none", background: activeTheme.accent, color: "#0f172a", fontWeight: 700, cursor: "pointer", fontSize: "0.82rem" }}
                              >
                                রিপ্লাই
                              </button>
                            </div>
                          )}
                        </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
