require("dotenv").config();
const bcrypt = require("bcrypt");
const pool = require("../src/config/db");

async function main() {
  const email = "bendahara@mykass.com";

  const [ada] = await pool.query("SELECT id_users FROM users WHERE email = ?", [
    email,
  ]);
  if (ada.length > 0) {
    console.log("Akun Bendahara sudah ada, tidak dibuat ulang.");
    process.exit(0);
  }

  const hash = await bcrypt.hash("bendahara123", 10);
  await pool.query(
    "INSERT INTO users (nama, email, password_hash, role) VALUES (?, ?, ?, 'bendahara')",
    ["Bendahara Kelas", email, hash],
  );
  console.log("Akun Bendahara dibuat: bendahara@mykass.com / bendahara123");
  process.exit(0);
}

main().catch((err) => {
  console.error("Gagal seed:", err.message);
  process.exit(1);
});
