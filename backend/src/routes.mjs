import express from "express";
import { validationToken, optionalAuth, roleGuard, upload } from "./midleware.mjs";
import {
    controlerRegister, controlerLogin, controlerMe, controlerKategori, controlerPublik, controlerSaya,
    controlerDetail, controlerBuatLaporan, controlerAdminList, controlerAdminRekap, controlerAdminPetugas,
    controlerAdminUpdate, controlerTugas, controlerTugasUpdate,
} from "./controler.mjs";

const route = express.Router();

route.get("/", (req, res) => res.json({ status: "berhasil", result: "PEKA Desa API" }));

// auth
route.post("/auth/register", controlerRegister);
route.post("/auth/login", controlerLogin);
route.get("/auth/me", validationToken, controlerMe);

// umum
route.get("/kategori", controlerKategori);
route.get("/laporan/publik", controlerPublik);
route.get("/laporan/saya", validationToken, roleGuard("warga"), controlerSaya);
route.post("/laporan", validationToken, roleGuard("warga"), upload.single("foto"), controlerBuatLaporan);
route.get("/laporan/:id", optionalAuth, controlerDetail);

// admin
route.get("/admin/laporan", validationToken, roleGuard("admin"), controlerAdminList);
route.get("/admin/rekap", validationToken, roleGuard("admin"), controlerAdminRekap);
route.get("/admin/petugas", validationToken, roleGuard("admin"), controlerAdminPetugas);
route.patch("/admin/laporan/:id", validationToken, roleGuard("admin"), controlerAdminUpdate);

// petugas
route.get("/petugas/tugas", validationToken, roleGuard("petugas"), controlerTugas);
route.patch("/petugas/tugas/:id", validationToken, roleGuard("petugas"), controlerTugasUpdate);

export default route;
