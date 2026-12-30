require("dotenv").config();
const express = require("express");
const cors = require("cors");
const pool = require("./src/config/db");

const app = express();
app.use(cors());
app.use(express.json());

// Format galat sesuai SRS 4.4: { "success": false, "message": "..." }
app.use((req, res, next) => {
  const kirim = res.json.bind(res);
  res.json = (isi) => {
    if (res.statusCode >= 400 && isi && isi.pesan !== undefined) {
      return kirim({ success: false, message: isi.pesan });
    }
    return kirim(isi);
  };
  next();
});

app.use("/api/auth", require("./src/routes/authRoutes"));
app.use("/api/kategori", require("./src/routes/kategoriRoutes"));
app.use("/api/users", require("./src/routes/userRoutes"));
app.use("/api/iuran", require("./src/routes/iuranRoutes"));
app.use("/api/pembayaran", require("./src/routes/pembayaranRoutes"));
app.use("/api/pengeluaran", require("./src/routes/pengeluaranRoutes"));
app.use("/api/ringkasan", require("./src/routes/ringkasanRoutes"));

app.get("/api/ping", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ status: "ok", database: "terhubung" });
  } catch (err) {
    res.status(500).json({ status: "error", pesan: err.message });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server MyKass berjalan di port ${PORT}`);
});
