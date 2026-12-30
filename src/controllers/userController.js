const bcrypt = require("bcrypt");
const pool = require("../config/db");
const {
  emailValid,
  PASSWORD_MIN,
  PERAN,
  kapital,
  SQL_PERAN,
} = require("../utils/validasi");

const kolom = `id_users, nama, email, ${SQL_PERAN} AS peran`;

const serverError = (res, err) => {
  console.error(err);
  res.status(500).json({ pesan: "Terjadi kesalahan server" });
};

// buat tagihan untuk semua iuran yang belum punya tagihan bagi anggota ini
async function buatTagihanTertinggal(koneksi, idUsers) {
  await koneksi.query(
    `INSERT INTO pembayaran (id_users, id_iuran)
     SELECT ?, i.id_iuran FROM iuran i
     WHERE NOT EXISTS (
       SELECT 1 FROM pembayaran p
       WHERE p.id_users = ? AND p.id_iuran = i.id_iuran
     )`,
    [idUsers, idUsers],
  );
}

exports.semua = async (req, res) => {
  try {
    const cari = `%${req.query.search || ""}%`;
    const [baris] = await pool.query(
      `SELECT ${kolom} FROM users
       WHERE nama LIKE ? OR email LIKE ?
       ORDER BY nama`,
      [cari, cari],
    );
    res.json(baris);
  } catch (err) {
    serverError(res, err);
  }
};

exports.detail = async (req, res) => {
  try {
    const [baris] = await pool.query(
      `SELECT ${kolom} FROM users WHERE id_users = ?`,
      [req.params.id],
    );
    if (baris.length === 0) {
      return res.status(404).json({ pesan: "Anggota tidak ditemukan" });
    }
    res.json(baris[0]);
  } catch (err) {
    serverError(res, err);
  }
};

// REQ-10
exports.tambah = async (req, res) => {
  const koneksi = await pool.getConnection();
  try {
    const { nama, email, password } = req.body;
    const peran = req.body.peran || "Anggota";

    if (!nama || !nama.trim() || !email || !password) {
      return res
        .status(400)
        .json({ pesan: "Nama, email, dan password wajib diisi" });
    }
    if (!emailValid(email)) {
      return res.status(400).json({ pesan: "Format email tidak valid" });
    }
    if (password.length < PASSWORD_MIN) {
      return res
        .status(400)
        .json({ pesan: `Password minimal ${PASSWORD_MIN} karakter` });
    }
    if (!PERAN.includes(peran)) {
      return res
        .status(400)
        .json({ pesan: "Peran harus Bendahara atau Anggota" });
    }

    const [ada] = await koneksi.query(
      "SELECT id_users FROM users WHERE email = ?",
      [email],
    );
    if (ada.length > 0) {
      return res.status(409).json({ pesan: "Email sudah terdaftar" });
    }

    const hash = await bcrypt.hash(password, 10);
    await koneksi.beginTransaction();
    const [hasil] = await koneksi.query(
      "INSERT INTO users (nama, email, password_hash, role) VALUES (?, ?, ?, ?)",
      [nama.trim(), email.trim(), hash, peran.toLowerCase()],
    );
    if (peran === "Anggota") {
      await buatTagihanTertinggal(koneksi, hasil.insertId);
    }
    await koneksi.commit();

    res.status(201).json({
      id_users: hasil.insertId,
      nama: nama.trim(),
      email: email.trim(),
      peran,
    });
  } catch (err) {
    await koneksi.rollback();
    serverError(res, err);
  } finally {
    koneksi.release();
  }
};

