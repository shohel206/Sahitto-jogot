
"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface ChatMessage {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
}

export default function DirectChatPage() {
  const params = useParams();
  const router = useRouter();
  const partnerId = String(params?.id || "");

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [partnerName, setPartnerName] = useState<string>("লেখক");
  const [partnerAvatar, setPartnerAvatar] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [sending, setSending] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!partnerId) return;

    let channel: ReturnType<typeof supabase.channel> | null = null;

    async function initChat() {
      setLoading(true);
      setError(null);

      try {
        const { data: userData } = await supabase.auth.getUser();
        const me = userData.user;
        if (!me) {
          router.push("/auth");
          return;
        }

        setCurrentUserId(me.id);

        // চ্যাট পার্টনারের নাম ও ছবি লোড
        let foundName = false;
        const { data: prof } = await supabase
          .from("profiles")
          .select("full_name, display_name, avatar_url")
          .eq("id", partnerId)
          .maybeSingle();

        if (prof) {
          const pName = (prof.full_name || prof.display_name || "").trim();
          if (pName && pName !== "পাঠক/লেখক") {
            setPartnerName(pName);
            foundName = true;
          }
          if (prof.avatar_url) setPartnerAvatar(String(prof.avatar_url));
        }

        if (!foundName) {
          const { data: commentProf } = await supabase
            .from("comments")
            .select("author_name")
            .eq("user_id", partnerId)
            .not("author_name", "is", null)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          const cName = (commentProf?.author_name || "").trim();
          if (cName && cName !== "পাঠক") {
            setPartnerName(cName);
          }
        }

        // আগের মেসেজগুলো লোড
        const { data: msgs, error: msgError } = await supabase
          .from("messages")
          .select("id, sender_id, receiver_id, content, created_at")
          .or(
            `and(sender_id.eq.${me.id},receiver_id.eq.${partnerId}),and(sender_id.eq.${partnerId},receiver_id.eq.${me.id})`
          )
          .order("created_at", { ascending: true });

        if (msgError) {
          throw new Error(msgError.message || "messages টেবিল লোড করা যায়নি।");
        }

        setMessages((msgs as ChatMessage[]) ?? []);

        // রিয়েলটাইম আপডেট
        channel = supabase
          .channel(`dm-${me.id}-${partnerId}`)
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "messages" },
            (payload) => {
              const row = payload.new as ChatMessage;
              const isRelevant =
                (row.sender_id === me.id && row.receiver_id === partnerId) ||
                (row.sender_id === partnerId && row.receiver_id === me.id);
              if (isRelevant) {
                setMessages((prev) => (prev.some((m) => m.id === row.id) ? prev : [...prev, row]));
              }
            }
          )
          .subscribe();
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "চ্যাট লোড করতে সমস্যা হয়েছে।");
      } finally {
        setLoading(false);
      }
    }

    initChat();

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [partnerId, router]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!currentUserId || !partnerId || !draft.trim() || sending) return;

    setSending(true);
    setError(null);
    const text = draft.trim();

    try {
      const { data, error: insertError } = await supabase
        .from("messages")
        .insert({
          sender_id: currentUserId,
          receiver_id: partnerId,
          content: text,
        })
        .select("id, sender_id, receiver_id, content, created_at")
        .single();

      if (insertError) {
        throw new Error(insertError.message || "মেসেজ পাঠানো যায়নি।");
      }

      setDraft("");
      if (data) {
        setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data as ChatMessage]));
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "মেসেজ পাঠানো যায়নি।");
    } finally {
      setSending(false);
    }
  }

  return (
    <main style={{ minHeight: "100vh", background: "#0f172a", color: "#f8fafc", padding: "1.25rem" }}>
      <div style={{ maxWidth: "720px", margin: "0 auto", display: "grid", gap: "1rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", gap: "0.9rem", alignItems: "center" }}>
            <Link
              href="/messages"
              style={{ color: "#38bdf8", textDecoration: "none", fontSize: "0.95rem", fontWeight: 700 }}
            >
              ← ইনবক্স
            </Link>
            <Link
              href={`/author/${partnerId}`}
              style={{ color: "#94a3b8", textDecoration: "none", fontSize: "0.9rem" }}
            >
              প্রোফাইল
            </Link>
          </div>
          <Link href="/" style={{ color: "#94a3b8", textDecoration: "none", fontSize: "0.88rem" }}>
            হোম
          </Link>
        </div>

        <header
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.85rem",
            background: "#1e293b",
            border: "1px solid #334155",
            borderRadius: "14px",
            padding: "0.9rem 1.15rem",
          }}
        >
          {partnerAvatar ? (
            <img
              src={partnerAvatar}
              alt={partnerName}
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "999px",
                objectFit: "cover",
                border: "2px solid #38bdf8",
              }}
            />
          ) : (
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "999px",
                background: "#0f172a",
                border: "2px solid #38bdf8",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: "#38bdf8",
                fontWeight: 700,
              }}
            >
              {partnerName.charAt(0)}
            </div>
          )}
          <div>
            <div style={{ fontWeight: 700, fontSize: "1.05rem" }}>{partnerName}</div>
            <div style={{ fontSize: "0.8rem", color: "#94a3b8" }}>সরাসরি বার্তা</div>
          </div>
        </header>

        <section
          style={{
            background: "#1e293b",
            border: "1px solid #334155",
            borderRadius: "14px",
            padding: "1rem",
            height: "58vh",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: "0.65rem",
          }}
        >
          {loading ? (
            <p style={{ color: "#94a3b8", margin: 0 }}>মেসেজ লোড হচ্ছে...</p>
          ) : error ? (
            <p style={{ color: "#fca5a5", margin: 0 }}>{error}</p>
          ) : messages.length === 0 ? (
            <p style={{ color: "#94a3b8", margin: 0 }}>
              এখনো কোনো মেসেজ নেই। নিচে লিখে কথা শুরু করুন!
            </p>
          ) : (
            messages.map((m) => {
              const mine = m.sender_id === currentUserId;
              return (
                <div
                  key={m.id}
                  style={{
                    alignSelf: mine ? "flex-end" : "flex-start",
                    maxWidth: "78%",
                    padding: "0.65rem 0.9rem",
                    borderRadius: "12px",
                    background: mine ? "#38bdf8" : "#0f172a",
                    color: mine ? "#0f172a" : "#f8fafc",
                    border: mine ? "none" : "1px solid #334155",
                    whiteSpace: "pre-wrap",
                    fontSize: "0.94rem",
                  }}
                >
                  {m.content}
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </section>

        <form onSubmit={handleSend} style={{ display: "flex", gap: "0.6rem" }}>
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="মেসেজ লিখুন..."
            style={{
              flex: 1,
              padding: "0.75rem 0.95rem",
              borderRadius: "10px",
              border: "1px solid #475569",
              background: "#1e293b",
              color: "#f8fafc",
            }}
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            style={{
              padding: "0.75rem 1.25rem",
              borderRadius: "10px",
              border: "none",
              background: "#38bdf8",
              color: "#0f172a",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {sending ? "..." : "পাঠান"}
          </button>
        </form>
      </div>
    </main>
  );
}
