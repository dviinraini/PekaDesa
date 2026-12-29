import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import pg from "pg";
import { createClient } from "@supabase/supabase-js";
import { AppErors } from "./errors.mjs";

const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const optSupabase = { auth: { persistSession: false, autoRefreshToken: false } };
const supabaseAdmin = createClient(
    process.env.SUPABASE_URL || "http://localhost",
    process.env.SUPABASE_SERVICE_ROLE_KEY || "missing",
    optSupabase
);
const BUCKET = process.env.SUPABASE_BUCKET || "laporan-foto";

const URUT_PRIORITAS = { darurat: 0, segera: 1, terjadwal: 2 };
const URUT_STATUS = { Diterima: 0, Diproses: 1, Selesai: 2 };

const selectLaporan = {
    id: true, jenis: true, judul: true, deskripsi: true, foto_url: true, lokasi: true,
    prioritas: true, status: true, created_at: true, user_id: true, petugas_id: true,
    kategori: { select: { id: true, nama: true, jenis: true } },
    petugas: { select: { id: true, nama: true } },
};

// belum selesai dulu -> paling darurat -> terbaru
export function urutkanLaporan(list) {
    return [...list].sort((a, b) => {
        const sa = a.status === "Selesai" ? 1 : 0;
        const sb = b.status === "Selesai" ? 1 : 0;
        if (sa !== sb) return sa - sb;
        if (a.prioritas !== b.prioritas) return URUT_PRIORITAS[a.prioritas] - URUT_PRIORITAS[b.prioritas];
        return new Date(b.created_at) - new Date(a.created_at);
    });
}

// ---------- AUTH ----------
export async function registerUser({ nama, email, password, no_hp }) {
    const { data, error } = await supabaseAdmin.auth.admin.createUser({
        email, password, email_confirm: true,
    });
    if (error) {
        if (/already|registered|exists/i.test(error.message)) {
            throw new AppErors("Email sudah terdaftar", 409, "Conflict");
        }
        throw new AppErors(error.message, 400, "Bad Request");
    }
    try {
        return await prisma.profiles.create({
            data: { id: data.user.id, nama, no_hp: no_hp || null, role: "warga" },
            select: { id: true, nama: true, role: true },
        });
    } catch (error) {
        await supabaseAdmin.auth.admin.deleteUser(data.user.id); // batalkan akun yatim
        throw error;
    }
}

export async function loginUser({ email, password }) {
    const client = createClient(
        process.env.SUPABASE_URL || "http://localhost",
        process.env.SUPABASE_ANON_KEY || "missing",
        optSupabase
    );
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error || !data?.session) {
        throw new AppErors("Email atau kata sandi salah", 401, "Unauthorized");
    }
    const profile = await prisma.profiles.findUnique({ where: { id: data.user.id } });
    if (!profile) throw new AppErors("Profil akun tidak ditemukan", 403, "Forbidden");
    return {
        token: data.session.access_token,
        user: { id: profile.id, nama: profile.nama, role: profile.role },
    };
}

export async function userFromToken(token) {
    const { data, error } = await supabaseAdmin.auth.getUser(token);
    if (error || !data?.user) return null;
    const profile = await prisma.profiles.findUnique({ where: { id: data.user.id } });
    if (!profile) return null;
    return { userId: profile.id, nama: profile.nama, role: profile.role };
}

// ---------- DATA UMUM ----------
export const listKategori = () => prisma.kategori.findMany({ orderBy: { id: "asc" } });

export const listPetugas = () =>
    prisma.profiles.findMany({
        where: { role: "petugas" },
        select: { id: true, nama: true },
        orderBy: { nama: "asc" },
    });

export async function uploadFoto(userId, file) {
    const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[file.mimetype];
    const path = `${userId}/${Date.now()}.${ext}`;
    const { error } = await supabaseAdmin.storage
        .from(BUCKET)
        .upload(path, file.buffer, { contentType: file.mimetype });
    if (error) throw new AppErors("Gagal mengunggah foto", 502, "Upload Failed", error.message);
    return supabaseAdmin.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}

