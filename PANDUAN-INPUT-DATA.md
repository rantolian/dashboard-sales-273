# Panduan Input Data Dashboard Sales Toko 273

Panduan ini untuk **admin/EDP** yang mengupdate dashboard. Tim lain cukup login dan melihat.

## Ringkasan: apa diupload kapan?

| # | Jenis data | Kapan | Template |
|---|---|---|---|
| 1 | **Master brand** | Sekali di awal. Ulangi kalau ada brand baru, brand pindah world/lantai, atau ganti SPV | `template_1_master_brand.xlsx` |
| 2 | **Target bulanan** | Awal setiap bulan (dari sheet **BY DIV**) | `template_2_target_bulanan.xlsx` |
| 3 | **% plan harian** | Awal setiap bulan (dari sheet **Budget**) | `template_3_plan_harian.xlsx` |
| 4 | **Sales LY sebulan** | Awal setiap bulan: sales tahun lalu per brand untuk **semua tanggal** bulan itu | `template_5_sales_ly_sebulan.xlsx` |
| 5 | **Sales harian** | **SETIAP HARI**: hanya sales & qty **tahun ini** | `template_4_sales_harian.xlsx` |

Urutan pertama kali **harus** master brand dulu, karena sales hanya diterima untuk brand yang sudah ada di master brand.

**Data bulan lalu tidak pernah terhapus.** Setiap upload hanya mengganti data pada tanggal/bulan yang ada di file itu. Upload Desember tidak menyentuh November.

### Rutinitas bulan baru (contoh Desember 2026)

| Kapan | Jenis data | Bulan data | Isi file |
| --- | --- | --- | --- |
| 1 Des (sekali) | Target bulanan | Desember 2026 | target per Divisi/DP-CV/World |
| 1 Des (sekali) | % plan harian | Desember 2026 | % plan tanggal 1–31 |
| 1 Des (sekali) | Sales LY sebulan | Desember 2026 | sales LY tanggal 1–31 per brand |
| Setiap hari | Sales harian | Desember 2026 | sales & qty tahun ini, tanggal kemarin |

Sales harian hanya mengubah kolom `sales_ty` dan `qty_ty`. Angka LY yang sudah diupload di awal bulan tetap aman.

---

## Langkah upload (sama untuk semua jenis data)

1. Buka web dashboard → login dengan akun admin.
2. Klik tombol **Upload data** di kanan atas.
3. **Jenis data**: pilih jenis yang akan diupload.
4. **Bulan data**: pilih bulannya (dipakai kalau kolom tanggal hanya berisi angka 1–31, atau file target tidak punya kolom bulan).
5. Klik **Pilih file** (atau tarik file ke kotak putus-putus). Format: `.xlsx`, `.xls`, atau `.csv`.
   - Kalau file punya beberapa sheet, pilih sheet yang benar di pilihan **Sheet**.
6. Periksa bagian **"Periksa sebelum disimpan"**:
   - 🟩 hijau = siap disimpan
   - 🟨 kuning = peringatan (masih bisa disimpan, tapi baca dulu)
   - 🟥 merah = ada kesalahan, perbaiki file lalu pilih file lagi
   - Cocokkan **Total sales**, **Jumlah brand**, dan **Tanggal** dengan laporan asli.
7. Biarkan centang **"Hapus dulu data lama pada tanggal/bulan yang sama"** menyala.
8. Klik **Simpan ke database** → tunggu pesan **Berhasil disimpan**.
9. Minta tim **refresh** halaman dashboard.

---

## 1. Master brand

Satu baris per brand.

| Kolom | Wajib | Contoh | Keterangan |
|---|---|---|---|
| `brand` | ✅ | `6255 SORELLA` | Harus **persis sama** dengan nama brand di file sales harian (huruf, spasi, kode) |
| `kategori` | ✅ | `CV` | `DP` atau `CV` |
| `world` | ✅ | `Intimate` | Sama persis dengan nama world di target bulanan |
| `divisi` | ✅ | `Divisi 1` | Sama persis dengan di target bulanan |
| `lantai` | | `1 St Floor` | |
| `spv` | | `Sari` | Dipakai untuk Rincian per SPV |

Upload ulang master brand **tidak menghapus** brand lama; brand yang sama diperbarui, brand baru ditambahkan.

## 2. Target bulanan

Satu baris per **Divisi + DP/CV + World** (seperti sheet BY DIV).

| Kolom | Wajib | Contoh | Keterangan |
|---|---|---|---|
| `bulan` | | `2026-12` | Boleh dikosongkan → dipakai **Bulan data** di halaman upload |
| `divisi` | ✅ | `Divisi 1` | |
| `kategori` | ✅ | `DP` | |
| `world` | ✅ | `Intimate` | |
| `target` | ✅ | `54400007` | Target sales **1 bulan penuh** |

Setelah upload, cek **Total target** di layar periksa sama dengan Grand Total target di sheet BY DIV.

## 3. % plan harian

Satu baris per tanggal (seperti sheet Budget).

| Kolom | Wajib | Contoh | Keterangan |
|---|---|---|---|
| `tanggal` | ✅ | `2026-12-01` atau `1` | Kalau hanya angka hari, pilih **Bulan data** yang benar |
| `persen_plan` | ✅ | `0.0532` / `5,32` / `5,32%` | Semua bentuk diterima |

Total satu bulan seharusnya **100%** — kalau tidak, layar periksa memberi peringatan kuning.

