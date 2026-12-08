const express = require("express");
const router = express.Router();
const iuran = require("../controllers/iuranController");
const auth = require("../middleware/auth");
const peran = require("../middleware/peran");

router.use(auth);
router.get("/", iuran.semua);
router.get("/:id", iuran.detail);
router.post("/", peran("Bendahara"), iuran.tambah);
router.put("/:id", peran("Bendahara"), iuran.ubah);
router.delete("/:id", peran("Bendahara"), iuran.hapus);

module.exports = router;
