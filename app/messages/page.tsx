
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

interface RawMessage {
  id: string;
  sender_id: string;
  receiver_id: string;
  content: string;
  created_at: string;
  read_at?: string | null;
}

interface ConversationItem {
  partnerId: string;
  partnerName: string;
  partnerAvatar: string | null;
  lastMessage: string;
  lastTime: string;
  unreadCount: number;
  lastSentByMe: boolean;
  lastSeenByPartner: boolean;
}

function formatBanglaDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("bn-BD", {
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

export default function MessagesInboxPage() {
  const router = useRouter();
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let isMounted = true;

    async function loadInbox() {
      setLoading(true);
      setError(null);

      try {
        const { data: userData } = await supabase.auth.getUser();
        const me = userData.user;
        if (!me) {
          router.push("/auth");
          return;
        }

        const { data: msgs, error: msgError } = await supabase
          .from("messages")
          .select("id, sender_id, receiver_id, content, created_at, read_at")
          .or(`sender_id.eq.${me.id},receiver_id.eq.${me.id}`)
          .order("created_at", { ascending: false });

        if (msgError) {
          throw new Error(msgError.message || "মেসেজ তালিকা লোড করা যায়নি।");
        }

        const list = (msgs as RawMessage[]) ?? [];
        const latestByPartner = new Map<string, RawMessage>();
        const unreadByPartner = new Map<string, number>();

        for (const msg of list) {
          const partnerId = msg.sender_id === me.id ? msg.receiver_id : msg.sender_id;
          if (!latestByPartner.has(partnerId)) {
            latestByPartner.set(partnerId, msg);
          }
          if (msg.receiver_id === me.id && !msg.read_at) {
            unreadByPartner.set(partnerId, (unreadByPartner.get(partnerId) ?? 0) + 1);
          }
        }

        const partnerIds = Array.from(latestByPartner.keys());
        if (partnerIds.length > 0) {
          const nameMap = new Map<string, string>();
          const avatarMap = new Map<string, string | null>();

          const { data: profs } = await supabase
            .from("profiles")
            .select("id, full_name, display_name, avatar_url")
            .in("id", partnerIds);

          for (const p of profs ?? []) {
            const pName = (p.full_name || p.display_name || "").trim();
            if (pName && pName !== "পাঠক/লেখক") {
              nameMap.set(p.id, pName);
            }
            avatarMap.set(p.id, p.avatar_url || null);
          }

          const missingIds = partnerIds.filter((id) => !nameMap.has(id));
          if (missingIds.length > 0) {
            const { data: commentProfs } = await supabase
              .from("comments")
              .select("user_id, author_name, created_at")
              .in("user_id", missingIds)
              .not("author_name", "is", null)
              .order("created_at", { ascending: false });

            for (const c of commentProfs ?? []) {
              const cName = (c.author_name || "").trim();
              if (cName && cName !== "পাঠক" && !nameMap.has(c.user_id)) {
                nameMap.set(c.user_id, cName);
              }
            }
          }

          const items: ConversationItem[] = partnerIds.map((partnerId) => {
            const lastMsg = latestByPartner.get(partnerId)!;
            return {
              partnerId,
              partnerName: nameMap.get(partnerId) || "লেখক",
              partnerAvatar: avatarMap.get(partnerId) ?? null,
              lastMessage: lastMsg.content,
              lastTime: lastMsg.created_at,
              unreadCount: unreadByPartner.get(partnerId) ?? 0,
              lastSentByMe: lastMsg.sender_id === me.id,
              lastSeenByPartner: Boolean(lastMsg.read_at),
            };
          });

          if (isMounted) {
            setConversations(items);
          }
        }

        const nextChannel = supabase
          .channel(`inbox-${me.id}`)
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "messages" },
            async (payload) => {
              const row = payload.new as RawMessage;
              if (row.sender_id !== me.id && row.receiver_id !== me.id) {
                return;
              }

              const partnerId = row.sender_id === me.id ? row.receiver_id : row.sender_id;
              const isIncomingUnread = row.receiver_id === me.id && !row.read_at;

              setConversations((prev) => {
                const existing = prev.find((c) => c.partnerId === partnerId);
                const updated: ConversationItem = {
                  partnerId,
                  partnerName: existing?.partnerName || "লেখক",
                  partnerAvatar: existing?.partnerAvatar ?? null,
                  lastMessage: row.content,
                  lastTime: row.created_at,
                  unreadCount: (existing?.unreadCount ?? 0) + (isIncomingUnread ? 1 : 0),
                  lastSentByMe: row.sender_id === me.id,
                  lastSeenByPartner: Boolean(row.read_at),
                };
                const rest = prev.filter((c) => c.partnerId !== partnerId);
                return [updated, ...rest];
              });

              const { data: prof } = await supabase
                .from("profiles")
                .select("full_name, display_name, avatar_url")
                .eq("id", partnerId)
                .maybeSingle();

              let resolvedName = (prof?.full_name || prof?.display_name || "").trim();
              if (!resolvedName || resolvedName === "পাঠক/লেখক") {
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
                  resolvedName = cName;
                }
              }

              if (isMounted) {
                setConversations((prev) =>
                  prev.map((c) =>
                    c.partnerId === partnerId
                      ? {
                          ...c,
                          partnerName: resolvedName || c.partnerName,
                          partnerAvatar: prof?.avatar_url ?? c.partnerAvatar,
                        }
                      : c
                  )
                );
              }
            }
          )
          .on(
            "postgres_changes",
            { event: "UPDATE", schema: "public", table: "messages" },
            (payload) => {
              const row = payload.new as RawMessage;
              if (row.sender_id !== me.id && row.receiver_id !== me.id) {
                return;
              }
              const partnerId = row.sender_id === me.id ? row.receiver_id : row.sender_id;

              if (isMounted) {
                setConversations((prev) =>
                  prev.map((c) => {
                    if (c.partnerId !== partnerId) return c;
                    const clearedUnread = row.receiver_id === me.id && row.read_at ? 0 : c.unreadCount;
                    const seenByPartner =
                      c.lastTime === row.created_at && c.lastSentByMe
                        ? Boolean(row.read_at)
                        : c.lastSeenByPartner;
                    return {
                      ...c,
                      unreadCount: clearedUnread,
                      lastSeenByPartner: seenByPartner,
                    };
                  })
                );
              }
            }
          );

        channel = nextChannel;
        nextChannel.subscribe();
      } catch (err: unknown) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : "ইনবক্স লোড করতে সমস্যা হয়েছে।");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadInbox();

    return () => {
      isMounted = false;
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
  }, [router]);

  return (
    <main style={{ minHeight: "100vh", background: "#0f172a", color: "#f8fafc", padding: "1.25rem" }}>
      <div style={{ maxWidth: "720px", margin: "0 auto", display: "grid", gap: "1rem" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <Link href="/" style={{ color: "#38bdf8", textDecoration: "none", fontSize: "0.95rem" }}>
            ← হোমে ফিরুন
          </Link>
          <Link href="/profile" style={{ color: "#94a3b8", textDecoration: "none", fontSize: "0.88rem" }}>
            প্রোফাইল
          </Link>
        </div>

        <h1 style={{ margin: 0, fontSize: "1.45rem" }}>💬 মেসেজ ইনবক্স</h1>

        {loading ? (
          <p style={{ color: "#94a3b8" }}>কথোপকথন লোড হচ্ছে...</p>
        ) : error ? (
          <p style={{ color: "#fca5a5" }}>{error}</p>
        ) : conversations.length === 0 ? (
          <section
            style={{
              background: "#1e293b",
              border: "1px solid #334155",
              borderRadius: "14px",
              padding: "1.5rem",
              color: "#94a3b8",
            }}
          >
            এখনো কোনো মেসেজ নেই। কোনো লেখকের প্রোফাইলে গিয়ে &ldquo;💬 চ্যাট করুন&rdquo; চাপুন।
          </section>
        ) : (
          <div style={{ display: "grid", gap: "0.7rem" }}>
            {conversations.map((item) => (
              <div
                key={item.partnerId}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.9rem",
                  padding: "0.9rem 1rem",
                  borderRadius: "12px",
                  background: "#1e293b",
                  border: "1px solid #334155",
                  color: "#f8fafc",
                }}
              >
                <Link
                  href={`/author/${item.partnerId}`}
                  title="লেখকের প্রোফাইল দেখুন"
                  style={{ display: "inline-flex", flexShrink: 0 }}
                >
                  {item.partnerAvatar ? (
                    <img
                      src={item.partnerAvatar}
                      alt={item.partnerName}
                      style={{
                        width: "46px",
                        height: "46px",
                        borderRadius: "999px",
                        objectFit: "cover",
                        border: "2px solid #38bdf8",
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: "46px",
                        height: "46px",
                        borderRadius: "999px",
                        background: "#0f172a",
                        border: "2px solid #38bdf8",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: "#38bdf8",
                        fontWeight: 700,
                        fontSize: "1.1rem",
                      }}
                    >
                      {item.partnerName.charAt(0)}
                    </div>
                  )}
                </Link>

                <Link
                  href={`/messages/${item.partnerId}`}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    textDecoration: "none",
                    color: "#f8fafc",
                  }}
                >
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem" }}>
                    <div style={{ fontWeight: 700, fontSize: "1rem" }}>{item.partnerName}</div>
                    <span style={{ color: "#94a3b8", fontSize: "0.75rem", flexShrink: 0 }}>
                      {formatBanglaDateTime(item.lastTime)}
                    </span>
                  </div>
                  <div
                    style={{
                      color: item.unreadCount > 0 ? "#f8fafc" : "#94a3b8",
                      fontWeight: item.unreadCount > 0 ? 700 : 400,
                      fontSize: "0.88rem",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      marginTop: "0.15rem",
                    }}
                  >
                    {item.lastSentByMe ? (item.lastSeenByPartner ? "✓✓ " : "✓ ") : ""}
                    {item.lastMessage}
                  </div>
                </Link>

                <div style={{ display: "flex", alignItems: "center", gap: "0.55rem", flexShrink: 0 }}>
                  <Link
                    href={`/author/${item.partnerId}`}
                    style={{
                      padding: "0.3rem 0.6rem",
                      borderRadius: "8px",
                      border: "1px solid #334155",
                      background: "#0f172a",
                      color: "#94a3b8",
                      fontSize: "0.78rem",
                      textDecoration: "none",
                    }}
                  >
                    প্রোফাইল
                  </Link>

                  {item.unreadCount > 0 ? (
                    <Link
                      href={`/messages/${item.partnerId}`}
                      style={{
                        minWidth: "22px",
                        height: "22px",
                        padding: "0 6px",
                        borderRadius: "999px",
                        background: "#38bdf8",
                        color: "#0f172a",
                        fontSize: "0.78rem",
                        fontWeight: 700,
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        textDecoration: "none",
                      }}
                    >
                      {item.unreadCount}
                    </Link>
                  ) : (
                    <Link
                      href={`/messages/${item.partnerId}`}
                      style={{ color: "#38bdf8", fontSize: "0.85rem", textDecoration: "none" }}
                    >
                      খুলুন →
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
