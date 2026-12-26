import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const { sinif, ogrenciKodu } = await request.json();

    if (typeof sinif !== "string" || typeof ogrenciKodu !== "string" ||
        !sinif.trim() || !ogrenciKodu.trim()) {
      return NextResponse.json({ error: "Sınıf ve öğrenci kodu gerekli." }, { status: 400 });
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceKey) {
      return NextResponse.json({ error: "Sunucu veritabanı ayarları eksik." }, { status: 500 });
    }

    const supabase = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await supabase
      .from("ogrenciler")
      .select("id, sinif, ogrenci_kodu, ad_soyad")
      .eq("sinif", sinif.trim())
      .eq("ogrenci_kodu", ogrenciKodu.trim())
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: "Öğrenci kaydı kontrol edilemedi." }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Sınıf veya öğrenci kodu hatalı." }, { status: 401 });
    }

    return NextResponse.json({ student: data });
  } catch {
    return NextResponse.json({ error: "Geçersiz istek." }, { status: 400 });
  }
}
