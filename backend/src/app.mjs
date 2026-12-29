import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import route from "./routes.mjs";
import { globalErorHandling } from "./midleware.mjs";
import { AppErors } from "./errors.mjs";

const app = express();
const origins = (process.env.CORS_ORIGIN || "").split(",").map((s) => s.trim()).filter(Boolean);

app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: origins, allowedHeaders: ["Content-Type", "Authorization"] }));
app.use(express.json({ limit: "100kb" }));

app.use("/", route);
app.use((req, res) => { throw new AppErors("Rute tidak ditemukan", 404, "Not Found"); });
app.use(globalErorHandling);

export default app;