// REQ-12: ubah nama, email, peran, dan reset password
exports.ubah = async (req, res) => {
  const koneksi = await pool.getConnection();
  try {
    const { nama, email, password } = req.body;
    if (!nama || !nama.trim() || !email) {
      return res.status(400).json({ pesan: "Nama dan email wajib diisi" });
    }
    if (!emailValid(email)) {
      return res.status(400).json({ pesan: "Format email tidak valid" });
    }
    if (password && password.length < PASSWORD_MIN) {
      return res
        .status(400)
        .json({ pesan: `Password minimal ${PASSWORD_MIN} karakter` });
    }

    const [lama] = await koneksi.query(
      "SELECT id_users, role FROM users WHERE id_users = ?",
      [req.params.id],
    );
    if (lama.length === 0) {
      return res.status(404).json({ pesan: "Anggota tidak ditemukan" });
    }

    const peranLama = kapital(lama[0].role);
    const peran = req.body.peran || peranLama;
    if (!PERAN.includes(peran)) {
      return res
        .status(400)
        .json({ pesan: "Peran harus Bendahara atau Anggota" });
    }

    // tidak boleh sampai tidak ada Bendahara
    if (peranLama === "Bendahara" && peran !== "Bendahara") {
      const [jumlah] = await koneksi.query(
        "SELECT COUNT(*) AS n FROM users WHERE role = 'bendahara'",
      );
      if (jumlah[0].n <= 1) {
        return res.status(409).json({
          pesan: "Tidak bisa mengubah peran: harus ada minimal satu Bendahara",
        });
      }
    }

    const [dobel] = await koneksi.query(
      "SELECT id_users FROM users WHERE email = ? AND id_users <> ?",
      [email, req.params.id],
    );
    if (dobel.length > 0) {
      return res.status(409).json({ pesan: "Email sudah dipakai" });
    }

    await koneksi.beginTransaction();
    if (password) {
      const hash = await bcrypt.hash(password, 10);
      await koneksi.query(
        "UPDATE users SET nama = ?, email = ?, role = ?, password_hash = ? WHERE id_users = ?",
        [nama.trim(), email.trim(), peran.toLowerCase(), hash, req.params.id],
      );
    } else {
      await koneksi.query(
        "UPDATE users SET nama = ?, email = ?, role = ? WHERE id_users = ?",
        [nama.trim(), email.trim(), peran.toLowerCase(), req.params.id],
      );
    }
    if (peran === "Anggota") {
      await buatTagihanTertinggal(koneksi, Number(req.params.id));
    }
    await koneksi.commit();

    res.json({
      id_users: Number(req.params.id),
      nama: nama.trim(),
      email: email.trim(),
      peran,
    });
  } catch (err) {
    await koneksi.rollback();
    serverError(res, err);
  } finally {
    koneksi.release();
  }
};

// REQ-13
exports.hapus = async (req, res) => {
  const koneksi = await pool.getConnection();
  try {
    const id = Number(req.params.id);

    if (id === req.user.id_users) {
      return res
        .status(409)
        .json({ pesan: "Akun yang sedang login tidak dapat dihapus" });
    }

    const [ada] = await koneksi.query(
      "SELECT id_users FROM users WHERE id_users = ?",
      [id],
    );
    if (ada.length === 0) {
      return res.status(404).json({ pesan: "Anggota tidak ditemukan" });
    }

    const [pembuat] = await koneksi.query(
      `SELECT
         (SELECT COUNT(*) FROM iuran WHERE created_by = ?) +
         (SELECT COUNT(*) FROM pengeluaran WHERE created_by = ?) AS n`,
      [id, id],
    );
    if (pembuat[0].n > 0) {
      return res.status(409).json({
        pesan:
          "Akun ini tercatat sebagai pembuat data iuran atau pengeluaran dan tidak dapat dihapus",
      });
    }

    const [lunas] = await koneksi.query(
      "SELECT COUNT(*) AS n FROM pembayaran WHERE id_users = ? AND status = 'lunas'",
      [id],
    );
    if (lunas[0].n > 0) {
      return res.status(409).json({
        pesan:
          "Anggota ini memiliki riwayat pembayaran lunas dan tidak dapat dihapus",
      });
    }

    await koneksi.beginTransaction();
    await koneksi.query("DELETE FROM pembayaran WHERE id_users = ?", [id]);
    await koneksi.query("DELETE FROM refresh_tokens WHERE id_users = ?", [id]);
    await koneksi.query("DELETE FROM users WHERE id_users = ?", [id]);
    await koneksi.commit();

    res.status(204).end();
  } catch (err) {
    await koneksi.rollback();
    serverError(res, err);
  } finally {
    koneksi.release();
  }
};
