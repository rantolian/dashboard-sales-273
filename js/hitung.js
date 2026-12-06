// =====================================================================
//  LOGIKA PERHITUNGAN DASHBOARD (tanpa tampilan, bisa diuji terpisah)
//  sales : [{hari, brand, kategori, world, divisi, lantai, spv, sales_ty, qty_ty,
//            sales_ly_fiscal, qty_ly_fiscal, sales_ly_greg, qty_ly_greg}]
//          (hari = urutan hari terhadap tgl 1 bulan terpilih: 1..31 = bulan ini,
//           0, -1, … = akhir bulan sebelumnya, 32, 33, … = awal bulan berikutnya;
//           hari-hari bulan sebelah hanya dipakai oleh minggu yang melewati batas bulan)
//  target: [{bk, divisi, kategori, world, target}]   bk = 0 bulan ini, -1 bulan lalu, 1 bulan depan
//  plan  : [{hari, bk, persen_plan}]
//  p     : {mode:'fiscal'|'greg', period:'day'|'week'|'mtd', day, week, dim, sort, bdiv, bworld}
// =====================================================================

export const NAMA_HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
export const NAMA_HARI_PANJANG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
export const NAMA_BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
export const NAMA_BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export const jumlahHari = (th, bl) => new Date(th, bl, 0).getDate();          // bl = 1..12
export const hariDalamMinggu = (th, bl, d) => new Date(th, bl - 1, d).getDay(); // 0 = Minggu

// Minggu kalender Senin–Minggu yang menyentuh bulan ini, boleh melewati batas bulan:
// Desember 2026 -> [{kode:'W1', a:0, b:6, label:'30 Nov–6 Des'}, {kode:'W2', a:7, b:13, …}, …, {kode:'W5', a:28, b:34, label:'28 Des–3 Jan'}]
export function daftarMinggu(th, bl) {
  const n = jumlahHari(th, bl), out = [];
  let a = 1 - ((hariDalamMinggu(th, bl, 1) + 6) % 7); // hari Senin pada/sebelum tanggal 1
  while (a <= n) {
    const b = a + 6;
    const da = new Date(th, bl - 1, a), db = new Date(th, bl - 1, b);
    const label = da.getMonth() === db.getMonth()
      ? `${da.getDate()}–${db.getDate()} ${NAMA_BULAN[db.getMonth()]}`
      : `${da.getDate()} ${NAMA_BULAN[da.getMonth()]}–${db.getDate()} ${NAMA_BULAN[db.getMonth()]}`;
    out.push({ kode: 'W' + (out.length + 1), a, b, label });
    a = b + 1;
  }
  return out;
}

export function filterPeriode(p, minggu) {
  const day = Number(p.day) || 1;
  const w = minggu.find((x) => x.kode === p.week) || minggu[0];
  if (p.period === 'day') return (t) => t === day;
  if (p.period === 'week') return (t) => t >= w.a && t <= w.b;
  return (t) => t >= 1 && t <= day; // MTD: hanya bulan ini
}

const gr = (a, b) => (b ? Math.round((a / b - 1) * 1000) / 10 : null);
// Jumlah % plan pada periode, dipisah per bulan (bk), karena tiap bulan punya target sendiri
const pctPerBulan = (plan, inP) => {
  const m = new Map();
  for (const r of plan) if (inP(r.hari)) m.set(r.bk ?? 0, (m.get(r.bk ?? 0) || 0) + r.persen_plan);
  return m;
};
// Target periode = Σ target bulanan × % plan hari-hari bulan itu yang masuk periode
const targetPeriode = (target, pm) => target.reduce((a, r) => a + r.target * (pm.get(r.bk ?? 0) || 0), 0);
const totalTarget = (target) => target.filter((r) => (r.bk ?? 0) === 0).reduce((a, r) => a + r.target, 0);
const lyKey = (p) => (p.mode === 'greg' ? 'greg' : 'fiscal');

