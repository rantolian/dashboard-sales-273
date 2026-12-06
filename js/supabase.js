// Koneksi ke Supabase + fungsi bantu login
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY, LOGIN_DOMAIN } from './config.js';

export const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true }
});

export const configOk = () => !SUPABASE_URL.includes('ISI-PROJECT') && !SUPABASE_ANON_KEY.includes('ISI-ANON');

// "rian" -> "rian@toko273.local"; email lengkap dibiarkan apa adanya
export const keEmail = (u) => {
  const s = String(u || '').trim().toLowerCase();
  return s.includes('@') ? s : `${s}@${LOGIN_DOMAIN}`;
};

// Dipanggil di setiap halaman yang butuh login. Mengembalikan {user, profil}.
export async function wajibLogin({ adminSaja = false } = {}) {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { location.replace('index.html'); throw new Error('belum login'); }
  const { data: profil } = await sb.from('profiles').select('nama, role').eq('id', session.user.id).maybeSingle();
  const p = profil || { nama: session.user.email.split('@')[0], role: 'viewer' };
  if (adminSaja && p.role !== 'admin') {
    alertTeks('Halaman ini khusus admin.');
    location.replace('dashboard.html');
    throw new Error('bukan admin');
  }
  return { user: session.user, profil: p };
}

export async function keluar() {
  await sb.auth.signOut();
  location.replace('index.html');
}

// Supabase membatasi 1000 baris per permintaan, jadi ambil per halaman
export async function ambilSemua(buatQuery, ukuran = 1000) {
  const hasil = [];
  for (let dari = 0; ; dari += ukuran) {
    const { data, error } = await buatQuery().range(dari, dari + ukuran - 1);
    if (error) throw error;
    hasil.push(...data);
    if (data.length < ukuran) break;
  }
  return hasil;
}

function alertTeks(t) { try { sessionStorage.setItem('pesan', t); } catch (e) { /* abaikan */ } }

// Header: nama user, link upload (admin), ganti password, keluar
export function pasangHeader({ profil }) {
  const nama = document.getElementById('nama-user');
  if (nama) nama.textContent = `${profil.nama || ''} · ${profil.role}`;
  document.querySelectorAll('[data-admin]').forEach((e) => { e.hidden = profil.role !== 'admin'; });
  document.getElementById('btn-keluar')?.addEventListener('click', keluar);
  document.getElementById('btn-password')?.addEventListener('click', async () => {
    const pw = prompt('Password baru (minimal 6 karakter):');
    if (!pw) return;
    if (pw.length < 6) { alert('Password minimal 6 karakter.'); return; }
    const { error } = await sb.auth.updateUser({ password: pw });
    alert(error ? 'Gagal: ' + error.message : 'Password berhasil diganti.');
  });
}
