const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const User = require("../models/User");

// Hai tài khoản, mỗi người một tài khoản, khai báo bằng biến môi trường.
// PARTNER_* có thể để trống: khi đó website chạy với một tài khoản như trước.
const getAccounts = () =>
  [
    {
      username: (process.env.EDITOR_USERNAME || "").trim(),
      password: process.env.EDITOR_PASSWORD || "",
      displayName: (process.env.EDITOR_DISPLAY_NAME || "Nhật").trim(),
    },
    {
      username: (process.env.PARTNER_USERNAME || "").trim(),
      password: process.env.PARTNER_PASSWORD || "",
      displayName: (process.env.PARTNER_DISPLAY_NAME || "Bình").trim(),
    },
  ].filter((account) => account.username && account.password);

const generateToken = (user) => {
  return jwt.sign(
    {
      id: user._id,
      username: user.username,
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" },
  );
};

const register = async (req, res) => {
  return res.status(403).json({
    message: "Website nay khong cho phep tu dang ky tai khoan.",
  });
};

const login = async (req, res) => {
  try {
    const accounts = getAccounts();
    const jwtSecret = process.env.JWT_SECRET || "";

    if (!accounts.length || !jwtSecret) {
      return res.status(500).json({
        message: "Thieu cau hinh dang nhap hoac JWT_SECRET trong bien moi truong.",
      });
    }

    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({
        message: "Vui lòng nhập đầy đủ tài khoản và mật khẩu.",
      });
    }

    const account = accounts.find(
      (item) => item.username === username && item.password === password,
    );

    if (!account) {
      return res.status(401).json({
        message: "Sai tài khoản hoặc mật khẩu.",
      });
    }

    let user = await User.findOne({ username: account.username });

    if (!user) {
      const hashedPassword = await bcrypt.hash(`${account.password}|${jwtSecret}`, 10);
      user = await User.create({
        username: account.username,
        displayName: account.displayName,
        password: hashedPassword,
        role: "admin",
      });
    } else if (
      user.role !== "admin" ||
      user.displayName !== account.displayName
    ) {
      user.role = "admin";
      user.displayName = account.displayName;
      await user.save();
    }

    const token = generateToken(user);

    return res.status(200).json({
      message: "Dang nhap thanh cong.",
      token,
      user: {
        id: user._id,
        username: user.username,
        displayName: user.displayName,
        role: user.role,
      },
    });
  } catch (error) {
    return res.status(500).json({
      message: "Loi server khi dang nhap.",
      error: error.message,
    });
  }
};

const me = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(200).json({ loggedIn: false, user: null });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    return res.status(200).json({
      loggedIn: true,
      user: {
        id: decoded.id,
        username: decoded.username,
        role: decoded.role,
      },
    });
  } catch (error) {
    return res.status(401).json({
      loggedIn: false,
      user: null,
      message: "Token không hợp lệ.",
    });
  }
};

module.exports = {
  register,
  login,
  me,
};
