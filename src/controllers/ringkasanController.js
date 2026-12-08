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

    res.json({
      saldo: totalPemasukan - totalPengeluaran,
      total_pemasukan: totalPemasukan,
      total_pengeluaran: totalPengeluaran,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ pesan: "Terjadi kesalahan server" });
  }
};
