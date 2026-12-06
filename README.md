# Dashboard Sales Toko 273 (Matahari SKA Pekanbaru)

Dashboard penjualan berbasis web yang bisa dibuka seluruh tim (HP atau laptop) dengan **login**, dan **diupdate setiap hari** oleh admin lewat upload file Excel/CSV.

Isi dashboard (sama dengan dashboard November sebelumnya):

- Filter **Bulan**, kalender **Fiscal / Gregorian**, periode **Harian / Mingguan / MTD**
- Kartu KPI: Sales, Pencapaian target, Qty, AUR (dengan pembanding LY)
- Grafik sales harian vs LY vs target harian
- Tabel **Per minggu**, **By World** (seperti sheet BY DIV), **By Brand** (seperti sheet BY BRANDS), **Rincian** per Divisi / DP-CV / World / Lantai / SPV / Brand

## Cara kerjanya

```
 Tim (HP/laptop)  ──login──►  Web di GitHub Pages (gratis)  ──►  Database Supabase (gratis)
 Admin/EDP        ──upload Excel harian──────────────────────►  (data + login + hak akses)
```

| Bagian | Fungsi |
|---|---|
| **GitHub Pages** | Tempat web (HTML/CSS/JS). Tidak menyimpan data penjualan. |
| **Supabase** | Database + sistem login. Hanya user yang login bisa melihat data; hanya **admin** yang bisa mengubah data. |

Peran user:

- **admin** → bisa lihat dashboard + menu **Upload data**
- **viewer** → hanya bisa lihat dashboard (default untuk user baru)

## Isi folder

```
index.html            halaman login
dashboard.html        dashboard
upload.html           halaman upload data (khusus admin)
css/style.css         tampilan
js/config.js          ⚠️ WAJIB DIISI: alamat & key Supabase
js/supabase.js        koneksi & login
js/dashboard.js       menampilkan dashboard
js/hitung.js          rumus (growth, ach%, AUR, by world, by brand, dll)
js/upload.js          halaman upload
js/impor.js           membaca & memeriksa file Excel/CSV
supabase/schema.sql   struktur database + keamanan (jalankan sekali)
template/             template Excel/CSV untuk input data
PANDUAN-INPUT-DATA.md panduan lengkap cara memasukkan data harian
```

---

## SETUP (sekali saja, ± 30 menit)

### Langkah 1 — Buat database di Supabase

1. Buka **https://supabase.com** → **Start your project** → daftar (paling mudah pakai akun GitHub).
2. Klik **New project**:
   - Name: `dashboard-sales-273`
   - Database Password: buat password kuat, simpan baik-baik
   - Region: **Southeast Asia (Singapore)** (paling dekat ke Pekanbaru)
   - Klik **Create new project**, tunggu ± 2 menit.

### Langkah 2 — Jalankan skema database

1. Di menu kiri Supabase klik **SQL Editor** → **New query**.
2. Buka file `supabase/schema.sql`, salin **seluruh** isinya, tempel, lalu klik **Run**.
3. Harus muncul `Success. No rows returned`. (Aman dijalankan ulang.)

### Langkah 3 — Matikan pendaftaran bebas & buat akun admin

1. Menu **Authentication** → **Sign In / Providers** (di versi lama: *Providers / Settings*) → matikan **Allow new users to sign up** → **Save**. Dengan begini hanya admin yang bisa membuat akun.
2. Menu **Authentication** → **Users** → **Add user** → **Create new user**:
   - Email: `prayoga@toko273.local` (boleh email asli juga)
   - Password: password Anda
   - Centang **Auto Confirm User** → **Create user**
3. Jadikan akun ini admin: **SQL Editor** → New query → jalankan:
   ```sql
   update public.profiles set role = 'admin', nama = 'Prayoga'
   where id = (select id from auth.users where email = 'prayoga@toko273.local');
   ```

> **Kenapa `@toko273.local`?** Supaya tim cukup mengetik username (`prayoga`, `rian`, …) di halaman login, tanpa perlu email asli. Web otomatis menambahkan `@toko273.local`. Domain ini bisa diganti di `js/config.js` (`LOGIN_DOMAIN`).

### Langkah 4 — Isi `js/config.js`

