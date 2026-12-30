const bcrypt = require("bcrypt");
const pool = require("../config/db");
const { buatAccessToken, buatRefreshToken } = require("../utils/token");
const { emailValid, PASSWORD_MIN, kapital } = require("../utils/validasi");

// baris database -> objek dengan field peran ('Bendahara'/'Anggota')
const petaUser = (u) => ({ ...u, peran: kapital(u.role) });

const dataUser = (u) => ({
  id_users: u.id_users,
  nama: u.nama,
  email: u.email,
  peran: u.peran,
});

const serverError = (res, err) => {
  console.error(err);
  res.status(500).json({ pesan: "Terjadi kesalahan server" });
};

exports.register = async (req, res) => {
  try {
    const { nama, email, password } = req.body;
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

    const [ada] = await pool.query(
      "SELECT id_users FROM users WHERE email = ?",
      [email],
    );
    if (ada.length > 0) {
      return res.status(409).json({ pesan: "Email sudah terdaftar" });
    }

    const hash = await bcrypt.hash(password, 10);
    const [hasil] = await pool.query(
      "INSERT INTO users (nama, email, password_hash, role) VALUES (?, ?, ?, 'anggota')",
      [nama.trim(), email.trim(), hash],
    );

    const user = {
      id_users: hasil.insertId,
      nama: nama.trim(),
      email: email.trim(),
      peran: "Anggota",
    };
    await pool.query(
      "INSERT INTO pembayaran (id_users, id_iuran) SELECT ?, id_iuran FROM iuran",
      [user.id_users],
    );
    res.status(201).json({
      access_token: buatAccessToken(user),
      refresh_token: await buatRefreshToken(user.id_users),
      user: dataUser(user),
    });
  } catch (err) {
    serverError(res, err);
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ pesan: "Email dan password wajib diisi" });
    }

    const [baris] = await pool.query("SELECT * FROM users WHERE email = ?", [
      email,
    ]);
    if (
      baris.length === 0 ||
      !(await bcrypt.compare(password, baris[0].password_hash))
    ) {
      return res.status(401).json({ pesan: "Email atau password salah" });
    }

    const user = petaUser(baris[0]);
    res.json({
      access_token: buatAccessToken(user),
      refresh_token: await buatRefreshToken(user.id_users),
      user: dataUser(user),
    });
  } catch (err) {
    serverError(res, err);
  }
};

exports.refresh = async (req, res) => {
  try {
    const { refresh_token } = req.body;
    if (!refresh_token) {
      return res.status(400).json({ pesan: "Refresh token wajib diisi" });
    }

    const [baris] = await pool.query(
      `SELECT u.* FROM refresh_tokens r
       JOIN users u ON u.id_users = r.id_users
       WHERE r.token = ? AND r.expires_at > NOW()`,
      [refresh_token],
    );
    if (baris.length === 0) {
      return res
        .status(401)
        .json({ pesan: "Refresh token tidak valid atau kedaluwarsa" });
    }

    const user = petaUser(baris[0]);
    // rotasi: token lama dihapus, token baru dibuat
    await pool.query("DELETE FROM refresh_tokens WHERE token = ?", [
      refresh_token,
    ]);

    res.json({
      access_token: buatAccessToken(user),
      refresh_token: await buatRefreshToken(user.id_users),
      user: dataUser(user),
    });
  } catch (err) {
    serverError(res, err);
  }
};

exports.logout = async (req, res) => {
  try {
    const { refresh_token } = req.body;
    if (refresh_token) {
      await pool.query("DELETE FROM refresh_tokens WHERE token = ?", [
        refresh_token,
      ]);
    }
    res.json({ pesan: "Berhasil logout" });
  } catch (err) {
    serverError(res, err);
  }
};
