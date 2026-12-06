// =====================================================================
//  MEMBACA & MEMERIKSA FILE UPLOAD (tanpa tampilan, bisa diuji terpisah)
//  Input: array baris (array of arrays) dari Excel/CSV.
// =====================================================================

// Nama kolom yang diterima (huruf besar/kecil, spasi, titik tidak masalah)
const ALIAS = {
  tanggal: ['tanggal', 'tgl', 'date', 'hari_tanggal'],
  brand: ['brand', 'dept', 'department', 'nama_brand', 'brand_name', 'kode_brand'],
  sales_ty: ['sales_ty', 'sales', 'net_sales', 'sales_ini', 'sales_tahun_ini', 'sales_2026', 'sales_2027', 'sales_2028'],
  qty_ty: ['qty_ty', 'qty', 'quantity', 'qty_ini', 'qty_tahun_ini', 'qty_2026', 'qty_2027', 'qty_2028'],
  sales_ly_fiscal: ['sales_ly_fiscal', 'ly_fiscal', 'sales_ly_fis', 'sales_ly_fiskal', 'sales_ly'],
  qty_ly_fiscal: ['qty_ly_fiscal', 'qty_ly_fis', 'qty_ly_fiskal', 'qty_ly'],
  sales_ly_greg: ['sales_ly_greg', 'sales_ly_gregorian', 'ly_greg', 'ly_gregorian'],
  qty_ly_greg: ['qty_ly_greg', 'qty_ly_gregorian'],
  kategori: ['kategori', 'dp_cv', 'dpcv', 'category'],
  world: ['world'],
  divisi: ['divisi', 'division', 'div'],
  lantai: ['lantai', 'floor'],
  spv: ['spv', 'supervisor'],
  bulan: ['bulan', 'month', 'periode'],
  target: ['target', 'target_bulan', 'target_bulanan', 'budget'],
  persen_plan: ['persen_plan', 'persen', 'plan', 'pct_plan', 'plan_pct', 'persen_plan_harian']
};

export const JENIS = {
  sales: {
    judul: 'Sales harian',
    wajib: ['tanggal', 'brand', 'sales_ty'],
    opsional: ['qty_ty', 'sales_ly_fiscal', 'qty_ly_fiscal', 'sales_ly_greg', 'qty_ly_greg', 'kategori', 'world', 'divisi', 'lantai', 'spv']
  },
  ly: {
    judul: 'Sales LY sebulan',
    wajib: ['tanggal', 'brand'],
    opsional: ['sales_ly_fiscal', 'qty_ly_fiscal', 'sales_ly_greg', 'qty_ly_greg', 'kategori', 'world', 'divisi', 'lantai', 'spv']
  },
  brand: { judul: 'Master brand', wajib: ['brand', 'kategori', 'world', 'divisi'], opsional: ['lantai', 'spv'] },
  target: { judul: 'Target bulanan', wajib: ['divisi', 'kategori', 'world', 'target'], opsional: ['bulan'] },
  plan: { judul: '% plan harian', wajib: ['tanggal', 'persen_plan'], opsional: [] }
};

export const normalKolom = (s) => String(s ?? '').trim().toLowerCase()
  .replace(/%/g, 'persen').replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');

const kolomKe = new Map();
for (const [k, list] of Object.entries(ALIAS)) for (const a of list) kolomKe.set(a, k);

// Cari baris judul kolom di 15 baris pertama
export function cariHeader(aoa, jenis) {
  const def = JENIS[jenis];
  let terbaik = { idx: -1, cocok: 0, peta: {} };
  for (let i = 0; i < Math.min(15, aoa.length); i++) {
    const peta = {};
    (aoa[i] || []).forEach((sel, j) => {
      const k = kolomKe.get(normalKolom(sel));
      if (k && peta[k] === undefined) peta[k] = j;
    });
    const cocok = def.wajib.filter((k) => peta[k] !== undefined).length;
    if (cocok > terbaik.cocok) terbaik = { idx: i, cocok, peta };
  }
  return terbaik;
}