1. Supabase → **Project Settings** (ikon gerigi) → **API Keys** / **Data API**.
2. Salin **Project URL** → tempel ke `SUPABASE_URL`.
3. Salin key **anon public** (atau **publishable key**, diawali `sb_publishable_`) → tempel ke `SUPABASE_ANON_KEY`.

```js
export const SUPABASE_URL = 'https://abcdefghijkl.supabase.co';
export const SUPABASE_ANON_KEY = 'eyJhbGciOi...';   // atau 'sb_publishable_...'
```

> ⚠️ **JANGAN** pernah memakai key **service_role / secret**. Key anon/publishable memang aman terlihat publik karena data dilindungi login + Row Level Security.

### Langkah 5 — Upload ke GitHub & aktifkan GitHub Pages

**Cara A — lewat browser (tanpa install apa pun):**

1. Login **github.com** → tombol **+** kanan atas → **New repository**.
2. Repository name: `dashboard-sales-273` → pilih **Public** → **Create repository**.
3. Klik **uploading an existing file** → tarik **semua isi** folder `dashboard-sales-273` (file `index.html` harus ada di paling atas, bukan di dalam subfolder) → **Commit changes**.
4. Masuk **Settings** → **Pages** → *Build and deployment* → Source: **Deploy from a branch** → Branch: **main**, folder **/ (root)** → **Save**.
5. Tunggu 1–2 menit. Alamat web Anda:
   **`https://USERNAME-GITHUB.github.io/dashboard-sales-273/`**

**Cara B — lewat Git (terminal):**

```bash
cd dashboard-sales-273
git init
git add .
git commit -m "Dashboard sales toko 273"
git branch -M main
git remote add origin https://github.com/USERNAME-GITHUB/dashboard-sales-273.git
git push -u origin main
```
Lalu lakukan poin 4 di Cara A.

> Repo **Public** hanya berisi kode, **bukan data penjualan** (data ada di Supabase dan hanya bisa dibaca setelah login). Jangan pernah commit file Excel/CSV berisi data asli ke repo — `.gitignore` sudah mencegah folder `data*/`.

### Langkah 6 — Daftarkan alamat web di Supabase

Supabase → **Authentication** → **URL Configuration** → **Site URL** = alamat GitHub Pages Anda → **Save**.

### Langkah 7 — Isi data pertama

Login ke web sebagai admin → **Upload data**, lalu upload berurutan (detail di [PANDUAN-INPUT-DATA.md](PANDUAN-INPUT-DATA.md)):

1. Master brand
2. Target bulanan
3. % plan harian
4. Sales harian

### Langkah 8 — Buat akun untuk tim

Untuk setiap anggota tim: **Authentication → Users → Add user → Create new user**
email `namaorang@toko273.local`, password awal, centang **Auto Confirm User**.
Beri tahu mereka username (`namaorang`) dan password awal; mereka bisa ganti sendiri lewat tombol **Ganti password**.

Ingin menjadikan orang lain admin (bisa upload)?
```sql
update public.profiles set role = 'admin' where id = (select id from auth.users where email = 'rian@toko273.local');
```
Menghapus akses seseorang: **Authentication → Users → … → Delete user**.

---

## Update harian

Lihat **[PANDUAN-INPUT-DATA.md](PANDUAN-INPUT-DATA.md)**. Singkatnya: siapkan file sales hari itu sesuai template → login → **Upload data** → pilih *Sales harian* → pilih file → periksa → **Simpan**. Tim cukup refresh dashboard.

## Mengubah kode

Edit file di GitHub (ikon pensil) atau di komputer lalu `git push`. GitHub Pages ter-update otomatis dalam 1–2 menit. Kalau tampilan belum berubah, tekan **Ctrl+Shift+R** (atau hapus cache browser HP).

## Catatan penting

- **Supabase gratis** akan "tidur" (pause) kalau tidak dipakai 7 hari berturut-turut. Karena diupload setiap hari, ini tidak masalah. Kalau sempat ter-pause, buka dashboard Supabase dan klik **Restore**.
- Kapasitas database gratis 500 MB — cukup untuk bertahun-tahun data harian per brand (± 7.000 baris/bulan).
- Data lama bisa dilihat dengan memilih **Bulan** di dashboard.
