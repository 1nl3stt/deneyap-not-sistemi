import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const ADMIN_EMAIL = "blabla38489@gmail.com";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const fullName =
      typeof body?.fullName === "string"
        ? body.fullName.trim().replace(/\s+/g, " ")
        : "";
    const studentCode =
      typeof body?.studentCode === "string" ? body.studentCode.trim() : "";

    if (
      fullName.length < 3 ||
      fullName.length > 100 ||
      !/^[\p{L}][\p{L} .'-]+$/u.test(fullName)
    ) {
      return NextResponse.json(
        { error: "Lütfen geçerli bir ad soyad gir." },
        { status: 400 }
      );
    }

    if (!studentCode || studentCode.length > 128) {
      return NextResponse.json(
        { error: "Geçerli bir öğrenci kodu gir." },
        { status: 400 }
      );
    }

    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!url || !serviceKey) {
      return NextResponse.json(
        { error: "Sunucu şu anda başvuru alamıyor." },
        { status: 500 }
      );
    }

    const supabase = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { error: insertError } = await supabase
      .from("account_requests")
      .insert({ full_name: fullName, student_code: studentCode });

    if (insertError) {
      console.error("Account request insert failed:", insertError.message);
      return NextResponse.json(
        { error: "Başvuru kaydedilemedi. Lütfen tekrar dene." },
        { status: 500 }
      );
    }

    let emailSent = false;
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.RESEND_FROM_EMAIL;

    if (apiKey && from) {
      try {
        const mail = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: "Bearer " + apiKey,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from,
            to: [ADMIN_EMAIL],
            subject: "NotKanadı - Yeni hesap talebi",
            text: [
              "Yeni hesap talebi",
              "",
              "Ad soyad: " + fullName,
              "Öğrenci kodu: " + studentCode,
              "Tarih: " +
                new Date().toLocaleString("tr-TR", {
                  timeZone: "Europe/Istanbul",
                }),
              "",
              "Bu hesap otomatik oluşturulmadı. Öğrenciyi manuel ekle.",
            ].join(String.fromCharCode(10)),
          }),
        });

        emailSent = mail.ok;
        if (!mail.ok) {
          console.error("Resend email failed:", await mail.text());
        }
      } catch (mailError) {
        console.error("Resend email error:", mailError);
      }
    }

    return NextResponse.json({ ok: true, emailSent });
  } catch {
    return NextResponse.json(
      { error: "Geçersiz istek." },
      { status: 400 }
    );
  }
}
