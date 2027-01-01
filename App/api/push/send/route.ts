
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

    webpush.setVapidDetails("mailto:admin@sahityajagat.app", publicKey, privateKey);

    const { receiverId, title, body, url } = await req.json();
    if (!receiverId) {
      return NextResponse.json({ error: "receiverId required" }, { status: 400 });
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
    const { data: subs, error } = await supabaseAdmin
      .from("push_subscriptions")
      .select("endpoint, p256dh, auth")
      .eq("user_id", receiverId);

    if (error) throw error;

    if (!subs || subs.length === 0) {
      return NextResponse.json({
        sent: 0,
        reason: "no_subscription_for_receiver",
      });
    }

    const payload = JSON.stringify({
      title: title || "সাহিত্য জগৎ",
      body: body || "নতুন কল/মেসেজ এসেছে",
      url: url || "/messages",
    });

    const results = await Promise.allSettled(
      subs.map((sub) =>
        webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload
        )
      )
    );

    const fulfilled = results.filter((r) => r.status === "fulfilled").length;
    const rejected = results
      .filter((r): r is PromiseRejectedResult => r.status === "rejected")
      .map((r) => String(r.reason));

    return NextResponse.json({
      totalSubscriptions: subs.length,
      sent: fulfilled,
      failed: rejected.length,
      errors: rejected.slice(0, 3),
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Push failed" },
      { status: 500 }
    );
  }
}
