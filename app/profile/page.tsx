
// ... existing code ...
  const [myBooks, setMyBooks] = useState<MyBook[]>([]);
  const [bookmarkedBooks, setBookmarkedBooks] = useState<MyBook[]>([]);
  const [historyBooks, setHistoryBooks] = useState<MyBook[]>([]);
  const [followingCount, setFollowingCount] = useState(0);
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(true);
// ... existing code ...
      setBookmarkedBooks(mappedBookmarks);

      // সম্প্রতি পঠিত (Reading History)
      const { data: histData } = await supabase
        .from("reading_history")
        .select("books(id, title, category, likes_count, created_at)")
        .eq("user_id", user.id)
        .order("read_at", { ascending: false })
        .limit(8);

      const mappedHistory = (histData ?? [])
        .map((row: { books?: MyBook | MyBook[] | null }) =>
          Array.isArray(row.books) ? row.books[0] : row.books
        )
        .filter((b): b is MyBook => Boolean(b && b.id));
      setHistoryBooks(mappedHistory);

      const { count: fCount } = await supabase
        .from("follows")
        .select("id", { count: "exact", head: true })
        .eq("follower_id", user.id);
      setFollowingCount(fCount ?? 0);

      setLoading(false);
// ... existing code ...
            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.45rem" }}>
              {myBooks.length >= 1 && (
                <span style={{ padding: "0.25rem 0.65rem", borderRadius: "999px", background: "#0f172a", border: "1px solid #22c55e", color: "#86efac", fontSize: "0.78rem" }}>
                  🏅 প্রথম লেখক
                </span>
              )}
              {historyBooks.length >= 3 && (
                <span style={{ padding: "0.25rem 0.65rem", borderRadius: "999px", background: "#0f172a", border: "1px solid #38bdf8", color: "#38bdf8", fontSize: "0.78rem" }}>
                  📚 নিয়মিত পাঠক
                </span>
              )}
              <span style={{ padding: "0.25rem 0.65rem", borderRadius: "999px", background: "#0f172a", border: "1px solid #475569", color: "#cbd5e1", fontSize: "0.78rem" }}>
                👥 ফলোয়িং: {followingCount}
              </span>
              <Link href="/moderation" style={{ padding: "0.25rem 0.65rem", borderRadius: "999px", background: "#0f172a", border: "1px solid #f59e0b", color: "#f59e0b", fontSize: "0.78rem", textDecoration: "none" }}>
                🛡️ মডারেশন
              </Link>
            </div>

            <label style={{ display: "grid", gap: "0.35rem", fontSize: "0.9rem" }}>
              নতুন পাসওয়ার্ড (পরিবর্তন করতে চাইলে)
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="কমপক্ষে ৬ অক্ষর"
                style={{ padding: "0.65rem 0.85rem", borderRadius: "8px", border: "1px solid #475569", background: "#0f172a", color: "#f8fafc" }}
              />
            </label>
// ... existing code ...
      if (updateError) throw updateError;
      if (newPassword.trim().length >= 6) {
        const { error: pwError } = await supabase.auth.updateUser({ password: newPassword.trim() });
        if (pwError) throw pwError;
        setNewPassword("");
      }
      setAvatarUrl(nextAvatarUrl);
// ... existing code ...
        {/* সম্প্রতি পঠিত লেখাগুলো */}
        {!loading && historyBooks.length > 0 && (
          <section
            style={{
              marginTop: "1.5rem",
              background: "#1e293b",
              border: "1px solid #334155",
              borderRadius: "12px",
              padding: "1.5rem",
            }}
          >
            <h2 style={{ margin: "0 0 1rem", fontSize: "1.2rem" }}>
              🕒 সম্প্রতি পঠিত ({historyBooks.length})
            </h2>
            <div style={{ display: "grid", gap: "0.65rem" }}>
              {historyBooks.map((book) => (
                <Link
                  key={book.id}
                  href={`/books/${book.id}`}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "0.75rem 1rem",
                    borderRadius: "10px",
                    background: "#0f172a",
                    border: "1px solid #334155",
                    textDecoration: "none",
                    color: "#f8fafc",
                  }}
                >
                  <span>{book.title}</span>
                  <span style={{ color: "#38bdf8", fontSize: "0.85rem" }}>আবার পড়ুন →</span>
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
