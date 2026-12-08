module.exports =
  (...perans) =>
  (req, res, next) => {
    if (!req.user || !perans.includes(req.user.peran)) {
      return res.status(403).json({ pesan: "Anda tidak memiliki akses" });
    }
    next();
  };
