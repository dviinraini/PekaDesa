// Setiap halaman = satu kelas turunan Page. Tambah halaman baru: extends Page, lalu daftarkan di App.routes.
import { Laporan, esc, fmtWaktu } from './models.js';

export class Page {
  static roles = null; // null = publik, atau daftar role yang boleh akses
  constructor(app, params = []) { this.app = app; this.api = app.api; this.params = params; }
  get user() { return this.app.user; }
  async render() { return ''; }   // mengembalikan HTML
  bind(root) { }                  // pasang event setelah HTML tampil
  form(root, sel, handler) {
    root.querySelector(sel).addEventListener('submit', async e => {
      e.preventDefault();
      const btn = e.target.querySelector('[type=submit]');
      btn.disabled = true;
      try { await handler(new FormData(e.target)); } catch (err) { this.app.toast(err.message, true); }
      btn.disabled = false;
    });
  }
}

export class HomePage extends Page {
  async render() {
    this.all = (await this.api.laporan()).map(d => new Laporan(d));
    const n = s => this.all.filter(l => l.status === s).length;
    const cta = !this.user || this.user.role === 'warga'
      ? `<a class="btn" href="${this.user ? '#/lapor' : '#/masuk'}">Buat laporan</a>` : '';
    return `<section class="hero"><h1>Suara warga, urusan desa.</h1>
      <p>Sampaikan pengaduan atau ajukan layanan seperti bantuan sosial, lalu pantau prosesnya sampai selesai.</p>${cta}</section>
      <div class="stats">${Laporan.STATUS.map(s => `<div class="card stat"><b>${n(s)}</b><span>${s}</span></div>`).join('')}</div>
      <div class="row between"><h2>Laporan warga</h2>
        <div class="seg"><button data-f="all" class="on">Semua</button>${this.user?.role === 'warga' ? '<button data-f="mine">Laporan saya</button>' : ''}</div></div>
            <div class="list" id="list"></div>
      <h2 class="judul-cara">Cara melapor</h2>
      <div class="cara">
        <div class="card"><i>1</i><h3>Daftar akun</h3><p>Isi nama, nomor HP, email, dan password.</p></div>
        <div class="card"><i>2</i><h3>Kirim laporan</h3><p>Ceritakan masalah, lampirkan foto bila ada.</p></div>
        <div class="card"><i>3</i><h3>Pantau proses</h3><p>Lihat status sampai selesai.</p></div>
      </div>
      ${cta ? `<div class="ajakan"><h2>Ada masalah di sekitarmu?</h2>${cta}</div>` : ''}`;
  }
  show(f) {
    const a = f === 'mine' ? this.all.filter(l => l.mine) : this.all;
    return a.length ? a.map(l => l.card()).join('') : '<p class="empty">Belum ada laporan.</p>';
  }
  bind(r) {
    const el = r.querySelector('#list');
    el.innerHTML = this.show('all');
    r.querySelectorAll('.seg button').forEach(b => b.onclick = () => {
      r.querySelectorAll('.seg button').forEach(x => x.classList.toggle('on', x === b));
      el.innerHTML = this.show(b.dataset.f);
    });
  }
}

export class LoginPage extends Page {
  async render() {
    return `<div class="card narrow"><h2>Masuk</h2>
      <form id="f"><label>Email<input name="email" type="email" required></label>
      <label>Password<input name="password" type="password" required></label>
      <button class="btn" type="submit">Masuk</button></form>
      <p class="muted">Belum punya akun? <a href="#/daftar">Daftar</a></p>
      ${this.app.demo ? '<p class="hint">Akun demo: warga@peka.id / warga123, petugas@peka.id / petugas123, admin@peka.id / admin123</p>' : ''}</div>`;
  }
  bind(r) { this.form(r, '#f', fd => this.app.login(fd.get('email'), fd.get('password'))); }
}

export class RegisterPage extends Page {
  async render() {
    return `<div class="card narrow"><h2>Daftar akun</h2>
      <form id="f"><label>Nama lengkap<input name="nama" required></label>
      <label>No. HP<input name="no_hp" type="tel" required></label>
      <label>Email<input name="email" type="email" required></label>
      <label>Password<input name="password" type="password" minlength="8" required></label>
      <button class="btn" type="submit">Daftar</button></form>
      <p class="muted">Sudah punya akun? <a href="#/masuk">Masuk</a></p></div>`;
  }
  bind(r) { this.form(r, '#f', fd => this.app.register(Object.fromEntries(fd))); }
}

