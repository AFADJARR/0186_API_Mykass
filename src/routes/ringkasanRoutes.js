const express = require("express");
const router = express.Router();
const ringkasan = require("../controllers/ringkasanController");
const auth = require("../middleware/auth");

router.get("/", auth, ringkasan.ringkasan);

module.exports = router;
