
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

// সব ইবুক অর্ডার দেখা (অ্যাডমিন প্যানেলের জন্য)
export async function GET() {
  const supabase = getSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "Database not configured" }, { status: 500 });
  }

  const { data, error } = await supabase
    .from("ebook_orders")
    .select("*, ebooks(title, author_name, price)")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ orders: data || [] });
}

// পাঠকের নতুন বিকাশ/নগদ পেমেন্ট অর্ডার জমা দেওয়া
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const ebook_id = String(body?.ebook_id || "").trim();
    const buyer_name = String(body?.buyer_name || "").trim();
    const buyer_contact = String(body?.buyer_contact || "").trim();
    const payment_method = body?.payment_method === "nagad" ? "nagad" : "bkash";
    const sender_number = String(body?.sender_number || "").trim();
    const trx_id = String(body?.trx_id || "").trim();
    const amount = Number(body?.amount || 0);
    const user_id = body?.user_id || null;

    if (!ebook_id || !buyer_name || !buyer_contact || !sender_number || !trx_id) {
      return NextResponse.json(
        { error: "অনুগ্রহ করে সব তথ্য (নাম, যোগাযোগ, প্রেরক নম্বর ও TrxID) সঠিকভাবে পূরণ করুন।" },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    if (!supabase) {
      return NextResponse.json({ error: "Database not configured" }, { status: 500 });
    }

    const { data, error } = await supabase
      .from("ebook_orders")
      .insert({
        ebook_id,
        user_id,
        buyer_name,
        buyer_contact,
        payment_method,
        sender_number,
        trx_id,
        amount: Math.max(0, amount),
        status: "pending",
      })
      .select("id, status")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, order: data });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}

// অ্যাডমিন কর্তৃক অর্ডার Approve বা Reject করা
export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const id = String(body?.id || "").trim();
    const status = body?.status;

    if (!id || !["pending", "approved", "rejected"].includes(status)) {
      return NextResponse.json({ error: "Invalid order id or status" }, { status: 400 });
    }

    const supabase = getSupabase();
    if (!supabase) {
      return NextResponse.json({ error: "Database not configured" }, { status: 500 });
    }

    const { error } = await supabase
      .from("ebook_orders")
      .update({ status })
      .eq("id", id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
