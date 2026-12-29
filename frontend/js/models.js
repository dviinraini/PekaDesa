// Model & helper tampilan
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmtWaktu = t => new Date(t).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

export class Laporan {
  static STATUS = ['Diterima', 'Diproses', 'Selesai'];
  static PRIORITAS = {
    darurat: ['Darurat', 'Bahaya atau mengancam keselamatan, perlu ditangani hari ini'],
    segera: ['Segera', 'Mengganggu aktivitas, perlu ditangani dalam beberapa hari'],
    terjadwal: ['Terjadwal', 'Tidak mendesak, bisa dijadwalkan'],
  };
  
  // Urutan tampilan: yang belum selesai dulu, lalu paling darurat, lalu terbaru
  static byPrioritas = (a, b) => (a.selesai - b.selesai)
    || (Object.keys(Laporan.PRIORITAS).indexOf(a.prio) - Object.keys(Laporan.PRIORITAS).indexOf(b.prio))
    || b.created_at.localeCompare(a.created_at);
  constructor(data) { Object.assign(this, data); }
  get kategoriNama() { return this.kategori?.nama || '-'; }
  get prio() { return this.prioritas || 'terjadwal'; }
  get prioBadge() { return `<span class="badge p-${this.prio}">${Laporan.PRIORITAS[this.prio][0]}</span>`; }
  get selesai() { return this.status === 'Selesai'; }
  get tanggal() { return new Date(this.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }); }
  get badge() { return `<span class="badge ${this.status.toLowerCase()}">${this.status}</span>`; }
  card() {
    return `<a class="card report" href="#/laporan/${this.id}">
      ${this.foto_url ? `<img src="${esc(this.foto_url)}" alt="">` : ''}
      <div><div class="row">${this.badge}${this.selesai ? '' : this.prioBadge}<small>${esc(this.kategoriNama)}</small></div>
      <h3>${esc(this.judul)}</h3><p>${esc(this.lokasi)}, ${this.tanggal}</p></div></a>`;
  }
}
