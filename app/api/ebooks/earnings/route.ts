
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
  const authorName = (searchParams.get("author_name") || "").trim();

  let ebooksQuery = supabase
    .from("ebooks")
    .select("id, title, author_name, price, is_paid, created_at");

  if (authorName) {
    ebooksQuery = ebooksQuery.eq("author_name", authorName);
  }

  const { data: ebooks, error: ebooksErr } = await ebooksQuery;
  if (ebooksErr) {
    return NextResponse.json({ error: ebooksErr.message }, { status: 500 });
  }

  const bookIds = (ebooks || []).map((b) => b.id);
  const bookMap = new Map((ebooks || []).map((b) => [b.id, b]));

  let orders: Array<{
    id: string;
    ebook_id: string;
    buyer_name: string;
    amount: number;
    payment_method: string;
    status: string;
    created_at: string;
  }> = [];

  if (bookIds.length > 0) {
    const { data: orderRows, error: ordersErr } = await supabase
      .from("ebook_orders")
      .select("id, ebook_id, buyer_name, amount, payment_method, status, created_at")
      .in("ebook_id", bookIds)
      .order("created_at", { ascending: false });

    if (ordersErr) {
      return NextResponse.json({ error: ordersErr.message }, { status: 500 });
    }
    orders = orderRows || [];
  }

  let withdrawalsQuery = supabase
    .from("author_withdrawals")
    .select("id, author_name, payment_method, payout_number, amount, status, created_at")
    .order("created_at", { ascending: false });

  if (authorName) {
    withdrawalsQuery = withdrawalsQuery.eq("author_name", authorName);
  }

  const { data: withdrawals, error: wdErr } = await withdrawalsQuery;
  if (wdErr) {
    return NextResponse.json({ error: wdErr.message }, { status: 500 });
  }

  const approvedSales = orders
    .filter((o) => o.status === "approved")
    .reduce((sum, o) => sum + Number(o.amount || 0), 0);

  const pendingSales = orders
    .filter((o) => o.status === "pending")
    .reduce((sum, o) => sum + Number(o.amount || 0), 0);

  const withdrawnOrLocked = (withdrawals || [])
    .filter((w) => w.status === "paid" || w.status === "pending")
    .reduce((sum, w) => sum + Number(w.amount || 0), 0);

  const availableBalance = Math.max(0, approvedSales - withdrawnOrLocked);

  const salesHistory = orders.map((o) => ({
    ...o,
    ebook_title: bookMap.get(o.ebook_id)?.title || "ইবুক",
    author_name: bookMap.get(o.ebook_id)?.author_name || "",
  }));

  return NextResponse.json({
    summary: {
      totalBooks: (ebooks || []).length,
      totalSalesCount: orders.filter((o) => o.status === "approved").length,
      approvedSales,
      pendingSales,
      withdrawnOrLocked,
      availableBalance,
    },
    salesHistory,
    withdrawals: withdrawals || [],
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const author_name = String(body?.author_name || "").trim();
    const payment_method = body?.payment_method === "nagad" ? "nagad" : "bkash";
    const payout_number = String(body?.payout_number || "").trim();
    const amount = Number(body?.amount || 0);

    if (!author_name || !payout_number || !(amount > 0)) {
      return NextResponse.json(
        { error: "লেখকের নাম, বিকাশ/নগদ নম্বর এবং সঠিক পরিমাণ দিন।" },
        { status: 400 }
      );
    }

    if (amount < 500 || amount > 20000) {
      return NextResponse.json(
        { error: "উইথড্র পরিমাণ সর্বনিম্ন ৳৫০০ এবং সর্বোচ্চ ৳২০,০০০ হতে হবে।" },
        { status: 400 }
      );
    }

    const supabase = getSupabase();
    if (!supabase) {
      return NextResponse.json({ error: "Database not configured" }, { status: 500 });
    }

    const { data, error } = await supabase
      .from("author_withdrawals")
      .insert({
        author_name,
        payment_method,
        payout_number,
        amount,
        status: "pending",
      })
      .select("id, status, amount")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, withdrawal: data });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
