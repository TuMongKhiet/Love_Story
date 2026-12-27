<div align="center">

# Love Story

Website kỷ niệm của Phước Nhật và Bội Bình: album ảnh, dòng thời gian, đếm ngày bên nhau và trang nghe nhạc Luvify, thay áo theo bốn mùa.

*A bilingual keepsake website for a couple, with photo albums, a timeline, a music player and seasonal themes. Built with plain HTML, CSS and JavaScript on an Express and MongoDB API.*

**HTML, CSS, JavaScript** | **Node.js, Express** | **MongoDB Atlas** | **Cloudinary**

[**Xem trang web**](https://love-story-umber-delta.vercel.app) | [**Nghe nhạc trên Luvify**](https://love-story-umber-delta.vercel.app/spotify.html)

</div>

![Trang chính với bốn giao diện xuân, hạ, thu, đông](docs/bon-mua.webp)

## Tính năng

### Trang chính

- **Đếm ngày bên nhau** theo thời gian thực và đếm ngược tới ngày kỷ niệm, sinh nhật sắp tới.
- **Album kỷ niệm** nhiều ảnh, xem toàn màn hình, có nút mở một kỷ niệm bất kỳ.
- **Dòng thời gian** ghi lại những cột mốc của hai người.
- **Bốn mùa** tự đổi theo tháng ở Việt Nam, mỗi mùa có màu sắc, tranh vẽ và hiệu ứng rơi riêng.
- **Hai ngôn ngữ** Việt và Anh, chuyển đổi ngay mà không ngắt nhạc.

### Luvify

![Trang nghe nhạc Luvify](docs/luvify.webp)

- Thư viện 286 bài hát, tìm kiếm và lọc theo nghệ sĩ hoặc vùng (Việt, Hoa, Hàn, quốc tế).
- Hàng đợi, trộn bài, lặp lại, đổi tốc độ phát.
- Bài hát yêu thích, nghệ sĩ theo dõi, nghe gần đây và nghe nhiều nhất được lưu riêng trên từng thiết bị.
- Playlist lưu trên máy chủ, do tài khoản chỉnh sửa quản lý.

### Trên điện thoại

<p align="center">
  <img src="docs/dien-thoai.webp" alt="Trang chính trên điện thoại" width="260" />
  &nbsp;&nbsp;
  <img src="docs/luvify-dien-thoai.webp" alt="Luvify trên điện thoại" width="260" />
</p>

### Quyền truy cập

| | Khách | Tài khoản chỉnh sửa |
| --- | :---: | :---: |
| Xem kỷ niệm, dòng thời gian, nghe nhạc | Có | Có |
| Xem sở thích của hai người | Không | Có |
| Thêm, sửa, xóa ảnh, cột mốc và playlist | Không | Có |

Trang web không cho đăng ký. Máy chủ kiểm tra quyền ở mọi thao tác ghi, không chỉ ẩn nút trên giao diện.

## Kiến trúc

```mermaid
flowchart TB
    A[Trình duyệt] -->|Trang web và dữ liệu cho khách| B[Vercel]
    B -->|Lấy bản mới ở phía sau| C[API Express trên Render]
    A -->|Đăng nhập và chỉnh sửa| C
    C --> D[(MongoDB Atlas)]
    C -->|Tải ảnh lên| E[Cloudinary]
    A -->|Ảnh và nhạc| E
```

Vercel giữ sẵn bản dữ liệu gần nhất cho khách, nên trang vẫn hiện nhanh khi máy chủ Render đang ngủ. Người đã đăng nhập luôn hỏi thẳng máy chủ để thấy dữ liệu mới nhất.

| Phần | Công nghệ |
| --- | --- |
| Giao diện | HTML, CSS, JavaScript thuần, không cần bước build |
| Chuyển động | Canvas 2D, GSAP, ScrollTrigger, Lenis |
| Máy chủ | Node.js, Express, Mongoose, JWT |
| Lưu trữ | MongoDB Atlas (dữ liệu), Cloudinary (ảnh và nhạc) |
| Triển khai | Vercel (`client/`), Render (`server/`) |

## Cấu trúc thư mục

```text
client/
├── index.html, app.js        Trang chính
├── album.js, milestones.js   Album kỷ niệm và các ngày sắp tới
├── spotify.html, spotify.js  Giao diện Luvify
├── spotify-player.js         Bộ phát nhạc
├── season.js, season-fx.js   Chọn mùa và hiệu ứng rơi
├── motion.js, effects.js     Cuộn mượt và chuyển động
├── i18n.js                   Từ điển Việt, Anh
├── api.js                    Nơi gọi máy chủ, dùng chung hai trang
├── vercel.json               Chuyển tiếp và lưu sẵn dữ liệu cho khách
└── assets/                   Ảnh, tranh bốn mùa, danh sách nhạc, thư viện
server/
├── server.js                 Điểm khởi động
├── config/                   Kết nối MongoDB
├── controllers/, routes/     Xử lý và đường dẫn API
├── middleware/               Xác thực, giới hạn đăng nhập, bộ nhớ đệm
└── models/                   Mô hình dữ liệu
docs/                         Ảnh dùng trong README
```

## Chạy trên máy

Cần có Node.js 18 trở lên, một cơ sở dữ liệu MongoDB và một tài khoản Cloudinary.

**1. Tải mã nguồn và cài máy chủ**

```bash
git clone https://github.com/TuMongKhiet/Love_Story.git
cd Love_Story/server
npm install
cp .env.example .env
```

**2. Điền các biến trong `server/.env`**

| Biến | Ý nghĩa |
| --- | --- |
| `PORT` | Cổng chạy máy chủ, mặc định `5000` |
| `MONGO_URI` | Chuỗi kết nối MongoDB |
| `JWT_SECRET` | Chuỗi ngẫu nhiên dài để ký phiên đăng nhập |
| `CLIENT_URL` | Địa chỉ trang web được phép gọi API |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Tài khoản Cloudinary để tải ảnh lên |
| `EDITOR_USERNAME`, `EDITOR_PASSWORD` | Tài khoản duy nhất được chỉnh sửa |

File `.env` đã nằm trong `.gitignore`. Không đưa các giá trị này lên GitHub.

**3. Chạy máy chủ**

```bash
npm run dev
```

**4. Mở giao diện** trong một cửa sổ dòng lệnh khác, từ thư mục gốc:

```bash
npx http-server client -p 5500 -c-1
```

Sau đó mở http://localhost:5500.

> [!IMPORTANT]
> `client/api.js` đang trỏ tới máy chủ thật. Khi phát triển, hãy tạm đổi `SERVER` thành `http://localhost:5000` để không sửa nhầm dữ liệu thật, và đừng commit thay đổi đó.

Để xem thử một mùa, thêm `?season=xuan`, `ha`, `thu` hoặc `dong` vào địa chỉ.

## API

| Đường dẫn | Đọc | Ghi |
| --- | --- | --- |
| `/api/auth/login` | | `POST`, giới hạn số lần sai |
| `/api/memories` | Công khai | `POST`, `PUT`, `DELETE` |
| `/api/timeline` | Công khai | `POST`, `PUT`, `PATCH`, `DELETE` |
| `/api/profile` | Công khai, trừ sở thích | `PUT` |
| `/api/playlists` | Công khai | `POST`, `PATCH`, `DELETE` |
| `/api/comments` | Cần đăng nhập | `POST`, `DELETE` |

Trừ đăng nhập, mọi thao tác ghi cần tiêu đề `Authorization: Bearer <token>`.

## Triển khai

Mỗi lần merge vào nhánh `main`, Vercel và Render tự cập nhật.

- **Vercel:** chọn thư mục gốc `client`, không cần lệnh build.
- **Render:** chọn thư mục gốc `server`, lệnh cài `npm install`, lệnh chạy `npm start`, rồi khai báo các biến ở trên.
- **MongoDB Atlas:** cho phép dải IP đi ra của Render trong Network Access.
- Khi đổi địa chỉ máy chủ, sửa cả `client/api.js` và `client/vercel.json`.

## Bản quyền

Ảnh và câu chuyện trong trang thuộc về Phước Nhật và Bội Bình, vui lòng không sử dụng lại. Bài hát và ảnh bìa thuộc về nghệ sĩ và đơn vị phát hành. Luvify là trang nghe nhạc cá nhân, không liên kết với Spotify.

Một số ảnh nghệ sĩ lấy từ Wikimedia Commons, đã cắt vuông và thu nhỏ: [黃德斌](https://commons.wikimedia.org/wiki/File:%E9%BB%83%E5%BE%B7%E6%96%8C.jpg) (am730, CC BY 3.0), [Steven Ma](https://commons.wikimedia.org/wiki/File:Steven_Ma_20260225.jpg) (Tombus20032000, CC BY-SA 4.0), [Susanna Kwan](https://commons.wikimedia.org/wiki/File:Susanna_Kwan_Kuk-ying_-_2011_%28cropped%29.jpg) (Hammy So, CC BY-SA 2.0), [徐子珊](https://commons.wikimedia.org/wiki/File:Kate_Tsui_Tsz-shan.jpg) (Jimpebble, CC BY 2.0), [Nancy Wu](https://commons.wikimedia.org/wiki/File:AM_730_-_%E5%A8%9B%E6%A8%82_%E8%83%A1%E5%AE%9A%E6%AC%A3_%E8%87%AA%E5%B7%B1%E9%A6%96%E6%AC%A1%E5%81%9A%E5%98%85%E6%AF%8D%E8%A6%AA%E7%AF%80%E7%A6%AE%E7%89%A9_2019-05-14.jpg) (AM 730, CC BY 3.0), [Edwin Siu](https://commons.wikimedia.org/wiki/File:Edwin_Siu_20240518.jpg) (Tombus20032000, CC BY-SA 4.0), [黃宗澤](https://commons.wikimedia.org/wiki/File:Bosco_Wong_20251116.jpg) (Will629, CC0), [吴卓羲](https://commons.wikimedia.org/wiki/File:%E5%90%B3%E5%8D%93%E7%BE%B2_Ron_Ng_%289522094195%29.jpg) (LeonardKong, CC BY 2.0).

Kho mã chưa kèm giấy phép mã nguồn mở. Các thư viện bên thứ ba giữ giấy phép riêng của chúng.
