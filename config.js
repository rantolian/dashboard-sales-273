// =====================================================================
//  KONFIGURASI — WAJIB DIISI SEBELUM UPLOAD KE GITHUB
//  Ambil dari Supabase > Project Settings > API (atau Data API)
// =====================================================================

// Project URL, contoh: 'https://abcdefghijkl.supabase.co'
export const SUPABASE_URL = 'https://yhyiixzvbccaoysxxqpm.supabase.co';

// "anon public" key (BUKAN service_role!). Key ini memang boleh terlihat publik,
// data tetap aman karena dilindungi login + Row Level Security di database.
export const SUPABASE_ANON_KEY = 'sb_publishable_Is_AQ3PLjBx9znO2hG6iqg_7TkZnUAK';

// Agar tim cukup login pakai username (mis. "rian"), bukan email.
// Username "rian" otomatis dianggap "rian@toko273.local".
// Buat user di Supabase dengan email berakhiran domain ini.
export const LOGIN_DOMAIN = 'toko273.local';

export const NAMA_TOKO = 'Matahari SKA Pekanbaru · Toko 273';
