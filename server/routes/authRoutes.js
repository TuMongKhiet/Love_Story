const express = require("express");
const router = express.Router();
const { login, me } = require("../controllers/authController");
const loginLimiter = require("../middleware/loginLimiter");

router.post("/login", loginLimiter, login);
router.get("/me", me);

module.exports = router;
