import { sb, wajibLogin, pasangHeader, ambilSemua } from './supabase.js';
import { NAMA_TOKO } from './config.js';
import * as H from './hitung.js';

const { fmt } = H;
const $ = (id) => document.getElementById(id);
const status = (teks, jenis = 'info') => { const s = $('status'); s.textContent = teks; s.className = 'status ' + jenis; s.hidden = !teks; };

// ---------- state filter (diingat di browser ini) ----------
const KEY = 'dash273-filter';
let p = { mode: 'fiscal', period: 'mtd', dim: 'divisi', sort: 'sales', bdiv: '', bworld: '', cari: '' };
try { Object.assign(p, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* abaikan */ }
// tanggal & minggu selalu mulai dari data terbaru saat halaman dibuka
p.day = null; p.week = null;
const simpan = () => { try { const { day, week, ...ingat } = p; localStorage.setItem(KEY, JSON.stringify(ingat)); } catch (e) { /* abaikan */ } };

let bulanList = [];            // [{bulan:'2026-11-01', tanggal_terakhir, jumlah_hari}]
let D = null;                  // data bulan aktif
const cache = new Map();
let chart = null;

// ---------- tabel helper ----------
const td = (t, cls) => { const c = document.createElement('td'); c.textContent = t; if (cls) c.className = cls; return c; };
const kosongkan = (tb, cols, teks) => { const tr = document.createElement('tr'); const c = td(teks); c.colSpan = cols; tr.append(c); tb.replaceChildren(tr); };
const kelasBaris = (tr, level) => { if (level === 'grand') tr.className = 'grand'; else if (level === 'sub') tr.className = 'sub'; };

// =====================================================================
const sesi = await wajibLogin();
pasangHeader(sesi);
const bolehCatat = ['admin', 'spv'].includes(sesi.profil.role); // boleh isi RCA & Action Plan
let catatanSiap = true;
$('sub-judul').textContent = NAMA_TOKO;

try {
  const { data, error } = await sb.rpc('bulan_tersedia');
  if (error) throw error;
  bulanList = data || [];
} catch (e) {
  status('Gagal membaca database: ' + e.message + ' — pastikan schema.sql sudah dijalankan.', 'err');
  throw e;
}

if (!bulanList.length) {
  status(sesi.profil.role === 'admin'
    ? 'Belum ada data penjualan. Klik "Upload data" di atas untuk mengisi data pertama.'
    : 'Belum ada data penjualan. Hubungi admin.', 'warnn');
} else {
  const sel = $('pilih-bulan');
  bulanList.forEach((b) => {
    const [th, bl] = b.bulan.split('-').map(Number);
    sel.append(new Option(`${H.NAMA_BULAN_PANJANG[bl - 1]} ${th}`, b.bulan));
  });
  if (!p.bulan || !bulanList.some((b) => b.bulan === p.bulan)) p.bulan = bulanList[0].bulan;
  sel.value = p.bulan;
  sel.addEventListener('change', async () => { p.bulan = sel.value; p.day = null; p.week = null; await muatBulan(); });
  pasangKontrol();
  await muatBulan();
}

// =====================================================================
//  RCA & ACTION PLAN (diisi supervisor/admin, disimpan per bulan)
// =====================================================================

async function muatCatatan(bulan) {
  const peta = new Map();
  try {
    const rows = await ambilSemua(() => sb.from('catatan').select('tingkat,kunci,rca,action_plan,diubah_nama,updated_at').eq('bulan', bulan));
    rows.forEach((r) => peta.set(`${r.tingkat}|${r.kunci}`, r));
  } catch (e) { catatanSiap = false; } // tabel belum dibuat (tambahan-rca.sql belum dijalankan)
  return peta;
}

function infoCatatan(c) { return c && c.diubah_nama ? `Terakhir diisi ${c.diubah_nama}, ${new Date(c.updated_at).toLocaleString('id-ID')}` : ''; }

// Sel RCA / Action Plan: kotak isian (supervisor/admin) atau teks biasa (viewer)
function selCatatan(tingkat, kunci, field) {
  const c = D.catatan.get(`${tingkat}|${kunci}`);
  const sel = document.createElement('td'); sel.className = 'catatan';
  const isi = (c && c[field]) || '';
  if (!bolehCatat || !catatanSiap) {
    const div = document.createElement('div'); div.className = 'catatan-teks'; div.textContent = isi || '—'; div.title = infoCatatan(c);
    sel.append(div); return sel;
  }
  const ta = document.createElement('textarea');
  ta.rows = 2; ta.value = isi; ta.placeholder = field === 'rca' ? 'Tulis rootcause…' : 'Tulis action plan…';
  ta.setAttribute('aria-label', `${field === 'rca' ? 'RCA' : 'Action plan'} ${kunci}`);
  const st = document.createElement('div'); st.className = 'catatan-status'; st.textContent = infoCatatan(c);
  ta.addEventListener('change', () => simpanCatatan(tingkat, kunci, field, ta.value, st));
  sel.append(ta, st);
  return sel;
}

async function simpanCatatan(tingkat, kunci, field, nilai, st) {
  const key = `${tingkat}|${kunci}`;
  const lama = D.catatan.get(key) || { tingkat, kunci, rca: '', action_plan: '' };
  const baru = { ...lama, [field]: nilai.trim() };
  st.textContent = 'Menyimpan…'; st.className = 'catatan-status';
  const { data, error } = await sb.from('catatan')
    .upsert({ bulan: p.bulan, tingkat, kunci, rca: baru.rca || null, action_plan: baru.action_plan || null }, { onConflict: 'bulan,tingkat,kunci' })
    .select('tingkat,kunci,rca,action_plan,diubah_nama,updated_at');
  if (error) { st.textContent = 'Gagal menyimpan: ' + error.message; st.className = 'catatan-status bad'; return; }
  D.catatan.set(key, (data && data[0]) || baru);
  st.textContent = 'Tersimpan ✓ ' + infoCatatan(D.catatan.get(key)); st.className = 'catatan-status ok';
}

// =====================================================================
async function muatBulan() {
  status('Memuat data…');
  const [th, bl] = p.bulan.split('-').map(Number);
  const n = H.jumlahHari(th, bl);
  // Ambil juga hari-hari bulan sebelah yang masih satu minggu (Senin–Minggu) dengan bulan ini,
  // mis. Desember: 30 Nov s/d 3 Jan.
  const minggu = H.daftarMinggu(th, bl);
  const pad = (x) => String(x).padStart(2, '0');
  const tglKe = (h) => { const d = new Date(th, bl - 1, h); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
  const dari = tglKe(Math.min(1, minggu[0].a)), sampai = tglKe(Math.max(n, minggu[minggu.length - 1].b));
  const bulanTarget = [...new Set([dari, p.bulan, sampai].map((x) => x.slice(0, 8) + '01'))];
  const awal = Date.UTC(th, bl - 1, 1);
  const hariKe = (x) => Math.round((Date.UTC(+x.slice(0, 4), +x.slice(5, 7) - 1, +x.slice(8, 10)) - awal) / 864e5) + 1;
  const bulanKe = (x) => (+x.slice(0, 4) - th) * 12 + (+x.slice(5, 7) - bl);
  try {
    if (!cache.has(p.bulan)) {
      const [sales, target, plan, log] = await Promise.all([
        ambilSemua(() => sb.from('v_sales').select('*').gte('tanggal', dari).lte('tanggal', sampai).order('tanggal').order('brand')),
        ambilSemua(() => sb.from('target_bulanan').select('bulan,divisi,kategori,world,target').in('bulan', bulanTarget)),
        ambilSemua(() => sb.from('plan_harian').select('tanggal,persen_plan').gte('tanggal', dari).lte('tanggal', sampai)),
        sb.from('upload_log').select('jenis,periode,oleh_nama,created_at').order('created_at', { ascending: false }).limit(1)
      ]);
      const num = (v) => Number(v) || 0;
      cache.set(p.bulan, {
        th, bl, n,
        sales: sales.map((r) => ({ ...r, hari: hariKe(r.tanggal), sales_ty: num(r.sales_ty), qty_ty: num(r.qty_ty),
          sales_ly_fiscal: num(r.sales_ly_fiscal), qty_ly_fiscal: num(r.qty_ly_fiscal), sales_ly_greg: num(r.sales_ly_greg), qty_ly_greg: num(r.qty_ly_greg) })),
        target: target.map((r) => ({ ...r, bk: bulanKe(r.bulan), target: num(r.target) })),
        plan: plan.map((r) => ({ hari: hariKe(r.tanggal), bk: bulanKe(r.tanggal), persen_plan: num(r.persen_plan) })),
        log: log.data && log.data[0],
        catatan: await muatCatatan(p.bulan)
      });
    }
  } catch (e) { status('Gagal memuat data: ' + e.message, 'err'); return; }
  D = cache.get(p.bulan);
  D.minggu = minggu;
  // tanggal terakhir BULAN INI yang sudah ada sales tahun ini (baris LY saja dan bulan sebelah tidak dihitung)
  D.terakhir = D.sales.reduce((m, r) => (r.hari >= 1 && r.hari <= n && (r.sales_ty || r.qty_ty) ? Math.max(m, r.hari) : m), 0) || 1;

  // isi pilihan tanggal & minggu
  const sd = $('pilih-day'); sd.replaceChildren();
  for (let d = 1; d <= n; d++) {
    const o = new Option(`${H.NAMA_HARI[H.hariDalamMinggu(th, bl, d)]}, ${d} ${H.NAMA_BULAN[bl - 1]}${d > D.terakhir ? ' (belum ada data)' : ''}`, d);
    sd.append(o);
  }
  if (!p.day || p.day > n) p.day = D.terakhir;
  const sw = $('pilih-week'); sw.replaceChildren(...D.minggu.map((w) => new Option(`${w.kode} · ${w.label}`, w.kode)));
  if (!D.minggu.some((w) => w.kode === p.week)) p.week = D.minggu.find((w) => D.terakhir >= w.a && D.terakhir <= w.b)?.kode || 'W1';

  // pilihan divisi untuk tabel brand
  const divs = [...new Set(D.sales.map((r) => r.divisi))].sort();
  $('pilih-bdiv').replaceChildren(new Option('Semua divisi', ''), ...divs.map((d) => new Option(d, d)));
  if (!divs.includes(p.bdiv)) p.bdiv = '';

  const peringatan = [];
  if (!D.target.some((r) => r.bk === 0)) peringatan.push('target bulan ini belum diupload');
  if (!D.plan.some((r) => r.bk === 0)) peringatan.push('% plan harian bulan ini belum diupload');
  status(peringatan.length ? 'Catatan: ' + peringatan.join(' dan ') + ', jadi kolom target kosong.'
    : !catatanSiap && sesi.profil.role === 'admin' ? 'Kolom RCA & Action Plan belum aktif: jalankan supabase/tambahan-rca.sql di SQL Editor.' : '', 'warnn');

  const L = D.log;
  $('info-update').textContent = `Data sales tersedia sampai ${D.terakhir} ${H.NAMA_BULAN_PANJANG[bl - 1]} ${th}.` +
    (L ? ` Upload terakhir: ${L.jenis}${L.periode ? ' (' + L.periode + ')' : ''} oleh ${L.oleh_nama || '-'}, ${new Date(L.created_at).toLocaleString('id-ID')}.` : '');
  gambar();
}

// =====================================================================
function pasangKontrol() {
  document.querySelectorAll('.seg button').forEach((b) => b.addEventListener('click', () => { p[b.dataset.p] = b.dataset.v; gambar(); }));
  const ubah = (id, key, conv = (v) => v, extra) => $(id).addEventListener('change', (e) => { p[key] = conv(e.target.value); if (extra) extra(); gambar(); });
  ubah('pilih-day', 'day', Number);
  ubah('pilih-week', 'week');
  ubah('pilih-dim', 'dim');
  ubah('pilih-sort', 'sort');
  ubah('pilih-bdiv', 'bdiv', String, () => { p.bworld = ''; });
  ubah('pilih-bworld', 'bworld');
  $('cari-brand').addEventListener('input', (e) => { p.cari = e.target.value; gambarBrand(); });
}

function gambar() {
  if (!D) return;
  simpan();
  // tombol & kontrol
  document.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(p[b.dataset.p] === b.dataset.v)));
  $('pilih-day').value = String(p.day); $('pilih-week').value = p.week;
  $('pilih-dim').value = p.dim; $('pilih-sort').value = p.sort; $('pilih-bdiv').value = p.bdiv; $('cari-brand').value = p.cari || '';
  $('ctl-day').hidden = p.period === 'week'; $('ctl-week').hidden = p.period !== 'week';
  $('lbl-day').textContent = p.period === 'mtd' ? 'MTD s/d tanggal' : 'Tanggal';

  const { th, bl } = D, bln = H.NAMA_BULAN[bl - 1];
  $('judul-bulan').textContent = `Sales ${H.NAMA_BULAN_PANJANG[bl - 1]} ${th}`;
  const cal = p.mode === 'greg' ? 'Gregorian' : 'Fiscal';
  const w = D.minggu.find((x) => x.kode === p.week) || D.minggu[0];
  const label = p.period === 'day' ? `Harian ${cal}, ${H.NAMA_HARI[H.hariDalamMinggu(th, bl, p.day)]} ${p.day} ${bln} ${th}`
    : p.period === 'week' ? `Mingguan ${cal}, ${w.kode} (${w.label})` : `MTD ${cal}, 1–${p.day} ${bln} ${th}`;

  // KPI
  const k = H.ringkasan(D.sales, D.target, D.plan, p, D.minggu);
  const isi = (id, teks, cls) => { const e = $(id); e.textContent = teks; e.classList.remove('ok', 'bad', 'warn'); if (cls) e.classList.add(cls); };
  isi('k-sales', fmt.rp(k.sales_ty)); isi('k-sales-ly', fmt.rp(k.sales_ly)); isi('k-sales-gr', fmt.pct(k.sales_gr_pct, true), fmt.grCls(k.sales_gr_pct));
  isi('k-ach', fmt.pct(k.ach_pct), fmt.achCls(k.ach_pct)); isi('k-target', fmt.rp(k.target)); isi('k-ou', fmt.ou(k.ou_target), k.ou_target >= 0 ? 'ok' : 'bad');
  isi('k-qty', fmt.n(k.qty_ty)); isi('k-qty-ly', fmt.n(k.qty_ly)); isi('k-qty-gr', fmt.pct(k.qty_gr_pct, true), fmt.grCls(k.qty_gr_pct));
  isi('k-aur', fmt.rp(k.aur_ty)); isi('k-aur-ly', fmt.rp(k.aur_ly)); isi('k-aur-gr', fmt.pct(k.aur_gr_pct, true), fmt.grCls(k.aur_gr_pct));
  $('k-sales').title = fmt.rpPenuh(k.sales_ty);

  const kal = $('kalimat'); kal.replaceChildren();
  const b = (t, cls) => { const e = document.createElement('b'); e.textContent = t; if (cls) e.className = cls; return e; };
  kal.append(label + ': sales ', b(fmt.rp(k.sales_ty)), ' (', b(fmt.pct(k.sales_gr_pct, true), fmt.grCls(k.sales_gr_pct)),
    ' vs tahun lalu), pencapaian target ', b(fmt.pct(k.ach_pct), fmt.achCls(k.ach_pct)), '.');

  gambarGrafik();
  gambarMinggu();
  gambarWorld();
  gambarBrand();
  gambarRincian();
}


