const crypto = require("crypto");
const multer = require("multer");
const path = require("path");

const folderUpload = path.join(__dirname, "../../uploads");

const penyimpanan = multer.diskStorage({
  destination: (req, file, cb) => cb(null, folderUpload),
  filename: (req, file, cb) => {
    const ext = file.mimetype === "image/png" ? ".png" : ".jpg";
    cb(null, `${crypto.randomBytes(16).toString("hex")}${ext}`);
  },
});

const upload = multer({
  storage: penyimpanan,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (["image/jpeg", "image/png"].includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error("Hanya file JPG atau PNG yang diperbolehkan"));
    }
  },
});

// dibungkus agar error multer jadi JSON { pesan }
const unggahBukti = (req, res, next) => {
  upload.single("bukti")(req, res, (err) => {
    if (err) {
      const pesan =
        err.code === "LIMIT_FILE_SIZE"
          ? "Ukuran file maksimal 2 MB"
          : err.message;
      return res.status(400).json({ pesan });
    }
    next();
  });
};

module.exports = { unggahBukti, folderUpload };
