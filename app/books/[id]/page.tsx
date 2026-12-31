
"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface Book {
  id: string;
  title: string;
  content: string;
  category?: string;
  author_name?: string;
  user_id: string;
  likes_count?: number;
  created_at?: string;
}

type ThemeKey = "dark" | "light" | "sepia";

const THEMES: Record<
  ThemeKey,
  {
    name: string;
    bg: string;
    card: string;
    text: string;
    muted: string;
    accent: string;
    border: string;
    inputBg: string;
  }
> = {
  dark: {
    name: "ডার্ক",
    bg: "#0b1120",
    card: "#111827",
    text: "#f1f5f9",
    muted: "#94a3b8",
    accent: "#38bdf8",
    border: "#1e293b",
    inputBg: "#0f172a",
  },
  light: {
    name: "লাইট",
    bg: "#f8fafc",
    card: "#ffffff",
    text: "#0f172a",
    muted: "#64748b",
    accent: "#0284c7",
    border: "#e2e8f0",
    inputBg: "#f1f5f9",
  },
  sepia: {
    name: "সেপিয়া",
    bg: "#f4ecd8",
    card: "#fbf6e9",
    text: "#433422",
    muted: "#7c6850",
    accent: "#b45309",
    border: "#e6d8b5",
    inputBg: "#efe4c8",
  },
};

const VOICE_OPTIONS = [
  { id: "bn-BD-NabanitaNeural", label: "নারী কণ্ঠ (নবনীতা)" },
  { id: "bn-BD-PradeepNeural", label: "পুরুষ কণ্ঠ (প্রদীপ)" },
  { id: "bn-IN-TanishaaNeural", label: "নারী কণ্ঠ (তানিশা)" },
  { id: "bn-IN-BashkarNeural", label: "পুরুষ কণ্ঠ (ভাস্কর)" },
];

