-- NotKanadı veritabanı şeması
-- Supabase SQL Editor içinde bir kez çalıştırın.

create extension if not exists pgcrypto;

create table if not exists public.ogrenciler (
  id uuid primary key default gen_random_uuid(),
  sinif text not null,
  ogrenci_kodu text unique not null,
  ad_soyad text not null,
  olusturulma_tarihi timestamptz not null default now()
);

create table if not exists public.ders_notlari (
  id uuid primary key default gen_random_uuid(),
  ders text not null,
  konu text not null,
  baslik text not null,
  ozet text not null default '',
  ana_noktalar jsonb not null default '[]'::jsonb,
  terimler jsonb not null default '[]'::jsonb,
  yapilacaklar jsonb not null default '[]'::jsonb,
  sorular jsonb not null default '[]'::jsonb,
  olusturulma_tarihi timestamptz not null default now()
);

create index if not exists ders_notlari_ders_idx on public.ders_notlari (ders);
create index if not exists ders_notlari_konu_idx on public.ders_notlari (konu);
create index if not exists ders_notlari_created_idx on public.ders_notlari (olusturulma_tarihi desc);

-- Tablolara tarayıcıdan doğrudan erişimi kapat.
-- Sunucu tarafındaki API, service-role anahtarıyla erişir.
alter table public.ogrenciler enable row level security;
alter table public.ders_notlari enable row level security;

revoke all on public.ogrenciler from anon, authenticated;
revoke all on public.ders_notlari from anon, authenticated;

-- Örnek öğrenci eklemek için aşağıdaki sorguyu kendi bilgilerinle düzenleyip çalıştır:
-- insert into public.ogrenciler (sinif, ogrenci_kodu, ad_soyad)
-- values ('9-A', 'OGRENCI-KODU', 'Ad Soyad');
