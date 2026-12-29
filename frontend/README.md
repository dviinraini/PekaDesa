# PEKA Desa - Frontend

HTML, CSS, JavaScript murni (ES Modules), satu halaman dengan routing hash (`#/lapor`, `#/admin`, ...).
Tampilan dan susunan kelas (App, Page, models, backend) mengikuti website preview.

- `js/config.js`: `USE_API: true` memakai backend Express, `false` memakai mode demo (data di browser,
  akun demo tertera di halaman masuk). Isi `API_URL` dengan alamat backend.
- `js/backend.js`: `ApiBackend` (Express + Prisma + Supabase) dan `DemoBackend`, kontrak method sama.
- Jalankan dengan server statis (modul ES tidak jalan lewat file://): `php -S localhost:8000`,
  `npx serve .`, atau Live Server. Tidak perlu build. Deploy ke Vercel sebagai project statis.
