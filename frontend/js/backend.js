// Lapisan data. Kontrak method (sama di kedua kelas):
// user, register, login, logout, kategori, petugas, laporan, detail, riwayat, buat, ubahStatus (ApiBackend = Express + Prisma + Supabase)
// Mau ganti sumber data? Buat kelas baru dengan method yang sama, lalu daftarkan di createBackend().
import { CONFIG } from './config.js';
import { Laporan } from './models.js';

export class ApiBackend {
  TOKEN = 'peka_token';
  me = null;

  async req(path, { method = 'GET', json, form } = {}) {
    const headers = {}, token = localStorage.getItem(this.TOKEN);
    if (token) headers.Authorization = `Bearer ${token}`;
    let body;
    if (form) body = form;
    else if (json) { headers['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
    let r;
    try { r = await fetch(CONFIG.API_URL + path, { method, headers, body }); }
    catch { throw new Error('Tidak bisa terhubung ke server'); }
    const d = await r.json().catch(() => ({}));
    if (!r.ok) {
      if (r.status === 401 && token) localStorage.removeItem(this.TOKEN);
      const rinci = Array.isArray(d.details) ? d.details.map(x => x.pesan).join('. ') : '';
      throw new Error(rinci ? `${d.message}: ${rinci}` : d.message || 'Permintaan gagal');
    }
    return d.result;
  }
  norm(d) { return { ...d, kategori_id: d.kategori?.id, mine: !!d.mine }; }

  async user() {
    if (!localStorage.getItem(this.TOKEN)) return (this.me = null);
    try { const u = await this.req('/auth/me'); return (this.me = { id: u.userId, nama: u.nama, role: u.role }); }
    catch { return (this.me = null); }
  }
  register({ nama, no_hp, email, password }) { return this.req('/auth/register', { method: 'POST', json: { nama, no_hp, email, password } }); }
  async login(email, password) {
    const r = await this.req('/auth/login', { method: 'POST', json: { email, password } });
    localStorage.setItem(this.TOKEN, r.token);
    return (this.me = r.user);
  }
  async logout() { localStorage.removeItem(this.TOKEN); this.me = null; }
  kategori() { return this.req('/kategori'); }
  petugas() { return this.req('/admin/petugas'); }

  // Warga/tamu: pengaduan publik + laporan milik sendiri. Admin: semua. Petugas: publik + tugasnya.
  async laporan(f = {}) {
    const role = this.me?.role;
    let list;
    if (f.petugasId) list = await this.req('/petugas/tugas');
    else if (role === 'admin') list = await this.req('/admin/laporan');
    else {
      const extra = role === 'warga' ? '/laporan/saya' : role === 'petugas' ? '/petugas/tugas' : null;
      const [pub, own] = await Promise.all([this.req('/laporan/publik'), extra ? this.req(extra) : []]);
      const mine = new Set(role === 'warga' ? own.map(l => l.id) : []);
      const all = new Map();
      [...own, ...pub].forEach(l => all.set(l.id, { ...l, mine: mine.has(l.id) }));
      list = [...all.values()];
    }
    return list.map(d => new Laporan(this.norm(d))).sort(Laporan.byPrioritas);
  }
  // Satu request memuat detail + riwayat; riwayat() memakai hasil yang sama
  detail(id) {
    const p = this.req(`/laporan/${encodeURIComponent(id)}`);
    this.last = { id: String(id), p };
    return p.then(d => this.norm(d));
  }
  async riwayat(id) {
    const d = this.last?.id === String(id) ? await this.last.p : await this.req(`/laporan/${encodeURIComponent(id)}`);
    return d.riwayat;
  }
  buat(l, file) {
    const fd = new FormData();
    Object.entries(l).filter(([k]) => k !== 'user_id').forEach(([k, v]) => fd.append(k, v));
    if (file) fd.append('foto', file);
    return this.req('/laporan', { method: 'POST', form: fd });
  }
  ubahStatus(id, status, catatan, petugas_id, prioritas) {
    const sid = encodeURIComponent(id);
    if (this.me?.role === 'admin') {
      const json = { status, catatan };
      if (petugas_id) json.petugas_id = petugas_id;
      if (prioritas) json.prioritas = prioritas;
      return this.req(`/admin/laporan/${sid}`, { method: 'PATCH', json });
    }
    return this.req(`/petugas/tugas/${sid}`, { method: 'PATCH', json: { status, catatan } });
  }
}

// Mode demo: semua data di localStorage, tanpa server.
export class DemoBackend {
  constructor() {
    this.key = 'peka_demo3';
    this.s = JSON.parse(localStorage.getItem(this.key) || 'null') || this.seed();
    this.save();
  }
  save() { localStorage.setItem(this.key, JSON.stringify(this.s)); }
  seed() {
    const h = n => new Date(Date.now() - n * 36e5).toISOString();
    const u = (id, nama, email, password, role) => ({ id, nama, email, password, role, no_hp: '081234567890' });
    const L = (id, kat, judul, lokasi, status, petugas, jam) => ({ id, user_id: 'w', kategori_id: kat, judul, deskripsi: 'Mohon segera ditindaklanjuti karena mengganggu aktivitas warga sekitar.', foto_url: null, lokasi, status, petugas_id: petugas, created_at: h(jam), prioritas: ['terjadwal', 'segera', 'darurat', 'segera', 'segera'][id - 1] });
    const laporan = [
      L(1, 2, 'Lampu jalan mati', 'Jl. Mawar RT 03', 'Selesai', 'p', 96),
      L(2, 3, 'Jalan berlubang dekat balai desa', 'Jl. Raya Desa', 'Diproses', 'p', 48),
      L(3, 1, 'Sampah menumpuk di tepi sungai', 'Dusun Krajan RT 01', 'Diterima', null, 20),
      L(4, 4, 'Saluran air tersumbat', 'Jl. Melati RT 05', 'Diterima', null, 5),
      L(5, 9, 'Pengajuan bantuan sosial', 'Dusun Krajan RT 02', 'Diterima', null, 3)];
    return {
      sesi: null,
      users: [u('a', 'Admin Desa', 'admin@peka.id', 'admin123', 'admin'), u('p', 'Pak Budi', 'petugas@peka.id', 'petugas123', 'petugas'), u('w', 'Siti Aminah', 'warga@peka.id', 'warga123', 'warga')],
      kategori: [['Sampah', 'pengaduan'], ['Lampu Jalan', 'pengaduan'], ['Jalan Rusak', 'pengaduan'], ['Drainase', 'pengaduan'], ['Keamanan dan Ketertiban', 'pengaduan'], ['Kebisingan', 'pengaduan'], ['Pelayanan Perangkat Desa', 'pengaduan'], ['Pengaduan Lainnya', 'pengaduan'], ['Bantuan Sosial (Bansos)', 'pengajuan'], ['Surat Keterangan', 'pengajuan'], ['Layanan Lainnya', 'pengajuan']].map(([nama, jenis], i) => ({ id: i + 1, nama, jenis })),
      laporan,
      riwayat: laporan.flatMap(l => Laporan.STATUS.slice(0, Laporan.STATUS.indexOf(l.status) + 1).map(s => ({ laporan_id: l.id, status: s, catatan: s === 'Diterima' ? 'Laporan dikirim warga' : '', waktu: l.created_at }))),
    };
  }
  async user() { return this.s.users.find(x => x.id === this.s.sesi) || null; }
  async register({ nama, no_hp, email, password }) {
    if (this.s.users.some(x => x.email === email)) throw new Error('Email sudah terdaftar');
    this.s.users.push({ id: 'u' + Date.now(), nama, no_hp, email, password, role: 'warga' });
    this.save();
  }
  async login(email, password) {
    const u = this.s.users.find(x => x.email === email && x.password === password);
    if (!u) throw new Error('Email atau password salah');
    this.s.sesi = u.id; this.save();
    return u;
  }
  async logout() { this.s.sesi = null; this.save(); }
  async kategori() { return this.s.kategori; }
  async petugas() { return this.s.users.filter(x => x.role === 'petugas'); }
  join(l) {
    const n = id => { const u = this.s.users.find(x => x.id === id); return u && { nama: u.nama }; };
    return { ...l, kategori: this.s.kategori.find(k => k.id == l.kategori_id), pelapor: n(l.user_id), petugas: n(l.petugas_id), mine: l.user_id === this.s.sesi };
  }
  async laporan(f = {}) {
    const me = await this.user();
    const ok = l => me?.role === 'admin' || this.s.kategori.find(k => k.id == l.kategori_id).jenis === 'pengaduan'
      || (me && (me.role === 'petugas' ? l.petugas_id === me.id : l.user_id === me.id));
    return this.s.laporan.filter(l => ok(l) && (!f.petugasId || l.petugas_id === f.petugasId))
      .map(l => this.join(l)).sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
  async detail(id) { return this.join(this.s.laporan.find(l => l.id == id)); }
  async riwayat(id) { return this.s.riwayat.filter(r => r.laporan_id == id); }
  log(id, status, catatan) { this.s.riwayat.push({ laporan_id: id, status, catatan, waktu: new Date().toISOString() }); this.save(); }
  async buat(l, file) {
    const foto_url = file ? await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(file); }) : null;
    const row = { ...l, id: Date.now(), foto_url, status: 'Diterima', petugas_id: null, created_at: new Date().toISOString() };
    this.s.laporan.push(row);
    this.log(row.id, 'Diterima', 'Laporan dikirim warga');
    return row;
  }
  async ubahStatus(id, status, catatan, petugas_id, prioritas) {
    const l = this.s.laporan.find(x => x.id == id);
    if (status === 'Diproses' && prioritas && prioritas !== l.prioritas) {
      l.prioritas = prioritas;
      catatan = `${catatan || ''} (Prioritas diubah menjadi ${Laporan.PRIORITAS[prioritas][0]})`.trim();
    }
    l.status = status; if (petugas_id) l.petugas_id = petugas_id;
    this.log(id, status, catatan);
  }
}

export async function createBackend() {
  return CONFIG.USE_API ? new ApiBackend() : new DemoBackend();
}
