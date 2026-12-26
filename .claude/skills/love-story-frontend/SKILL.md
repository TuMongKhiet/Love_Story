---
name: love-story-frontend
description: Quy trình và quy ước frontend của website love_story. Đọc đầu tiên khi sửa bất kỳ file HTML, CSS, JS nào trong client/, làm giao diện mới, thêm chuyển động, hoặc kiểm tra trước khi phát hành.
---

# Frontend love_story

HTML, CSS và JS thuần. Không có React, npm hay bước build ở `client/`. Merge vào `main` là trang thật tự cập nhật.

## Skill nào cho việc nào

| Việc | Skill |
| --- | --- |
| Định hướng thiết kế, tránh vẻ đại trà | `frontend-design`; nâng cấp phần đang có: `redesign-existing-projects` |
| Tham khảo cao cấp, màu, chữ, khoảng cách, nút | `design-systems` |
| Chuyển động | `gsap-core`, `gsap-timeline`, `gsap-scrolltrigger`, `gsap-plugins`, `gsap-utils`, `gsap-performance` |
| Cuộn mượt | `lenis` |
| Chữ chạy, nền chuyển động, nút có hiệu ứng | `hieu-ung` |
| Kiểm tra trước khi phát hành | `web-design-guidelines` |

Khi các skill mâu thuẫn, thứ tự ưu tiên là: yêu cầu của người dùng, file này, rồi `frontend-design`. Ví dụ, không đổi font hay thêm tính năng chỉ vì một danh sách kiểm tra gợi ý.

## Phong cách đã chốt

- Khung phim, màu hồng rượu, giao diện mặc định tiếng Việt, có nút VI | EN ở đầu trang. Trang nhạc tên Luvify, nền tối.
- Dùng biến ở đầu `client/styles.css` và `client/spotify.css` (`--wine`, `--rose`, `--blush`, `--film`, `--paper`, `--ink`...). Không viết mã màu rời.
- Tiêu đề Yeseva One, nội dung Be Vietnam Pro. Font thay thế phải có đủ dấu tiếng Việt.
- Khách chỉ xem và nghe nhạc. Phần tử chỉ dành cho người sửa phải giữ class `editor-only`. Công cụ nằm ngay trên trang dùng `editing-only`: chỉ hiện khi đã đăng nhập và bật nút Chỉnh sửa (`setEditMode()` trong `app.js`), mở lại trang thì tắt.

## Bốn mùa

`client/season.js` (chạy trong `<head>`, không `defer`) đặt `data-season` trên `<html>` theo tháng ở Việt Nam: tháng 2-4 `xuan`, 5-7 `ha`, 8-10 `thu`, 11-1 `dong`.

- Bảng màu trang chính ở đầu `styles.css`, mỗi mùa định nghĩa lại cùng một bộ biến. Vì vậy càng không được viết mã màu rời.
- Tranh (`--season-branch`, `--season-scene`) và màu xích đu ở `seasons.css`, dùng chung hai trang. Tranh SVG ở `assets/seasons/`.
- `season-fx.js` vẽ hạt rơi suốt trang trên một canvas cố định nằm sau nội dung, kèm lớp đọng trên mép khung ảnh (danh sách phần tử ở `LEDGES`). Xích đu và khói bếp vẽ trên canvas cuối trang theo tọa độ của tranh nền 1440 x 460. Một luồng gió chung điều khiển tất cả.
- Mùa nào cũng có thêm trái tim rơi (`HEART`) và bong bóng bay lên (`BUBBLE`), màu theo mùa ở `COMPANIONS`. Bong bóng vỡ khi chạm chuột hoặc khi lên gần đỉnh màn hình.
- Hai nút dừng, đầu và cuối trang, cùng tắt mọi thứ. Người xem chọn giảm chuyển động thì chỉ còn tranh tĩnh.
- Khối có nền riêng sẽ che hạt rơi, nhờ vậy chữ trong thẻ luôn dễ đọc.
- Luvify giữ nền đen và màu nhấn hồng, chỉ trang chủ ngả màu và có cành cây.
- Xem thử một mùa: thêm `?season=thu` vào địa chỉ, hoặc bấm nút mùa ở cuối trang chính. Lựa chọn bằng nút không được lưu, tải lại trang là về mùa hiện tại. Đổi mùa phát sự kiện `season:change`.
- Sửa giao diện thì xem lại cả bốn mùa, độ tương phản chữ tối thiểu 4,5:1.

