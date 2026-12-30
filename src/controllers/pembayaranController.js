const fs = require("fs");
const path = require("path");
const pool = require("../config/db");
const { folderUpload } = require("../middleware/upload");

const dasar = `
  SELECT p.id_pembayaran, p.id_users, p.id_iuran, p.status, p.tanggal_bayar,
         p.bukti_foto AS bukti,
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

// REQ-20 + REQ-27: Anggota hanya melihat miliknya, Bendahara semua; filter status dan pencarian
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

// REQ-22 + REQ-23: Anggota unggah bukti untuk tagihannya yang berstatus belum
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
      `UPDATE pembayaran SET bukti_foto = ?, status = 'menunggu', tanggal_bayar = NOW()
       WHERE id_pembayaran = ?`,
      [req.file.filename, req.params.id],
    );
    res.json(await ambil(req.params.id));
  } catch (err) {
    if (req.file) hapusFile(req.file.filename);
    serverError(res, err);
  }
};

// REQ-25: Bendahara menerima atau menolak bukti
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
      return res.status(409).json({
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
        `UPDATE pembayaran SET status = 'belum', bukti_foto = NULL, tanggal_bayar = NULL
         WHERE id_pembayaran = ?`,
        [req.params.id],
      );
    }
    res.json(await ambil(req.params.id));
  } catch (err) {
    serverError(res, err);
  }
};

// REQ-21: Bendahara mencatat pembayaran tunai (POST /pembayaran)
exports.catatTunai = async (req, res) => {
  try {
    const { id_users, id_iuran } = req.body;
    if (!id_users || !id_iuran) {
      return res.status(400).json({ pesan: "Anggota dan iuran wajib dipilih" });
    }

    const [anggota] = await pool.query(
      "SELECT id_users FROM users WHERE id_users = ? AND role = 'anggota'",
      [id_users],
    );
    if (anggota.length === 0) {
      return res.status(404).json({ pesan: "Anggota tidak ditemukan" });
    }
    const [iuran] = await pool.query(
      "SELECT id_iuran FROM iuran WHERE id_iuran = ?",
      [id_iuran],
    );
    if (iuran.length === 0) {
      return res.status(404).json({ pesan: "Iuran tidak ditemukan" });
    }

    const [ada] = await pool.query(
      `SELECT id_pembayaran, status, bukti_foto AS bukti
       FROM pembayaran WHERE id_users = ? AND id_iuran = ?`,
      [id_users, id_iuran],
    );

    let idPembayaran;
    if (ada.length > 0) {
      if (ada[0].status === "lunas") {
        return res.status(409).json({ pesan: "Pembayaran sudah lunas" });
      }
      hapusFile(ada[0].bukti);
      await pool.query(
        `UPDATE pembayaran SET status = 'lunas', tanggal_bayar = NOW(), bukti_foto = NULL
         WHERE id_pembayaran = ?`,
        [ada[0].id_pembayaran],
      );
      idPembayaran = ada[0].id_pembayaran;
    } else {
      const [hasil] = await pool.query(
        `INSERT INTO pembayaran (id_users, id_iuran, status, tanggal_bayar)
         VALUES (?, ?, 'lunas', NOW())`,
        [id_users, id_iuran],
      );
      idPembayaran = hasil.insertId;
    }

    res.status(ada.length > 0 ? 200 : 201).json(await ambil(idPembayaran));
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

// REQ-26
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
