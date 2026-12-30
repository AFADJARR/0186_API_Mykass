const pool = require("../config/db");

exports.ringkasan = async (req, res) => {
  try {
    const [masuk] = await pool.query(
      `SELECT COALESCE(SUM(i.nominal), 0) AS total
       FROM pembayaran p
       JOIN iuran i ON i.id_iuran = p.id_iuran
       WHERE p.status = 'lunas'`,
    );
    const [keluar] = await pool.query(
      "SELECT COALESCE(SUM(jumlah), 0) AS total FROM pengeluaran",
    );

    const totalPemasukan = Number(masuk[0].total);
    const totalPengeluaran = Number(keluar[0].total);

    const hasil = {
      saldo: totalPemasukan - totalPengeluaran,
      total_pemasukan: totalPemasukan,
      total_pengeluaran: totalPengeluaran,
    };

    if (req.user.peran === "Bendahara") {
      // REQ-39: jumlah pembayaran yang menunggu verifikasi
      const [menunggu] = await pool.query(
        "SELECT COUNT(*) AS jumlah FROM pembayaran WHERE status = 'menunggu'",
      );
      hasil.menunggu_verifikasi = Number(menunggu[0].jumlah);
    } else {
      // REQ-39: jumlah dan total tagihan milik pengguna yang belum lunas
      const [tagihan] = await pool.query(
        `SELECT COUNT(*) AS jumlah, COALESCE(SUM(i.nominal), 0) AS total
         FROM pembayaran p
         JOIN iuran i ON i.id_iuran = p.id_iuran
         WHERE p.id_users = ? AND p.status IN ('belum', 'menunggu')`,
        [req.user.id_users],
      );
      hasil.tagihan_belum_lunas = Number(tagihan[0].jumlah);
      hasil.total_tagihan_belum_lunas = Number(tagihan[0].total);
    }

    res.json(hasil);
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  }
};
