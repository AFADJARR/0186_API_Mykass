const express = require("express");
const router = express.Router();
const kategori = require("../controllers/kategoriController");
const auth = require("../middleware/auth");
const peran = require("../middleware/peran");

router.use(auth);
router.get("/", kategori.semua);
router.post("/", peran("Bendahara"), kategori.tambah);
router.put("/:id", peran("Bendahara"), kategori.ubah);
router.delete("/:id", peran("Bendahara"), kategori.hapus);

module.exports = router;
