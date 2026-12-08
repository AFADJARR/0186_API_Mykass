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
