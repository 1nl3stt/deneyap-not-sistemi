# NotKanadı

NotKanadı, ders notlarını otomatik olarak düzenleyen; özet, önemli noktalar, terimler, çalışma listesi ve test sorularıyla öğrenciye sunan bir not sistemidir.

## Özellikler

- Sınıf ve öğrenci koduyla giriş
- Ders menüsü ve konu filtreleri
- Not kartları ve ayrıntılı not görünümü
- Önemli noktalar, terimler ve çalışma listesi
- Açılır/kapanır çözümlü çoktan seçmeli sorular
- Bilgisayardan gelen ham JSON'u HMAC-SHA256 ile doğrulayan alım API'si
- Groq veya OpenRouter ile notları yapılandırma
- Supabase üzerinde kalıcı not ve öğrenci kayıtları

## Teknoloji

- Next.js 15 App Router, TypeScript
- Tailwind CSS 4
- Supabase
- Groq / OpenRouter

## Kurulum

```bash
npm install
```

Windows CMD'de `.env.example` dosyasını `.env.local` adıyla kopyala ve gerekli değerleri doldur. Ardından:

```bash
npm run dev
```

## Supabase kurulumu

1. Supabase projesi oluştur.
2. SQL Editor bölümünde `supabase/schema.sql` dosyasını çalıştır.
3. `ogrenciler` tablosuna öğrenci kayıtlarını ekle:

```sql
insert into public.ogrenciler (sinif, ogrenci_kodu, ad_soyad)
values ('9-A', 'OGRENCI-KODU', 'Ad Soyad');
```

## Ortam değişkenleri

Vercel Project Settings → Environment Variables bölümüne ekle:

- `NEXT_PUBLIC_SUPABASE_URL`: Supabase Project URL
- `SUPABASE_SERVICE_ROLE_KEY`: Supabase service-role key (**gizli tut; istemciye gönderilmez**)
- `AUTH_SESSION_SECRET`: Öğrenci oturumlarını imzalamak için en az 32 baytlık rastgele gizli anahtar
- `SYNC_SECRET_KEY`: Bilgisayar scripti ve Vercel arasında ortak, uzun ve rastgele gizli anahtar
- `GROQ_API_KEY`: Groq anahtarı (tercih edilen sağlayıcı)
- `OPENROUTER_API_KEY`: Groq kullanılmıyorsa OpenRouter anahtarı

Gerçek anahtarları GitHub'a yükleme. `.env.local` Git tarafından yok sayılır.

## Bilgisayar scriptinden veri gönderme

İstek gövdesi ham JSON metni olmalıdır. İmza, aynı ham metin ve `SYNC_SECRET_KEY` kullanılarak HMAC-SHA256 hex biçiminde hesaplanır.

```python
import hashlib
import hmac
import json
import os
import requests

url = "https://SENIN-VERCEL-DOMAININ/api/json-receiver"
secret = os.environ["SYNC_SECRET_KEY"]

payload = json.dumps(
    {"baslik": "Örnek ders", "metin": "Buraya ders içeriği gelir."},
    ensure_ascii=False,
    separators=(",", ":"),
)
signature = hmac.new(secret.encode(), payload.encode(), hashlib.sha256).hexdigest()

response = requests.post(
    url,
    data=payload.encode("utf-8"),
    headers={
        "Content-Type": "application/json",
        "Authorization": f"Bearer {secret}",
        "X-Sync-Signature": signature,
    },
    timeout=90,
)
response.raise_for_status()
print(response.json())
```

Başarılı istek `201` döndürür ve oluşturulan notun kimliğini verir. İstek doğrulanmazsa `401` döner.

## API uçları

- `POST /api/login`: sınıf ve öğrenci kodunu doğrular, HttpOnly oturum çerezi oluşturur.
- `GET /api/login`: geçerli oturumu kontrol eder; `DELETE /api/login` oturumu kapatır.
- `GET /api/notes`: yalnızca geçerli oturumu olan öğrencilere not listesini döndürür.
- `POST /api/json-receiver`: imzalı ham JSON'u alır, AI ile işler ve Supabase'e kaydeder.

## Derleme

```bash
npm run lint
npm run build
```

Bu depoda gerçek API anahtarı veya öğrenci verisi bulunmaz.