export function ringkasan(sales, target, plan, p, minggu) {
  const inP = filterPeriode(p, minggu), ly = lyKey(p);
  let s = 0, sl = 0, q = 0, ql = 0;
  for (const r of sales) if (inP(r.hari)) { s += r.sales_ty; q += r.qty_ty; sl += r['sales_ly_' + ly]; ql += r['qty_ly_' + ly]; }
  const t = targetPeriode(target, pctPerBulan(plan, inP));
  const aur = q ? s / q : 0, aurl = ql ? sl / ql : 0;
  return {
    sales_ty: Math.round(s), sales_ly: Math.round(sl), sales_gr_pct: gr(s, sl),
    qty_ty: q, qty_ly: ql, qty_gr_pct: gr(q, ql),
    aur_ty: Math.round(aur), aur_ly: Math.round(aurl), aur_gr_pct: aurl ? gr(aur, aurl) : null,
    target: Math.round(t), ach_pct: t ? Math.round((s / t) * 1000) / 10 : null, ou_target: Math.round(s - t)
  };
}

export function harian(sales, target, plan, p, minggu, th, bl) {
  const inP = filterPeriode(p, minggu), ly = lyKey(p), tFm = totalTarget(target);
  const pl = new Map(plan.filter((r) => (r.bk ?? 0) === 0).map((r) => [r.hari, r.persen_plan]));
  const out = [];
  for (let d = 1; d <= jumlahHari(th, bl); d++) {
    out.push({ tanggal: d, hari: NAMA_HARI_PANJANG[hariDalamMinggu(th, bl, d)], sales_ty: 0, sales_ly: 0, target: tFm * (pl.get(d) || 0), dipilih: inP(d) });
  }
  for (const r of sales) { const o = out[r.hari - 1]; if (o) { o.sales_ty += r.sales_ty; o.sales_ly += r['sales_ly_' + ly]; } }
  return out;
}

export function mingguan(sales, target, plan, p, minggu) {
  const ly = lyKey(p);
  return minggu.map((w) => {
    const inW = (t) => t >= w.a && t <= w.b;
    let s = 0, sl = 0, q = 0;
    for (const r of sales) if (inW(r.hari)) { s += r.sales_ty; sl += r['sales_ly_' + ly]; q += r.qty_ty; }
    const t = targetPeriode(target, pctPerBulan(plan, inW));
    return { minggu: w.kode, rentang: w.label, sales_ty: Math.round(s), sales_ly: Math.round(sl), sales_gr_pct: gr(s, sl),
      target: Math.round(t), ach_pct: t ? Math.round((s / t) * 1000) / 10 : null, qty_ty: q };
  });
}

const kosong = () => ({ s: 0, sl: 0, q: 0, ql: 0, t: 0 });
const tambah = (a, b) => { a.s += b.s; a.sl += b.sl; a.q += b.q; a.ql += b.ql; a.t += b.t; };
const urutKat = (c) => (c === 'DP' ? 0 : c === 'CV' ? 1 : 2);

function barisLengkap(kunci, level, nama, grup, o, pakaiTarget) {
  const aur = o.q ? o.s / o.q : null, aurl = o.ql ? o.sl / o.ql : null;
  const r = { kunci, level, nama, grup, sales_ty: Math.round(o.s), sales_ly: Math.round(o.sl), sales_gr_pct: gr(o.s, o.sl),
    ou_ly: Math.round(o.s - o.sl), qty_ty: o.q, qty_ly: o.ql, qty_gr_pct: gr(o.q, o.ql),
    aur_ty: aur === null ? null : Math.round(aur), aur_ly: aurl === null ? null : Math.round(aurl),
    aur_gr_pct: aur !== null && aurl ? gr(aur, aurl) : null };
  if (pakaiTarget) Object.assign(r, { target: Math.round(o.t), ach_pct: o.t ? Math.round((o.s / o.t) * 1000) / 10 : null, ou_target: Math.round(o.s - o.t) });
  return r;
}