// ---------- LAPORAN ----------
export async function createLaporan(userId, data, file) {
    // Jenis (pengaduan/pengajuan) ditentukan oleh kategori, bukan oleh kiriman klien
    const kat = await prisma.kategori.findUnique({ where: { id: data.kategori_id } });
    if (!kat) throw new AppErors("Kategori tidak ditemukan", 422, "Unprocessable");
    if (file && kat.jenis !== "pengaduan") throw new AppErors("Lampiran foto hanya untuk pengaduan", 422, "Unprocessable");
    const foto_url = file ? await uploadFoto(userId, file) : null;
    return prisma.$transaction(async (tx) => {
        const laporan = await tx.laporan.create({
            data: { ...data, jenis: kat.jenis, user_id: userId, foto_url },
            select: { id: true, status: true, prioritas: true },
        });
        await tx.riwayat_status.create({
            data: { laporan_id: laporan.id, status: "Diterima", catatan: "Laporan diterima" },
        });
        return laporan;
    });
}

// Pengajuan (misal bansos) bersifat pribadi, jadi tidak tampil di daftar publik.
export async function listPublik() {
    const rows = await prisma.laporan.findMany({
        where: { jenis: "pengaduan" },
        select: { ...selectLaporan, user_id: false, petugas_id: false, petugas: false },
    });
    return urutkanLaporan(rows);
}

export async function listSaya(userId) {
    const rows = await prisma.laporan.findMany({
        where: { user_id: userId },
        select: selectLaporan,
    });
    return urutkanLaporan(rows);
}

export async function detailLaporan(id, user) {
    const row = await prisma.laporan.findUnique({
        where: { id },
        select: {
            ...selectLaporan,
            pelapor: { select: { nama: true } },
            riwayat: { orderBy: { waktu: "asc" }, select: { id: true, status: true, catatan: true, waktu: true } },
        },
    });
    const boleh =
        row &&
        (row.jenis === "pengaduan" ||
            (user && (user.role === "admin" || row.user_id === user.userId || row.petugas_id === user.userId)));
    if (!boleh) throw new AppErors("Laporan tidak ditemukan", 404, "Not Found");

    const pemilik = user && (user.role === "admin" || row.user_id === user.userId || row.petugas_id === user.userId);
    if (!pemilik) delete row.pelapor; // nama pelapor hanya untuk pemilik dan admin
    delete row.user_id;
    return row;
}

// ---------- ADMIN ----------
export async function listAdmin({ prioritas, status, kategori_id }) {
    const where = {};
    if (prioritas) where.prioritas = prioritas;
    if (status) where.status = status;
    if (kategori_id) where.kategori_id = kategori_id;
    const rows = await prisma.laporan.findMany({
        where,
        select: { ...selectLaporan, pelapor: { select: { nama: true } } },
    });
    return urutkanLaporan(rows);
}

export async function rekapAdmin() {
    const [kategori, perKategori, perStatus, daruratAktif, total] = await Promise.all([
        listKategori(),
        prisma.laporan.groupBy({ by: ["kategori_id"], _count: { _all: true } }),
        prisma.laporan.groupBy({ by: ["status"], _count: { _all: true } }),
        prisma.laporan.count({ where: { prioritas: "darurat", status: { not: "Selesai" } } }),
        prisma.laporan.count(),
    ]);
    const hitung = new Map(perKategori.map((r) => [r.kategori_id, r._count._all]));
    return {
        total,
        darurat_aktif: daruratAktif,
        per_status: Object.fromEntries(perStatus.map((r) => [r.status, r._count._all])),
        per_kategori: kategori.map((k) => ({ id: k.id, nama: k.nama, jumlah: hitung.get(k.id) || 0 })),
    };
}

