const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const {
  getProfile,
  updateProfile,
} = require("../controllers/profileController");

router.get("/", protect.optional, getProfile);
router.put("/", protect, updateProfile);

module.exports = router;
