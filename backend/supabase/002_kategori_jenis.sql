-- Jalankan HANYA jika schema.sql versi sebelumnya sudah terlanjur dipakai (kategori belum punya kolom jenis).
alter table kategori add column if not exists jenis jenis_laporan not null default 'pengaduan';
alter table kategori alter column jenis drop default;
insert into kategori (nama, jenis) values
  ('Keamanan dan Ketertiban','pengaduan'), ('Kebisingan','pengaduan'),
  ('Pelayanan Perangkat Desa','pengaduan'), ('Pengaduan Lainnya','pengaduan'),
  ('Bantuan Sosial (Bansos)','pengajuan'), ('Surat Keterangan','pengajuan'), ('Layanan Lainnya','pengajuan')
on conflict (nama) do nothing;
-- Kategori lama yang tidak terpakai (misalnya "Bansos") boleh dihapus manual jika belum ada laporan yang memakainya.
