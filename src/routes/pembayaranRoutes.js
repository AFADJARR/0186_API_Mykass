const express = require("express");
const router = express.Router();
const pembayaran = require("../controllers/pembayaranController");
const auth = require("../middleware/auth");
const peran = require("../middleware/peran");
const { unggahBukti } = require("../middleware/upload");

router.use(auth);
router.get("/", pembayaran.semua);
router.post("/", peran("Bendahara"), pembayaran.catatTunai);
router.get("/:id", pembayaran.detail);
router.get("/:id/bukti", pembayaran.lihatBukti);
router.post(
  "/:id/bukti",
  peran("Anggota"),
  unggahBukti,
  pembayaran.unggahBukti,
);
router.put("/:id/verifikasi", peran("Bendahara"), pembayaran.verifikasi);
router.delete("/:id", peran("Bendahara"), pembayaran.hapus);

module.exports = router;
