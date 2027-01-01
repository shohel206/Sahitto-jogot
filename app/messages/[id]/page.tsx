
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
  read_at?: string | null;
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

export default function DirectChatPage() {
  const params = useParams();
  const router = useRouter();
  const partnerId = String(params?.id || "");

  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [myName, setMyName] = useState<string>("সাহিত্য জগৎ");
  const [partnerName, setPartnerName] = useState<string>("লেখক");
  const [partnerAvatar, setPartnerAvatar] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [sending, setSending] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  // WebRTC ভয়েস/ভিডিও কল স্টেট
  const [callType, setCallType] = useState<"audio" | "video" | null>(null);
  const [callStatus, setCallStatus] = useState<"idle" | "calling" | "incoming" | "connected">("idle");
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isCameraOff, setIsCameraOff] = useState<boolean>(false);
  const [signalReady, setSignalReady] = useState<boolean>(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const callChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const pendingOfferRef = useRef<{
    offer: RTCSessionDescriptionInit;
    mode: "audio" | "video";
  } | null>(null);
  const iceQueueRef = useRef<RTCIceCandidateInit[]>([]);

  // রিংটোন (Web Audio API)
  const ringIntervalRef = useRef<number | null>(null);
  const ringCtxRef = useRef<AudioContext | null>(null);

  function stopRingtone() {
    if (ringIntervalRef.current !== null) {
      window.clearInterval(ringIntervalRef.current);
      ringIntervalRef.current = null;
    }
    if (ringCtxRef.current) {
      ringCtxRef.current.close().catch(() => {});
      ringCtxRef.current = null;
    }
  }

  function playRingTone(pattern: "incoming" | "calling") {
    stopRingtone();
    if (typeof window === "undefined") return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    ringCtxRef.current = ctx;

    const triggerChime = () => {
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const freqs = pattern === "incoming" ? [587.33, 783.99] : [440, 554.37];

      freqs.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(freq, now + idx * 0.16);

        gain.gain.setValueAtTime(0.001, now + idx * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.16 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.35);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.16);
        osc.stop(now + idx * 0.16 + 0.38);
      });
    };

    triggerChime();
    ringIntervalRef.current = window.setInterval(
      triggerChime,
      pattern === "incoming" ? 1400 : 2400
    );
  }

  useEffect(() => {
    if (callStatus === "incoming") {
      playRingTone("incoming");
    } else if (callStatus === "calling") {
      playRingTone("calling");
    } else {
      stopRingtone();
    }

    return () => {
      stopRingtone();
    };
  }, [callStatus]);

  function attachRemoteStream(stream: MediaStream) {
    remoteStreamRef.current = stream;
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = stream;
      remoteVideoRef.current.play().catch(() => {});
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = stream;
      remoteAudioRef.current.play().catch(() => {});
    }
  }

  function cleanupCall(notifyRemote = false) {
    stopRingtone();

    if (notifyRemote && currentUserId && partnerId && callChannelRef.current) {
      callChannelRef.current.send({
        type: "broadcast",
        event: "call-signal",
        payload: {
          type: "hangup",
          from: currentUserId,
          to: partnerId,
        },
      });
    }

    if (pcRef.current) {
      pcRef.current.onicecandidate = null;
      pcRef.current.ontrack = null;
      pcRef.current.onconnectionstatechange = null;
      pcRef.current.close();
      pcRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }

    if (remoteStreamRef.current) {
      remoteStreamRef.current.getTracks().forEach((t) => t.stop());
      remoteStreamRef.current = null;
    }

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }
    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }

    pendingOfferRef.current = null;
    iceQueueRef.current = [];
    setCallType(null);
    setCallStatus("idle");
    setIsMuted(false);
    setIsCameraOff(false);
  }

  function createPeerConnection(meId: string, remoteId: string) {
    if (pcRef.current) return pcRef.current;

    const customTurnUrl = process.env.NEXT_PUBLIC_TURN_URL;
    const customTurnUser = process.env.NEXT_PUBLIC_TURN_USERNAME;
    const customTurnCred = process.env.NEXT_PUBLIC_TURN_CREDENTIAL;

    const iceServers: RTCIceServer[] = [
      { urls: "stun:stun.l.google.com:19302" },
      { urls: "stun:stun1.l.google.com:19302" },
      { urls: "stun:stun2.l.google.com:19302" },
    ];

    if (customTurnUrl) {
      iceServers.push(
        customTurnUser && customTurnCred
          ? { urls: customTurnUrl, username: customTurnUser, credential: customTurnCred }
          : { urls: customTurnUrl }
      );
    }

    const pc = new RTCPeerConnection({ iceServers });
    const remoteStream = new MediaStream();
    attachRemoteStream(remoteStream);

    pc.ontrack = (event) => {
      event.streams[0]?.getTracks().forEach((track) => {
        remoteStream.addTrack(track);
      });
      attachRemoteStream(remoteStream);
    };

    pc.onicecandidate = (event) => {
      if (event.candidate && callChannelRef.current) {
        callChannelRef.current.send({
          type: "broadcast",
          event: "call-signal",
          payload: {
            type: "ice",
            from: meId,
            to: remoteId,
            candidate: event.candidate.toJSON(),
          },
        });
      }
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        stopRingtone();
        setCallStatus("connected");
      } else if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
        cleanupCall(false);
        setError("কল সংযোগ বিচ্ছিন্ন হয়েছে। মোবাইল ডেটা/নেটওয়ার্কে TURN সার্ভার প্রয়োজন হতে পারে।");
      }
    };

    pcRef.current = pc;
    return pc;
  }

  async function startCall(mode: "audio" | "video") {
    if (!currentUserId || !partnerId || !callChannelRef.current) return;
    if (!signalReady) {
      setError("কল চ্যানেল এখনো যুক্ত হয়নি, ১-২ সেকেন্ড অপেক্ষা করে আবার চেষ্টা করুন।");
      return;
    }
    if (typeof window !== "undefined" && !window.isSecureContext) {
      setError("ভয়েস বা ভিডিও কলের জন্য HTTPS সংযোগ প্রয়োজন।");
      return;
    }

    setError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: mode === "video" ? { facingMode: "user" } : false,
      });

      localStreamRef.current = stream;
      setCallType(mode);
      setCallStatus("calling");

      if (localVideoRef.current && mode === "video") {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.play().catch(() => {});
      }

      const pc = createPeerConnection(currentUserId, partnerId);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      await callChannelRef.current.send({
        type: "broadcast",
        event: "call-signal",
        payload: {
          type: "offer",
          from: currentUserId,
          to: partnerId,
          mode,
          offer,
        },
      });

      // গ্লোবাল কল লিসেনারের জন্য রিসিভারের ব্যক্তিগত চ্যানেলে সিগন্যাল পাঠানো
      const globalChannel = supabase.channel(`global-call-${partnerId}`);
      globalChannel.subscribe((status) => {
        if (status === "SUBSCRIBED") {
          globalChannel.send({
            type: "broadcast",
            event: "incoming-call",
            payload: {
              from: currentUserId,
              to: partnerId,
              callerName: myName,
              mode,
            },
          });
          setTimeout(() => supabase.removeChannel(globalChannel), 1500);
        }
      });

      await fetch("/api/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiverId: partnerId,
          title: mode === "video" ? "📹 ইনকামিং ভিডিও কল" : "📞 ইনকামিং ভয়েস কল",
          body: `${myName} আপনাকে কল দিচ্ছেন...`,
          url: `/messages/${currentUserId}`,
        }),
      }).catch(() => {});
    } catch (err: unknown) {
      cleanupCall(false);
      setError(
        err instanceof Error
          ? `কল শুরু করা যায়নি: ${err.message}`
          : "মাইক্রোফোন বা ক্যামেরার অনুমতি পাওয়া যায়নি।"
      );
    }
  }

  async function acceptIncomingCall() {
    if (!currentUserId || !partnerId || !pendingOfferRef.current || !callChannelRef.current) {
      return;
    }

    stopRingtone();
    setError(null);
    const { offer, mode } = pendingOfferRef.current;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: mode === "video" ? { facingMode: "user" } : false,
      });

      localStreamRef.current = stream;
      setCallType(mode);
      setCallStatus("connected");

      if (localVideoRef.current && mode === "video") {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.play().catch(() => {});
      }

      const pc = createPeerConnection(currentUserId, partnerId);
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));

      await pc.setRemoteDescription(new RTCSessionDescription(offer));

      for (const cand of iceQueueRef.current) {
        await pc.addIceCandidate(new RTCIceCandidate(cand));
      }
      iceQueueRef.current = [];

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      await callChannelRef.current.send({
        type: "broadcast",
        event: "call-signal",
        payload: {
          type: "answer",
          from: currentUserId,
          to: partnerId,
          answer,
        },
      });

      pendingOfferRef.current = null;
    } catch (err: unknown) {
      cleanupCall(true);
      setError(
        err instanceof Error
          ? `কল রিসিভ করা যায়নি: ${err.message}`
          : "মাইক্রোফোন বা ক্যামেরার অনুমতি পাওয়া যায়নি।"
      );
    }
  }

  function toggleMute() {
    if (!localStreamRef.current) return;
    const nextMuted = !isMuted;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setIsMuted(nextMuted);
  }

  function toggleCamera() {
    if (!localStreamRef.current) return;
    const nextOff = !isCameraOff;
    localStreamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = !nextOff;
    });
    setIsCameraOff(nextOff);
  }

  useEffect(() => {
    if (callType === "video" && localStreamRef.current && localVideoRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
      localVideoRef.current.play().catch(() => {});
    }
    if (remoteStreamRef.current) {
      attachRemoteStream(remoteStreamRef.current);
    }
  }, [callType, callStatus]);

  useEffect(() => {
    if (!partnerId) return;

    let channel: ReturnType<typeof supabase.channel> | null = null;
    let signalChannel: ReturnType<typeof supabase.channel> | null = null;

    async function initChat() {
      setLoading(true);
      setError(null);
      setSignalReady(false);

      try {
        const { data: userData } = await supabase.auth.getUser();
        const me = userData.user;
        if (!me) {
          router.push("/auth");
          return;
        }

        setCurrentUserId(me.id);
        const metaName =
          me.user_metadata?.full_name ||
          me.user_metadata?.name ||
          me.user_metadata?.username;
        if (metaName) {
          setMyName(String(metaName));
        }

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

        const { data: msgs, error: msgError } = await supabase
          .from("messages")
          .select("id, sender_id, receiver_id, content, created_at, read_at")
          .or(
            `and(sender_id.eq.${me.id},receiver_id.eq.${partnerId}),and(sender_id.eq.${partnerId},receiver_id.eq.${me.id})`
          )
          .order("created_at", { ascending: true });

        if (msgError) {
          throw new Error(msgError.message || "messages টেবিল লোড করা যায়নি।");
        }

        const loadedMsgs = (msgs as ChatMessage[]) ?? [];
        setMessages(loadedMsgs);

        const hasUnread = loadedMsgs.some((m) => m.receiver_id === me.id && !m.read_at);
        if (hasUnread) {
          await supabase
            .from("messages")
            .update({ read_at: new Date().toISOString() })
            .eq("sender_id", partnerId)
            .eq("receiver_id", me.id)
            .is("read_at", null);
        }

        channel = supabase
          .channel(`dm-${me.id}-${partnerId}`)
          .on(
            "postgres_changes",
            { event: "INSERT", schema: "public", table: "messages" },
            async (payload) => {
              const row = payload.new as ChatMessage;
              const isRelevant =
                (row.sender_id === me.id && row.receiver_id === partnerId) ||
                (row.sender_id === partnerId && row.receiver_id === me.id);
              if (isRelevant) {
                setMessages((prev) => (prev.some((m) => m.id === row.id) ? prev : [...prev, row]));
                if (row.receiver_id === me.id && !row.read_at) {
                  await supabase
                    .from("messages")
                    .update({ read_at: new Date().toISOString() })
                    .eq("id", row.id);
                }
              }
            }
          )
          .on(
            "postgres_changes",
            { event: "UPDATE", schema: "public", table: "messages" },
            (payload) => {
              const row = payload.new as ChatMessage;
              const isRelevant =
                (row.sender_id === me.id && row.receiver_id === partnerId) ||
                (row.sender_id === partnerId && row.receiver_id === me.id);
              if (isRelevant) {
                setMessages((prev) => prev.map((m) => (m.id === row.id ? { ...m, ...row } : m)));
              }
            }
          )
          .subscribe();

        const roomKey = [me.id, partnerId].sort().join("-");
        signalChannel = supabase
          .channel(`call-room-${roomKey}`, { config: { broadcast: { self: false } } })
          .on("broadcast", { event: "call-signal" }, async ({ payload }) => {
            if (!payload || payload.to !== me.id || payload.from !== partnerId) {
              return;
            }

            if (payload.type === "offer") {
              pendingOfferRef.current = {
                offer: payload.offer as RTCSessionDescriptionInit,
                mode: payload.mode === "video" ? "video" : "audio",
              };
              setCallType(payload.mode === "video" ? "video" : "audio");
              setCallStatus("incoming");
            } else if (payload.type === "answer" && pcRef.current) {
              await pcRef.current.setRemoteDescription(
                new RTCSessionDescription(payload.answer as RTCSessionDescriptionInit)
              );
              for (const cand of iceQueueRef.current) {
                await pcRef.current.addIceCandidate(new RTCIceCandidate(cand));
              }
              iceQueueRef.current = [];
              stopRingtone();
              setCallStatus("connected");
            } else if (payload.type === "ice" && payload.candidate) {
              if (pcRef.current && pcRef.current.remoteDescription) {
                await pcRef.current.addIceCandidate(
                  new RTCIceCandidate(payload.candidate as RTCIceCandidateInit)
                );
              } else {
                iceQueueRef.current.push(payload.candidate as RTCIceCandidateInit);
              }
            } else if (payload.type === "hangup") {
              cleanupCall(false);
            }
          })
          .subscribe((status) => {
            if (status === "SUBSCRIBED") {
              setSignalReady(true);
            }
          });

        callChannelRef.current = signalChannel;
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : "চ্যাট লোড করতে সমস্যা হয়েছে।");
      } finally {
        setLoading(false);
      }
    }

    initChat();

    return () => {
      cleanupCall(false);
      if (channel) {
        supabase.removeChannel(channel);
      }
      if (signalChannel) {
        supabase.removeChannel(signalChannel);
      }
      callChannelRef.current = null;
      setSignalReady(false);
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
        .select("id, sender_id, receiver_id, content, created_at, read_at")
        .single();

      if (insertError) {
        throw new Error(insertError.message || "মেসেজ পাঠানো যায়নি।");
      }

      setDraft("");
      if (data) {
        setMessages((prev) => (prev.some((m) => m.id === data.id) ? prev : [...prev, data as ChatMessage]));
      }

      // নতুন মেসেজ গেলে রিসিভারকে Web Push নোটিফিকেশন পাঠানো
      await fetch("/api/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          receiverId: partnerId,
          title: `💬 ${myName}`,
          body: text.length > 80 ? `${text.slice(0, 80)}...` : text,
          url: `/messages/${currentUserId}`,
        }),
      }).catch(() => {});
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "মেসেজ পাঠানো যায়নি।");
    } finally {
      setSending(false);
    }
  }

  return (
    <main style={{ minHeight: "100vh", background: "#0f172a", color: "#f8fafc", padding: "1.25rem" }}>
      <audio ref={remoteAudioRef} autoPlay playsInline />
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
            justifyContent: "space-between",
            gap: "0.85rem",
            background: "#1e293b",
            border: "1px solid #334155",
            borderRadius: "14px",
            padding: "0.9rem 1.15rem",
            flexWrap: "wrap",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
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
              <div style={{ fontSize: "0.8rem", color: signalReady ? "#86efac" : "#94a3b8" }}>
                {signalReady ? "সরাসরি বার্তা • কল প্রস্তুত" : "সরাসরি বার্তা • সংযোগ হচ্ছে..."}
              </div>
            </div>
          </div>

          <div style={{ display: "flex", gap: "0.5rem" }}>
            <button
              type="button"
              onClick={() => startCall("audio")}
              disabled={callStatus !== "idle" || !signalReady}
              style={{
                padding: "0.5rem 0.75rem",
                borderRadius: "10px",
                border: "1px solid #38bdf8",
                background: "rgba(56, 189, 248, 0.12)",
                color: "#38bdf8",
                fontWeight: 700,
                cursor: callStatus === "idle" && signalReady ? "pointer" : "not-allowed",
                fontSize: "0.88rem",
              }}
            >
              📞 কল
            </button>
            <button
              type="button"
              onClick={() => startCall("video")}
              disabled={callStatus !== "idle" || !signalReady}
              style={{
                padding: "0.5rem 0.75rem",
                borderRadius: "10px",
                border: "1px solid #22c55e",
                background: "rgba(34, 197, 94, 0.14)",
                color: "#86efac",
                fontWeight: 700,
                cursor: callStatus === "idle" && signalReady ? "pointer" : "not-allowed",
                fontSize: "0.88rem",
              }}
            >
              📹 ভিডিও
            </button>
          </div>
        </header>

        {callStatus !== "idle" && (
          <section
            style={{
              background: "#0b1120",
              border: "1px solid #38bdf8",
              borderRadius: "14px",
              padding: "1rem",
              display: "grid",
              gap: "0.85rem",
            }}
          >
            <div style={{ fontWeight: 700, color: "#38bdf8" }}>
              {callType === "video" ? "📹 ভিডিও কল" : "📞 ভয়েস কল"} —{" "}
              {callStatus === "calling"
                ? "কল যাচ্ছে..."
                : callStatus === "incoming"
                ? `${partnerName} কল দিচ্ছেন...`
                : "সংযুক্ত"}
            </div>

            {callType === "video" && (
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: "0.65rem",
                }}
              >
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  style={{
                    width: "100%",
                    height: "200px",
                    objectFit: "cover",
                    borderRadius: "10px",
                    background: "#1e293b",
                  }}
                />
                <video
                  ref={localVideoRef}
                  autoPlay
                  playsInline
                  muted
                  style={{
                    width: "100%",
                    height: "200px",
                    objectFit: "cover",
                    borderRadius: "10px",
                    background: "#1e293b",
                  }}
                />
              </div>
            )}

            <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem" }}>
              {callStatus === "incoming" && (
                <button
                  type="button"
                  onClick={acceptIncomingCall}
                  style={{
                    padding: "0.55rem 1rem",
                    borderRadius: "8px",
                    border: "none",
                    background: "#22c55e",
                    color: "#052e16",
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  ✅ রিসিভ করুন
                </button>
              )}

              {callStatus !== "incoming" && (
                <button
                  type="button"
                  onClick={toggleMute}
                  style={{
                    padding: "0.55rem 0.9rem",
                    borderRadius: "8px",
                    border: "1px solid #475569",
                    background: "#1e293b",
                    color: "#f8fafc",
                    cursor: "pointer",
                  }}
                >
                  {isMuted ? "🔇 আনমিউট" : "🎤 মিউট"}
                </button>
              )}

              {callType === "video" && callStatus !== "incoming" && (
                <button
                  type="button"
                  onClick={toggleCamera}
                  style={{
                    padding: "0.55rem 0.9rem",
                    borderRadius: "8px",
                    border: "1px solid #475569",
                    background: "#1e293b",
                    color: "#f8fafc",
                    cursor: "pointer",
                  }}
                >
                  {isCameraOff ? "📷 ক্যামেরা চালু" : "🚫 ক্যামেরা বন্ধ"}
                </button>
              )}

              <button
                type="button"
                onClick={() => cleanupCall(true)}
                style={{
                  padding: "0.55rem 1rem",
                  borderRadius: "8px",
                  border: "none",
                  background: "#ef4444",
                  color: "#fff",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                📴 কল কাটুন
              </button>
            </div>
          </section>
        )}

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
                    fontSize: "0.94rem",
                  }}
                >
                  <div style={{ whiteSpace: "pre-wrap" }}>{m.content}</div>
                  <div
                    style={{
                      marginTop: "0.3rem",
                      fontSize: "0.72rem",
                      color: mine ? "#082f49" : "#94a3b8",
                      display: "flex",
                      justifyContent: "flex-end",
                      gap: "0.35rem",
                    }}
                  >
                    <span>{formatBanglaDateTime(m.created_at)}</span>
                    {mine && <span>{m.read_at ? "• ✓✓ সিন" : "• ✓ পাঠানো"}</span>}
                  </div>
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
