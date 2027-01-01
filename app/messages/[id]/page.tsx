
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