function gambarGrafik() {
  const rows = H.harian(D.sales, D.target, D.plan, p, D.minggu, D.th, D.bl);
  const adaPilih = rows.some((r) => r.dipilih);
  const warnaBar = rows.map((r) => (!adaPilih || r.dipilih ? 'rgba(47,111,223,1)' : 'rgba(47,111,223,0.28)'));
  const data = {
    labels: rows.map((r) => r.tanggal),
    datasets: [
      { type: 'bar', label: `Sales ${D.th}`, data: rows.map((r) => r.sales_ty), backgroundColor: warnaBar, borderRadius: 3, order: 3 },
      { type: 'line', label: 'Sales LY', data: rows.map((r) => r.sales_ly), borderColor: '#e0892b', backgroundColor: '#e0892b', pointRadius: 2, borderWidth: 2, order: 1 },
      { type: 'line', label: 'Target harian', data: rows.map((r) => (r.target || null)), borderColor: '#8a8780', borderDash: [5, 4], pointRadius: 0, borderWidth: 2, order: 2 }
    ]
  };
  const opsi = {
    responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { position: 'top', align: 'start', labels: { boxWidth: 12 } },
      tooltip: { callbacks: {
        title: (it) => { const r = rows[it[0].dataIndex]; return `${r.hari}, ${r.tanggal} ${H.NAMA_BULAN[D.bl - 1]} ${D.th}`; },
        label: (c) => `${c.dataset.label}: ${fmt.rp(c.parsed.y)}`,
        afterBody: (it) => { const r = rows[it[0].dataIndex];
          return [`Growth: ${fmt.pct(r.sales_ly ? (r.sales_ty / r.sales_ly - 1) * 100 : null, true)}`, `Ach: ${fmt.pct(r.target ? (r.sales_ty / r.target) * 100 : null)}`]; }
      } }
    },
    scales: { y: { beginAtZero: true, ticks: { callback: (v) => (v === 0 ? '0' : (v / 1e6).toLocaleString('id-ID') + ' Jt') } }, x: { grid: { display: false } } }
  };
  if (chart) { chart.data = data; chart.options = opsi; chart.update(); }
  else chart = new Chart($('grafik'), { data, options: opsi });
}

