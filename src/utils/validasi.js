const polaEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

exports.emailValid = (email) => polaEmail.test(String(email || ""));
exports.PASSWORD_MIN = 8;
exports.PERAN = ["Bendahara", "Anggota"];
