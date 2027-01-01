const fs = require("fs");
const path = require("path");
const pool = require("../config/db");

const formatTanggal = /^\d{4}-\d{2}-\d{2}$/;
const folderUpload = path.resolve(__dirname, "../../uploads");

const dasarIuran = `
  SELECT i.*,
    (SELECT COUNT(*) FROM pembayaran p
       WHERE p.id_iuran = i.id_iuran AND p.status = 'lunas') AS jumlah_lunas,
    (SELECT COUNT(*) FROM pembayaran p
       WHERE p.id_iuran = i.id_iuran) AS total_tagihan
  FROM iuran i`;

const serverError = (res, err) => {
  console.error(err);
  res.status(500).json({ pesan: "Terjadi kesalahan server" });
};

function validasi(body) {
  const { nama, nominal, jatuh_tempo } = body;
  if (!nama || !nama.trim() || nominal === undefined) {
    return "Nama dan nominal wajib diisi";
  }
  if (!Number.isInteger(Number(nominal)) || Number(nominal) <= 0) {
    return "Nominal harus berupa angka bulat lebih dari 0";
  }
  if (jatuh_tempo && !formatTanggal.test(jatuh_tempo)) {
    return "Format jatuh tempo harus yyyy-MM-dd";
  }
  return null;
}

// REQ-16 + REQ-19: daftar iuran + jumlah lunas/total tagihan, bisa dicari
exports.semua = async (req, res) => {
  try {
    const cari = `%${req.query.search || ""}%`;
    const [baris] = await pool.query(
      `${dasarIuran} WHERE i.nama LIKE ? ORDER BY i.jatuh_tempo DESC, i.id_iuran DESC`,
      [cari],
    );
    res.json(baris);
  } catch (err) {
    serverError(res, err);
  }
};

exports.detail = async (req, res) => {
  try {
    const [baris] = await pool.query(`${dasarIuran} WHERE i.id_iuran = ?`, [
      req.params.id,
    ]);
    if (baris.length === 0) {
      return res.status(404).json({ pesan: "Iuran tidak ditemukan" });
    }
    res.json(baris[0]);
  } catch (err) {
    serverError(res, err);
  }
};

// REQ-15: iuran + tagihan semua anggota dalam satu transaksi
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

    await koneksi.query(
      `INSERT INTO pembayaran (id_users, id_iuran)
       SELECT id_users, ? FROM users WHERE role = 'anggota'`,
      [hasil.insertId],
    );

    await koneksi.commit();

    const [baris] = await pool.query(`${dasarIuran} WHERE i.id_iuran = ?`, [
      hasil.insertId,
    ]);
    res.status(201).json(baris[0]);
  } catch (err) {
    await koneksi.rollback();
    serverError(res, err);
  } finally {
    koneksi.release();
  }
};

// REQ-17: nominal hanya boleh berubah bila belum ada pembayaran menunggu/lunas
exports.ubah = async (req, res) => {
  const galat = validasi(req.body);
  if (galat) return res.status(400).json({ pesan: galat });

  try {
    const { nama, nominal, jatuh_tempo } = req.body;
    const [lama] = await pool.query(
      "SELECT nominal FROM iuran WHERE id_iuran = ?",
      [req.params.id],
    );
    if (lama.length === 0) {
      return res.status(404).json({ pesan: "Iuran tidak ditemukan" });
    }

    if (Number(nominal) !== Number(lama[0].nominal)) {
      const [terkunci] = await pool.query(
        `SELECT COUNT(*) AS jumlah FROM pembayaran
         WHERE id_iuran = ? AND status IN ('menunggu', 'lunas')`,
        [req.params.id],
      );
      if (terkunci[0].jumlah > 0) {
        return res.status(409).json({
          pesan:
            "Nominal tidak bisa diubah karena sudah ada pembayaran yang menunggu verifikasi atau lunas",
        });
      }
    }

    await pool.query(
      "UPDATE iuran SET nama = ?, nominal = ?, jatuh_tempo = ? WHERE id_iuran = ?",
      [nama, nominal, jatuh_tempo || null, req.params.id],
    );
    const [baris] = await pool.query(`${dasarIuran} WHERE i.id_iuran = ?`, [
      req.params.id,
    ]);
    res.json(baris[0]);
  } catch (err) {
    serverError(res, err);
  }
};

// REQ-18: seluruh pembayaran terkait ikut terhapus (memengaruhi saldo kas)
exports.hapus = async (req, res) => {
  const koneksi = await pool.getConnection();
  try {
    const [bukti] = await koneksi.query(
      "SELECT bukti_foto AS bukti FROM pembayaran WHERE id_iuran = ? AND bukti_foto IS NOT NULL",
      [req.params.id],
    );

    await koneksi.beginTransaction();
    await koneksi.query("DELETE FROM pembayaran WHERE id_iuran = ?", [
      req.params.id,
    ]);
    const [hasil] = await koneksi.query(
      "DELETE FROM iuran WHERE id_iuran = ?",
      [req.params.id],
    );
    if (hasil.affectedRows === 0) {
      await koneksi.rollback();
      return res.status(404).json({ pesan: "Iuran tidak ditemukan" });
    }
    await koneksi.commit();

    // hapus file bukti setelah transaksi berhasil
    bukti.forEach((b) => fs.unlink(path.join(folderUpload, b.bukti), () => {}));

    res.status(204).end();
  } catch (err) {
    await koneksi.rollback();
    serverError(res, err);
  } finally {
    koneksi.release();
  }
};
