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

- Khung phim, màu hồng rượu, giao diện hoàn toàn tiếng Việt. Trang nhạc tên Luvify, nền tối.
- Dùng biến ở đầu `client/styles.css` và `client/spotify.css` (`--wine`, `--rose`, `--blush`, `--film`, `--paper`, `--ink`...). Không viết mã màu rời.
- Tiêu đề Yeseva One, nội dung Be Vietnam Pro. Font thay thế phải có đủ dấu tiếng Việt.
- Khách chỉ xem và nghe nhạc. Phần tử chỉ dành cho người sửa phải giữ class `editor-only`.

## Nạp thư viện chuyển động

Chỉ thêm khi trang thật sự dùng. Đặt trong `<head>`, trước `app.js`, và giữ `defer`:

```html
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/lenis@1.3.32/dist/lenis.css" integrity="sha384-kbvAmC9zTF/bItyokOLFBOFcefR5Q+Yk7b4uBaKl8HeG7r9tG+VK7QAvB5vdv1Pw" crossorigin="anonymous" />
<script defer src="https://cdn.jsdelivr.net/npm/lenis@1.3.32/dist/lenis.min.js" integrity="sha384-RQrdVij4tV17GVCNldm7ZbzebBRU7iihAQXwoA4F85FcNnzI8ONL7CQz4U/GWj1D" crossorigin="anonymous"></script>
<script defer src="https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/gsap.min.js" integrity="sha384-3vCAhD+a3BOliP3QqjQINn6ZWiZxoqu0WFxX5ZQZgqekDZuSb1mJBrrLMmu94H8f" crossorigin="anonymous"></script>
<script defer src="https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/ScrollTrigger.min.js" integrity="sha384-H2WL1iy/jKQQ7MTHU2hskZKNHTYWWD/KgKE1vCNnaWY8An2ESTh23KN/fTp8XS3j" crossorigin="anonymous"></script>
<script defer src="https://cdn.jsdelivr.net/npm/gsap@3.15.1/dist/SplitText.min.js" integrity="sha384-e98MX/fxZrUXA/6T+aCptryLfHgR2FpEmWxDbbPloHT0Qg79dEXKdLJ/iwD2lzxs" crossorigin="anonymous"></script>
```

Mã `integrity` được tính từ gói npm cùng phiên bản. Đổi phiên bản thì phải tính lại, và luôn mở trang để chắc rằng trình duyệt không chặn file.

Khởi tạo:

```js
if (window.Lenis && window.gsap && window.ScrollTrigger) {
  gsap.registerPlugin(ScrollTrigger);
  const lenis = new Lenis({ autoRaf: true, anchors: true, allowNestedScroll: true });
  lenis.on("scroll", ScrollTrigger.update);
}
```

- Lenis giữ `scroll-padding-top: 84px` của thanh điều hướng. Khi bật Lenis, bỏ `scroll-behavior: smooth` trong `styles.css` để hai cơ chế không chồng nhau.
- `allowNestedScroll` cần cho hộp thoại album và danh sách nhạc.
- Trang phải dùng được bình thường khi CDN lỗi: không ẩn nội dung bằng CSS rồi chờ JS hiện ra.
- Bọc animation GSAP trong `gsap.matchMedia()` với `(prefers-reduced-motion: no-preference)`.
- Chỉ một khoảnh khắc chuyển động nổi bật mỗi trang. Đừng cho mọi phần cùng trượt lên.

## Trước khi phát hành

1. Chạy `web-design-guidelines` trên các file đã sửa, liệt kê điểm yếu dạng `file:dòng` và sửa lỗi nặng trước.
2. Bỏ qua quy tắc dành cho React/Next.js và quy tắc viết hoa kiểu tiếng Anh, vì trang là HTML thuần và tiếng Việt.
3. Chụp màn hình ở 390px và 1440px, cả trang chính lẫn Luvify. Kiểm tra không cuộn ngang và console không có lỗi.
4. Thử bằng bàn phím và với chế độ giảm chuyển động.
5. Điểm yếu chưa sửa phải ghi vào mô tả pull request để không bị quên.
