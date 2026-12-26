import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  clearSessionCookieOptions,
  createSessionToken,
  getCookie,
  readSessionToken,
  SESSION_COOKIE,
  sessionCookieOptions,
} from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const student = readSessionToken(getCookie(request, SESSION_COOKIE));
    if (!student) {
      const response = NextResponse.json({ error: "Oturum bulunamadı." }, { status: 401 });
      response.headers.set("Cache-Control", "no-store");
      return response;
    }

    const response = NextResponse.json({ student });
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return NextResponse.json({ error: "Oturum ayarları eksik." }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const sinif = typeof body?.sinif === "string" ? body.sinif.trim() : "";
    const ogrenciKodu = typeof body?.ogrenciKodu === "string" ? body.ogrenciKodu.trim() : "";

    if (!sinif || !ogrenciKodu || sinif.length > 30 || ogrenciKodu.length > 128) {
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
      .eq("sinif", sinif)
      .eq("ogrenci_kodu", ogrenciKodu)
      .maybeSingle();

    if (error) {
      return NextResponse.json({ error: "Öğrenci kaydı kontrol edilemedi." }, { status: 500 });
    }
    if (!data) {
      return NextResponse.json({ error: "Sınıf veya öğrenci kodu hatalı." }, { status: 401 });
    }

    const student = { id: data.id, sinif: data.sinif, ad_soyad: data.ad_soyad };
    const token = createSessionToken(student);
    const response = NextResponse.json({ student });
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch (error) {
    const message = error instanceof Error && error.message.includes("AUTH_SESSION_SECRET")
      ? "Sunucu oturum anahtarı ayarlanmamış."
      : "Geçersiz istek.";
    return NextResponse.json({ error: message }, { status: message.startsWith("Sunucu") ? 500 : 400 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", clearSessionCookieOptions());
  response.headers.set("Cache-Control", "no-store");
  return response;
}
