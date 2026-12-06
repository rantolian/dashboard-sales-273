import * as XLSX from 'https://cdn.sheetjs.com/xlsx-0.20.3/package/xlsx.mjs';
import { sb, wajibLogin, pasangHeader, ambilSemua } from './supabase.js';
import { proses, JENIS } from './impor.js';
import { fmt } from './hitung.js';

const $ = (id) => document.getElementById(id);
const sesi = await wajibLogin({ adminSaja: true });
pasangHeader(sesi);

const INFO = {
  sales: 'SETIAP HARI. Kolom wajib: tanggal, brand, sales_ty. Disarankan: qty_ty. Boleh 1 hari atau beberapa hari sekaligus. ' +
    'Hanya kolom yang ada di file yang diubah, jadi data LY yang sudah diupload tetap aman. ' +
    'Kalau file juga berisi kategori, world, divisi, lantai, spv, master brand ikut diperbarui otomatis.',
  ly: 'SEKALI DI AWAL BULAN. Sales tahun lalu untuk seluruh tanggal bulan ini, per brand. Kolom wajib: tanggal, brand, dan minimal satu dari ' +
    'sales_ly_fiscal, qty_ly_fiscal, sales_ly_greg, qty_ly_greg. Sales tahun ini tidak diubah.',
  brand: 'Kolom wajib: brand, kategori (DP/CV), world, divisi. Opsional: lantai, spv. Nama brand harus PERSIS sama dengan di file sales harian.',
  target: 'Kolom wajib: divisi, kategori, world, target. Kolom bulan opsional — kalau tidak ada, dipakai "Bulan data" di atas.',
  plan: 'Kolom wajib: tanggal, persen_plan. Tanggal boleh angka 1–31 (dipakai "Bulan data" di atas). Persen boleh 0,0532 atau 5,32 atau 5,32%.'
};

// bulan default = bulan ini
const now = new Date();
$('bulan').value = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

let wb = null, namaFile = '', hasil = null, jenis = 'sales';

const setJenis = () => {
  jenis = $('jenis').value;
  $('info-jenis').textContent = INFO[jenis];
  $('ctl-ganti').hidden = jenis === 'brand';
  if (wb) baca();
};
$('jenis').addEventListener('change', setJenis);
$('bulan').addEventListener('change', () => wb && baca());
$('sheet').addEventListener('change', () => wb && baca());
setJenis();

// ---------- pilih / tarik file ----------
$('file').addEventListener('change', (e) => e.target.files[0] && bukaFile(e.target.files[0]));
const drop = $('drop');
drop.addEventListener('dragover', (e) => { e.preventDefault(); drop.classList.add('over'); });
drop.addEventListener('dragleave', () => drop.classList.remove('over'));
drop.addEventListener('drop', (e) => { e.preventDefault(); drop.classList.remove('over'); if (e.dataTransfer.files[0]) bukaFile(e.dataTransfer.files[0]); });

async function bukaFile(f) {
  namaFile = f.name;
  try {
    if (/\.csv$/i.test(f.name)) {
      // CSV dibaca sebagai teks apa adanya agar tanggal 01/11/2026 tidak tertukar jadi format Amerika
      wb = XLSX.read(await f.text(), { type: 'string', raw: true });
    } else {
      wb = XLSX.read(await f.arrayBuffer(), { type: 'array' });
    }
  } catch (e) { tampilPesan([['err', 'File tidak bisa dibaca: ' + e.message]]); $('hasil').hidden = false; return; }
  const ss = $('sheet');
  ss.replaceChildren(...wb.SheetNames.map((n) => new Option(n, n)));
  $('ctl-sheet').hidden = wb.SheetNames.length < 2;
  baca();
}

function konteks() {
  const [th, bl] = ($('bulan').value || '').split('-').map(Number);
  return th && bl ? { th, bl } : null;
}

