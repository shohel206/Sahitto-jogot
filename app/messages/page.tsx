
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
}

interface ConversationItem {
  partnerId: string;
  partnerName: string;
  partnerAvatar: string | null;
  lastMessage: string;
  lastTime: string;
}

export default function MessagesInboxPage() {
  const router = useRouter();
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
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
          .select("id, sender_id, receiver_id, content, created_at")
          .or(`sender_id.eq.${me.id},receiver_id.eq.${me.id}`)
          .order("created_at", { ascending: false });

        if (msgError) {
          throw new Error(msgError.message || "মেসেজ তালিকা লোড করা যায়নি।");
        }

        const list = (msgs as RawMessage[]) ?? [];
        const latestByPartner = new Map<string, RawMessage>();

        for (const msg of list) {
          const partnerId = msg.sender_id === me.id ? msg.receiver_id : msg.sender_id;
          if (!latestByPartner.has(partnerId)) {
            latestByPartner.set(partnerId, msg);
          }
        }

        const partnerIds = Array.from(latestByPartner.keys());
        if (partnerIds.length === 0) {
          setConversations([]);
          return;
        }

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
          };
        });

        setConversations(items);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "ইনবক্স লোড করতে সমস্যা হয়েছে।");
      } finally {
        setLoading(false);
      }
    }

    loadInbox();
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
              <Link
                key={item.partnerId}
                href={`/messages/${item.partnerId}`}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.9rem",
                  padding: "0.9rem 1rem",
                  borderRadius: "12px",
                  background: "#1e293b",
                  border: "1px solid #334155",
                  textDecoration: "none",
                  color: "#f8fafc",
                }}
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

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: "1rem" }}>{item.partnerName}</div>
                  <div
                    style={{
                      color: "#94a3b8",
                      fontSize: "0.88rem",
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      marginTop: "0.15rem",
                    }}
                  >
                    {item.lastMessage}
                  </div>
                </div>

                <span style={{ color: "#38bdf8", fontSize: "0.85rem" }}>খুলুন →</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
