const pool = require("../config/db");

const kolom = "id_users, nama, email, peran";

exports.semua = async (req, res) => {
  try {
    const cari = `%${req.query.search || ""}%`;
    const [baris] = await pool.query(
      `SELECT ${kolom} FROM users
       WHERE peran = 'Anggota' AND (nama LIKE ? OR email LIKE ?)
       ORDER BY nama`,
      [cari, cari],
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

exports.ubah = async (req, res) => {
  try {
    const { nama, email } = req.body;
    if (!nama || !email) {
      return res.status(400).json({ pesan: "Nama dan email wajib diisi" });
    }
    const [dobel] = await pool.query(
      "SELECT id_users FROM users WHERE email = ? AND id_users <> ?",
      [email, req.params.id],
    );
    if (dobel.length > 0) {
      return res.status(409).json({ pesan: "Email sudah dipakai" });
    }
    const [hasil] = await pool.query(
      `UPDATE users SET nama = ?, email = ? WHERE id_users = ? AND peran = 'Anggota'`,
      [nama, email, req.params.id],
    );
    if (hasil.affectedRows === 0) {
      return res.status(404).json({ pesan: "Anggota tidak ditemukan" });
    }
    res.json({
      id_users: Number(req.params.id),
      nama,
      email,
      peran: "Anggota",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  }
};

exports.hapus = async (req, res) => {
  try {
    const [lunas] = await pool.query(
      `SELECT COUNT(*) AS jumlah FROM pembayaran WHERE id_users = ? AND status = 'lunas'`,
      [req.params.id],
    );
    if (lunas[0].jumlah > 0) {
      return res
        .status(409)
        .json({
          pesan: "Anggota memiliki pembayaran lunas, tidak bisa dihapus",
        });
    }
    const [hasil] = await pool.query(
      `DELETE FROM users WHERE id_users = ? AND peran = 'Anggota'`,
      [req.params.id],
    );
    if (hasil.affectedRows === 0) {
      return res.status(404).json({ pesan: "Anggota tidak ditemukan" });
    }
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  }
};