export default function BookDetailPage() {
  const params = useParams();
  const router = useRouter();
  const bookId = String(params?.id || "");

  const [book, setBook] = useState<Book | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // থিম ও ফন্ট সাইজ
  const [theme, setTheme] = useState<ThemeKey>("dark");
  const [fontSize, setFontSize] = useState<number>(18);

  // ফলো সিস্টেম
  const [authorFollowersCount, setAuthorFollowersCount] = useState<number>(0);
  const [isFollowing, setIsFollowing] = useState<boolean>(false);
  const [followLoading, setFollowLoading] = useState<boolean>(false);

  // অডিও প্লেয়ার (TTS)
  const [selectedVoice, setSelectedVoice] = useState<string>(VOICE_OPTIONS[0].id);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);
  const [audioLoading, setAudioLoading] = useState<boolean>(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const activeTheme = THEMES[theme];

  useEffect(() => {
    if (!bookId) return;

    async function loadBook() {
      setLoading(true);
      setError(null);

      try {
        const { data: userData } = await supabase.auth.getUser();
        const me = userData.user;
        if (me) {
          setUserId(me.id);
        }

        const { data, error: fetchError } = await supabase
          .from("books")
          .select("*")
          .eq("id", bookId)
          .single();

        if (fetchError || !data) {
          throw new Error("গল্পটি খুঁজে পাওয়া যায়নি।");
        }

        const loadedBook = data as Book;
        setBook(loadedBook);

        // রিডিং হিস্ট্রিতে সেভ করা
        if (me) {
          await supabase.from("reading_history").upsert(
            {
              user_id: me.id,
              book_id: loadedBook.id,
              read_at: new Date().toISOString(),
            },
            { onConflict: "user_id,book_id" }
          );
        }

        // লেখকের ফলোয়ার সংখ্যা লোড করা
        if (loadedBook.user_id) {
          const { count: fCount } = await supabase
            .from("follows")
            .select("id", { count: "exact", head: true })
            .eq("following_id", loadedBook.user_id);
          setAuthorFollowersCount(fCount ?? 0);

          if (me && me.id !== loadedBook.user_id) {
            const { data: myFollow } = await supabase
              .from("follows")
              .select("id")
              .eq("follower_id", me.id)
              .eq("following_id", loadedBook.user_id)
              .maybeSingle();
            setIsFollowing(Boolean(myFollow));
          }
        }
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "লোড করতে সমস্যা হয়েছে।");
      } finally {
        setLoading(false);
      }
    }

    loadBook();

    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, [bookId]);

  async function handleToggleFollow() {
    if (!userId) {
      router.push("/auth");
      return;
    }
    if (!book || userId === book.user_id || followLoading) return;

    setFollowLoading(true);
    try {
      if (isFollowing) {
        await supabase
          .from("follows")
          .delete()
          .eq("follower_id", userId)
          .eq("following_id", book.user_id);
        setIsFollowing(false);
        setAuthorFollowersCount((c) => Math.max(0, c - 1));
      } else {
        await supabase.from("follows").insert({
          follower_id: userId,
          following_id: book.user_id,
        });
        setIsFollowing(true);
        setAuthorFollowersCount((c) => c + 1);
      }
    } finally {
      setFollowLoading(false);
    }
  }

  function handleToggleSpeech() {
    if (!book) return;

    if (isSpeaking && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      setIsSpeaking(false);
      return;
    }

    setAudioLoading(true);
    const snippet = book.content.slice(0, 750);
    const url = `/api/tts?voice=${encodeURIComponent(selectedVoice)}&text=${encodeURIComponent(
      snippet
    )}`;

    const audio = new Audio(url);
    audioRef.current = audio;

    audio.oncanplaythrough = () => {
      setAudioLoading(false);
      setIsSpeaking(true);
      audio.play().catch(() => {
        setIsSpeaking(false);
      });
    };

    audio.onended = () => {
      setIsSpeaking(false);
    };

    audio.onerror = () => {
      setAudioLoading(false);
      setIsSpeaking(false);
    };
  }

  const wordCount = book?.content ? book.content.trim().split(/\s+/).length : 0;
  const readTimeMin = Math.max(1, Math.ceil(wordCount / 180));

  return (
    <main
      style={{
        minHeight: "100vh",
        background: activeTheme.bg,
        color: activeTheme.text,
        padding: "1.25rem",
        transition: "background 0.2s, color 0.2s",
      }}
    >
      <div style={{ maxWidth: "780px", margin: "0 auto" }}>
        <Link
          href="/"
          style={{
            color: activeTheme.accent,
            textDecoration: "none",
            fontSize: "0.95rem",
            display: "inline-block",
            marginBottom: "1rem",
          }}
        >
          ← হোমে ফিরুন
        </Link>

        {loading ? (
          <p style={{ color: activeTheme.muted }}>লোড হচ্ছে...</p>
        ) : error || !book ? (
          <p style={{ color: "#ef4444" }}>{error || "গল্পটি পাওয়া যায়নি।"}</p>
        ) : (
          <article
            style={{
              background: activeTheme.card,
              border: `1px solid ${activeTheme.border}`,
              borderRadius: "16px",
              padding: "1.5rem",
            }}
          >
            <h1 style={{ margin: "0 0 0.75rem", fontSize: "1.75rem", lineHeight: 1.3 }}>
              {book.title}
            </h1>

            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "0.75rem",
                fontSize: "0.85rem",
                color: activeTheme.muted,
                marginBottom: "1.25rem",
              }}
            >
              {book.category && <span>📂 {book.category}</span>}
              <span>⏱️ পড়তে সময় লাগবে ~{readTimeMin} মিনিট</span>
              <span>📝 {wordCount} শব্দ</span>
            </div>

            {/* লেখকের নাম (ক্লিকেবল লিংক) ও ফলো বাটন */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "0.75rem",
                padding: "0.85rem 1rem",
                borderRadius: "12px",
                background: activeTheme.inputBg,
                border: `1px solid ${activeTheme.border}`,
                marginBottom: "1.25rem",
              }}
            >
              <div>
                <Link
                  href={`/author/${book.user_id}`}
                  style={{
                    fontWeight: 700,
                    fontSize: "0.95rem",
                    color: activeTheme.accent,
                    textDecoration: "none",
                  }}
                >
                  ✍️ {book.author_name || "অজানা লেখক"}
                </Link>
                <div style={{ fontSize: "0.8rem", color: activeTheme.muted }}>
                  ফলোয়ার: {authorFollowersCount}
                </div>
              </div>

              {userId && userId !== book.user_id && (
                <button
                  type="button"
                  onClick={handleToggleFollow}
                  disabled={followLoading}
                  style={{
                    padding: "0.45rem 1rem",
                    borderRadius: "999px",
                    border: isFollowing ? `1px solid ${activeTheme.border}` : "none",
                    background: isFollowing ? activeTheme.card : activeTheme.accent,
                    color: isFollowing ? activeTheme.text : "#0f172a",
                    fontWeight: 700,
                    fontSize: "0.85rem",
                    cursor: "pointer",
                  }}
                >
                  {isFollowing ? "✓ ফলোয়িং" : "+ ফলো করুন"}
                </button>
              )}
            </div>

            {/* থিম, ফন্ট সাইজ ও অডিও কন্ট্রোল */}
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: "0.65rem",
                alignItems: "center",
                padding: "0.85rem 1rem",
                borderRadius: "12px",
                background: activeTheme.inputBg,
                border: `1px solid ${activeTheme.border}`,
                marginBottom: "1.5rem",
              }}
            >
              <button
                type="button"
                onClick={() =>
                  setTheme((t) => (t === "dark" ? "light" : t === "light" ? "sepia" : "dark"))
                }
                style={{
                  padding: "0.4rem 0.8rem",
                  borderRadius: "8px",
                  border: `1px solid ${activeTheme.border}`,
                  background: activeTheme.card,
                  color: activeTheme.text,
                  cursor: "pointer",
                  fontSize: "0.85rem",
                }}
              >
                🎨 {activeTheme.name}
              </button>

              <button
                type="button"
                onClick={() => setFontSize((s) => Math.max(14, s - 2))}
                style={{
                  padding: "0.4rem 0.7rem",
                  borderRadius: "8px",
                  border: `1px solid ${activeTheme.border}`,
                  background: activeTheme.card,
                  color: activeTheme.text,
                  cursor: "pointer",
                  fontSize: "0.85rem",
                }}
              >
                A-
              </button>
              <button
                type="button"
                onClick={() => setFontSize((s) => Math.min(28, s + 2))}
                style={{
                  padding: "0.4rem 0.7rem",
                  borderRadius: "8px",
                  border: `1px solid ${activeTheme.border}`,
                  background: activeTheme.card,
                  color: activeTheme.text,
                  cursor: "pointer",
                  fontSize: "0.85rem",
                }}
              >
                A+
              </button>

              <select
                value={selectedVoice}
                onChange={(e) => setSelectedVoice(e.target.value)}
                style={{
                  padding: "0.4rem 0.65rem",
                  borderRadius: "8px",
                  border: `1px solid ${activeTheme.border}`,
                  background: activeTheme.card,
                  color: activeTheme.text,
                  fontSize: "0.85rem",
                }}
              >
                {VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleToggleSpeech}
                disabled={audioLoading}
                style={{
                  padding: "0.4rem 0.9rem",
                  borderRadius: "8px",
                  border: "none",
                  background: activeTheme.accent,
                  color: "#0f172a",
                  fontWeight: 700,
                  cursor: "pointer",
                  fontSize: "0.85rem",
                }}
              >
                {audioLoading ? "লোড হচ্ছে..." : isSpeaking ? "⏹ থামান" : "🔊 শুনুন"}
              </button>
            </div>

            {/* গল্পের মূল লেখা */}
            <div
              style={{
                fontSize: `${fontSize}px`,
                lineHeight: 1.85,
                whiteSpace: "pre-wrap",
              }}
            >
              {book.content}
            </div>
          </article>
        )}
      </div>
    </main>
  );
}