// Seperti sheet BY DIV: World dengan subtotal DP/CV, Divisi, Grand Total
export function byWorld(sales, target, plan, p, minggu) {
  const inP = filterPeriode(p, minggu), ly = lyKey(p), pm = pctPerBulan(plan, inP);
  const g = new Map();
  const ambil = (d, c, w) => { const k = `${d}|${c}|${w}`; if (!g.has(k)) g.set(k, Object.assign(kosong(), { div: d, cat: c, world: w })); return g.get(k); };
  for (const r of target) {
    const pct = pm.get(r.bk ?? 0) || 0;
    if ((r.bk ?? 0) !== 0 && !pct) continue; // target bulan sebelah hanya dipakai kalau periodenya menyentuh bulan itu
    ambil(r.divisi, r.kategori, r.world).t += r.target * pct;
  }
  for (const r of sales) {
    if (!inP(r.hari)) continue;
    const o = ambil(r.divisi, r.kategori, r.world);
    o.s += r.sales_ty; o.sl += r['sales_ly_' + ly]; o.q += r.qty_ty; o.ql += r['qty_ly_' + ly];
  }
  const items = [...g.values()], out = [], grand = kosong();
  for (const d of [...new Set(items.map((o) => o.div))].sort()) {
    const dt = kosong();
    const cats = [...new Set(items.filter((o) => o.div === d).map((o) => o.cat))].sort((a, b) => urutKat(a) - urutKat(b) || a.localeCompare(b));
    for (const c of cats) {
      const ct = kosong();
      items.filter((o) => o.div === d && o.cat === c).sort((a, b) => a.world.localeCompare(b.world)).forEach((o) => {
        out.push(barisLengkap(`${d}|${c}|${o.world}`, 'world', o.world, `${d} · ${c}`, o, true)); tambah(ct, o);
      });
      out.push(barisLengkap(`${d}|${c}|Total`, 'sub', `${c} Total`, d, ct, true)); tambah(dt, ct);
    }
    out.push(barisLengkap(`${d}|Total`, 'sub', `${d} Total`, '', dt, true)); tambah(grand, dt);
  }
  out.push(barisLengkap('Grand Total', 'grand', 'Grand Total', '', grand, true));
  return out;
}

// Seperti sheet BY BRANDS: brand dikelompokkan per World dengan subtotal
export function byBrand(sales, p, minggu) {
  const inP = filterPeriode(p, minggu), ly = lyKey(p);
  const g = new Map();
  for (const r of sales) {
    if (!inP(r.hari)) continue;
    if (p.bdiv && r.divisi !== p.bdiv) continue;
    if (p.bworld && r.world !== p.bworld) continue;
    if (!g.has(r.brand)) g.set(r.brand, Object.assign(kosong(), { brand: r.brand, div: r.divisi, cat: r.kategori, world: r.world }));
    const o = g.get(r.brand);
    o.s += r.sales_ty; o.sl += r['sales_ly_' + ly]; o.q += r.qty_ty; o.ql += r['qty_ly_' + ly];
  }
  const items = [...g.values()].filter((o) => Math.abs(o.s) + Math.abs(o.sl) > 0.5)
    .sort((a, b) => a.div.localeCompare(b.div) || urutKat(a.cat) - urutKat(b.cat) || a.world.localeCompare(b.world) || a.brand.localeCompare(b.brand));
  const out = [], total = kosong();
  let cur = null, wt = null, ref = null;
  const tutup = () => { if (cur) out.push(barisLengkap(`${cur}|Total`, 'sub', `Total ${ref.world}`, `${ref.div} · ${ref.cat}`, wt, false)); };
  for (const o of items) {
    const k = `${o.div}|${o.cat}|${o.world}`;
    if (k !== cur) { tutup(); cur = k; wt = kosong(); ref = o; }
    out.push(barisLengkap(o.brand, 'brand', o.brand, `${o.world} · ${o.cat}`, o, false)); tambah(wt, o); tambah(total, o);
  }
  tutup();
  if (items.length) out.push(barisLengkap('Grand Total', 'grand', 'Grand Total', '', total, false));
  return out;
}

