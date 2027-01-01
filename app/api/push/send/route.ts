
import { NextResponse } from "next/server";
import webpush from "web-push";
import { createClient } from "@supabase/supabase-js";

export async function POST(req: Request) {
  try {
    const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    const privateKey = process.env.VAPID_PRIVATE_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!publicKey || !privateKey || !supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: "Server VAPID or Supabase Service Role env variables missing." },
        { status: 500 }
      );
    }

    webpush.setVapidDetails(
      "mailto:admin@sahitto-jogot.vercel.app",
      publicKey,
      privateKey
    );

    const { receiverId, title, body, url } = await req.json();
    if (!receiverId) {
      return NextResponse.json({ error: "receiverId required" }, { status: 400 });
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
    const { data: subs, error } = await supabaseAdmin
      .from("push_subscriptions")
      .select("id, endpoint, p256dh, auth")
      .eq("user_id", receiverId);

    if (error) throw error;

    if (!subs || subs.length === 0) {
      return NextResponse.json({
        totalSubscriptions: 0,
        sent: 0,
        reason: "no_subscription_for_receiver",
      });
    }

    const payload = JSON.stringify({
      title: title || "সাহিত্য জগৎ",
      body: body || "নতুন কল/মেসেজ এসেছে",
      url: url || "/messages",
    });

    let sent = 0;
    const expiredIds: string[] = [];

    await Promise.all(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            payload
          );
          sent += 1;
        } catch (err: unknown) {
          const statusCode =
            err && typeof err === "object" && "statusCode" in err
              ? Number((err as { statusCode: unknown }).statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            expiredIds.push(sub.id);
          }
        }
      })
    );

    if (expiredIds.length > 0) {
      await supabaseAdmin.from("push_subscriptions").delete().in("id", expiredIds);
    }

    return NextResponse.json({
      totalSubscriptions: subs.length,
      sent,
      removedExpired: expiredIds.length,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Push failed" },
      { status: 500 }
    );
  }
}