export class CreatePage extends Page {
  static roles = ['warga'];
  async render() {
    this.kat = await this.api.kategori();
    return `<div class="card narrow"><h2>Buat laporan</h2><form id="f">
      <div class="seg" id="jenis"><button type="button" data-j="pengaduan" class="on">Pengaduan</button><button type="button" data-j="pengajuan">Pengajuan layanan</button></div>
      <label>Kategori<select name="kategori_id" id="kat" required></select></label>
      <label>Tingkat kebutuhan<select name="prioritas">${Object.entries(Laporan.PRIORITAS).map(([v, [t, d]]) => `<option value="${v}">${t}: ${d}</option>`).join('')}</select></label>
      <p class="hint">Untuk kondisi yang mengancam nyawa, hubungi 112 atau perangkat desa langsung, jangan menunggu laporan diproses.</p>
      <label>Judul<input name="judul" maxlength="80" required></label>
      <label><span id="ldesk">Deskripsi</span><textarea name="deskripsi" rows="4" required></textarea></label>
      <label><span id="lloc">Lokasi</span><input name="lokasi" required></label>
      <label id="lfoto">Foto (maks. 3 MB)<input name="foto" type="file" accept="image/*"></label>
      <button class="btn" type="submit">Kirim</button></form></div>`;
  }
  bind(r) {
    let jenis = 'pengaduan';
    const set = j => {
      jenis = j; const p = j === 'pengajuan';
      r.querySelectorAll('#jenis button').forEach(b => b.classList.toggle('on', b.dataset.j === j));
      r.querySelector('#kat').innerHTML = this.kat.filter(k => k.jenis === j).map(k => `<option value="${k.id}">${esc(k.nama)}</option>`).join('');
      r.querySelector('#ldesk').textContent = p ? 'Keterangan dan alasan pengajuan' : 'Deskripsi';
      r.querySelector('#lloc').textContent = p ? 'Alamat (dusun, RT/RW)' : 'Lokasi kejadian';
      r.querySelector('#lfoto').hidden = p;
    };
    r.querySelectorAll('#jenis button').forEach(b => b.onclick = () => set(b.dataset.j));
    set(jenis);
    this.form(r, '#f', async fd => {
      const f = fd.get('foto'), file = jenis === 'pengaduan' && f && f.size ? f : null;
      if (file && file.size > 3e6) throw new Error('Ukuran foto maksimal 3 MB');
      const l = await this.api.buat({
        user_id: this.user.id, kategori_id: fd.get('kategori_id'), judul: fd.get('judul'),
        deskripsi: fd.get('deskripsi'), lokasi: fd.get('lokasi'), prioritas: fd.get('prioritas'),
      }, file);
      this.app.toast('Terkirim');
      this.app.go('/laporan/' + l.id);
    });
  }
}

export class DetailPage extends Page {
  async render() {
    const id = this.params[0];
    const [d, rw] = await Promise.all([this.api.detail(id), this.api.riwayat(id)]);
    const l = this.l = new Laporan(d), u = this.user;
    this.petugas = u?.role === 'admin' ? await this.api.petugas() : [];
    const canManage = u && !l.selesai && (u.role === 'admin' || (u.role === 'petugas' && l.petugas_id === u.id));
    return `<a class="back" href="javascript:history.back()">Kembali</a>
      <div class="grid2"><div class="card">
        ${l.foto_url ? `<img class="photo" src="${esc(l.foto_url)}" alt="Foto laporan">` : ''}
        <div class="row">${l.badge}${l.selesai ? '' : l.prioBadge}<small>${esc(l.kategoriNama)}</small></div>
        <h2>${esc(l.judul)}</h2><p>${esc(l.deskripsi)}</p>
        <p class="muted">Lokasi: ${esc(l.lokasi)}<br>Dilaporkan ${l.tanggal}${l.pelapor ? ' oleh ' + esc(l.pelapor.nama) : ''}${l.petugas ? '<br>Petugas: ' + esc(l.petugas.nama) : ''}</p>
      </div><div class="stack">
        <div class="card"><h3>Riwayat status</h3><ol class="timeline">${rw.map(r =>
          `<li><b>${r.status}</b> <small>${fmtWaktu(r.waktu)}</small>${r.catatan ? `<p>${esc(r.catatan)}</p>` : ''}</li>`).join('')}</ol></div>
        ${canManage ? this.panel() : ''}</div></div>`;
  }
  panel() {
    const baru = this.l.status === 'Diterima';
    return `<div class="card"><h3>${baru ? 'Verifikasi dan tugaskan' : 'Selesaikan penanganan'}</h3><form id="f">
      ${baru ? `<label>Petugas<select name="petugas" required>${this.petugas.map(p => `<option value="${p.id}">${esc(p.nama)}</option>`).join('')}</select></label>` : ''}
      ${baru ? `<label>Tingkat kebutuhan<select name="prioritas">${Object.entries(Laporan.PRIORITAS).map(([v, [t]]) => `<option value="${v}" ${v === this.l.prio ? 'selected' : ''}>${t}</option>`).join('')}</select></label>` : ''}
      <label>Catatan<textarea name="catatan" rows="3" ${baru ? '' : 'required'} placeholder="${baru ? 'Opsional' : 'Hasil penanganan'}"></textarea></label>
      <button class="btn" type="submit">${baru ? 'Tugaskan petugas' : 'Tandai selesai'}</button></form></div>`;
  }
  bind(r) {
    if (!r.querySelector('#f')) return;
    this.form(r, '#f', async fd => {
      const baru = this.l.status === 'Diterima';
      await this.api.ubahStatus(this.l.id, baru ? 'Diproses' : 'Selesai', fd.get('catatan'), baru ? fd.get('petugas') : null, baru ? fd.get('prioritas') : null);
      this.app.toast('Status diperbarui');
      this.app.route();
    });
  }
}