async function baca() {
  const ws = wb.Sheets[$('sheet').value || wb.SheetNames[0]];
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: false });
  hasil = proses(aoa, jenis, konteks());
  $('hasil').hidden = false;

  const pesan = [];
  hasil.error.forEach((t) => pesan.push(['err', t]));
  hasil.peringatan.forEach((t) => pesan.push(['warnn', t]));

  // sales: cek brand yang belum ada di master
  if ((jenis === 'sales' || jenis === 'ly') && hasil.rows.length && !hasil.error.length) {
    try {
      const ada = new Set((await ambilSemua(() => sb.from('brand_master').select('brand'))).map((r) => r.brand));
      hasil.brandBaru.forEach((b) => ada.add(b.brand));
      const asing = [...new Set(hasil.rows.map((r) => r.brand))].filter((b) => !ada.has(b));
      if (asing.length) {
        hasil.error.push('x');
        pesan.push(['err', `${asing.length} brand belum ada di Master brand: ${asing.slice(0, 15).join(', ')}${asing.length > 15 ? ', …' : ''}. ` +
          'Upload dulu Master brand yang memuat brand ini (atau tambahkan kolom kategori, world, divisi di file sales), lalu upload ulang file ini.']);
      }
      if (hasil.brandBaru.length) pesan.push(['info', `${hasil.brandBaru.length} brand di file ini juga akan diperbarui di Master brand.`]);
    } catch (e) { pesan.push(['err', 'Gagal cek master brand: ' + e.message]); hasil.error.push('x'); }
  }
  if (!hasil.error.length) pesan.unshift(['okk', `File terbaca: ${hasil.rows.length} baris ${JENIS[jenis].judul} siap disimpan.`]);
  tampilPesan(pesan);
  tampilRingkas();
  tampilPreview();
  $('btn-simpan').disabled = !!hasil.error.length || !hasil.rows.length;
  $('progres').textContent = '';
}

function tampilPesan(list) {
  $('pesan-list').replaceChildren(...list.map(([cls, t]) => { const d = document.createElement('div'); d.className = 'status ' + cls; d.textContent = t; return d; }));
}

function tampilRingkas() {
  const r = hasil.ringkas, items = [['Jumlah baris', fmt.n(r.baris)]];
  if (r.dari) items.push(['Tanggal', r.dari === r.sampai ? r.dari : `${r.dari} s/d ${r.sampai}`], ['Jumlah hari', fmt.n(r.tanggal.length)]);
  if (r.brand !== undefined) items.push(['Jumlah brand', fmt.n(r.brand)]);
  if (r.sales !== undefined) items.push(['Total sales', fmt.rpPenuh(r.sales)]);
  if (r.qty !== undefined) items.push(['Total qty', fmt.n(r.qty)]);
  if (r.sales_ly_fiscal !== undefined) items.push(['Total sales LY fiscal', fmt.rpPenuh(r.sales_ly_fiscal)]);
  if (r.sales_ly_greg !== undefined) items.push(['Total sales LY gregorian', fmt.rpPenuh(r.sales_ly_greg)]);
  if (r.total_persen !== undefined) items.push(['Total % plan', (r.total_persen * 100).toFixed(2).replace('.', ',') + '%']);
  if (r.bulan) items.push(['Bulan', r.bulan.join(', ')], ['Total target', fmt.rpPenuh(r.total)]);
  $('ringkas').replaceChildren(...items.map(([k, v]) => { const d = document.createElement('div'); const b = document.createElement('b'); d.textContent = k; b.textContent = v; d.append(b); return d; }));
}

function tampilPreview() {
  const rows = hasil.rows.slice(0, 20);
  const cols = rows.length ? Object.keys(rows[0]) : [];
  const tr = document.createElement('tr');
  cols.forEach((c) => { const th = document.createElement('th'); th.textContent = c; tr.append(th); });
  $('pv-head').replaceChildren(tr);
  $('pv-body').replaceChildren(...rows.map((r) => {
    const t = document.createElement('tr');
    cols.forEach((c) => { const d = document.createElement('td'); const v = r[c]; d.textContent = typeof v === 'number' ? v.toLocaleString('id-ID') : (v ?? ''); t.append(d); });
    return t;
  }));
}

