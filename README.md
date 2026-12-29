# PEKA Desa

Aplikasi web pengaduan dan pengajuan warga desa. Dua folder terpisah, masing-masing bisa jadi repo sendiri
(seperti W-Shoes_ECOMMERCE dan ECOMERCE-BACKND-API):

- `frontend/`  HTML + CSS + JavaScript (ES Modules)
- `backend/`   Express 5 + Prisma 7 + Supabase (PostgreSQL, Auth, Storage)

## Urutan menjalankan

1. Supabase: buka SQL Editor, jalankan `backend/supabase/schema.sql` (jika versi lama sudah terlanjur dipakai, jalankan `002_kategori_jenis.sql`). Lalu Storage > New bucket,
   nama `laporan-foto`, centang Public.
2. Backend: `cd backend && cp .env.example .env`, isi nilainya, lalu `npm install` dan `npm run dev`.
   Jika memakai database yang sudah Anda ubah sendiri, jalankan `npm run db:pull` lalu `npx prisma generate`
   untuk menyamakan `schema.prisma`.
3. Frontend: ubah `API_URL` di `frontend/js/config.js`, lalu jalankan `php -S localhost:8000` atau Live Server di folder `frontend`.
4. Buat admin/petugas: daftar akun lewat aplikasi, lalu ubah kolom `role` di tabel `profiles`
   (Table Editor) menjadi `admin` atau `petugas`.

## Deploy ke Vercel

Backend sudah punya `vercel.json` dan `api/index.mjs`. Isi environment variable yang sama dengan `.env`,
dan tambahkan domain frontend ke `CORS_ORIGIN`. Frontend: deploy sebagai project statis.
