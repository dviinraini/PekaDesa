import { z } from "zod";
import {
    registerUser, loginUser, listKategori, listPetugas, createLaporan, listPublik, listSaya,
    detailLaporan, listAdmin, rekapAdmin, updateAdmin, listTugas, updateTugas,
} from "./service.mjs";

const PRIORITAS = z.enum(["darurat", "segera", "terjadwal"]);
const STATUS = z.enum(["Diterima", "Diproses", "Selesai"]);
const idParam = z.object({ id: z.string().uuid() });

const validationRegister = z.object({
    nama: z.string().trim().min(3).max(60),
    email: z.string().trim().email(),
    password: z.string().min(8, "Kata sandi minimal 8 karakter").max(72),
    no_hp: z.string().trim().regex(/^[0-9+]{8,15}$/, "Nomor HP tidak valid").optional().or(z.literal("")),
});
const validationLogin = z.object({ email: z.string().trim().email(), password: z.string().min(1) });
const validationLaporan = z.object({
    kategori_id: z.coerce.number().int().positive(),
    judul: z.string().trim().min(5).max(80),
    deskripsi: z.string().trim().min(10).max(2000),
    prioritas: PRIORITAS,
    lokasi: z.string().trim().min(3).max(200),
});
const validationAdminFilter = z.object({
    prioritas: PRIORITAS.optional(),
    status: STATUS.optional(),
    kategori_id: z.coerce.number().int().positive().optional(),
});
const validationAdminUpdate = z.object({
    prioritas: PRIORITAS.optional(),
    status: STATUS.optional(),
    petugas_id: z.string().uuid().optional(),
    catatan: z.string().trim().max(500).optional(),
});
const validationTugas = z.object({
    status: z.enum(["Diproses", "Selesai"]).optional(),
    catatan: z.string().trim().max(500).optional(),
});

const ok = (res, result, code = 200) => res.status(code).json({ status: "berhasil", result });

export const controlerRegister = async (req, res) => ok(res, await registerUser(validationRegister.parse(req.body)), 201);
export const controlerLogin = async (req, res) => ok(res, await loginUser(validationLogin.parse(req.body)));
export const controlerMe = async (req, res) => ok(res, req.user);

export const controlerKategori = async (req, res) => ok(res, await listKategori());
export const controlerPublik = async (req, res) => ok(res, await listPublik());
export const controlerSaya = async (req, res) => ok(res, await listSaya(req.user.userId));
export const controlerDetail = async (req, res) => {
    const { id } = idParam.parse(req.params);
    return ok(res, await detailLaporan(id, req.user));
};
export const controlerBuatLaporan = async (req, res) => {
    const data = validationLaporan.parse(req.body);
    return ok(res, await createLaporan(req.user.userId, data, req.file), 201);
};

export const controlerAdminList = async (req, res) => ok(res, await listAdmin(validationAdminFilter.parse(req.query)));
export const controlerAdminRekap = async (req, res) => ok(res, await rekapAdmin());
export const controlerAdminPetugas = async (req, res) => ok(res, await listPetugas());
export const controlerAdminUpdate = async (req, res) => {
    const { id } = idParam.parse(req.params);
    return ok(res, await updateAdmin(id, validationAdminUpdate.parse(req.body)));
};

export const controlerTugas = async (req, res) => ok(res, await listTugas(req.user.userId));
export const controlerTugasUpdate = async (req, res) => {
    const { id } = idParam.parse(req.params);
    return ok(res, await updateTugas(id, req.user.userId, validationTugas.parse(req.body)));
};