## Hai ngôn ngữ

`client/i18n.js` nạp trước mọi script khác trên cả hai trang. Viết tiếng Việt trong HTML và JS như thường, rồi thêm bản tiếng Anh vào từ điển `EN` với khóa là đúng câu tiếng Việt đó.

- HTML có sẵn: tự dịch chữ, `aria-label`, `placeholder`, `alt` nếu có trong từ điển.
- JS: `t("Đã lưu.")`, `t("{n} ảnh", { n })`. Ngày tháng dùng `i18n.date()` hoặc `formatDate()`.
- Phần tử giữ nguyên mà chỉ đổi chữ: `i18n.text(el, "Đang lưu…")`, `i18n.attr(el, "aria-label", "…")`.
- Đổi ngôn ngữ không tải lại trang, để nhạc không ngắt. Phần vẽ bằng JS phải vẽ lại trong sự kiện `i18n:change`.
- Không dịch chữ hai người tự viết, tên người, bài hát, playlist.
- Thiếu bản dịch thì trang hiện tiếng Việt, không báo lỗi, nên phải tự xem lại ở chế độ EN. Chữ tiếng Anh dài ngắn khác nhau, thử thanh đầu trang từ 320 đến 1440px.

## Thư viện chuyển động

Trang chính đã nạp sẵn GSAP 3.15.1, ScrollTrigger và Lenis 1.3.32 từ `client/assets/vendor/`, rồi tới `effects.js` và `motion.js`. Không thêm lại từ CDN. Cần plugin GSAP khác thì chép file `dist/*.min.js` cùng phiên bản từ gói npm `gsap` vào thư mục đó.

`motion.js` là nơi duy nhất khởi tạo Lenis và ScrollTrigger. Mã khác dùng qua `window.LoveMotion`:

- `LoveMotion.lenis`: cuộn tới phần tử bằng `scrollToElement()` trong `app.js`. Gọi `lenis.resize()` trước nếu vừa mở thêm nội dung.
- `LoveMotion.slide(image, direction, swap)`: đổi ảnh kiểu kéo cuộn phim.
- `LoveMotion.timeline(list)`: vẽ đường nối dòng thời gian, gọi lại sau mỗi lần render.

Luôn kiểm tra `window.LoveMotion` trước khi gọi, vì thư viện có thể không tải được. Hộp thoại phải là `<dialog>` để Lenis tự khóa cuộn trang phía sau.

- Lenis giữ `scroll-padding-top: 84px` của thanh điều hướng. `styles.css` tắt `scroll-behavior: smooth` khi Lenis chạy để hai cơ chế không chồng nhau.
- `allowNestedScroll` cần cho hộp thoại album và danh sách nhạc.
- Trang phải dùng được bình thường khi thư viện không tải được: không ẩn nội dung bằng CSS rồi chờ JS hiện ra.
- Bọc animation GSAP trong `gsap.matchMedia()` với `(prefers-reduced-motion: no-preference)`.
- Ảnh có thuộc tính `width`, `height` phải có `height: auto` hoặc chiều cao đặt trong CSS, nếu không sẽ bị kéo dài.
- Chỉ một khoảnh khắc chuyển động nổi bật mỗi trang. Đừng cho mọi phần cùng trượt lên.

## Luvify

Bố cục theo ứng dụng nghe nhạc: thư viện bên trái, nội dung ở giữa, bảng Đang phát bên phải, thanh phát ở dưới. Điện thoại dùng thanh điều hướng dưới và bảng phát toàn màn hình. Trang này không nạp GSAP hay Lenis.

