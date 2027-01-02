
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

// সব ইবুক লিস্ট দেখা (পেইড ইবুকের মূল content এখানে লুকানো থাকে)
export async function GET() {
  const supabase = getSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "Database not configured" }, { status: 500 });
  }

  const { data, error } = await supabase
    .from("ebooks")
    .select("id, author_name, title, description, category, cover_url, is_paid, price, is_published, created_at")
    .eq("is_published", true)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ebooks: data || [] });
}

// নতুন ইবুক প্রকাশ (ফ্রি বা পেইড)
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const title = String(body?.title || "").trim();
    const author_name = String(body?.author_name || "অজানা লেখক").trim();
    const description = String(body?.description || "").trim();
    const category = String(body?.category || "অন্যান্য").trim();
    const cover_url = String(body?.cover_url || "").trim() || null;
    const is_paid = Boolean(body?.is_paid);
    const price = is_paid ? Math.max(0, Number(body?.price || 0)) : 0;
    const content = String(body?.content || "").trim();
    const author_id = body?.author_id || null;

    if (!title || !content) {
      return NextResponse.json(
        { error: "ইবুকের নাম এবং মূল লেখা আবশ্যক।" },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    if (!supabase) {
      return NextResponse.json({ error: "Database not configured" }, { status: 500 });
    }

    const { data, error } = await supabase
      .from("ebooks")
      .insert({
        author_id,
        author_name,
        title,
        description: description || null,
        category,
        cover_url,
        is_paid,
        price,
        content,
        is_published: true,
      })
      .select("id, title, is_paid, price")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, ebook: data });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
