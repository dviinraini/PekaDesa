import app from "./app.mjs";

const port = process.env.PORT || 8080;
app.listen(port, "0.0.0.0", () => {
    console.log(`PEKA Desa API jalan di port ${port}`);
});
