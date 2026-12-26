import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const revalidate = 0;

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !serviceKey) {
    return NextResponse.json({ error: "Sunucu veritabanı ayarları eksik." }, { status: 500 });
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase
    .from("ders_notlari")
    .select("id, ders, konu, baslik, ozet, ana_noktalar, terimler, yapilacaklar, sorular, olusturulma_tarihi")
    .order("olusturulma_tarihi", { ascending: false });

  if (error) {
    return NextResponse.json({ error: "Notlar yüklenemedi." }, { status: 500 });
  }

  return NextResponse.json({ notes: data ?? [] });
}
