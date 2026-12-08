const bcrypt = require("bcrypt");
const pool = require("../config/db");
const { buatAccessToken, buatRefreshToken } = require("../utils/token");

const dataUser = (u) => ({
  id_users: u.id_users,
  nama: u.nama,
  email: u.email,
  peran: u.peran,
});

exports.register = async (req, res) => {
  try {
    const { nama, email, password } = req.body;
    if (!nama || !email || !password) {
      return res
        .status(400)
        .json({ pesan: "Nama, email, dan password wajib diisi" });
    }
    if (password.length < 6) {
      return res.status(400).json({ pesan: "Password minimal 6 karakter" });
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
      "INSERT INTO users (nama, email, password, peran) VALUES (?, ?, ?, ?)",
      [nama, email, hash, "Anggota"],
    );

    const user = { id_users: hasil.insertId, nama, email, peran: "Anggota" };
    res.status(201).json({
      access_token: buatAccessToken(user),
      refresh_token: await buatRefreshToken(user.id_users),
      user: dataUser(user),
    });
  } catch (err) {
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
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
    const user = baris[0];
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ pesan: "Email atau password salah" });
    }

    res.json({
      access_token: buatAccessToken(user),
      refresh_token: await buatRefreshToken(user.id_users),
      user: dataUser(user),
    });
  } catch (err) {
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  }
};
