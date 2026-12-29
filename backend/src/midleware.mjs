import { ZodError } from "zod";
import multer from "multer";
import { userFromToken } from "./service.mjs";
import { AppErors } from "./errors.mjs";

const ambilToken = (req) => {
    const header = req.headers.authorization || "";
    return header.startsWith("Bearer ") ? header.slice(7) : null;
};

export const validationToken = async (req, res, next) => {
    const token = ambilToken(req);
    if (!token) throw new AppErors("Silakan login terlebih dahulu", 401, "Unauthorized");
    const user = await userFromToken(token);
    if (!user) throw new AppErors("Sesi tidak valid atau sudah habis, login ulang", 401, "Unauthorized");
    req.user = user;
    next();
};

// Untuk halaman yang boleh dibuka tanpa login tapi isinya bergantung pada siapa yang membuka
export const optionalAuth = async (req, res, next) => {
    const token = ambilToken(req);
    req.user = token ? await userFromToken(token).catch(() => null) : null;
    next();
};

export const roleGuard = (...roles) => (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
        throw new AppErors("Anda tidak punya akses ke halaman ini", 403, "Forbidden");
    }
    next();
};

export const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 3 * 1024 * 1024, files: 1 },
    fileFilter: (req, file, cb) => {
        if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) return cb(null, true);
        cb(new AppErors("Foto harus berformat JPG, PNG, atau WebP", 400, "Bad Request"));
    },
});

export const globalErorHandling = (err, req, res, next) => {
    let status = err.status || 500;
    let type = err.type || "INTERNAL_SERVER_ERROR";
    let message = err.message;
    let details = err.details || null;

    if (err instanceof ZodError) {
        status = 400; type = "VALIDATION_ERROR"; message = "Data yang dikirim belum sesuai";
        details = err.issues.map((i) => ({ field: i.path.join("."), pesan: i.message }));
    } else if (err instanceof multer.MulterError) {
        status = err.code === "LIMIT_FILE_SIZE" ? 413 : 400; type = "UPLOAD_ERROR";
        message = err.code === "LIMIT_FILE_SIZE" ? "Ukuran foto maksimal 3 MB" : "Unggahan tidak valid";
    } else if (err.code === "P2002") {
        status = 409; type = "Conflict"; message = "Data sudah ada";
    } else if (err.code === "P2025") {
        status = 404; type = "Not Found"; message = "Data tidak ditemukan";
    } else if (err.code === "P2003") {
        status = 400; type = "Bad Request"; message = "Data terkait tidak valid";
    } else if (!err.operational) {
        console.error(err);
        status = 500; type = "INTERNAL_SERVER_ERROR"; message = "Terjadi kesalahan pada server"; details = null;
    }
    return res.status(status).json({ status: "gagal", statusCode: status, error: type, message, details });
};