// Rincian per Divisi / DP-CV / World / Lantai / SPV / Brand
export function rincian(sales, target, plan, p, minggu) {
  const inP = filterPeriode(p, minggu), ly = lyKey(p);
  const dim = ['divisi', 'kategori', 'world', 'lantai', 'spv', 'brand'].includes(p.dim) ? p.dim : 'divisi';
  const g = new Map(), spvOf = new Map();
  let total = 0;
  for (const r of sales) {
    spvOf.set(`${r.divisi}|${r.kategori}|${r.world}`, r.spv);
    if (!inP(r.hari)) continue;
    const k = r[dim] || '(kosong)';
    if (!g.has(k)) g.set(k, { nama: k, s: 0, sl: 0, q: 0, ql: 0 });
    const o = g.get(k);
    o.s += r.sales_ty; o.sl += r['sales_ly_' + ly]; o.q += r.qty_ty; o.ql += r['qty_ly_' + ly];
    total += r.sales_ty;
  }
  const pm = pctPerBulan(plan, inP), tg = new Map();
  if (['divisi', 'kategori', 'world', 'spv'].includes(dim)) {
    for (const r of target) {
      const pct = pm.get(r.bk ?? 0) || 0;
      if ((r.bk ?? 0) !== 0 && !pct) continue;
      const k = dim === 'spv' ? spvOf.get(`${r.divisi}|${r.kategori}|${r.world}`) : r[dim];
      if (k) tg.set(k, (tg.get(k) || 0) + r.target * pct);
    }
  }
  const rows = [...g.values()].filter((o) => Math.abs(o.s) + Math.abs(o.sl) > 0.5).map((o) => {
    const t = tg.has(o.nama) ? tg.get(o.nama) : null;
    return { nama: o.nama, sales_ty: Math.round(o.s), sales_ly: Math.round(o.sl), sales_gr_pct: gr(o.s, o.sl),
      kontribusi_pct: total ? Math.round((o.s / total) * 1000) / 10 : null,
      target: t === null ? null : Math.round(t), ach_pct: t ? Math.round((o.s / t) * 1000) / 10 : null,
      qty_ty: o.q, qty_gr_pct: gr(o.q, o.ql) };
  });
  const nz = (v, d) => (v === null ? d : v);
  const urut = {
    sales: (a, b) => b.sales_ty - a.sales_ty,
    gr_asc: (a, b) => nz(a.sales_gr_pct, 1e9) - nz(b.sales_gr_pct, 1e9),
    gr_desc: (a, b) => nz(b.sales_gr_pct, -1e9) - nz(a.sales_gr_pct, -1e9),
    ach_asc: (a, b) => nz(a.ach_pct, 1e9) - nz(b.ach_pct, 1e9)
  };
  return rows.sort(urut[p.sort] || urut.sales);
}

// ---------- format angka Indonesia ----------
export const fmt = {
  rp(v) {
    if (v === null || v === undefined || Number.isNaN(v)) return '—';
    const a = Math.abs(v), sg = v < 0 ? '-' : '';
    const f = (x, d) => x.toFixed(d).replace('.', ',');
    if (a >= 1e9) return `${sg}${f(a / 1e9, 2)} M`;
    if (a >= 1e6) return `${sg}${f(a / 1e6, 1)} Jt`;
    return `${sg}${Math.round(a).toLocaleString('id-ID')}`;
  },
  rpPenuh(v) { return v === null || v === undefined ? '—' : Math.round(v).toLocaleString('id-ID'); },
  n(v) { return v === null || v === undefined ? '—' : Math.round(v).toLocaleString('id-ID'); },
  pct(v, tanda) { if (v === null || v === undefined || Number.isNaN(v)) return '—'; return (tanda && v > 0 ? '+' : '') + v.toFixed(1).replace('.', ',') + '%'; },
  ou(v) { return v === null || v === undefined ? '—' : (v > 0 ? '+' : '') + fmt.rp(v); },
  grCls(v) { return v === null || v === undefined ? '' : v >= 0 ? 'ok' : 'bad'; },
  achCls(v) { return v === null || v === undefined ? '' : v >= 100 ? 'ok' : v >= 90 ? 'warn' : 'bad'; }
};
