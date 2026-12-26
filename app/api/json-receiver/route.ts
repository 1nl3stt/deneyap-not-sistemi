import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import crypto from "node:crypto";

export const runtime = "nodejs";

type StructuredNote = {
  ders: string;
  konu: string;
  baslik: string;
  ozet: string;
  ana_noktalar: unknown[];
  terimler: { terim: string; aciklama: string }[];
  yapilacaklar: string[];
  sorular: { soru: string; secenekler: string[]; dogru_cevap: string; cozum: string }[];
};

function verifySignature(payload: string, signature: string | null, secret: string): boolean {
  if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = crypto.createHmac("sha256", secret).update(payload, "utf8").digest();
  const received = Buffer.from(signature, "hex");
  return received.length === expected.length && crypto.timingSafeEqual(expected, received);
}

function extractJson(content: string): StructuredNote {
  const cleaned = content.trim().replace(/^\uFEFF/, "").replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const parsed = JSON.parse(cleaned) as Partial<StructuredNote>;

  const list = <T,>(value: unknown): T[] => Array.isArray(value) ? value as T[] : [];
  const questions = list<StructuredNote["sorular"][number]>(parsed.sorular)
    .filter((q) => q && typeof q.soru === "string" && Array.isArray(q.secenekler));

  if (questions.length < 4) {
    throw new Error("Yapay zekâ en az 4 soru oluşturamadı. Aynı notu tekrar gönderin.");
  }

  return {
    ders: String(parsed.ders || "Genel"),
    konu: String(parsed.konu || "Genel"),
    baslik: String(parsed.baslik || "Ders Notu"),
    ozet: String(parsed.ozet || ""),
    ana_noktalar: list(parsed.ana_noktalar),
    terimler: list(parsed.terimler),
    yapilacaklar: list(parsed.yapilacaklar),
    sorular: questions.slice(0, 20).map((q) => ({
      soru: String(q.soru),
      secenekler: q.secenekler.map(String),
      dogru_cevap: String(q.dogru_cevap || ""),
      cozum: String(q.cozum || ""),
    })),
  };
}

async function callAi(rawData: unknown): Promise<StructuredNote> {
  const prompt = `Aşağıdaki ham ders verisini Türkçe olarak düzenli bir ders notuna dönüştür.
Ders, konu, başlık ve anlaşılır bir özet belirle. Ana noktaları, terimleri ve çalışma görevlerini çıkar.
En az 4, en fazla 8 adet çoktan seçmeli soru hazırla. Her soruda 4 seçenek, doğru cevap ve açıklamalı çözüm olsun.
Kaynakta olmayan özel bilgileri uydurma. Belirsiz kısımları genel ifadelerle ele al.
Yalnızca geçerli JSON döndür; Markdown kullanma.
Şema:
{
  "ders": "string",
  "konu": "string",
  "baslik": "string",
  "ozet": "string",
  "ana_noktalar": ["string"],
  "terimler": [{"terim": "string", "aciklama": "string"}],
  "yapilacaklar": ["string"],
  "sorular": [{"soru": "string", "secenekler": ["A) ...", "B) ...", "C) ...", "D) ..."], "dogru_cevap": "string", "cozum": "string"}]
}
Ham veri:
${JSON.stringify(rawData)}`;

  const provider = process.env.GROQ_API_KEY ? "groq" : process.env.OPENROUTER_API_KEY ? "openrouter" : null;
  if (!provider) throw new Error("GROQ_API_KEY veya OPENROUTER_API_KEY tanımlı değil.");

  const isGroq = provider === "groq";
  const endpoint = isGroq
    ? "https://api.groq.com/openai/v1/chat/completions"
    : "https://openrouter.ai/api/v1/chat/completions";
  const apiKey = isGroq ? process.env.GROQ_API_KEY! : process.env.OPENROUTER_API_KEY!;
  const model = isGroq ? "llama-3.3-70b-versatile" : "meta-llama/llama-3.3-70b-instruct";

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: "Yalnızca geçerli JSON nesnesi döndür. Türkçe yaz." },
        { role: "user", content: prompt },
      ],
      response_format: { type: "json_object" },
      temperature: 0.25,
    }),
    signal: AbortSignal.timeout(60_000),
  });

  if (!response.ok) {
    const detail = await response.text();
    throw new Error(`${provider} API hatası (${response.status}): ${detail.slice(0, 500)}`);
  }

  const result = await response.json();
  const content = result?.choices?.[0]?.message?.content;
  if (typeof content !== "string" || !content.trim()) throw new Error("Yapay zekâ boş yanıt verdi.");
  return extractJson(content);
}

export async function POST(request: Request) {
  try {
    const secret = process.env.SYNC_SECRET_KEY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!secret || !supabaseUrl || !serviceKey) {
      return NextResponse.json({ error: "Sunucu ortam değişkenleri eksik." }, { status: 500 });
    }

    const authorization = request.headers.get("authorization");
    const signature = request.headers.get("x-sync-signature");
    const rawBody = await request.text();

    if (Buffer.byteLength(rawBody, "utf8") > 1_000_000) {
      return NextResponse.json({ error: "İstek gövdesi 1 MB sınırını aşıyor." }, { status: 413 });
    }

    if (authorization !== `Bearer ${secret}` || !verifySignature(rawBody, signature, secret)) {
      return NextResponse.json({ error: "Yetkisiz erişim." }, { status: 401 });
    }

    let incomingData: unknown;
    try {
      incomingData = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: "Geçerli JSON gönderilmedi." }, { status: 400 });
    }

    const structured = await callAi(incomingData);
    const supabase = createClient(supabaseUrl, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data, error } = await supabase
      .from("ders_notlari")
      .insert({
        ders: structured.ders,
        konu: structured.konu,
        baslik: structured.baslik,
        ozet: structured.ozet,
        ana_noktalar: structured.ana_noktalar,
        terimler: structured.terimler,
        yapilacaklar: structured.yapilacaklar,
        sorular: structured.sorular,
      })
      .select("id, ders, konu, baslik")
      .single();

    if (error) throw new Error(`Supabase kayıt hatası: ${error.message}`);

    return NextResponse.json({ ok: true, note: data }, { status: 201 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Bilinmeyen sunucu hatası.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
