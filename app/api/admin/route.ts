import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import {
  adminCookieName,
  adminCookieOptions,
  clearAdminCookieOptions,
  createAdminToken,
  isAdminTokenValid,
} from "@/lib/admin-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getCookie(request: Request, name: string) {
  const header = request.headers.get("cookie") || "";
  const item = header.split(";").map((part) => part.trim()).find((part) => part.startsWith(name + "="));
  return item ? item.slice(name.length + 1) : undefined;
}

function authorized(request: Request) {
  return isAdminTokenValid(getCookie(request, adminCookieName()));
}

export async function POST(request: Request) {
  try {
    const configured = process.env.APPLICATIONS_ADMIN_PASSWORD;
    if (!configured) {
      return NextResponse.json({ error: "Yönetici şifresi sunucuda ayarlanmamış." }, { status: 503 });
    }

    const body = await request.json();
    const supplied = typeof body?.password === "string" ? body.password : "";
    const a = Buffer.from(supplied);
    const b = Buffer.from(configured);
    if (a.length !== b.length || !timingSafeEqual(a, b)) {
      return NextResponse.json({ error: "Şifre hatalı." }, { status: 401 });
    }

    const response = NextResponse.json({ ok: true });
    response.cookies.set(adminCookieName(), createAdminToken(), adminCookieOptions());
    response.headers.set("Cache-Control", "no-store");
    return response;
  } catch {
    return NextResponse.json({ error: "Giriş yapılamadı." }, { status: 400 });
  }
}

export async function GET(request: Request) {
  if (!authorized(request)) {
    return NextResponse.json({ error: "Yönetici girişi gerekli." }, { status: 401, headers: { "Cache-Control": "no-store" } });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ error: "Veritabanı ayarları eksik." }, { status: 500 });
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await supabase
    .from("account_requests")
    .select("id, full_name, student_code, created_at")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Admin applications query failed:", error.message);
    return NextResponse.json({ error: "Başvurular yüklenemedi." }, { status: 500 });
  }

  return NextResponse.json({ requests: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(adminCookieName(), "", clearAdminCookieOptions());
  response.headers.set("Cache-Control", "no-store");
  return response;
}
