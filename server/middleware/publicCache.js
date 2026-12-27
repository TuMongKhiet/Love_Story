// Cho CDN của Vercel giữ bản dành cho khách: luôn trả bản đang có ngay lập tức,
// rồi lấy bản mới ở phía sau. Người đã đăng nhập nhận dữ liệu riêng, không được giữ.
const GUEST = "public, max-age=0, s-maxage=1, stale-while-revalidate=2592000";
const PRIVATE = "private, no-store";

const publicCache = (req, res, next) => {
  const sendJson = res.json.bind(res);
  res.json = (body) => {
    const shareable = !req.headers.authorization && res.statusCode === 200;
    res.set("Cache-Control", shareable ? GUEST : PRIVATE);
    return sendJson(body);
  };
  res.vary("Authorization");
  next();
};

module.exports = publicCache;
