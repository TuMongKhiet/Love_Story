// Gọi máy chủ, dùng chung cho hai trang.
(() => {
  const SERVER = "https://love-story-mrnz.onrender.com";

  // Dữ liệu ai cũng xem được đi qua Vercel (rewrite trong vercel.json). Vercel giữ sẵn
  // bản gần nhất nên trả lời ngay, kể cả lúc máy chủ Render đang ngủ.
  const PUBLIC_PATH = /^\/api\/(memories|timeline|profile|playlists)$/;

  async function fromVercel(path) {
    try {
      const response = await fetch(path);
      const type = response.headers.get("content-type") || "";
      return response.ok && type.includes("json") ? response : null;
    } catch {
      return null;
    }
  }

  // Người đã đăng nhập luôn hỏi thẳng máy chủ để thấy dữ liệu mới nhất.
  async function request(path, options = {}) {
    const isRead = (options.method || "GET") === "GET";
    if (isRead && !options.headers?.Authorization && PUBLIC_PATH.test(path)) {
      const response = await fromVercel(path);
      if (response) return response;
    }

    const response = await fetch(`${SERVER}${path}`, options);
    if (!isRead && response.ok) {
      // Vừa sửa dữ liệu thì nhắc Vercel lấy bản mới cho khách.
      const [list] = path.match(/^\/api\/\w+/) || [];
      if (PUBLIC_PATH.test(list)) fromVercel(list);
    }
    return response;
  }

  window.LoveAPI = { SERVER, request };
})();