> Target harian di dashboard = target bulanan × % plan tanggal itu.

## 4. Sales LY sebulan (AWAL BULAN, sekali)

Satu baris per **brand per tanggal**, untuk semua tanggal bulan itu. Jenis data: **Sales LY sebulan**.

| Kolom | Wajib | Contoh | Keterangan |
|---|---|---|---|
| `tanggal` | ✅ | `2026-12-01` atau `1` | Tanggal di bulan INI (bukan tanggal tahun lalu) |
| `brand` | ✅ | `6255 SORELLA` | Sama persis dengan master brand |
| `sales_ly_fiscal` | minimal 1 kolom LY | `9716216` | Sales tahun lalu, **hari yang sama** (Minggu vs Minggu) |
| `qty_ly_fiscal` | | `52` | |
| `sales_ly_greg` | | `6924775` | Sales tahun lalu, **tanggal yang sama** |
| `qty_ly_greg` | | `51` | |

Hanya kolom LY yang diubah; sales tahun ini tidak tersentuh. Boleh diupload ulang kapan saja kalau ada koreksi.

## 5. Sales harian (SETIAP HARI)

Satu baris per **brand per tanggal**. Jenis data: **Sales harian**.

| Kolom | Wajib | Contoh | Keterangan |
|---|---|---|---|
| `tanggal` | ✅ | `2026-12-01` / `01/12/2026` | Tanggal penjualan (format Indonesia **hari/bulan/tahun**) |
| `brand` | ✅ | `6255 SORELLA` | Sama persis dengan master brand |
| `sales_ty` | ✅ | `7652252` | Sales netto tahun ini |
| `qty_ty` | disarankan | `48` | Qty tahun ini |

Kolom LY boleh ikut ditulis di file harian (akan ikut diperbarui), tapi tidak perlu kalau sudah diupload lewat Sales LY sebulan.

Kolom tambahan opsional: `kategori`, `world`, `divisi`, `lantai`, `spv` → kalau ada, master brand ikut diperbarui otomatis (praktis untuk brand baru).

### Rutinitas harian (± 5 menit)

1. Tarik laporan sales kemarin dari sistem (sheet **Summary Daily** / laporan per brand).
2. Buka `template_4_sales_harian.xlsx` → sheet **DATA** → hapus baris contoh.
3. Salin (paste values) kolom dari laporan ke kolom template: tanggal, brand, sales, qty.
4. Simpan dengan nama mis. `sales_2026-12-01.xlsx`.
5. Upload (lihat *Langkah upload* di atas) → jenis **Sales harian**.
6. Cocokkan **Total sales** di layar periksa dengan total di laporan → **Simpan**.

Tips:

- Boleh upload **1 hari** saja, atau **MTD sekaligus** (1 s/d kemarin). Data tanggal yang sama di database akan diganti, jadi tidak ada data dobel.
- Brand yang tidak ada penjualan hari itu boleh tidak ditulis.
- Nama kolom boleh huruf besar/kecil dan beberapa variasi juga dikenali (`Tanggal`, `TGL`, `Brand`, `Dept`, `Sales`, `Qty`, `Sales LY Fiscal`, …). Baris judul kolom tidak harus di baris 1 (dicari di 15 baris pertama). Baris berlabel *Total / Grand Total* otomatis dilewati.
- Angka paling aman ditulis **tanpa Rp dan tanpa titik ribuan**. Format `1.234.567` dan `Rp 1.234.567` juga dibaca benar.
- Brand yang sama muncul 2× di tanggal yang sama akan **dijumlahkan** (ada peringatan kuning).

---

## Pesan kesalahan yang sering muncul

| Pesan | Penyebab | Solusi |
|---|---|---|
| *Kolom wajib tidak ditemukan: …* | Nama kolom beda / baris judul tidak ada | Samakan nama kolom dengan template |
| *X brand belum ada di Master brand* | Ada brand baru atau beda penulisan | Tambahkan di master brand dan upload master brand, ATAU tambahkan kolom kategori/world/divisi di file sales |
| *tanggal "…" tidak dikenali* | Format tanggal aneh / sel kosong | Pakai `2026-12-01` atau `01/12/2026` |
| *… bukan angka* | Ada teks di kolom angka | Perbaiki sel tersebut |
| *new row violates row-level security* | Akun Anda bukan admin | Jalankan SQL penjadian admin (README langkah 3) |
| Dashboard kolom target "—" | Target / % plan bulan itu belum diupload | Upload target bulanan & % plan harian |

## Salah upload? Cara memperbaiki

- **Angka salah di tanggal tertentu** → perbaiki file, upload ulang dengan centang *Hapus dulu data lama* menyala. Data tanggal itu diganti total.
- **Salah bulan pada target / % plan** → upload ulang dengan bulan yang benar. Untuk menghapus data bulan yang salah: Supabase → **SQL Editor**:
  ```sql
  delete from public.target_bulanan where bulan = '2026-12-01';
  delete from public.plan_harian    where tanggal between '2026-12-01' and '2026-12-31';
  ```
- **Menghapus sales satu tanggal**:
  ```sql
  delete from public.sales_harian where tanggal = '2026-12-01';
  ```
- **Ganti nama brand** (mis. salah ketik): ubah di Supabase → **Table Editor → brand_master**; data sales ikut berubah otomatis.

Semua upload tercatat di bagian **Riwayat upload** (siapa, kapan, file apa).
