const pool = require("../config/db");

const formatTanggal = /^\d{4}-\d{2}-\d{2}$/;

function validasi(body) {
  const { nama, nominal, jatuh_tempo } = body;
  if (!nama || nominal === undefined || !jatuh_tempo) {
    return "Nama, nominal, dan jatuh tempo wajib diisi";
  }
  if (!Number.isInteger(Number(nominal)) || Number(nominal) <= 0) {
    return "Nominal harus berupa angka bulat lebih dari 0";
  }
  if (!formatTanggal.test(jatuh_tempo)) {
    return "Format jatuh tempo harus yyyy-MM-dd";
  }
  return null;
}

exports.semua = async (req, res) => {
  try {
    const cari = `%${req.query.search || ""}%`;
    const [baris] = await pool.query(
      "SELECT * FROM iuran WHERE nama LIKE ? ORDER BY jatuh_tempo DESC, id_iuran DESC",
      [cari],
    );
    res.json(baris);
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  }
};
exports.detail = async (req, res) => {
  try {
    const [baris] = await pool.query("SELECT * FROM iuran WHERE id_iuran = ?", [
      req.params.id,
    ]);
    if (baris.length === 0) {
      return res.status(404).json({ pesan: "Iuran tidak ditemukan" });
    }
    res.json(baris[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  }
};

exports.tambah = async (req, res) => {
  const galat = validasi(req.body);
  if (galat) return res.status(400).json({ pesan: galat });

  const { nama, nominal, jatuh_tempo } = req.body;
  const koneksi = await pool.getConnection();
  try {
    await koneksi.beginTransaction();

    const [hasil] = await koneksi.query(
      "INSERT INTO iuran (nama, nominal, jatuh_tempo, created_by) VALUES (?, ?, ?, ?)",
      [nama, nominal, jatuh_tempo, req.user.id_users],
    );

    // tagihan otomatis untuk setiap anggota
    await koneksi.query(
      `INSERT INTO pembayaran (id_users, id_iuran)
       SELECT id_users, ? FROM users WHERE peran = 'Anggota'`,
      [hasil.insertId],
    );

    await koneksi.commit();
    res.status(201).json({
      id_iuran: hasil.insertId,
      nama,
      nominal: Number(nominal),
      jatuh_tempo,
      created_by: req.user.id_users,
    });
  } catch (err) {
    await koneksi.rollback();
    console.error(err);
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  } finally {
    koneksi.release();
  }
};

exports.ubah = async (req, res) => {
  const galat = validasi(req.body);
  if (galat) return res.status(400).json({ pesan: galat });

  try {
    const { nama, nominal, jatuh_tempo } = req.body;
    const [hasil] = await pool.query(
      "UPDATE iuran SET nama = ?, nominal = ?, jatuh_tempo = ? WHERE id_iuran = ?",
      [nama, nominal, jatuh_tempo, req.params.id],
    );
    if (hasil.affectedRows === 0) {
      return res.status(404).json({ pesan: "Iuran tidak ditemukan" });
    }
    const [baris] = await pool.query("SELECT * FROM iuran WHERE id_iuran = ?", [
      req.params.id,
    ]);
    res.json(baris[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  }
};

exports.hapus = async (req, res) => {
  try {
    const [lunas] = await pool.query(
      `SELECT COUNT(*) AS jumlah FROM pembayaran WHERE id_iuran = ? AND status = 'lunas'`,
      [req.params.id],
    );
    if (lunas[0].jumlah > 0) {
      return res
        .status(409)
        .json({
          pesan: "Iuran sudah memiliki pembayaran lunas, tidak bisa dihapus",
        });
    }
    const [hasil] = await pool.query("DELETE FROM iuran WHERE id_iuran = ?", [
      req.params.id,
    ]);
    if (hasil.affectedRows === 0) {
      return res.status(404).json({ pesan: "Iuran tidak ditemukan" });
    }
    res.status(204).end();
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  }
};
