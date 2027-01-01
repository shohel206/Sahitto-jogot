
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function POST(req: Request) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: "Supabase Service Role env variables missing." },
        { status: 500 }
      );
    }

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
        totalSubscriptions: 0,
        sent: 0,
        reason: "no_subscription_for_receiver",
      });
    }

    // নোট: সত্যিকারের এনক্রিপ্টেড Web Push পাঠাতে চাইলে web-push প্যাকেজ ইনস্টল করতে হবে।
    // এটি বিল্ড/টাইপ-চেক পাস করানোর জন্য সেফ fallback হিসেবে রাখা হয়েছে।
    return NextResponse.json({
      totalSubscriptions: subs.length,
      sent: 0,
      payload: {
        title: title || "সাহিত্য জগৎ",
        body: body || "নতুন কল/মেসেজ এসেছে",
        url: url || "/messages",
      },
      note: "Install web-push to deliver encrypted payloads to browser push endpoints.",
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Push failed" },
      { status: 500 }
    );
  }
}