- `spotify-player.js`: lớp `LuvifyPlayer`, chỉ lo phát nhạc (hàng đợi, trộn, lặp). Bài đang nghe chỉ nhớ trong thẻ đang mở (sessionStorage), mở mới thì thanh phát trống, `body.is-empty`. Phát sự kiện `change`, `time`, `fail`.
- `spotify.js`: giao diện. Trang con đi theo địa chỉ sau dấu `#` (`#/all`, `#/liked`, `#/playlist/<id>`, `#/artist/<tên>`, `#/search/<chữ>`). Nút gắn `data-action` và xử lý tập trung trong `actions`.
- Nút phát có hai bản (thanh dưới và bảng điện thoại), nên cập nhật mọi phần tử `data-action`, `data-progress`, `data-time`, không theo id.
- Bài đã thích và nghe gần đây lưu trong trình duyệt; playlist lưu trên máy chủ và chỉ người sửa được đổi.
- Menu phải nằm trong hộp thoại đang mở toàn màn hình, nếu không sẽ không bấm được.
- Dùng tên Luvify và màu riêng, không dùng logo Spotify.
- Nền đen trung tính, hồng rượu chỉ để nhấn. Đầu trang lấy màu từ bìa qua `[data-tint]` và biến `--glow`; ảnh bìa phải cho phép CORS, nếu không thì giữ màu mặc định.
- Theo dõi nghệ sĩ, số lần nghe và kiểu xem Gọn lưu theo từng thiết bị. Không bịa số người nghe, album hay tiểu sử.
- Trang chủ là các hàng cuộn ngang khai báo trong `sectionOf`, mỗi hàng có trang `#/section/<tên>`. Hàng nút nhỏ mở nhanh chỉ hiện khi đã đăng nhập. `#/search` trống là trang Duyệt tìm, `#/track/<id>` là trang bài hát, `#/region/<vùng>` lấy trường `region` trong `music.json` (viet, hoa, han, quoc-te); thêm bài mới phải ghi trường này.
- Nút chính (Đăng nhập, Lưu) nền trắng, hồng chỉ dành cho nút phát, trạng thái đang bật và logo. Không chép mã, logo hay phông chữ của Spotify.
- File nhạc nằm trên Cloudinary (thư mục `luvify`), địa chỉ ghi ở `src` của từng bài trong `music.json` và trong `musicPlaylist` của `app.js`. `client/.vercelignore` không cho mp3 lên Vercel, nên bài mới phải tải lên Cloudinary và có `src`, nếu không sẽ không phát được trên trang thật.
- Mỗi nghệ sĩ một cách viết tên trong `music.json`, nhiều người thì ngăn bằng dấu phẩy, nếu không sẽ tách thành hai trang.

## Trước khi phát hành

1. Chạy `web-design-guidelines` trên các file đã sửa, liệt kê điểm yếu dạng `file:dòng` và sửa lỗi nặng trước.
2. Bỏ qua quy tắc dành cho React/Next.js và quy tắc viết hoa kiểu tiếng Anh, vì trang là HTML thuần và tiếng Việt.
3. Chụp màn hình ở 390px và 1440px, cả trang chính lẫn Luvify. Kiểm tra không cuộn ngang và console không có lỗi.
4. Thử bằng bàn phím và với chế độ giảm chuyển động.
5. Điểm yếu chưa sửa phải ghi vào mô tả pull request để không bị quên.

## Bài hát phát qua YouTube

Bài trong `music.json` có trường `youtube` (mã video) thì phát bằng khung YouTube, còn lại phát file từ `src`.

- `spotify-video.js` bọc trình phát YouTube thành một đối tượng dùng như thẻ `<audio>`. `LuvifyPlayer.audio` trỏ tới cái đang phát, nên đừng gọi thẳng `#audioPlayer` để phát hay tua. Âm lượng của cả hai loại lấy từ `#audioPlayer`.
- Khung video phải luôn nhìn thấy, tối thiểu 200 x 200px, không che bằng lớp khác. `placeVideo()` trong `spotify.js` đặt nó vào bảng Đang phát hoặc cho nổi trên thanh phát. Không chuyển khung sang chỗ khác trong DOM vì video sẽ tải lại.
- Thêm bài: điền `youtube`, `src` là link video, `filename` là `youtube-<mã>` (máy chủ playlist cần trường này), thời lượng lấy từ trình phát.
