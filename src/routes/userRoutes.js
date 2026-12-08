const express = require("express");
const router = express.Router();
const user = require("../controllers/userController");
const auth = require("../middleware/auth");
const peran = require("../middleware/peran");

router.use(auth, peran("Bendahara"));
router.get("/", user.semua);
router.get("/:id", user.detail);
router.put("/:id", user.ubah);
router.delete("/:id", user.hapus);

module.exports = router;
