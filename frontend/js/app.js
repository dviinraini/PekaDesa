import { createBackend } from './backend.js';
import * as P from './pages.js';
import { esc } from './models.js';

class App {
  user = null;
  routes = { '': P.HomePage, masuk: P.LoginPage, daftar: P.RegisterPage, lapor: P.CreatePage, laporan: P.DetailPage, admin: P.AdminPage, tugas: P.TugasPage };

  async start() {
    this.api = await createBackend();
    this.demo = this.api.constructor.name === 'DemoBackend';
    this.user = await this.api.user();
    addEventListener('hashchange', () => this.route());
    this.route();
  }
  get home() { return { admin: '/admin', petugas: '/tugas' }[this.user?.role] || '/'; }
  go(path) { location.hash = '#' + path; }
  async login(email, password) { this.user = await this.api.login(email, password); this.go(this.home); }
  async register(data) { await this.api.register(data); await this.login(data.email, data.password); }
  async logout() { await this.api.logout(); this.user = null; this.go('/'); this.route(); }

  async route() {
    const [, seg = '', ...params] = (location.hash.slice(1) || '/').split('/');
    const Page = this.routes[seg] || P.HomePage;
    if (Page.roles && !Page.roles.includes(this.user?.role)) return this.go(this.user ? this.home : '/masuk');
    this.nav();
    const view = document.getElementById('view');
    view.innerHTML = '<p class="empty">Memuat...</p>';
    try {
      const page = new Page(this, params);
      view.innerHTML = await page.render();
      page.bind(view);
      scrollTo(0, 0);
    } catch (e) { view.innerHTML = `<p class="empty">Gagal memuat data: ${esc(e.message)}</p>`; }
  }

  nav() {
    const u = this.user, h = location.hash || '#/';
    const a = (href, t) => `<a href="${href}" class="${h === href ? 'on' : ''}">${t}</a>`;
    const menu = !u ? a('#/masuk', 'Masuk') + '<a class="btn sm" href="#/daftar">Daftar</a>'
      : [u.role === 'admin' && a('#/admin', 'Dashboard'), u.role === 'petugas' && a('#/tugas', 'Tugas'), u.role === 'warga' && a('#/lapor', 'Buat laporan')]
        .filter(Boolean).join('') + `<small>${esc(u.nama)}</small><button class="link" id="out">Keluar</button>`;
    document.getElementById('nav').innerHTML =
      (this.demo ? '<div class="demo">Mode demo: data tersimpan di browser. Atur USE_API di js/config.js untuk memakai Express dan Supabase.</div>' : '') +
      `<div class="bar-in"><a class="brand" href="#/"><img src="logo.png" alt="Logo PEKA Desa" width="44" height="44"><span style="line-height:1.1;color:#0e5530">PEKA<br><span style="font-weight:400;color:#168a4a">Desa</span></span></a>` +
      `<nav>${a('#/', 'Beranda')}${menu}</nav></div>`;
    document.getElementById('out')?.addEventListener('click', () => this.logout());
  }

  toast(msg, err) {
    const t = document.getElementById('toast');
    t.textContent = msg; t.className = 'show' + (err ? ' err' : '');
    clearTimeout(this.timer); this.timer = setTimeout(() => t.className = '', 3200);
  }
}

new App().start();
