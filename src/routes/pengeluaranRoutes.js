const express = require("express");
const router = express.Router();
const pengeluaran = require("../controllers/pengeluaranController");
const auth = require("../middleware/auth");
const peran = require("../middleware/peran");

router.use(auth);
router.get("/", pengeluaran.semua);
router.get("/:id", pengeluaran.detail);
router.post("/", peran("Bendahara"), pengeluaran.tambah);
router.put("/:id", peran("Bendahara"), pengeluaran.ubah);
router.delete("/:id", peran("Bendahara"), pengeluaran.hapus);

module.exports = router;
