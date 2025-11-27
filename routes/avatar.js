const express = require("express");
const multer = require("multer");
const cloudinary = require("../config/cloudinary");
const { authenticate } = require("../middleware/auth");
const User = require("../models/User");

const router = express.Router();

// Setup multer (store temp file in memory)
const storage = multer.memoryStorage();
const upload = multer({ storage });

router.use(authenticate);

// POST /api/user/upload-avatar
router.post("/upload-avatar", upload.single("avatar"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "No file uploaded" });
    }

    const base64 = `data:${req.file.mimetype};base64,${req.file.buffer.toString("base64")}`;

    const result = await cloudinary.uploader.upload(base64, {
      folder: "chronobible_avatars",
      width: 300,
      height: 300,
      crop: "fill",
      quality: "auto",
    });

    // Save the avatar URL in DB
    const user = await User.findById(req.userId);
    user.avatar = result.secure_url;
    await user.save();

    return res.json({
      success: true,
      message: "Avatar uploaded",
      avatarUrl: result.secure_url,
    });
  } catch (err) {
    console.error("Upload avatar error:", err);
    return res.status(500).json({ success: false, message: "Upload failed" });
  }
});

module.exports = router;