// ---------- angka ----------
export function parseAngka(v) {
  if (v === null || v === undefined || v === '') return 0;
  if (typeof v === 'number') return v;
  let s = String(v).trim().replace(/rp\.?/gi, '').replace(/\s/g, '');
  if (s === '' || s === '-') return 0;
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  const persen = s.endsWith('%'); if (persen) s = s.slice(0, -1);
  if (/^-?\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) || /^-?\d+,\d+$/.test(s)) s = s.replace(/\./g, '').replace(',', '.'); // 1.234.567,89 / 12,5
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '');                                      // 1,234,567.89
  const n = Number(s);
  if (Number.isNaN(n)) return NaN;
  return (neg ? -n : n) / (persen ? 100 : 1);
}

// ---------- tanggal -> 'YYYY-MM-DD' ----------
const pad = (n) => String(n).padStart(2, '0');
const valid = (y, m, d) => { const t = new Date(Date.UTC(y, m - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d; };
const jadi = (y, m, d) => (valid(y, m, d) ? `${y}-${pad(m)}-${pad(d)}` : null);

// konteks = {th, bl}: dipakai kalau kolom tanggal hanya berisi angka hari (1..31)
export function parseTanggal(v, konteks) {
  if (v === null || v === undefined || v === '') return null;
  if (v instanceof Date && !Number.isNaN(v)) return jadi(v.getFullYear(), v.getMonth() + 1, v.getDate());
  if (typeof v === 'number') {
    if (v >= 1 && v <= 31 && Number.isInteger(v)) return konteks ? jadi(konteks.th, konteks.bl, v) : null;
    if (v > 20000 && v < 80000) { // nomor seri tanggal Excel
      const t = new Date(Math.round((v - 25569) * 86400000));
      return jadi(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
    }
    return null;
  }
  const s = String(v).trim();
  let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return jadi(+m[1], +m[2], +m[3]);
  if ((m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})$/))) { let y = +m[3]; if (y < 100) y += 2000; return jadi(y, +m[2], +m[1]); } // dd/mm/yyyy
  if ((m = s.match(/^(\d{1,2})$/))) return konteks ? jadi(konteks.th, konteks.bl, +m[1]) : null;
  if (/^\d+(\.\d+)?$/.test(s)) return parseTanggal(Number(s), konteks);
  return null;
}

export function parseBulan(v, konteks) {
  if (v === null || v === undefined || v === '') return konteks ? `${konteks.th}-${pad(konteks.bl)}-01` : null;
  const s = String(v).trim();
  let m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})$/))) return jadi(+m[1], +m[2], 1);
  if ((m = s.match(/^(\d{1,2})[/\-.](\d{4})$/))) return jadi(+m[2], +m[1], 1);
  const t = parseTanggal(v, konteks);
  return t ? t.slice(0, 8) + '01' : null;
}

const ANGKA_TY = ['sales_ty', 'qty_ty'];
const ANGKA_LY = ['sales_ly_fiscal', 'qty_ly_fiscal', 'sales_ly_greg', 'qty_ly_greg'];

const teks = (v) => (v === null || v === undefined ? '' : String(v).trim().replace(/\s+/g, ' '));

