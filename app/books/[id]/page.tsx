"use client";
​import React, { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
​const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";
const supabase = createClient(supabaseUrl, supabaseAnonKey);
​type Book = {
id: string;
title: string;
content: string;
author_id?: string | null;
author_name?: string | null;
category?: string | null;
created_at?: string;
};
​type CommentItem = {
id: string;
book_id: string;
user_id?: string | null;
author_name: string;
content: string;
created_at?: string;
};
​type ReplyItem = {
id: string;
comment_id: string;
user_id?: string | null;
author_name: string;
content: string;
created_at?: string;
};
​type ThemeKey = "dark" | "light" | "sepia";
​const VOICE_OPTIONS = [
{ label: "পুরুষ কণ্ঠ (প্রদীপ)", value: "bn-BD-PradeepNeural" },
{ label: "নারী কণ্ঠ (নবনীতা)", value: "bn-BD-NabanitaNeural" },
{ label: "ভারতীয় নারী (তানিশা)", value: "bn-IN-TanishaaNeural" },
{ label: "ভারতীয় পুরুষ (ভাস্কর)", value: "bn-IN-BashkarNeural" },
];
​const THEMES: Record<
ThemeKey,
{
bg: string;
card: string;
text: string;
muted: string;
border: string;
accent: string;
accentText: string;
inputBg: string;
}
​= {
dark: {
bg: "#0b1120",
card: "#111827",
text: "#f3f4f6",
muted: "#9ca3af",
border: "#1f2937",
accent: "#38bdf8",
accentText: "#082f49",
inputBg: "#0f172a",
},
light: {
bg: "#f8fafc",
card: "#ffffff",
text: "#0f172a",
muted: "#64748b",
border: "#e2e8f0",
accent: "#0284c7",
accentText: "#ffffff",
inputBg: "#f1f5f9",
},
sepia: {
bg: "#f4ecd8",
card: "#fbf6ea",
text: "#433422",
muted: "#7c684f",
border: "#e2d4b7",
accent: "#b45309",
accentText: "#fffbeb",
inputBg: "#f0e5cc",
},
};
​export default function BookDetailPage() {
const params = useParams();
const router = useRouter();
const bookId = String(params?.id || "");
​const [book, setBook] = useState<Book | null>(null);
const [loading, setLoading] = useState(true);
const [errorMsg, setErrorMsg] = useState<string | null>(null);
​const [theme, setTheme] = useState<ThemeKey>("dark");
const [fontSize, setFontSize] = useState<number>(18);
const [scrollProgress, setScrollProgress] = useState<number>(0);
const activeTheme = THEMES[theme];
​const [currentUserId, setCurrentUserId] = useState<string | null>(null);
const [currentUserName, setCurrentUserName] = useState<string>("");
​// লাইক, বুকমার্ক ও শেয়ার স্টেট
const [likeCount, setLikeCount] = useState<number>(0);
const [isLiked, setIsLiked] = useState<boolean>(false);
const [isBookmarked, setIsBookmarked] = useState<boolean>(false);
const [shareCopied, setShareCopied] = useState<boolean>(false);
​// অডিও প্লেয়ার স্টেট ও ভয়েস সিলেক্টর
const audioRef = useRef<HTMLAudioElement | null>(null);
const [selectedVoice, setSelectedVoice] = useState<string>("bn-BD-PradeepNeural");
const [isPlaying, setIsPlaying] = useState(false);
const [audioLoading, setAudioLoading] = useState(false);
​// কমেন্ট ও রিপ্লাই স্টেট
const [comments, setComments] = useState<CommentItem[]>([]);
const [repliesByComment, setRepliesByComment] = useState<Record<string, ReplyItem[]>>({});
const [newComment, setNewComment] = useState("");
const [submittingComment, setSubmittingComment] = useState(false);
​const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
const [editingCommentText, setEditingCommentText] = useState("");
const [confirmDeleteCommentId, setConfirmDeleteCommentId] = useState<string | null>(null);
​const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
const [editingReplyId, setEditingReplyId] = useState<string | null>(null);
const [editingReplyText, setEditingReplyText] = useState("");
const [confirmDeleteReplyId, setConfirmDeleteReplyId] = useState<string | null>(null);
const [openReplies, setOpenReplies] = useState<Record<string, boolean>>({});
​const [confirmDeleteBook, setConfirmDeleteBook] = useState(false);
​// স্ক্রল প্রগ্রেস বার হিসাব করা
useEffect(() => {
function handleScroll() {
const totalHeight = document.documentElement.scrollHeight - window.innerHeight;
if (totalHeight <= 0) {
setScrollProgress(0);
return;
}
const progress = (window.scrollY / totalHeight) * 100;
setScrollProgress(Math.min(100, Math.max(0, progress)));
}
window.addEventListener("scroll", handleScroll, { passive: true });
return () => window.removeEventListener("scroll", handleScroll);
}, []);
​async function loadCurrentUser() {
const {
data: { user },
} = await supabase.auth.getUser();
​if (!user) {
setCurrentUserId(null);
setCurrentUserName("");
return null;
}
​setCurrentUserId(user.id);
​let resolvedName = "";
try {
const { data: profile } = await supabase
.from("profiles")
.select("full_name, username, name, display_name")
.eq("id", user.id)
.maybeSingle();
​if (profile) {
resolvedName =
profile.full_name ||
profile.username ||
profile.name ||
profile.display_name ||
"";
}
} catch {
// ignore
}
​if (!resolvedName) {
const meta = user.user_metadata || {};
resolvedName =
meta.full_name ||
meta.name ||
meta.username ||
(user.email ? user.email.split("@")[0] : "");
}
​setCurrentUserName(resolvedName || "পাঠক");
return user.id;
}
​async function loadBookAndComments(uid: string | null) {
if (!bookId) return;
setLoading(true);
setErrorMsg(null);
​try {
const { data: bookData, error: bookError } = await supabase
.from("books")
.select("*")
.eq("id", bookId)
.single();
​if (bookError || !bookData) {
setErrorMsg("গল্পটি খুঁজে পাওয়া যায়নি।");
setLoading(false);
return;
}
​setBook(bookData as Book);
​try {
const { count } = await supabase
.from("book_likes")
.select("*", { count: "exact", head: true })
.eq("book_id", bookId);
setLikeCount(count || 0);
​if (uid) {
const { data: myLike } = await supabase
.from("book_likes")
.select("id")
.eq("book_id", bookId)
.eq("user_id", uid)
.maybeSingle();
setIsLiked(Boolean(myLike));
​const { data: myBookmark } = await supabase
.from("book_bookmarks")
.select("id")
.eq("book_id", bookId)
.eq("user_id", uid)
.maybeSingle();
setIsBookmarked(Boolean(myBookmark));
}
} catch {
// ignore if tables don't exist yet
}
​const { data: commentsData } = await supabase
.from("comments")
.select("*")
.eq("book_id", bookId)
.order("created_at", { ascending: false });
​const loadedComments = (commentsData || []) as CommentItem[];
setComments(loadedComments);
​if (loadedComments.length > 0) {
const commentIds = loadedComments.map((c) => c.id);
const { data: repliesData } = await supabase
.from("comment_replies")
.select("*")
.in("comment_id", commentIds)
.order("created_at", { ascending: true });
​const grouped: Record<string, ReplyItem[]> = {};
for (const r of (repliesData || []) as ReplyItem[]) {
if (!grouped[r.comment_id]) grouped[r.comment_id] = [];
grouped[r.comment_id].push(r);
}
setRepliesByComment(grouped);
} else {
setRepliesByComment({});
}
} catch {
setErrorMsg("তথ্য লোড করতে সমস্যা হয়েছে।");
} finally {
setLoading(false);
}
}
​useEffect(() => {
(async () => {
const uid = await loadCurrentUser();
await loadBookAndComments(uid);
})();
return () => {
if (audioRef.current) {
audioRef.current.pause();
audioRef.current = null;
}
};
}, [bookId]);
​function handleVoiceChange(newVoice: string) {
setSelectedVoice(newVoice);
if (audioRef.current) {
audioRef.current.pause();
audioRef.current = null;
setIsPlaying(false);
}
}
​async function handleToggleLike() {
if (!currentUserId) {
alert("লাইক দিতে অনুগ্রহ করে লগইন করুন।");
return;
}
if (isLiked) {
await supabase
.from("book_likes")
.delete()
.eq("book_id", bookId)
.eq("user_id", currentUserId);
setIsLiked(false);
setLikeCount((c) => Math.max(0, c - 1));
} else {
await supabase
.from("book_likes")
.insert([{ book_id: bookId, user_id: currentUserId }]);
setIsLiked(true);
setLikeCount((c) => c + 1);
}
}
​async function handleToggleBookmark() {
if (!currentUserId) {
alert("বুকমার্ক করতে অনুগ্রহ করে লগইন করুন।");
return;
}
if (isBookmarked) {
await supabase
.from("book_bookmarks")
.delete()
.eq("book_id", bookId)
.eq("user_id", currentUserId);
setIsBookmarked(false);
} else {
await supabase
.from("book_bookmarks")
.insert([{ book_id: bookId, user_id: currentUserId }]);
setIsBookmarked(true);
}
}
​async function handleShare() {
const shareUrl = typeof window !== "undefined" ? window.location.href : "";
if (!shareUrl || !book) return;
if (navigator.share) {
try {
await navigator.share({
title: book.title,
text: ${book.title} — সাহিত্যজগৎ-এ পড়ুন,
url: shareUrl,
});
return;
} catch {
// fallback to clipboard
}
}
await navigator.clipboard.writeText(shareUrl);
setShareCopied(true);
setTimeout(() => setShareCopied(false), 2000);
}
​async function handleToggleAudio() {
if (!book?.content) return;
if (isPlaying && audioRef.current) {
audioRef.current.pause();
setIsPlaying(false);
return;
}
if (audioRef.current) {
audioRef.current.play();
setIsPlaying(true);
return;
}
setAudioLoading(true);
try {
const textToRead = ${book.title}। ${book.content}.slice(0, 750);
const url = /api/tts?text=${encodeURIComponent(textToRead)}&voice=${encodeURIComponent(selectedVoice)};
const audio = new Audio(url);
audioRef.current = audio;
audio.onended = () => setIsPlaying(false);
audio.onerror = () => {
setIsPlaying(false);
setAudioLoading(false);
};
await audio.play();
setIsPlaying(true);
} catch {
setIsPlaying(false);
} finally {
setAudioLoading(false);
}
}
​async function handleAddComment(e: React.FormEvent) {
e.preventDefault();
if (!newComment.trim()) return;
setSubmittingComment(true);
try {
const authorName = currentUserName || "পাঠক";
const { data, error } = await supabase
.from("comments")
.insert([
{
book_id: bookId,
user_id: currentUserId,
author_name: authorName,
content: newComment.trim(),
},
])
.select()
.single();
​if (!error && data) {
setComments((prev) => [data as CommentItem, ...prev]);
setNewComment("");
}
} finally {
setSubmittingComment(false);
}
}
​async function handleSaveCommentEdit(commentId: string) {
if (!editingCommentText.trim()) return;
const { error } = await supabase
.from("comments")
.update({ content: editingCommentText.trim() })
.eq("id", commentId);
if (!error) {
setComments((prev) =>
prev.map((c) =>
c.id === commentId ? { ...c, content: editingCommentText.trim() } : c
)
);
setEditingCommentId(null);
setEditingCommentText("");
}
}
​async function handleDeleteComment(commentId: string) {
const { error } = await supabase.from("comments").delete().eq("id", commentId);
if (!error) {
setComments((prev) => prev.filter((c) => c.id !== commentId));
setRepliesByComment((prev) => {
const copy = { ...prev };
delete copy[commentId];
return copy;
});
setConfirmDeleteCommentId(null);
}
}
​async function handleAddReply(commentId: string) {
const draft = (replyDrafts[commentId] || "").trim();
if (!draft) return;
const authorName = currentUserName || "পাঠক";
const { data, error } = await supabase
.from("comment_replies")
.insert([
{
comment_id: commentId,
user_id: currentUserId,
author_name: authorName,
content: draft,
},
])
.select()
.single();
​if (!error && data) {
setRepliesByComment((prev) => ({
...prev,
[commentId]: [...(prev[commentId] || []), data as ReplyItem],
}));
setReplyDrafts((prev) => ({ ...prev, [commentId]: "" }));
}
}
​async function handleSaveReplyEdit(commentId: string, replyId: string) {
if (!editingReplyText.trim()) return;
const { error } = await supabase
.from("comment_replies")
.update({ content: editingReplyText.trim() })
.eq("id", replyId);
if (!error) {
setRepliesByComment((prev) => ({
...prev,
[commentId]: (prev[commentId] || []).map((r) =>
r.id === replyId ? { ...r, content: editingReplyText.trim() } : r
),
}));
setEditingReplyId(null);
setEditingReplyText("");
}
}
​async function handleDeleteReply(commentId: string, replyId: string) {
const { error } = await supabase
.from("comment_replies")
.delete()
.eq("id", replyId);
if (!error) {
setRepliesByComment((prev) => ({
...prev,
[commentId]: (prev[commentId] || []).filter((r) => r.id !== replyId),
}));
setConfirmDeleteReplyId(null);
}
}
​async function handleDeleteBook() {
if (!book) return;
const { error } = await supabase.from("books").delete().eq("id", book.id);
if (!error) {
router.push("/");
}
}
​const wordCount = book?.content
? book.content.trim().split(/\s+/).filter(Boolean).length
: 0;
const readingTimeMinutes = Math.max(1, Math.ceil(wordCount / 180));
const isBookOwner = Boolean(
currentUserId && book?.author_id && book.author_id === currentUserId
);
​if (loading) {
return (
<div
style={{
minHeight: "100vh",
background: activeTheme.bg,
color: activeTheme.text,
display: "flex",
alignItems: "center",
justifyContent: "center",
fontFamily: "system-ui, sans-serif",
}}
>
লোড হচ্ছে...
</div>
);
}
​if (errorMsg || !book) {
return (
<div
style={{
minHeight: "100vh",
background: activeTheme.bg,
color: activeTheme.text,
display: "flex",
flexDirection: "column",
alignItems: "center",
justifyContent: "center",
gap: "1rem",
fontFamily: "system-ui, sans-serif",
}}
>
<p>{errorMsg || "গল্পটি পাওয়া যায়নি।"}</p>
<Link href="/" style={{ color: activeTheme.accent, textDecoration: "none", fontWeight: 600 }}>
← হোম পেজে ফিরে যান
</Link>
</div>
);
}
​return (
<div
style={{
minHeight: "100vh",
background: activeTheme.bg,
color: activeTheme.text,
transition: "background 0.25s ease, color 0.25s ease",
fontFamily: "system-ui, -apple-system, sans-serif",
paddingBottom: "3rem",
}}
>
{/* স্ক্রল প্রগ্রেস বার */}
<div
style={{
position: "fixed",
top: 0,
left: 0,
width: ${scrollProgress}%,
height: "3px",
background: activeTheme.accent,
zIndex: 50,
transition: "width 0.1s ease-out",
}}
/>
​<header
style={{
position: "sticky",
top: 0,
zIndex: 30,
background: activeTheme.bg,
borderBottom: 1px solid ${activeTheme.border},
padding: "0.75rem 1rem",
display: "flex",
alignItems: "center",
justifyContent: "space-between",
flexWrap: "wrap",
gap: "0.5rem",
}}
>
<Link href="/" style={{ color: activeTheme.accent, textDecoration: "none", fontWeight: 700, fontSize: "0.95rem" }}>
← হোম
</Link>
​<div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
<button
type="button"
onClick={() => setFontSize((s) => Math.max(14, s - 2))}
style={{
padding: "0.3rem 0.6rem",
borderRadius: "6px",
border: 1px solid ${activeTheme.border},
background: activeTheme.card,
color: activeTheme.text,
cursor: "pointer",
fontSize: "0.82rem",
}}
>
A-
</button>
<button
type="button"
onClick={() => setFontSize((s) => Math.min(28, s + 2))}
style={{
padding: "0.3rem 0.6rem",
borderRadius: "6px",
border: 1px solid ${activeTheme.border},
background: activeTheme.card,
color: activeTheme.text,
cursor: "pointer",
fontSize: "0.82rem",
}}
>
A+
</button>
​{(["dark", "light", "sepia"] as ThemeKey[]).map((t) => (
<button
key={t}
type="button"
onClick={() => setTheme(t)}
style={{
padding: "0.3rem 0.65rem",
borderRadius: "6px",
border: 1px solid ${activeTheme.border},
background: theme === t ? activeTheme.accent : activeTheme.card,
color: theme === t ? activeTheme.accentText : activeTheme.text,
cursor: "pointer",
fontWeight: theme === t ? 700 : 500,
fontSize: "0.8rem",
}}
>
{t === "dark" ? "ডার্ক" : t === "light" ? "লাইট" : "সেপিয়া"}
</button>
))}
</div>
</header>
​<main
style={{
maxWidth: "720px",
margin: "1.25rem auto",
padding: "0 1rem",
display: "flex",
flexDirection: "column",
gap: "1.25rem",
}}
>
<article
style={{
background: activeTheme.card,
border: 1px solid ${activeTheme.border},
borderRadius: "14px",
padding: "1.5rem",
}}
>
<div
style={{
display: "flex",
justifyContent: "space-between",
alignItems: "flex-start",
gap: "1rem",
flexWrap: "wrap",
marginBottom: "1rem",
}}
>
<div>
<h1 style={{ fontSize: "1.6rem", fontWeight: 800, margin: "0 0 0.35rem 0" }}>
{book.title}
</h1>
<div style={{ fontSize: "0.85rem", color: activeTheme.muted }}>
<span>লেখক: {book.author_name || "অজানা লেখক"}</span>
{wordCount > 0 && <span> • {wordCount} শব্দ</span>}
{wordCount > 0 && <span> • পড়তে সময় ~{readingTimeMinutes} মিনিট</span>}
</div>
</div>
​<div style={{ display: "flex", gap: "0.5rem", alignItems: "center", flexWrap: "wrap" }}>
<select
value={selectedVoice}
onChange={(e) => handleVoiceChange(e.target.value)}
aria-label="কণ্ঠ নির্বাচন করুন"
style={{
padding: "0.4rem 0.6rem",
borderRadius: "8px",
border: 1px solid ${activeTheme.border},
background: activeTheme.inputBg,
color: activeTheme.text,
fontSize: "0.8rem",
cursor: "pointer",
}}
>
{VOICE_OPTIONS.map((v) => (
<option key={v.value} value={v.value}>
{v.label}
</option>
))}
</select>
​<button
type="button"
onClick={handleToggleAudio}
disabled={audioLoading}
style={{
padding: "0.45rem 0.9rem",
borderRadius: "999px",
border: "none",
background: activeTheme.accent,
color: activeTheme.accentText,
fontWeight: 700,
cursor: "pointer",
fontSize: "0.85rem",
}}
>
{audioLoading ? "লোড হচ্ছে..." : isPlaying ? "⏸ থামান" : "🔊 শুনুন"}
</button>
​{isBookOwner && !confirmDeleteBook && (
<button
type="button"
onClick={() => setConfirmDeleteBook(true)}
style={{
padding: "0.45rem 0.75rem",
borderRadius: "8px",
border: "1px solid #ef4444",
background: "transparent",
color: "#ef4444",
cursor: "pointer",
fontSize: "0.8rem",
}}
>
ডিলিট
</button>
)}
​{isBookOwner && confirmDeleteBook && (
<div style={{ display: "flex", gap: "0.35rem", alignItems: "center" }}>
<button
type="button"
onClick={handleDeleteBook}
style={{
padding: "0.35rem 0.65rem",
borderRadius: "6px",
border: "none",
background: "#ef4444",
color: "#fff",
cursor: "pointer",
fontSize: "0.78rem",
}}
>
নিশ্চিত ডিলিট
</button>
<button
type="button"
onClick={() => setConfirmDeleteBook(false)}
style={{
padding: "0.35rem 0.6rem",
borderRadius: "6px",
border: 1px solid ${activeTheme.border},
background: "transparent",
color: activeTheme.text,
cursor: "pointer",
fontSize: "0.78rem",
}}
>
বাতিল
</button>
</div>
)}
</div>
</div>
​<div
style={{
fontSize: ${fontSize}px,
lineHeight: 1.9,
whiteSpace: "pre-wrap",
wordBreak: "break-word",
}}
>
{book.content}
</div>
​{/* লাইক, বুকমার্ক ও শেয়ার বার */}
<div
style={{
marginTop: "1.5rem",
paddingTop: "1rem",
borderTop: 1px solid ${activeTheme.border},
display: "flex",
gap: "0.65rem",
flexWrap: "wrap",
}}
>
<button
type="button"
onClick={handleToggleLike}
style={{
padding: "0.45rem 0.9rem",
borderRadius: "8px",
border: 1px solid ${isLiked ? "#ef4444" : activeTheme.border},
background: isLiked ? "rgba(239,68,68,0.15)" : activeTheme.inputBg,
color: isLiked ? "#fca5a5" : activeTheme.text,
cursor: "pointer",
fontWeight: 600,
fontSize: "0.85rem",
}}
>
{isLiked ? "❤️ লাইক দিয়েছেন" : "🤍 লাইক"} ({likeCount})
</button>
​<button
type="button"
onClick={handleToggleBookmark}
style={{
padding: "0.45rem 0.9rem",
borderRadius: "8px",
border: 1px solid ${isBookmarked ? activeTheme.accent : activeTheme.border},
background: isBookmarked ? "rgba(56,189,248,0.15)" : activeTheme.inputBg,
color: isBookmarked ? activeTheme.accent : activeTheme.text,
cursor: "pointer",
fontWeight: 600,
fontSize: "0.85rem",
}}
>
{isBookmarked ? "🔖 সেভ করা আছে" : "📑 সেভ করুন"}
</button>
​<button
type="button"
onClick={handleShare}
style={{
padding: "0.45rem 0.9rem",
borderRadius: "8px",
border: 1px solid ${activeTheme.border},
background: activeTheme.inputBg,
color: activeTheme.text,
cursor: "pointer",
fontWeight: 600,
fontSize: "0.85rem",
}}
>
{shareCopied ? "✅ লিংক কপি হয়েছে" : "📤 শেয়ার"}
</button>
</div>
</article>
​{/* মন্তব্যসমূহ সেকশন */}
<section
style={{
background: activeTheme.card,
border: 1px solid ${activeTheme.border},
borderRadius: "14px",
padding: "1.5rem",
}}
>
<h2 style={{ fontSize: "1.15rem", fontWeight: 700, margin: "0 0 1rem 0" }}>
মন্তব্যসমূহ ({comments.length})
</h2>
​<form
onSubmit={handleAddComment}
style={{ display: "flex", flexDirection: "column", gap: "0.65rem", marginBottom: "1.5rem" }}
>
<textarea
rows={3}
placeholder="এই লেখা সম্পর্কে আপনার মতামত লিখুন..."
value={newComment}
onChange={(e) => setNewComment(e.target.value)}
style={{
width: "100%",
padding: "0.75rem",
borderRadius: "10px",
border: 1px solid ${activeTheme.border},
background: activeTheme.inputBg,
color: activeTheme.text,
fontSize: "0.95rem",
resize: "vertical",
boxSizing: "border-box",
}}
/>
<div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
<button
type="submit"
disabled={submittingComment || !newComment.trim()}
style={{
padding: "0.55rem 1.25rem",
borderRadius: "8px",
border: "none",
background: activeTheme.accent,
color: activeTheme.accentText,
fontWeight: 700,
cursor: "pointer",
fontSize: "0.9rem",
opacity: submittingComment || !newComment.trim() ? 0.65 : 1,
}}
>
{submittingComment ? "পোস্ট হচ্ছে..." : "মন্তব্য করুন"}
</button>
{currentUserName && (
<span style={{ fontSize: "0.8rem", color: activeTheme.muted }}>
মন্তব্যকারী: <strong>{currentUserName}</strong>
</span>
)}
</div>
</form>
​<div style={{ display: "flex", flexDirection: "column", gap: "1rem" }}>
{comments.length === 0 ? (
<p style={{ color: activeTheme.muted, fontSize: "0.9rem", margin: 0 }}>
এখনো কোনো মন্তব্য নেই। প্রথম মন্তব্যটি আপনিই করুন!
</p>
) : (
comments.map((c) => {
const isCommentOwner = Boolean(
currentUserId &&
(c.user_id === currentUserId ||
(!c.user_id && currentUserName && c.author_name === currentUserName))
);
​return (
<div
key={c.id}
style={{
padding: "0.95rem",
borderRadius: "10px",
border: 1px solid ${activeTheme.border},
background: activeTheme.inputBg,
display: "flex",
flexDirection: "column",
gap: "0.6rem",
}}
>
<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
<strong style={{ color: activeTheme.accent, fontSize: "0.95rem" }}>
{c.author_name}
</strong>
​{isCommentOwner && (
<div style={{ display: "flex", gap: "0.6rem" }}>
<button
type="button"
onClick={() => {
setEditingCommentId(c.id);
setEditingCommentText(c.content);
}}
style={{ background: "transparent", border: "none", color: activeTheme.muted, cursor: "pointer", fontSize: "0.8rem" }}
>
এডিট
</button>
<button
type="button"
onClick={() => setConfirmDeleteCommentId(c.id)}
style={{ background: "transparent", border: "none", color: "#fca5a5", cursor: "pointer", fontSize: "0.8rem" }}
>
ডিলিট
</button>
</div>
)}
</div>
​{confirmDeleteCommentId === c.id && (
<div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.8rem" }}>
<span style={{ color: "#fca5a5" }}>মন্তব্যটি ডিলিট করবেন?</span>
<button
type="button"
onClick={() => handleDeleteComment(c.id)}
style={{ padding: "0.2rem 0.55rem", borderRadius: "4px", border: "none", background: "#ef4444", color: "#fff", cursor: "pointer" }}
>
হ্যাঁ
</button>
<button
type="button"
onClick={() => setConfirmDeleteCommentId(null)}
style={{ padding: "0.2rem 0.55rem", borderRadius: "4px", border: 1px solid ${activeTheme.border}, background: "transparent", color: activeTheme.text, cursor: "pointer" }}
>
না
</button>
</div>
)}
​{editingCommentId === c.id ? (
<div style={{ display: "flex", gap: "0.5rem" }}>
<input
type="text"
value={editingCommentText}
onChange={(e) => setEditingCommentText(e.target.value)}
style={{
flex: 1,
padding: "0.45rem 0.65rem",
borderRadius: "6px",
border: 1px solid ${activeTheme.border},
background: activeTheme.card,
color: activeTheme.text,
fontSize: "0.9rem",
}}
/>
<button
type="button"
onClick={() => handleSaveCommentEdit(c.id)}
style={{ padding: "0.45rem 0.85rem", borderRadius: "6px", border: "none", background: "#22c55e", color: "#052e16", fontWeight: 700, cursor: "pointer", fontSize: "0.82rem" }}
>
সেভ
</button>
<button
type="button"
onClick={() => setEditingCommentId(null)}
style={{ padding: "0.45rem 0.7rem", borderRadius: "6px", border: 1px solid ${activeTheme.border}, background: "transparent", color: activeTheme.text, cursor: "pointer", fontSize: "0.82rem" }}
>
বাতিল
</button>
</div>
) : (
<p style={{ margin: 0, fontSize: "0.95rem", lineHeight: 1.6 }}>{c.content}</p>
)}
​<div>
<button
type="button"
onClick={() =>
setOpenReplies((prev) => ({
...prev,
[c.id]: !prev[c.id],
}))
}
style={{
background: "transparent",
border: "none",
color: activeTheme.accent,
cursor: "pointer",
fontSize: "0.8rem",
padding: "0.15rem 0",
fontWeight: 600,
}}
>
{openReplies[c.id]
? "▲ রিপ্লাই লুকান"
: (repliesByComment[c.id] || []).length > 0
? 💬 রিপ্লাই দেখুন (${(repliesByComment[c.id] || []).length})
: "↩ রিপ্লাই দিন"}
</button>
</div>
​{openReplies[c.id] && (
<div
style={{
marginTop: "0.3rem",
paddingLeft: "0.85rem",
borderLeft: 2px solid ${activeTheme.border},
display: "flex",
flexDirection: "column",
gap: "0.6rem",
}}
>
{(repliesByComment[c.id] || []).map((r) => {
const isReplyOwner = Boolean(
currentUserId &&
(r.user_id === currentUserId ||
(!r.user_id && currentUserName && r.author_name === currentUserName))
);
​return (
<div
key={r.id}
style={{
fontSize: "0.86rem",
padding: "0.55rem 0.7rem",
borderRadius: "8px",
background: activeTheme.card,
border: 1px solid ${activeTheme.border},
}}
>
<div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.4rem" }}>
<div>
<strong style={{ color: activeTheme.accent }}>{r.author_name}: </strong>
{editingReplyId !== r.id && <span>{r.content}</span>}
</div>
​{isReplyOwner && (
<div style={{ display: "flex", gap: "0.45rem" }}>
<button
type="button"
onClick={() => {
setEditingReplyId(r.id);
setEditingReplyText(r.content);
}}
style={{ background: "transparent", border: "none", color: activeTheme.muted, cursor: "pointer", fontSize: "0.75rem" }}
>
এডিট
</button>
<button
type="button"
onClick={() => setConfirmDeleteReplyId(r.id)}
style={{ background: "transparent", border: "none", color: "#fca5a5", cursor: "pointer", fontSize: "0.75rem" }}
>
ডিলিট
</button>
</div>
)}
</div>
​{confirmDeleteReplyId === r.id && (
<div style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginTop: "0.25rem", fontSize: "0.75rem" }}>
<span style={{ color: "#fca5a5" }}>রিপ্লাইটি ডিলিট করবেন?</span>
<button
type="button"
onClick={() => handleDeleteReply(c.id, r.id)}
style={{ padding: "0.15rem 0.45rem", borderRadius: "4px", border: "none", background: "#ef4444", color: "#fff", cursor: "pointer" }}
>
হ্যাঁ
</button>
<button
type="button"
onClick={() => setConfirmDeleteReplyId(null)}
style={{ padding: "0.15rem 0.45rem", borderRadius: "4px", border: 1px solid ${activeTheme.border}, background: "transparent", color: activeTheme.text, cursor: "pointer" }}
>
না
</button>
</div>
)}
​{editingReplyId === r.id && (
<div style={{ display: "flex", gap: "0.4rem", marginTop: "0.3rem" }}>
<input
type="text"
value={editingReplyText}
onChange={(e) => setEditingReplyText(e.target.value)}
style={{
flex: 1,
padding: "0.3rem 0.55rem",
borderRadius: "6px",
border: 1px solid ${activeTheme.border},
background: activeTheme.inputBg,
color: activeTheme.text,
fontSize: "0.82rem",
}}
/>
<button
type="button"
onClick={() => handleSaveReplyEdit(c.id, r.id)}
style={{ padding: "0.3rem 0.65rem", borderRadius: "6px", border: "none", background: "#22c55e", color: "#052e16", fontWeight: 700, cursor: "pointer", fontSize: "0.78rem" }}
>
সেভ
</button>
<button
type="button"
onClick={() => setEditingReplyId(null)}
style={{ padding: "0.3rem 0.55rem", borderRadius: "6px", border: 1px solid ${activeTheme.border}, background: "transparent", color: activeTheme.text, cursor: "pointer", fontSize: "0.78rem" }}
>
বাতিল
</button>
</div>
)}
</div>
);
})}
​<div style={{ display: "flex", gap: "0.5rem", marginTop: "0.2rem" }}>
<input
type="text"
placeholder="রিপ্লাই লিখুন..."
value={replyDrafts[c.id] || ""}
onChange={(e) =>
setReplyDrafts((prev) => ({
...prev,
[c.id]: e.target.value,
}))
}
style={{
flex: 1,
padding: "0.45rem 0.7rem",
borderRadius: "8px",
border: 1px solid ${activeTheme.border},
background: activeTheme.card,
color: activeTheme.text,
fontSize: "0.85rem",
}}
/>
<button
type="button"
onClick={() => handleAddReply(c.id)}
style={{
padding: "0.45rem 0.9rem",
borderRadius: "8px",
border: "none",
background: activeTheme.accent,
color: activeTheme.accentText,
fontWeight: 700,
cursor: "pointer",
fontSize: "0.82rem",
}}
>
রিপ্লাই
</button>
</div>
</div>
)}
</div>
);
})
)}
</div>
</section>
</main>
</div>
);
}
