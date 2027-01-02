
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

function getSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

export async function GET(req: Request) {
  const supabase = getSupabase();
  if (!supabase) {
    return NextResponse.json({ error: "Database not configured" }, { status: 500 });
  }

  const { searchParams } = new URL(req.url);
  const userId = (searchParams.get("user_id") || "").trim();
  const email = (searchParams.get("email") || "").trim();
  const rawPhone = (searchParams.get("phone") || "").trim();
  const normalizedPhone = rawPhone.replace(/\D/g, "");

  if (!userId && !email && !normalizedPhone) {
    return NextResponse.json({ books: [] });
  }

  let ordersQuery = supabase
    .from("ebook_orders")
    .select("id, ebook_id, amount, status, created_at, buyer_contact, sender_number, user_id")
    .order("created_at", { ascending: false });

  const filters: string[] = [];
  if (userId) filters.push(`user_id.eq.${userId}`);
  if (email) filters.push(`buyer_contact.ilike.%${email}%`);
  if (normalizedPhone) {
    filters.push(`buyer_contact.ilike.%${normalizedPhone}%`);
    filters.push(`sender_number.ilike.%${normalizedPhone}%`);
  }

  if (filters.length > 0) {
    ordersQuery = ordersQuery.or(filters.join(","));
  }

  const { data: orders, error: ordersErr } = await ordersQuery;
  if (ordersErr) {
    return NextResponse.json({ error: ordersErr.message }, { status: 500 });
  }

  if (!orders || orders.length === 0) {
    return NextResponse.json({ books: [] });
  }

  const ebookIds = Array.from(new Set(orders.map((o) => o.ebook_id).filter(Boolean)));
  const { data: ebooks, error: ebooksErr } = await supabase
    .from("ebooks")
    .select("id, title, author_name, category, cover_url, is_paid, price, content")
    .in("id", ebookIds);

  if (ebooksErr) {
    return NextResponse.json({ error: ebooksErr.message }, { status: 500 });
  }

  const ebookMap = new Map((ebooks || []).map((b) => [b.id, b]));
  const seen = new Set<string>();
  const books = [];

  for (const order of orders) {
    const ebook = ebookMap.get(order.ebook_id);
    if (!ebook || seen.has(ebook.id)) continue;
    seen.add(ebook.id);

    const isApproved = order.status === "approved";
    books.push({
      id: ebook.id,
      order_id: order.id,
      title: ebook.title,
      author_name: ebook.author_name,
      category: ebook.category,
      cover_url: ebook.cover_url,
      is_paid: ebook.is_paid,
      price: ebook.price,
      order_status: order.status,
      purchased_at: order.created_at,
      content: isApproved ? ebook.content : undefined,
    });
  }

  return NextResponse.json({ books });
}