function gambarMinggu() {
  const tb = $('tb-minggu'); tb.replaceChildren();
  for (const d of H.mingguan(D.sales, D.target, D.plan, p, D.minggu)) {
    const tr = document.createElement('tr');
    if (p.period === 'week' && p.week === d.minggu) tr.className = 'sel';
    tr.append(td(`${d.minggu} · ${d.rentang}`), td(fmt.rp(d.sales_ty)), td(fmt.rp(d.sales_ly)), td(fmt.pct(d.sales_gr_pct, true), fmt.grCls(d.sales_gr_pct)),
      td(fmt.rp(d.target)), td(fmt.pct(d.ach_pct), fmt.achCls(d.ach_pct)), td(fmt.n(d.qty_ty)));
    tb.append(tr);
  }
}

function gambarWorld() {
  const tb = $('tb-world'); tb.replaceChildren();
  for (const d of H.byWorld(D.sales, D.target, D.plan, p, D.minggu)) {
    const tr = document.createElement('tr'); kelasBaris(tr, d.level);
    tr.append(td(d.nama, d.level === 'world' ? 'ind' : ''), td(d.grup, 'grp'), td(fmt.rp(d.sales_ty)), td(fmt.rp(d.sales_ly)),
      td(fmt.pct(d.sales_gr_pct, true), fmt.grCls(d.sales_gr_pct)), td(fmt.ou(d.ou_ly), fmt.grCls(d.ou_ly)), td(fmt.rp(d.target)),
      td(fmt.pct(d.ach_pct), fmt.achCls(d.ach_pct)), td(fmt.ou(d.ou_target), fmt.grCls(d.ou_target)), td(fmt.n(d.qty_ty)), td(fmt.n(d.qty_ly)),
      td(fmt.pct(d.qty_gr_pct, true), fmt.grCls(d.qty_gr_pct)), td(fmt.rp(d.aur_ty)), td(fmt.rp(d.aur_ly)), td(fmt.pct(d.aur_gr_pct, true), fmt.grCls(d.aur_gr_pct)));
    tb.append(tr);
  }
}

