const pool = require("../config/db");

exports.semua = async (req, res) => {
  try {
    const [baris] = await pool.query(
      "SELECT * FROM kategori_pengeluaran ORDER BY id_kategori",
    );
    res.json(baris);
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  }
};

exports.tambah = async (req, res) => {
  try {
    const { nama_kategori } = req.body;
    if (!nama_kategori) {
      return res.status(400).json({ pesan: "Nama kategori wajib diisi" });
    }
    const [hasil] = await pool.query(
      "INSERT INTO kategori_pengeluaran (nama_kategori) VALUES (?)",
      [nama_kategori],
    );
    res.status(201).json({ id_kategori: hasil.insertId, nama_kategori });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  }
};
