const pool = require("../config/db");

const formatTanggal = /^\d{4}-\d{2}-\d{2}$/;

const dasar = `
  SELECT e.id_pengeluaran, e.id_kategori, e.created_by, e.judul, e.jumlah, e.tanggal, e.catatan,
         k.nama AS nama_kategori
  FROM pengeluaran e
  JOIN kategori_pengeluaran k ON k.id_kategori = e.id_kategori`;

const serverError = (res, err) => {
  console.error(err);
  res.status(500).json({ pesan: "Terjadi kesalahan server" });
};

async function validasi(body) {
  const { id_kategori, judul, jumlah, tanggal } = body;
  if (!id_kategori || !judul || jumlah === undefined || !tanggal) {
    return "Kategori, judul, jumlah, dan tanggal wajib diisi";
  }
  if (!Number.isInteger(Number(jumlah)) || Number(jumlah) <= 0) {
    return "Jumlah harus berupa angka bulat lebih dari 0";
  }
  if (!formatTanggal.test(tanggal)) {
    return "Format tanggal harus yyyy-MM-dd";
  }
  const [kategori] = await pool.query(
    "SELECT id_kategori FROM kategori_pengeluaran WHERE id_kategori = ?",
    [id_kategori],
  );
  if (kategori.length === 0) {
    return "Kategori tidak ditemukan";
  }
  return null;
}

exports.semua = async (req, res) => {
  try {
    const kondisi = [];
    const nilai = [];
    if (req.query.id_kategori) {
      kondisi.push("e.id_kategori = ?");
      nilai.push(req.query.id_kategori);
    }
        if (req.query.search) {
          kondisi.push("(e.judul LIKE ? OR e.catatan LIKE ?)");
          nilai.push(`%${req.query.search}%`, `%${req.query.search}%`);
        }

    const where = kondisi.length ? `WHERE ${kondisi.join(" AND ")}` : "";
    const [baris] = await pool.query(
      `${dasar} ${where} ORDER BY e.tanggal DESC, e.id_pengeluaran DESC`,
      nilai,
    );
    res.json(baris);
  } catch (err) {
    serverError(res, err);
  }
};

exports.detail = async (req, res) => {
  try {
    const [baris] = await pool.query(`${dasar} WHERE e.id_pengeluaran = ?`, [
      req.params.id,
    ]);
    if (baris.length === 0) {
      return res.status(404).json({ pesan: "Pengeluaran tidak ditemukan" });
    }
    res.json(baris[0]);
  } catch (err) {
    serverError(res, err);
  }
};

exports.tambah = async (req, res) => {
  try {
    const galat = await validasi(req.body);
    if (galat) return res.status(400).json({ pesan: galat });

    const { id_kategori, judul, jumlah, tanggal, catatan } = req.body;
    const [hasil] = await pool.query(
      `INSERT INTO pengeluaran (id_kategori, created_by, judul, jumlah, tanggal, catatan)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id_kategori, req.user.id_users, judul, jumlah, tanggal, catatan || null],
    );
    const [baris] = await pool.query(`${dasar} WHERE e.id_pengeluaran = ?`, [
      hasil.insertId,
    ]);
    res.status(201).json(baris[0]);
  } catch (err) {
    serverError(res, err);
  }
};

exports.ubah = async (req, res) => {
  try {
    const galat = await validasi(req.body);
    if (galat) return res.status(400).json({ pesan: galat });

    const { id_kategori, judul, jumlah, tanggal, catatan } = req.body;
    const [hasil] = await pool.query(
      `UPDATE pengeluaran
       SET id_kategori = ?, judul = ?, jumlah = ?, tanggal = ?, catatan = ?
       WHERE id_pengeluaran = ?`,
      [id_kategori, judul, jumlah, tanggal, catatan || null, req.params.id],
    );
    if (hasil.affectedRows === 0) {
      return res.status(404).json({ pesan: "Pengeluaran tidak ditemukan" });
    }
    const [baris] = await pool.query(`${dasar} WHERE e.id_pengeluaran = ?`, [
      req.params.id,
    ]);
    res.json(baris[0]);
  } catch (err) {
    serverError(res, err);
  }
};

exports.hapus = async (req, res) => {
  try {
    const [hasil] = await pool.query(
      "DELETE FROM pengeluaran WHERE id_pengeluaran = ?",
      [req.params.id],
    );
    if (hasil.affectedRows === 0) {
      return res.status(404).json({ pesan: "Pengeluaran tidak ditemukan" });
    }
    res.status(204).end();
  } catch (err) {
    serverError(res, err);
  }
};
