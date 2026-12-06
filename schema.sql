-- =====================================================================
--  DASHBOARD SALES TOKO 273 — SKEMA DATABASE SUPABASE
--  Cara pakai: Supabase > SQL Editor > New query > tempel SELURUH isi
--  file ini > Run. Aman dijalankan ulang (idempotent).
-- =====================================================================

-- ---------- 1. PROFIL PENGGUNA (nama + role) ----------
create table if not exists public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  nama       text,
  role       text not null default 'viewer' check (role in ('admin', 'viewer')),
  created_at timestamptz not null default now()
);

-- Setiap user baru otomatis dibuatkan profil (role awal: viewer)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nama)
  values (new.id, coalesce(new.raw_user_meta_data->>'nama', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Profil untuk user yang sudah dibuat sebelum skrip ini dijalankan
insert into public.profiles (id, nama)
select id, split_part(email, '@', 1) from auth.users
on conflict (id) do nothing;

-- Fungsi bantu: apakah user yang login adalah admin?
create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

-- ---------- 2. MASTER BRAND (sekali isi, update kalau ada brand baru) ----------
create table if not exists public.brand_master (
  brand      text primary key,          -- contoh: 6255 SORELLA
  kategori   text not null,             -- DP / CV
  world      text not null,             -- contoh: Intimate
  divisi     text not null,             -- contoh: Divisi 1
  lantai     text,                      -- contoh: 1 St Floor
  spv        text,                      -- contoh: Sari
  updated_at timestamptz not null default now()
);

-- ---------- 3. SALES HARIAN (diupload SETIAP HARI) ----------
create table if not exists public.sales_harian (
  tanggal          date    not null,
  brand            text    not null references public.brand_master(brand) on update cascade,
  sales_ty         numeric not null default 0,   -- sales tahun ini
  qty_ty           numeric not null default 0,
  sales_ly_fiscal  numeric not null default 0,   -- sales LY, hari yang sama (fiscal)
  qty_ly_fiscal    numeric not null default 0,
  sales_ly_greg    numeric not null default 0,   -- sales LY, tanggal yang sama (gregorian)
  qty_ly_greg      numeric not null default 0,
  diinput_oleh     uuid default auth.uid(),
  updated_at       timestamptz not null default now(),
  primary key (tanggal, brand)
);
create index if not exists sales_harian_tanggal_idx on public.sales_harian (tanggal);

-- ---------- 4. TARGET BULANAN per Divisi / DP-CV / World ----------
create table if not exists public.target_bulanan (
  bulan     date    not null,           -- selalu tanggal 1, contoh 2026-11-01
  divisi    text    not null,
  kategori  text    not null,
  world     text    not null,
  target    numeric not null default 0,
  primary key (bulan, divisi, kategori, world)
);

-- ---------- 5. % PLAN HARIAN (pembagian target per tanggal) ----------
create table if not exists public.plan_harian (
  tanggal      date    primary key,
  persen_plan  numeric not null         -- desimal, contoh 0.0532 (= 5,32%)
);

-- ---------- 6. LOG UPLOAD (siapa upload apa, kapan) ----------
create table if not exists public.upload_log (
  id           bigserial primary key,
  jenis        text not null,
  nama_file    text,
  jumlah_baris int,
  periode      text,
  oleh         uuid default auth.uid(),
  oleh_nama    text,
  created_at   timestamptz not null default now()
);

-- ---------- 7. VIEW gabungan sales + master brand ----------
create or replace view public.v_sales with (security_invoker = true) as
select s.tanggal, s.brand, b.kategori, b.world, b.divisi, b.lantai, b.spv,
       s.sales_ty, s.qty_ty, s.sales_ly_fiscal, s.qty_ly_fiscal, s.sales_ly_greg, s.qty_ly_greg
from public.sales_harian s
join public.brand_master b on b.brand = s.brand;

-- Daftar bulan yang punya data + tanggal terakhir
create or replace function public.bulan_tersedia()
returns table (bulan date, tanggal_terakhir date, jumlah_hari bigint)
language sql stable security invoker set search_path = public as $$
  select date_trunc('month', tanggal)::date, max(tanggal), count(distinct tanggal)
  from public.sales_harian group by 1 order by 1 desc;
$$;

-- ---------- 8. KEAMANAN (Row Level Security) ----------
-- Semua yang LOGIN boleh MELIHAT. Hanya ADMIN boleh MENAMBAH/MENGUBAH/MENGHAPUS.
alter table public.profiles       enable row level security;
alter table public.brand_master   enable row level security;
alter table public.sales_harian   enable row level security;
alter table public.target_bulanan enable row level security;
alter table public.plan_harian    enable row level security;
alter table public.upload_log     enable row level security;

do $$
declare t text;
begin
  foreach t in array array['brand_master','sales_harian','target_bulanan','plan_harian','upload_log'] loop
    execute format('drop policy if exists "baca_%1$s" on public.%1$s', t);
    execute format('drop policy if exists "tulis_%1$s" on public.%1$s', t);
    execute format('create policy "baca_%1$s" on public.%1$s for select to authenticated using (true)', t);
    execute format('create policy "tulis_%1$s" on public.%1$s for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
  end loop;
end $$;

drop policy if exists "profil_baca" on public.profiles;
drop policy if exists "profil_admin" on public.profiles;
create policy "profil_baca"  on public.profiles for select to authenticated using (id = auth.uid() or public.is_admin());
create policy "profil_admin" on public.profiles for update to authenticated using (public.is_admin()) with check (public.is_admin());

-- Pengunjung yang belum login tidak boleh apa pun
revoke all on public.profiles, public.brand_master, public.sales_harian,
              public.target_bulanan, public.plan_harian, public.upload_log, public.v_sales from anon;

-- =====================================================================
--  SETELAH MEMBUAT USER PERTAMA (Anda sendiri), jadikan ADMIN:
--    update public.profiles set role = 'admin', nama = 'Prayoga'
--    where id = (select id from auth.users where email = 'prayoga@toko273.local');
-- =====================================================================
