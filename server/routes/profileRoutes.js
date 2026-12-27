const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const publicCache = require("../middleware/publicCache");
const {
  getProfile,
  updateProfile,
} = require("../controllers/profileController");

router.get("/", publicCache, protect.optional, getProfile);
router.put("/", protect, updateProfile);

module.exports = router;