function gambarBrand() {
  // pilihan world mengikuti divisi
  const worlds = [...new Set(D.sales.filter((r) => !p.bdiv || r.divisi === p.bdiv).map((r) => r.world))].sort();
  const sw = $('pilih-bworld'); sw.replaceChildren(new Option('Semua world', ''), ...worlds.map((w) => new Option(w, w)));
  if (!worlds.includes(p.bworld)) p.bworld = '';
  sw.value = p.bworld;

  const tb = $('tb-brand');
  const cari = (p.cari || '').trim().toUpperCase();
  let rows = H.byBrand(D.sales, p, D.minggu);
  if (cari) rows = rows.filter((r) => r.level === 'brand' && r.nama.toUpperCase().includes(cari));
  if (!rows.length) { kosongkan(tb, 14, 'Tidak ada penjualan untuk pilihan ini.'); return; }
  tb.replaceChildren();
  for (const d of rows) {
    const tr = document.createElement('tr'); kelasBaris(tr, d.level);
    tr.append(td(d.nama), td(d.grup, 'grp'), td(fmt.rp(d.sales_ty)), td(fmt.rp(d.sales_ly)),
      td(fmt.pct(d.sales_gr_pct, true), fmt.grCls(d.sales_gr_pct)), td(fmt.ou(d.ou_ly), fmt.grCls(d.ou_ly)), td(fmt.n(d.qty_ty)), td(fmt.n(d.qty_ly)),
      td(fmt.pct(d.qty_gr_pct, true), fmt.grCls(d.qty_gr_pct)), td(fmt.rp(d.aur_ty)), td(fmt.rp(d.aur_ly)), td(fmt.pct(d.aur_gr_pct, true), fmt.grCls(d.aur_gr_pct)));
    if (d.level === 'brand') tr.append(selCatatan('brand', d.nama, 'rca'), selCatatan('brand', d.nama, 'action_plan'));
    else tr.append(td(''), td(''));
    tb.append(tr);
  }
}

