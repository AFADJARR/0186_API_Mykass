const fs = require("fs");
const path = require("path");
const pool = require("../config/db");
const { folderUpload } = require("../middleware/upload");

const dasar = `
  SELECT p.id_pembayaran, p.id_users, p.id_iuran, p.status, p.tanggal_bayar, p.bukti,
         u.nama AS nama_anggota, i.nama AS nama_iuran, i.nominal, i.jatuh_tempo
  FROM pembayaran p
  JOIN users u ON u.id_users = p.id_users
  JOIN iuran i ON i.id_iuran = p.id_iuran`;

async function ambil(id) {
  const [baris] = await pool.query(`${dasar} WHERE p.id_pembayaran = ?`, [id]);
  return baris[0];
}

function hapusFile(nama) {
  if (!nama) return;
  fs.unlink(path.join(folderUpload, nama), () => {});
}

const serverError = (res, err) => {
  console.error(err);
  res.status(500).json({ pesan: "Terjadi kesalahan server" });
};

exports.semua = async (req, res) => {
  try {
    const kondisi = [];
    const nilai = [];

    if (req.user.peran === "Anggota") {
      kondisi.push("p.id_users = ?");
      nilai.push(req.user.id_users);
    } else {
      if (req.query.id_iuran) {
        kondisi.push("p.id_iuran = ?");
        nilai.push(req.query.id_iuran);
      }
      if (req.query.id_users) {
        kondisi.push("p.id_users = ?");
        nilai.push(req.query.id_users);
      }
    }
    if (req.query.status) {
      kondisi.push("p.status = ?");
      nilai.push(req.query.status);
    }
        if (req.query.search) {
          kondisi.push("(u.nama LIKE ? OR i.nama LIKE ?)");
          nilai.push(`%${req.query.search}%`, `%${req.query.search}%`);
        }

    const where = kondisi.length ? `WHERE ${kondisi.join(" AND ")}` : "";
    const [baris] = await pool.query(
      `${dasar} ${where} ORDER BY i.jatuh_tempo DESC, u.nama`,
      nilai,
    );
    res.json(baris);
  } catch (err) {
    serverError(res, err);
  }
};

exports.detail = async (req, res) => {
  try {
    const data = await ambil(req.params.id);
    if (!data)
      return res.status(404).json({ pesan: "Pembayaran tidak ditemukan" });
    if (req.user.peran === "Anggota" && data.id_users !== req.user.id_users) {
      return res.status(403).json({ pesan: "Anda tidak memiliki akses" });
    }
    res.json(data);
  } catch (err) {
    serverError(res, err);
  }
};

exports.unggahBukti = async (req, res) => {
  try {
    if (!req.file) {
      return res
        .status(400)
        .json({ pesan: "File bukti wajib diunggah (field: bukti)" });
    }

    const data = await ambil(req.params.id);
    if (!data) {
      hapusFile(req.file.filename);
      return res.status(404).json({ pesan: "Pembayaran tidak ditemukan" });
    }
    if (data.id_users !== req.user.id_users) {
      hapusFile(req.file.filename);
      return res.status(403).json({ pesan: "Anda tidak memiliki akses" });
    }
    if (data.status !== "belum") {
      hapusFile(req.file.filename);
      const pesan =
        data.status === "menunggu"
          ? "Bukti sudah diunggah, menunggu verifikasi Bendahara"
          : "Pembayaran sudah lunas";
      return res.status(409).json({ pesan });
    }

    await pool.query(
      `UPDATE pembayaran SET bukti = ?, status = 'menunggu', tanggal_bayar = CURDATE()
       WHERE id_pembayaran = ?`,
      [req.file.filename, req.params.id],
    );
    res.json(await ambil(req.params.id));
  } catch (err) {
    if (req.file) hapusFile(req.file.filename);
    serverError(res, err);
  }
};

exports.verifikasi = async (req, res) => {
  try {
    const { diterima } = req.body;
    if (typeof diterima !== "boolean") {
      return res
        .status(400)
        .json({ pesan: "Field diterima wajib berupa true atau false" });
    }

    const data = await ambil(req.params.id);
    if (!data)
      return res.status(404).json({ pesan: "Pembayaran tidak ditemukan" });
    if (data.status !== "menunggu") {
      return res
        .status(409)
        .json({
          pesan: "Hanya pembayaran berstatus menunggu yang bisa diverifikasi",
        });
    }

    if (diterima) {
      await pool.query(
        `UPDATE pembayaran SET status = 'lunas' WHERE id_pembayaran = ?`,
        [req.params.id],
      );
    } else {
      hapusFile(data.bukti);
      await pool.query(
        `UPDATE pembayaran SET status = 'belum', bukti = NULL, tanggal_bayar = NULL
         WHERE id_pembayaran = ?`,
        [req.params.id],
      );
    }
    res.json(await ambil(req.params.id));
  } catch (err) {
    serverError(res, err);
  }
};

exports.catatTunai = async (req, res) => {
  try {
    const data = await ambil(req.params.id);
    if (!data)
      return res.status(404).json({ pesan: "Pembayaran tidak ditemukan" });
    if (data.status === "lunas") {
      return res.status(409).json({ pesan: "Pembayaran sudah lunas" });
    }

    hapusFile(data.bukti);
    await pool.query(
      `UPDATE pembayaran SET status = 'lunas', tanggal_bayar = CURDATE(), bukti = NULL
       WHERE id_pembayaran = ?`,
      [req.params.id],
    );
    res.json(await ambil(req.params.id));
  } catch (err) {
    serverError(res, err);
  }
};

exports.lihatBukti = async (req, res) => {
  try {
    const data = await ambil(req.params.id);
    if (!data)
      return res.status(404).json({ pesan: "Pembayaran tidak ditemukan" });
    if (req.user.peran === "Anggota" && data.id_users !== req.user.id_users) {
      return res.status(403).json({ pesan: "Anda tidak memiliki akses" });
    }
    if (!data.bukti)
      return res.status(404).json({ pesan: "Belum ada bukti pembayaran" });

    res.sendFile(path.resolve(folderUpload, data.bukti), (err) => {
      if (err) console.error(err);
      if (err && !res.headersSent) {
        res.status(404).json({ pesan: "File bukti tidak ditemukan" });
      }
    });
  } catch (err) {
    serverError(res, err);
  }
};

exports.hapus = async (req, res) => {
  try {
    const data = await ambil(req.params.id);
    if (!data)
      return res.status(404).json({ pesan: "Pembayaran tidak ditemukan" });
    if (data.status === "lunas") {
      return res
        .status(409)
        .json({ pesan: "Tagihan yang sudah lunas tidak bisa dihapus" });
    }

    hapusFile(data.bukti);
    await pool.query("DELETE FROM pembayaran WHERE id_pembayaran = ?", [
      req.params.id,
    ]);
    res.status(204).end();
  } catch (err) {
    serverError(res, err);
  }
};
