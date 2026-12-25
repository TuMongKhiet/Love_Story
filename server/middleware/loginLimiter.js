const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILURES = 10;
const failures = new Map();

// Chặn tạm một IP sau 10 lần đăng nhập sai trong 15 phút.
// Bộ đếm nằm trong RAM nên trở về 0 khi server khởi động lại.
const loginLimiter = (req, res, next) => {
  const now = Date.now();

  for (const [ip, item] of failures) {
    if (item.resetAt <= now) failures.delete(ip);
  }

  const entry = failures.get(req.ip);

  if (entry && entry.count >= MAX_FAILURES) {
    res.set("Retry-After", String(Math.ceil((entry.resetAt - now) / 1000)));
    return res.status(429).json({
      message: "Đăng nhập sai quá nhiều lần. Hãy thử lại sau 15 phút.",
    });
  }

  res.on("finish", () => {
    if (res.statusCode === 200) {
      failures.delete(req.ip);
    } else if (res.statusCode === 401) {
      const current = failures.get(req.ip) || {
        count: 0,
        resetAt: Date.now() + WINDOW_MS,
      };
      current.count += 1;
      failures.set(req.ip, current);
    }
  });

  return next();
};

module.exports = loginLimiter;
