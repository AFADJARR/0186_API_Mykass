const express = require("express");
const router = express.Router();
const pembayaran = require("../controllers/pembayaranController");
const auth = require("../middleware/auth");
const peran = require("../middleware/peran");
const { unggahBukti } = require("../middleware/upload");

router.use(auth);
router.get("/", pembayaran.semua);
router.get("/:id", pembayaran.detail);
router.get("/:id/bukti", pembayaran.lihatBukti);
router.post(
  "/:id/bukti",
  peran("Anggota"),
  unggahBukti,
  pembayaran.unggahBukti,
);
router.post("/:id/verifikasi", peran("Bendahara"), pembayaran.verifikasi);
router.post("/:id/tunai", peran("Bendahara"), pembayaran.catatTunai);
router.delete("/:id", peran("Bendahara"), pembayaran.hapus);

module.exports = router;
