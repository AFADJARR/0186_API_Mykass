const polaEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

exports.emailValid = (email) => polaEmail.test(String(email || ""));
exports.PASSWORD_MIN = 8;
exports.PERAN = ["Bendahara", "Anggota"];

// 'bendahara' (database) -> 'Bendahara' (API)
exports.kapital = (teks) =>
  teks ? teks.charAt(0).toUpperCase() + teks.slice(1) : teks;

// ekspresi SQL yang sama untuk SELECT
exports.SQL_PERAN = "CONCAT(UPPER(LEFT(role, 1)), SUBSTRING(role, 2))";
