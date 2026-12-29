-- Jalankan manual di Supabase: SQL Editor > New query > paste > Run

create type role_user         as enum ('warga', 'admin', 'petugas');
create type jenis_laporan     as enum ('pengaduan', 'pengajuan');
create type prioritas_laporan as enum ('darurat', 'segera', 'terjadwal');
create type status_laporan    as enum ('Diterima', 'Diproses', 'Selesai');

create table profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  nama       text not null,
  no_hp      text,
  role       role_user not null default 'warga',
  created_at timestamptz not null default now()
);

create table kategori (
  id    serial primary key,
  nama  text not null unique,
  jenis jenis_laporan not null
);

create table laporan (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles(id),
  jenis       jenis_laporan not null,
  kategori_id int not null references kategori(id),
  judul       text not null,
  deskripsi   text not null,
  foto_url    text,
  lokasi      text not null,
  prioritas   prioritas_laporan not null,
  status      status_laporan not null default 'Diterima',
  petugas_id  uuid references profiles(id),
  created_at  timestamptz not null default now()
);
create index laporan_status_prioritas_idx on laporan (status, prioritas);
create index laporan_user_idx    on laporan (user_id);
create index laporan_petugas_idx on laporan (petugas_id);

create table riwayat_status (
  id         serial primary key,
  laporan_id uuid not null references laporan(id) on delete cascade,
  status     status_laporan not null,
  catatan    text,
  waktu      timestamptz not null default now()
);
create index riwayat_laporan_idx on riwayat_status (laporan_id);

-- RLS aktif TANPA policy = akses lewat API publik Supabase (anon key) ditolak semua.
-- Express + Prisma memakai role postgres yang melewati RLS, jadi aplikasi tetap jalan.
alter table profiles       enable row level security;
alter table kategori       enable row level security;
alter table laporan        enable row level security;
alter table riwayat_status enable row level security;

insert into kategori (nama, jenis) values
  ('Sampah','pengaduan'), ('Lampu Jalan','pengaduan'), ('Jalan Rusak','pengaduan'), ('Drainase','pengaduan'),
  ('Keamanan dan Ketertiban','pengaduan'), ('Kebisingan','pengaduan'),
  ('Pelayanan Perangkat Desa','pengaduan'), ('Pengaduan Lainnya','pengaduan'),
  ('Bantuan Sosial (Bansos)','pengajuan'), ('Surat Keterangan','pengajuan'), ('Layanan Lainnya','pengajuan');

-- Setelah itu: buat bucket Storage publik bernama "laporan-foto" (Storage > New bucket).
-- Untuk membuat admin/petugas: daftar lewat aplikasi, lalu ubah kolom role di tabel profiles.