// ---------- simpan ----------
async function kirimBertahap(tabel, rows, onConflict) {
  const UK = 500;
  for (let i = 0; i < rows.length; i += UK) {
    const { error } = await sb.from(tabel).upsert(rows.slice(i, i + UK), { onConflict, defaultToNull: false });
    if (error) throw new Error(`${tabel}: ${error.message}`);
    $('progres').textContent = `Menyimpan ${tabel}… ${Math.min(i + UK, rows.length)}/${rows.length}`;
  }
}

$('btn-simpan').addEventListener('click', async () => {
  if (!hasil || hasil.error.length) return;
  const btn = $('btn-simpan'); btn.disabled = true;
  const ganti = $('ganti').checked && jenis !== 'brand';
  const stempel = new Date().toISOString();
  let periode = '';
  try {
    if (jenis === 'brand') {
      await kirimBertahap('brand_master', hasil.rows.map((r) => ({ ...r, updated_at: stempel })), 'brand');
    } else if (jenis === 'sales' || jenis === 'ly') {
      if (hasil.brandBaru.length) await kirimBertahap('brand_master', hasil.brandBaru.map((r) => ({ ...r, updated_at: stempel })), 'brand');
      const tgl = hasil.ringkas.tanggal;
      if (ganti) {
        // nolkan hanya kolom yang ada di file (mis. sales_ty, qty_ty), kolom lain (mis. LY) tetap
        $('progres').textContent = 'Mengosongkan angka lama di tanggal yang sama…';
        const nol = Object.fromEntries(hasil.kolom.map((k) => [k, 0]));
        const { error } = await sb.from('sales_harian').update({ ...nol, updated_at: stempel }).in('tanggal', tgl);
        if (error) throw error;
      }
      await kirimBertahap('sales_harian', hasil.rows.map((r) => ({ ...r, updated_at: stempel })), 'tanggal,brand');
      periode = tgl.length === 1 ? tgl[0] : `${tgl[0]} s/d ${tgl[tgl.length - 1]}`;
    } else if (jenis === 'target') {
      if (ganti) {
        const { error } = await sb.from('target_bulanan').delete().in('bulan', hasil.ringkas.bulan);
        if (error) throw error;
      }
      await kirimBertahap('target_bulanan', hasil.rows, 'bulan,divisi,kategori,world');
      periode = hasil.ringkas.bulan.join(', ');
    } else if (jenis === 'plan') {
      if (ganti) {
        const { error } = await sb.from('plan_harian').delete().in('tanggal', hasil.ringkas.tanggal);
        if (error) throw error;
      }
      await kirimBertahap('plan_harian', hasil.rows, 'tanggal');
      periode = `${hasil.ringkas.dari} s/d ${hasil.ringkas.sampai}`;
    }
    await sb.from('upload_log').insert({ jenis: JENIS[jenis].judul, nama_file: namaFile, jumlah_baris: hasil.rows.length, periode, oleh_nama: sesi.profil.nama });
    tampilPesan([['okk', `Berhasil disimpan: ${hasil.rows.length} baris ${JENIS[jenis].judul}${periode ? ' (' + periode + ')' : ''}. Dashboard tim sudah ikut terbarui (minta tim refresh halaman).`]]);
    $('progres').textContent = 'Selesai.';
    $('file').value = '';
    muatLog();
  } catch (e) {
    tampilPesan([['err', 'Gagal menyimpan: ' + e.message + '. Perbaiki lalu klik Simpan lagi (aman diulang).']]);
    btn.disabled = false;
  }
});

async function muatLog() {
  const { data } = await sb.from('upload_log').select('*').order('created_at', { ascending: false }).limit(15);
  const td = (t) => { const c = document.createElement('td'); c.textContent = t ?? ''; return c; };
  $('tb-log').replaceChildren(...(data || []).map((r) => {
    const tr = document.createElement('tr');
    tr.append(td(new Date(r.created_at).toLocaleString('id-ID')), td(r.jenis), td(r.nama_file), td(fmt.n(r.jumlah_baris)), td(r.periode), td(r.oleh_nama));
    return tr;
  }));
}
muatLog();
