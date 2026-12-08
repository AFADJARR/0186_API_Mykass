const multer = require("multer");
const path = require("path");

const folderUpload = path.join(__dirname, "../../uploads");

const penyimpanan = multer.diskStorage({
  destination: (req, file, cb) => cb(null, folderUpload),
  filename: (req, file, cb) => {
    const ext = file.mimetype === "image/png" ? ".png" : ".jpg";
    cb(null, `bukti-${req.params.id}-${Date.now()}${ext}`);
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