export class AdminPage extends Page {
  static roles = ['admin'];
  async render() {
    this.all = (await this.api.laporan()).map(d => new Laporan(d)).sort(Laporan.byPrioritas);
    this.kat = await this.api.kategori();
    const n = s => this.all.filter(l => l.status === s).length;
    const stats = [['Total', this.all.length], ...Laporan.STATUS.map(s => [s, n(s)]), ['Darurat aktif', this.all.filter(l => l.prio === 'darurat' && !l.selesai).length]];
    const rekap = this.kat.map(k => {
      const c = this.all.filter(l => l.kategori_id == k.id).length;
      return `<div class="rekap"><span>${esc(k.nama)}</span><div class="bar"><i style="width:${this.all.length ? c / this.all.length * 100 : 0}%"></i></div><b>${c}</b></div>`;
    }).join('');
    return `<h2>Dashboard admin</h2>
      <div class="stats">${stats.map(([a, b]) => `<div class="card stat"><b>${b}</b><span>${a}</span></div>`).join('')}</div>
      <div class="grid2"><div class="card"><div class="filters">
        <input id="q" placeholder="Cari judul atau lokasi">
        <select id="fs"><option value="">Semua status</option>${Laporan.STATUS.map(s => `<option>${s}</option>`).join('')}</select>
        <select id="fk"><option value="">Semua kategori</option>${this.kat.map(k => `<option value="${k.id}">${esc(k.nama)}</option>`).join('')}</select>
        <select id="fp"><option value="">Semua prioritas</option>${Object.entries(Laporan.PRIORITAS).map(([v, [t]]) => `<option value="${v}">${t}</option>`).join('')}</select></div>
        <div class="scroll"><table><thead><tr><th>Laporan</th><th>Kategori</th><th>Status</th><th>Prioritas</th><th>Tanggal</th></tr></thead><tbody id="rows"></tbody></table></div></div>
      <div class="card"><h3>Rekap per kategori</h3>${rekap}</div></div>`;
  }
  bind(r) {
    const rows = r.querySelector('#rows');
    const draw = () => {
      const q = r.querySelector('#q').value.toLowerCase(), s = r.querySelector('#fs').value, k = r.querySelector('#fk').value, pr = r.querySelector('#fp').value;
      const a = this.all.filter(l => (!s || l.status === s) && (!k || l.kategori_id == k) && (!pr || l.prio === pr) && (l.judul + l.lokasi).toLowerCase().includes(q));
      rows.innerHTML = a.map(l => `<tr onclick="location.hash='#/laporan/${l.id}'"><td><b>${esc(l.judul)}</b><br><small>${esc(l.lokasi)}</small></td><td>${esc(l.kategoriNama)}</td><td>${l.badge}</td><td>${l.selesai ? '' : l.prioBadge}</td><td>${l.tanggal}</td></tr>`).join('')
        || '<tr><td colspan="5" class="empty">Tidak ada laporan yang cocok.</td></tr>';
    };
    r.querySelectorAll('#q,#fs,#fk,#fp').forEach(e => e.oninput = draw);
    draw();
  }
}

export class TugasPage extends Page {
  static roles = ['petugas'];
  async render() {
    const a = (await this.api.laporan({ petugasId: this.user.id })).map(d => new Laporan(d)).sort(Laporan.byPrioritas);
    const sec = (h, x) => `<h3>${h} (${x.length})</h3><div class="list">${x.map(l => l.card()).join('') || '<p class="empty">Belum ada tugas.</p>'}</div>`;
    return `<h2>Tugas saya</h2>${sec('Perlu ditangani', a.filter(l => !l.selesai))}${sec('Selesai', a.filter(l => l.selesai))}`;
  }
}
