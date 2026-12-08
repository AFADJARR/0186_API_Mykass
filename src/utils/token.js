const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const pool = require("../config/db");

function buatAccessToken(user) {
  return jwt.sign(
    { id_users: user.id_users, peran: user.peran },
    process.env.JWT_SECRET,
    { expiresIn: process.env.ACCESS_TOKEN_EXPIRES || "15m" },
  );
}

async function buatRefreshToken(idUsers) {
  const token = crypto.randomBytes(40).toString("hex");
  const hari = parseInt(process.env.REFRESH_TOKEN_DAYS || "7", 10);
  await pool.query(
    "INSERT INTO refresh_tokens (id_users, token, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))",
    [idUsers, token, hari],
  );
  return token;
}

module.exports = { buatAccessToken, buatRefreshToken };