function gambarRincian() {
  const tb = $('tb-rincian');
  const rows = H.rincian(D.sales, D.target, D.plan, p, D.minggu);
  const perDivisi = (p.dim || 'divisi') === 'divisi';
  document.querySelectorAll('#rincian .col-catatan').forEach((e) => { e.hidden = !perDivisi; });
  if (!rows.length) { kosongkan(tb, perDivisi ? 11 : 9, 'Tidak ada penjualan di periode ini.'); return; }
  tb.replaceChildren();
  for (const d of rows) {
    const tr = document.createElement('tr');
    tr.append(td(d.nama), td(fmt.rp(d.sales_ty)), td(fmt.rp(d.sales_ly)), td(fmt.pct(d.sales_gr_pct, true), fmt.grCls(d.sales_gr_pct)),
      td(fmt.pct(d.kontribusi_pct)), td(fmt.rp(d.target)), td(fmt.pct(d.ach_pct), fmt.achCls(d.ach_pct)), td(fmt.n(d.qty_ty)), td(fmt.pct(d.qty_gr_pct, true), fmt.grCls(d.qty_gr_pct)));
    if (perDivisi) tr.append(selCatatan('divisi', d.nama, 'rca'), selCatatan('divisi', d.nama, 'action_plan'));
    tb.append(tr);
  }
}
