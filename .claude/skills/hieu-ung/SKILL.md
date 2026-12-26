---
name: hieu-ung
description: Hiệu ứng dựng sẵn bằng CSS và JS thuần cho website love_story, gồm chữ chạy ngang, chữ hiện dần, chữ ánh sáng, nền màu chuyển động, cánh hoa rơi, nút ánh sáng, nút hút chuột, nút gợn sóng. Dùng khi cần chữ chạy, marquee, nền động, nút có hiệu ứng, hoặc khi người dùng nhắc tới React Bits, Magic UI.
---

# Hiệu ứng dựng sẵn

Hai file `client/effects.css` và `client/effects.js`, không cần thư viện nào. Mở `demo.html` cạnh file này để xem tất cả.

Hai trang hiện có đã nạp sẵn. Trang mới thì thêm sau file CSS chính:

```html
<link rel="stylesheet" href="./effects.css" />
<script src="./effects.js" defer></script>
```

| Hiệu ứng | Cách gắn |
| --- | --- |
| Chữ chạy ngang | `<div data-fx="marquee" data-speed="60"><span>...</span></div>`, tốc độ tính bằng px/giây |
| Chữ hiện dần từng từ | `<h2 data-fx="words">`, chỉ dùng cho phần tử chứa toàn chữ |
| Ánh sáng lướt qua chữ | `class="fx-shine-text"` |
| Nền màu chuyển động | `class="fx-aurora"` trên khối cha |
| Hoa, lá hoặc tuyết rơi | `data-fx="petals" data-count="24"` trên khối cha, hình và màu tự theo mùa |
| Nút ánh sáng lướt | `class="btn btn-primary fx-shine"` |
| Nút hút theo chuột | `data-fx="magnetic"` |
| Nút gợn sóng khi bấm | `data-fx="ripple"` |

Một phần tử nhận nhiều hiệu ứng: `data-fx="magnetic ripple"`. Với nội dung thêm sau bằng JS, gọi `LoveFX.init(phanTuCha)`.

## Quy tắc

- Mỗi màn hình tối đa một nền động và một hiệu ứng chữ.
- Màu lấy từ biến của trang (`--rose`, `--blush`, `--wine`), đổi bằng `--fx-1`, `--fx-2`, `--fx-3`.
- Hiệu ứng tự tắt khi người xem chọn giảm chuyển động. Chữ chạy và cánh hoa tự có nút tạm dừng, đừng gỡ nút này.
- Dừng nền chuyển động bằng `--fx-state: paused`. Trang Luvify chỉ cho nền chạy khi nhạc đang phát.
- Không dùng `fx-shine` cho phần tử cần `overflow` hiển thị ra ngoài.

## Về React Bits

React Bits viết cho React nên không chạy trực tiếp ở đây, và giấy phép (MIT kèm Commons Clause) cấm phân phối lại thành phần, kể cả bản chuyển đổi. Có thể xem reactbits.dev để lấy ý tưởng, rồi tự viết hiệu ứng mới vào hai file trên. Không chép mã nguồn của họ.
