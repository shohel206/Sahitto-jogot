
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();

    const authorName = String(body?.author_name || "").trim();
    const rawDiscount = Number(body?.discount_percent ?? 0);

    if (!id) {
      return NextResponse.json({ error: "ইবুক ID প্রয়োজন।" }, { status: 400 });
    }

    if (!Number.isFinite(rawDiscount) || rawDiscount < 0 || rawDiscount > 90) {
      return NextResponse.json(
        { error: "ডিসকাউন্ট ০% থেকে ৯০%-এর মধ্যে হতে হবে।" },
        { status: 400 }
      );
    }

    const discountPercent = Math.round(rawDiscount);
    const supabase = getSupabase();
    if (!supabase) {
      return NextResponse.json({ error: "Database not configured" }, { status: 500 });
    }

    const { data: ebook, error: fetchErr } = await supabase
      .from("ebooks")
      .select("id, author_name, is_paid, price, original_price")
      .eq("id", id)
      .maybeSingle();

    if (fetchErr) {
      return NextResponse.json({ error: fetchErr.message }, { status: 500 });
    }
    if (!ebook) {
      return NextResponse.json({ error: "ইবুক পাওয়া যায়নি।" }, { status: 404 });
    }
    if (!ebook.is_paid) {
      return NextResponse.json(
        { error: "ফ্রি ইবুকে ডিসকাউন্ট দেওয়া যায় না।" },
        { status: 400 }
      );
    }

    if (
      authorName &&
      String(ebook.author_name || "").trim() !== authorName
    ) {
      return NextResponse.json(
        { error: "শুধুমাত্র এই বইয়ের লেখক ডিসকাউন্ট পরিবর্তন করতে পারবেন।" },
        { status: 403 }
      );
    }

    const baseOriginalPrice =
      ebook.original_price != null && Number(ebook.original_price) > 0
        ? Number(ebook.original_price)
        : Number(ebook.price || 0);

    if (!(baseOriginalPrice > 0)) {
      return NextResponse.json({ error: "বইয়ের মূল দাম পাওয়া যায়নি।" }, { status: 400 });
    }

    const newPrice =
      discountPercent > 0
        ? Math.max(1, Math.round(baseOriginalPrice * (1 - discountPercent / 100)))
        : baseOriginalPrice;

    const { data: updated, error: updateErr } = await supabase
      .from("ebooks")
      .update({
        original_price: baseOriginalPrice,
        discount_percent: discountPercent,
        price: newPrice,
      })
      .eq("id", id)
      .select("id, title, price, original_price, discount_percent")
      .single();

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, ebook: updated });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