// =====================================================================
//  proses(aoa, jenis, konteks) -> {rows, brandBaru, error[], peringatan[], ringkas}
// =====================================================================
export function proses(aoa, jenis, konteks) {
  const def = JENIS[jenis];
  const error = [], peringatan = [];
  const h = cariHeader(aoa, jenis);
  const kurang = def.wajib.filter((k) => h.peta[k] === undefined);
  if (h.idx < 0 || kurang.length) {
    error.push(`Kolom wajib tidak ditemukan: ${kurang.join(', ')}. Pastikan baris judul kolom memakai nama seperti di template.`);
    return { rows: [], brandBaru: [], error, peringatan, ringkas: {}, kolom: [] };
  }
  // kolom angka yang benar-benar ada di file: hanya kolom ini yang diubah di database
  const angka = (jenis === 'sales' ? [...ANGKA_TY, ...ANGKA_LY] : jenis === 'ly' ? ANGKA_LY : []).filter((k) => h.peta[k] !== undefined);
  if (jenis === 'ly' && !angka.length) {
    error.push('Tidak ada kolom LY. Minimal salah satu: sales_ly_fiscal, qty_ly_fiscal, sales_ly_greg, qty_ly_greg.');
    return { rows: [], brandBaru: [], error, peringatan, ringkas: {}, kolom: [] };
  }
  const ambil = (baris, k) => (h.peta[k] === undefined ? undefined : baris[h.peta[k]]);
  const rows = [];
  const MAX_ERR = 15;
  const salah = (i, t) => { if (error.length < MAX_ERR) error.push(`Baris ${i + 1}: ${t}`); else if (error.length === MAX_ERR) error.push('…dan kesalahan lain.'); };

  for (let i = h.idx + 1; i < aoa.length; i++) {
    const b = aoa[i] || [];
    if (b.every((x) => x === null || x === undefined || String(x).trim() === '')) continue;
    // lewati baris total
    const pertama = teks(ambil(b, def.wajib[0])).toLowerCase();
    if (/^(grand\s*)?total/.test(pertama) || /^(grand\s*)?total/.test(teks(ambil(b, 'brand')).toLowerCase())) continue;

    if (jenis === 'sales' || jenis === 'ly') {
      const tanggal = parseTanggal(ambil(b, 'tanggal'), konteks);
      const brand = teks(ambil(b, 'brand'));
      if (!tanggal) { salah(i, `tanggal "${teks(ambil(b, 'tanggal'))}" tidak dikenali`); continue; }
      if (!brand) { salah(i, 'brand kosong'); continue; }
      const r = { tanggal, brand };
      for (const k of angka) {
        const n = parseAngka(ambil(b, k));
        if (Number.isNaN(n)) { salah(i, `${k} "${teks(ambil(b, k))}" bukan angka`); r._x = true; }
        r[k] = n;
      }
      if (r._x) continue;
      for (const k of ['kategori', 'world', 'divisi', 'lantai', 'spv']) if (h.peta[k] !== undefined) r['_' + k] = teks(ambil(b, k));
      rows.push(r);
    } else if (jenis === 'brand') {
      const r = { brand: teks(ambil(b, 'brand')), kategori: teks(ambil(b, 'kategori')).toUpperCase(), world: teks(ambil(b, 'world')),
        divisi: teks(ambil(b, 'divisi')), lantai: teks(ambil(b, 'lantai')) || null, spv: teks(ambil(b, 'spv')) || null };
      if (!r.brand || !r.kategori || !r.world || !r.divisi) { salah(i, 'brand/kategori/world/divisi ada yang kosong'); continue; }
      rows.push(r);
    } else if (jenis === 'target') {
      const bulan = parseBulan(ambil(b, 'bulan'), konteks);
      const target = parseAngka(ambil(b, 'target'));
      const r = { bulan, divisi: teks(ambil(b, 'divisi')), kategori: teks(ambil(b, 'kategori')).toUpperCase(), world: teks(ambil(b, 'world')), target };
      if (!bulan) { salah(i, 'bulan tidak dikenali (pilih "Bulan data" di atas atau isi kolom bulan, mis. 2026-11)'); continue; }
      if (Number.isNaN(target)) { salah(i, `target "${teks(ambil(b, 'target'))}" bukan angka`); continue; }
      if (!r.divisi || !r.kategori || !r.world) { salah(i, 'divisi/kategori/world ada yang kosong'); continue; }
      rows.push(r);
    } else if (jenis === 'plan') {
      const tanggal = parseTanggal(ambil(b, 'tanggal'), konteks);
      let persen = parseAngka(ambil(b, 'persen_plan'));
      if (!tanggal) { salah(i, `tanggal "${teks(ambil(b, 'tanggal'))}" tidak dikenali`); continue; }
      if (Number.isNaN(persen)) { salah(i, 'persen_plan bukan angka'); continue; }
      if (persen > 1) persen /= 100; // 5,32 -> 0,0532
      rows.push({ tanggal, persen_plan: persen });
    }
  }

  // gabungkan baris kembar (kunci sama) agar database tidak menolak
  const kunci = { sales: (r) => r.tanggal + '|' + r.brand, ly: (r) => r.tanggal + '|' + r.brand, brand: (r) => r.brand, target: (r) => [r.bulan, r.divisi, r.kategori, r.world].join('|'), plan: (r) => r.tanggal }[jenis];
  const peta = new Map(); let kembar = 0;
  for (const r of rows) {
    const k = kunci(r);
    if (!peta.has(k)) { peta.set(k, r); continue; }
    kembar++;
    const a = peta.get(k);
    if (jenis === 'sales' || jenis === 'ly') for (const f of angka) a[f] += r[f];
    else if (jenis === 'target') a.target += r.target;
    else peta.set(k, r);
  }
  if (kembar) peringatan.push(`${kembar} baris punya kunci yang sama (${jenis === 'sales' || jenis === 'ly' ? 'tanggal + brand' : 'kunci'} kembar) dan sudah ${jenis === 'sales' || jenis === 'ly' || jenis === 'target' ? 'dijumlahkan' : 'diambil yang terakhir'}.`);
  const akhir = [...peta.values()];

  // master brand ikut di file sales?
  let brandBaru = [];
  if ((jenis === 'sales' || jenis === 'ly') && akhir.some((r) => r._kategori && r._world && r._divisi)) {
    const bm = new Map();
    for (const r of akhir) if (r._kategori && r._world && r._divisi) {
      bm.set(r.brand, { brand: r.brand, kategori: r._kategori.toUpperCase(), world: r._world, divisi: r._divisi, lantai: r._lantai || null, spv: r._spv || null });
    }
    brandBaru = [...bm.values()];
  }
  akhir.forEach((r) => { for (const k of Object.keys(r)) if (k.startsWith('_')) delete r[k]; });

  // ringkasan
  const ringkas = { baris: akhir.length };
  if (jenis === 'sales' || jenis === 'ly' || jenis === 'plan') {
    const tgl = [...new Set(akhir.map((r) => r.tanggal))].sort();
    ringkas.tanggal = tgl;
    ringkas.dari = tgl[0]; ringkas.sampai = tgl[tgl.length - 1];
  }
  if (jenis === 'sales' || jenis === 'ly') {
    ringkas.brand = new Set(akhir.map((r) => r.brand)).size;
    const jumlah = (k) => (angka.includes(k) ? akhir.reduce((a, r) => a + r[k], 0) : undefined);
    ringkas.sales = jumlah('sales_ty'); ringkas.qty = jumlah('qty_ty');
    ringkas.sales_ly_fiscal = jumlah('sales_ly_fiscal'); ringkas.sales_ly_greg = jumlah('sales_ly_greg');
    const tidakAda = ANGKA_LY.filter((k) => !angka.includes(k));
    if (jenis === 'sales' && tidakAda.length === ANGKA_LY.length) peringatan.push('File ini hanya berisi sales tahun ini. Data LY yang sudah diupload (Sales LY sebulan) tidak diubah.');
    else if (tidakAda.length) peringatan.push(`Kolom ${tidakAda.join(', ')} tidak ada di file: data kolom itu di database tidak diubah.`);
  }
  if (jenis === 'plan') {
    const tot = akhir.reduce((a, r) => a + r.persen_plan, 0);
    ringkas.total_persen = tot;
    if (Math.abs(tot - 1) > 0.01) peringatan.push(`Total % plan = ${(tot * 100).toFixed(2)}%, biasanya 100% untuk satu bulan penuh.`);
  }
  if (jenis === 'target') {
    ringkas.bulan = [...new Set(akhir.map((r) => r.bulan))];
    ringkas.total = akhir.reduce((a, r) => a + r.target, 0);
  }
  return { rows: akhir, brandBaru, error, peringatan, ringkas, kolom: angka };
}
