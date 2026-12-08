const pool = require("../config/db");

const kolom = "id_users, nama, email, peran";

exports.semua = async (req, res) => {
  try {
    const [baris] = await pool.query(
      `SELECT ${kolom} FROM users WHERE peran = 'Anggota' ORDER BY nama`,
    );
    res.json(baris);
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  }
};

exports.detail = async (req, res) => {
  try {
    const [baris] = await pool.query(
      `SELECT ${kolom} FROM users WHERE id_users = ? AND peran = 'Anggota'`,
      [req.params.id],
    );
    if (baris.length === 0) {
      return res.status(404).json({ pesan: "Anggota tidak ditemukan" });
    }
    res.json(baris[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  }
};