export async function updateAdmin(id, body) {
    return prisma.$transaction(async (tx) => {
        const lama = await tx.laporan.findUnique({ where: { id } });
        if (!lama) throw new AppErors("Laporan tidak ditemukan", 404, "Not Found");
        if (lama.status === "Selesai") throw new AppErors("Laporan sudah selesai dan tidak bisa diubah", 409, "Conflict");

        const data = {};
        const catatanLog = [];
        let statusAkhir = lama.status;

        if (body.petugas_id && body.petugas_id !== lama.petugas_id) {
            const p = await tx.profiles.findUnique({ where: { id: body.petugas_id } });
            if (!p || p.role !== "petugas") throw new AppErors("Petugas tidak valid", 400, "Bad Request");
            data.petugas_id = p.id;
            catatanLog.push(`Ditugaskan kepada ${p.nama}`);
            if (lama.status === "Diterima" && !body.status) statusAkhir = "Diproses";
        }
        if (body.status && body.status !== lama.status) {
            if (URUT_STATUS[body.status] < URUT_STATUS[lama.status]) {
                throw new AppErors("Status tidak boleh mundur", 400, "Bad Request");
            }
            statusAkhir = body.status;
        }
        if (statusAkhir === "Diproses" && !data.petugas_id && !lama.petugas_id) {
            throw new AppErors("Tugaskan petugas sebelum status Diproses", 400, "Bad Request");
        }
        if (statusAkhir === "Selesai" && !body.catatan) {
            throw new AppErors("Catatan penanganan wajib diisi saat menyelesaikan laporan", 400, "Bad Request");
        }
        if (body.prioritas && body.prioritas !== lama.prioritas) {
            data.prioritas = body.prioritas;
            catatanLog.unshift(`Prioritas diubah menjadi ${body.prioritas[0].toUpperCase()}${body.prioritas.slice(1)}`);
        }
        if (statusAkhir !== lama.status) data.status = statusAkhir;

        if (Object.keys(data).length === 0 && !body.catatan) {
            throw new AppErors("Tidak ada perubahan", 400, "Bad Request");
        }
        const catatan = [...catatanLog, body.catatan].filter(Boolean).join(". ") || null;
        const baru = await tx.laporan.update({ where: { id }, data, select: { id: true, status: true, prioritas: true } });
        await tx.riwayat_status.create({ data: { laporan_id: id, status: statusAkhir, catatan } });
        return baru;
    });
}

// ---------- PETUGAS ----------
export async function listTugas(petugasId) {
    const rows = await prisma.laporan.findMany({
        where: { petugas_id: petugasId },
        select: selectLaporan,
    });
    return urutkanLaporan(rows);
}

export async function updateTugas(id, petugasId, { status, catatan }) {
    return prisma.$transaction(async (tx) => {
        const lama = await tx.laporan.findUnique({ where: { id } });
        if (!lama || lama.petugas_id !== petugasId) throw new AppErors("Tugas tidak ditemukan", 404, "Not Found");
        if (lama.status === "Selesai") throw new AppErors("Tugas sudah selesai", 409, "Conflict");

        const statusAkhir = status || lama.status;
        if (URUT_STATUS[statusAkhir] < URUT_STATUS[lama.status]) throw new AppErors("Status tidak boleh mundur", 400, "Bad Request");
        if (statusAkhir === "Selesai" && !catatan) throw new AppErors("Catatan penanganan wajib diisi saat menyelesaikan tugas", 400, "Bad Request");
        if (statusAkhir === lama.status && !catatan) throw new AppErors("Tidak ada perubahan", 400, "Bad Request");

        const baru = await tx.laporan.update({ where: { id }, data: { status: statusAkhir }, select: { id: true, status: true } });
        await tx.riwayat_status.create({ data: { laporan_id: id, status: statusAkhir, catatan: catatan || null } });
        return baru;
    });
}
