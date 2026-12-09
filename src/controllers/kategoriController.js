const pool = require('../config/db');

exports.semua = async (req, res) => {
  try {
    const cari = `%${req.query.search || ""}%`;
    const [baris] = await pool.query(
      "SELECT * FROM kategori_pengeluaran WHERE nama LIKE ? ORDER BY id_kategori",
      [cari],
    );
    res.json(baris);
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  }
};
exports.tambah = async (req, res) => {
  try {
    const { nama } = req.body;
    if (!nama) {
      return res.status(400).json({ pesan: "Nama kategori wajib diisi" });
    }
    const [hasil] = await pool.query(
      "INSERT INTO kategori_pengeluaran (nama) VALUES (?)",
      [nama],
    );
    res.status(201).json({ id_kategori: hasil.insertId, nama });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ pesan: "Nama kategori sudah ada" });
    }
    console.error(err);
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  }
};

exports.ubah = async (req, res) => {
  try {
    const { nama } = req.body;
    if (!nama) {
      return res.status(400).json({ pesan: "Nama kategori wajib diisi" });
    }
    const [hasil] = await pool.query(
      "UPDATE kategori_pengeluaran SET nama = ? WHERE id_kategori = ?",
      [nama, req.params.id],
    );
    if (hasil.affectedRows === 0) {
      return res.status(404).json({ pesan: "Kategori tidak ditemukan" });
    }
    res.json({ id_kategori: Number(req.params.id), nama });
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      return res.status(409).json({ pesan: "Nama kategori sudah ada" });
    }
    console.error(err);
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  }
};

exports.hapus = async (req, res) => {
  try {
    const [dipakai] = await pool.query(
      'SELECT COUNT(*) AS jumlah FROM pengeluaran WHERE id_kategori = ?',
      [req.params.id]
    );
    if (dipakai[0].jumlah > 0) {
      return res.status(409).json({ pesan: 'Kategori masih dipakai pada pengeluaran' });
    }
    const [hasil] = await pool.query(
      'DELETE FROM kategori_pengeluaran WHERE id_kategori = ?',
      [req.params.id]
    );
    if (hasil.affectedRows === 0) {
      return res.status(404).json({ pesan: 'Kategori tidak ditemukan' });
    }
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: 'Terjadi kesalahan server' });
  }
};