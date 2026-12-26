/* Hai ngôn ngữ cho cả trang chính và Luvify. Nạp trước mọi script khác.

   Tiếng Việt viết thẳng trong HTML và JS, cũng là khóa tra bản tiếng Anh ở dưới:
   - Chữ và nhãn có sẵn trong HTML được dịch tự động, chỉ cần có trong từ điển.
   - Chữ do JS tạo ra: t("Lưu"), hoặc t("{n} ảnh", { n: 3 }).
   - Phần tử sống lâu mà JS đổi chữ: i18n.text(phầnTử, "Đang lưu…"),
     i18n.attr(phầnTử, "aria-label", "Phát nhạc"). Đổi ngôn ngữ là tự dịch lại.
   - Phần khác vẽ lại khi nghe sự kiện "i18n:change" trên document.

   Chữ hai người tự viết, tên người, tên bài hát và tên playlist không đưa qua đây. */
(() => {
  const STORAGE_KEY = "love_lang";
  const DEFAULT_LANG = "vi";
  const ATTRIBUTES = ["aria-label", "placeholder", "alt", "content"];

  const many = (one, more = `${one}s`) => ({ n }) => `${n} ${n === 1 ? one : more}`;
  // Không truyền n thì lấy số nhiều, như tiêu đề của một danh sách.
  const unit = (one) => ({ n }) => (n === 1 ? one : `${one}s`);
  const ordinal = (n) => {
    const rule = new Intl.PluralRules("en", { type: "ordinal" }).select(n);
    return n + { one: "st", two: "nd", few: "rd", other: "th" }[rule];
  };

  const EN = {
    /* ===== Dùng chung ===== */
    "Ngôn ngữ": "Language",
    "Đăng nhập": "Log in",
    "Đăng xuất": "Log out",
    "Tài khoản": "Username",
    "Mật khẩu": "Password",
    "Hiện mật khẩu": "Show password",
    "Đang đăng nhập…": "Logging in…",
    "Đã đăng nhập.": "You’re logged in.",
    "Đã đăng nhập. Bấm Chỉnh sửa trên thanh menu khi muốn thêm hoặc sửa.":
      "You’re logged in. Press Edit in the menu bar to add or change things.",
    "Đã đăng xuất.": "You’re logged out.",
    "Đăng nhập thất bại.": "Couldn’t log in.",
    "Lưu ý chữ hoa và chữ thường.": "Check upper and lower case.",
    "Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.":
      "Your session has expired. Please log in again.",
    "Không kết nối được với máy chủ.": "Couldn’t reach the server.",
    "Không kết nối được với máy chủ. Hãy kiểm tra mạng rồi thử lại.":
      "Couldn’t reach the server. Check your connection and try again.",
    "Thử lại": "Try again",
    "Đóng": "Close",
    "Xóa": "Delete",
    "Lưu": "Save",
    "Đang lưu…": "Saving…",
    "Dòng thời gian": "Timeline",
    "Hai đứa mình": "About us",
    "Bài trước": "Previous track",
    "Bài tiếp theo": "Next track",
    "Phát nhạc": "Play",
    "Tạm dừng": "Pause",

    /* ===== Trang chính: khung và mở đầu ===== */
    "Album kỷ niệm của Phước Nhật và Bội Bình.":
      "The memory album of Phước Nhật and Bội Bình.",
    "Bỏ qua thanh điều hướng": "Skip navigation",
    "Mở menu": "Open menu",
    "Điều hướng chính": "Main navigation",
    "Sắp tới": "Coming up",
    "Kỷ niệm": "Memories",
    "Chỉnh sửa": "Edit",
    "Tắt chỉnh sửa": "Stop editing",
    "Mọi khoảnh khắc bên em đều là phép màu.":
      "Every moment with you is miracle",
    "“Mọi khoảnh khắc bên em đều là phép màu.”":
      "“Every moment with you is miracle”",
    "Bên nhau từ ngày 08/03/2026, đã được": "Together since 8 March 2026, for",
    "năm": unit("year"),
    "tháng": unit("month"),
    "ngày": unit("day"),
    "giờ": unit("hour"),
    "phút": unit("minute"),
    "giây": unit("second"),
    "Nhật ôm Bình từ phía sau": "Nhật hugging Bình from behind",
    "Nhạc nền": "Background music",
    "Chưa phát bài nào": "Nothing playing yet",
    "Mở Luvify": "Open Luvify",
    "Không thể phát nhạc lúc này. Hãy bấm lại nút phát.":
      "Couldn’t play music right now. Press play again.",
    "Tên các kỷ niệm": "Memory titles",
    "Chạy chữ": "Resume scrolling text",
    "Dừng chữ chạy": "Pause scrolling text",
    "Chạy hiệu ứng mùa": "Play seasonal effect",
    "Dừng hiệu ứng mùa": "Pause seasonal effect",
    "Xem trang theo mùa": "View the page by season",
    "Ngắm mùa": "See it in",
    "Xuân": "Spring",
    "Hạ": "Summer",
    "Thu": "Autumn",
    "Đông": "Winter",

    /* ===== Ngày sắp tới ===== */
    "Ngày sắp tới": "Coming up",
    "Tròn {n} tháng bên nhau": ({ n }) => `${many("month")({ n })} together`,
    "Tròn {n} ngày bên nhau": ({ n }) => `${many("day")({ n })} together`,
    "Kỷ niệm {n} năm yêu nhau": ({ n }) => `Our ${ordinal(n)} anniversary`,
    "Sinh nhật {name}, {n} tuổi": "{name}’s birthday, turning {n}",
    "{n} năm: {label}": ({ n, label }) => `${many("year")({ n })} since: ${label}`,
    "Hôm nay": "Today",
    "{n} ngày nữa": ({ n }) => `In ${many("day")({ n })}`,

    /* ===== Hai đứa mình ===== */
    "Chân dung Nhật": "Portrait of Nhật",
    "Chân dung Bình": "Portrait of Bình",
    "Sinh ngày 01/11/2005": "Born 1 November 2005",
    "Sinh ngày 08/02/2004": "Born 8 February 2004",
    "Sở thích": "Favourite things",
    "Lời nhắn": "Message",
    "Chưa cập nhật": "Not added yet",
    "Sửa sở thích": "Edit favourites",
    "Sửa lời nhắn": "Edit message",

    /* ===== Kỷ niệm ===== */
    "Chỉ xem tiêu đề": "Titles only",
    "Xem ảnh bìa": "Show covers",
    "Đang tải ảnh…": "Loading photos…",
    "Chưa có ảnh nào": "No photos yet",
    "Chưa có ảnh": "No photos yet",
    "Chưa tải được ảnh": "Couldn’t load photos",
    "Đang tải kỷ niệm…": "Loading memories…",
    "Máy chủ đang khởi động, có thể mất khoảng một phút…":
      "The server is waking up. This can take about a minute…",
    "Chưa tải được kỷ niệm. Máy chủ có thể đang khởi động.":
      "Couldn’t load memories. The server may still be waking up.",
    "Chưa có kỷ niệm nào. Đăng nhập để thêm kỷ niệm đầu tiên.":
      "No memories yet. Log in to add the first one.",
    "{n} ảnh": many("photo"),
    "Tự chuyển ảnh": "Resume slideshow",
    "Dừng tự chuyển ảnh": "Pause slideshow",
    "Ảnh trước": "Previous photo",
    "Ảnh tiếp theo": "Next photo",
    "Ảnh {n}": "Photo {n}",
    "{title}, ảnh {n}": "{title}, photo {n}",
    "Mở một kỷ niệm bất kỳ": "Open a random memory",
    "Mỗi lần bấm là một tấm ảnh khác trong album. Chạm vào ảnh để xem cả kỷ niệm.":
      "Every press brings up another photo from the album. Select the photo to see the whole memory.",
    "Đổi tấm khác": "Show another",
    "Bình luận": "Comments",
    "Viết bình luận": "Write a comment",
    "Viết bình luận…": "Write a comment…",
    "Gửi": "Send",
    "Ẩn danh": "Anonymous",
    "Đăng nhập để xem bình luận.": "Log in to see comments.",
    "Đang tải bình luận…": "Loading comments…",
    "Chưa có bình luận.": "No comments yet.",
    "Không tải được bình luận.": "Couldn’t load comments.",
    "Không gửi được bình luận.": "Couldn’t send your comment.",
    "Không xóa được bình luận.": "Couldn’t delete the comment.",
    "Xóa bình luận này?": "Delete this comment?",

    /* ===== Dòng thời gian ===== */
    "Sửa dòng thời gian": "Edit timeline",
    "Xong": "Done",
    "Thêm mốc": "Add an event",
    "Thay bằng 3 mốc mẫu": "Replace with 3 sample events",
    "Đang tải dòng thời gian…": "Loading timeline…",
    "Chưa tải được dòng thời gian.": "Couldn’t load the timeline.",
    "Chưa có mốc nào.": "No events yet.",
    "Chưa có ngày": "No date yet",
    "Chưa có nội dung": "No description yet",
    "Chọn biểu tượng {icon}": "Choose icon {icon}",
    "Ngày": "Date",
    "Nội dung": "Description",
    "Xóa mốc": "Delete event",
    "Đăng nhập để sửa dòng thời gian.": "Log in to edit the timeline.",
    "Đã thêm một mốc.": "Event added.",
    "Đã tạo 3 mốc mẫu.": "3 sample events added.",
    "Đã xóa mốc.": "Event deleted.",
    "Đã đổi biểu tượng.": "Icon changed.",
    "Đã lưu.": "Saved.",
    "Không thể tải dòng thời gian.": "Couldn’t load the timeline.",
    "Không thể cập nhật dòng thời gian.": "Couldn’t update the timeline.",
    "Không thể xóa dòng thời gian.": "Couldn’t delete the event.",
    "Không thể reset dòng thời gian.": "Couldn’t replace the timeline.",
    "Không thể tạo mốc.": "Couldn’t create the event.",
    "Không thể thêm mốc.": "Couldn’t add the event.",
    "Không thể tạo mốc mẫu.": "Couldn’t create the sample events.",
    "Không thể xóa mốc.": "Couldn’t delete the event.",
    "Không thể đổi biểu tượng.": "Couldn’t change the icon.",
    "Xóa mốc này? Không thể hoàn tác.": "Delete this event? This can’t be undone.",
    "Xóa toàn bộ mốc hiện tại và thay bằng 3 mốc mẫu? Không thể hoàn tác.":
      "Delete every event and replace them with 3 samples? This can’t be undone.",

    /* ===== Góc chỉnh sửa ===== */
    "Góc chỉnh sửa": "Editing corner",
    "Thêm kỷ niệm": "Add a memory",
    "Sửa kỷ niệm": "Edit memory",
    "Tiêu đề": "Title",
    "Mô tả": "Description",
    "Ảnh (tối đa 10 ảnh mỗi lần lưu)": "Photos (up to 10 per save)",
    "Mỗi lần lưu tải lên tối đa {n} ảnh.": "You can upload up to {n} photos per save.",
    "Lưu kỷ niệm": "Save memory",
    "Lưu thay đổi": "Save changes",
    "Hủy sửa": "Cancel editing",
    "Ảnh đã lưu {n}": "Saved photo {n}",
    "Bỏ ảnh đã lưu {n}": "Remove saved photo {n}",
    "Ảnh mới {n}": "New photo {n}",
    "Bỏ ảnh mới {n}": "Remove new photo {n}",
    "Đã lưu kỷ niệm.": "Memory saved.",
    "Đã xóa kỷ niệm.": "Memory deleted.",
    "Không lưu được kỷ niệm.": "Couldn’t save the memory.",
    "Không xóa được kỷ niệm.": "Couldn’t delete the memory.",
    "Xóa kỷ niệm này? Không thể hoàn tác.":
      "Delete this memory? This can’t be undone.",
    "Hồ sơ hai đứa": "Our profile",
    "Sửa hồ sơ": "Edit profile",
    "Câu nói ở đầu trang": "Quote at the top of the page",
    "Sở thích của Nhật": "Nhật’s favourite things",
    "Sở thích của Bình": "Bình’s favourite things",
    "Lời nhắn của Nhật": "Nhật’s message",
    "Lời nhắn của Bình": "Bình’s message",
    "Lưu hồ sơ": "Save profile",
    "Đã lưu hồ sơ.": "Profile saved.",
    "Không lưu được hồ sơ.": "Couldn’t save the profile.",
    "Dành cho Nhật và Bình. Khách vẫn xem trang và nghe nhạc bình thường.":
      "For Nhật and Bình only. Guests can still browse and listen to music.",

    /* ===== Luvify: khung trang ===== */
    "Luvify, nhạc của Nhật & Bình": "Luvify, Nhật & Bình’s music",
    "Nghe nhạc của Nhật và Bình.": "Listen to Nhật and Bình’s music.",
    "Bỏ qua tới nội dung": "Skip to content",
    "Luvify, về trang chủ": "Luvify, go to home",
    "Trang chủ": "Home",
    "Trang chủ Luvify": "Luvify home",
    "Trang chính": "Main site",
    "Các mục trang chính": "Main site sections",
    "Album ảnh": "Photo album",
    "Điều hướng Luvify": "Luvify navigation",
    "Mở nhanh": "Quick links",
    "Tìm kiếm": "Search",
    "Duyệt tìm": "Browse",
    "Duyệt tìm tất cả": "Browse all",
    "Tìm bài hát, nghệ sĩ hoặc playlist": "Search songs, artists or playlists",
    "Bạn muốn nghe gì?": "What do you want to play?",

    /* ===== Luvify: thư viện và playlist ===== */
    "Thư viện": "Your Library",
    "Mở rộng thư viện": "Expand Your Library",
    "Thu gọn thư viện": "Collapse Your Library",
    "Lọc thư viện": "Filter Your Library",
    "Tìm trong thư viện": "Search in Your Library",
    "Tìm trong thư viện…": "Search in Your Library…",
    "Playlist": "Playlists",
    "Nghệ sĩ": unit("Artist"),
    "Nghệ sĩ, đang theo dõi": "Artist, following",
    "Đã ghim": "Pinned",
    "Bài hát đã thích": "Liked Songs",
    "Tất cả bài hát": "All songs",
    "Bộ sưu tập": "Collection",
    "{n} bài hát": many("song"),
    "{n} phút": ({ n }) => `${n} min`,
    "{h} giờ {m} phút": "{h} hr {m} min",
    "{n} lần nghe": many("play"),
    "Chưa có bài nào": "No songs yet",
    "Đang tải playlist…": "Loading playlists…",
    "Đang tải playlist… Bạn vẫn nghe được mọi bài hát.":
      "Loading playlists… You can still play every song.",
    "Chưa tải được playlist.": "Couldn’t load playlists.",
    "Chưa tải được playlist. Hãy thử lại sau ít phút.":
      "Couldn’t load playlists. Try again in a few minutes.",
    "Không tìm thấy playlist này.": "Couldn’t find this playlist.",
    "Tạo playlist đầu tiên": "Create your first playlist",
    "Rất dễ, chỉ cần đặt một cái tên": "It’s easy, just give it a name",
    "Tạo playlist": "Create playlist",
    "Tìm vài nghệ sĩ để theo dõi": "Find some artists to follow",
    "Nghệ sĩ bạn theo dõi sẽ hiện ở đây": "Artists you follow will show up here",
    "Duyệt nghệ sĩ": "Browse artists",
    "Đăng nhập để tạo và sửa playlist.": "Log in to create and edit playlists.",
    "Để sau": "Not now",
    "Dùng cùng tài khoản với trang chính.": "Use the same account as the main site.",
    "Sửa playlist": "Edit playlist",
    "Chọn ảnh bìa": "Choose a cover",
    "Tên": "Name",
    "Hủy": "Cancel",
    "Hãy đặt tên cho playlist.": "Give your playlist a name.",
    "Không đọc được ảnh này. Hãy chọn ảnh JPG hoặc PNG.":
      "Couldn’t read this image. Choose a JPG or PNG.",
    "Đã lưu playlist.": "Playlist saved.",
    "Xóa playlist": "Delete playlist",
    'Xóa playlist "{name}"? Không thể hoàn tác.':
      "Delete the playlist “{name}”? This can’t be undone.",
    'Đã xóa "{name}".': "Deleted “{name}”.",
    'Bài này đã có trong "{name}".': "This song is already in “{name}”.",
    'Đã thêm vào "{name}".': "Added to “{name}”.",
    'Đã bỏ khỏi "{name}".': "Removed from “{name}”.",
    "Đã thêm vào Bài hát đã thích.": "Added to Liked Songs.",
    "Đã bỏ khỏi Bài hát đã thích.": "Removed from Liked Songs.",
    "Đã theo dõi {name}.": "Following {name}.",
    "Đã bỏ theo dõi {name}.": "Unfollowed {name}.",
    "Yêu cầu thất bại.": "The request failed.",

    /* ===== Luvify: các trang ===== */
    "Gợi ý hôm nay": "Today’s picks",
    "Nghe gần đây": "Recently played",
    "Nghe nhiều nhất": "Most played",
    "Xóa lịch sử": "Clear history",
    "Xóa danh sách nghe gần đây trên thiết bị này? Không thể hoàn tác.":
      "Clear recently played on this device? This can’t be undone.",
    "Đã xóa danh sách nghe gần đây.": "Recently played cleared.",
    "Đặt lại số lần nghe của mọi bài trên thiết bị này? Không thể hoàn tác.":
      "Reset play counts for every song on this device? This can’t be undone.",
    "Đã đặt lại số lần nghe.": "Play counts reset.",
    "Nghệ sĩ nổi bật": "Featured artists",
    "Playlist của Nhật &amp; Bình": "Nhật &amp; Bình’s playlists",
    "Nhạc theo vùng": "Music by region",
    "Nhạc Việt": "Vietnamese music",
    "Nhạc Hoa": "Chinese music",
    "Nhạc Hàn": "Korean music",
    "Nhạc quốc tế": "International music",
    "Xem tất cả": "Show all",
    "Cuộn {name} sang trái": "Scroll {name} left",
    "Cuộn {name} sang phải": "Scroll {name} right",
    "Không tìm thấy mục này": "Couldn’t find this section",
    "Mục này chưa có gì.": "Nothing here yet.",
    "Không tìm thấy bài hát này": "Couldn’t find this song",
    "Không tìm thấy nghệ sĩ này.": "Couldn’t find this artist.",
    "Bài hát": unit("Song"),
    "Đề xuất": "Recommended",
    "Dựa trên bài hát này": "Based on this song",
    "Theo dõi": "Follow",
    "Đang theo dõi": "Following",
    "Bỏ theo dõi": "Unfollow",
    "Xem thêm": "See more",
    "Thu gọn": "Show less",
    "Hát cùng {name}": "Sings with {name}",
    "Playlist có {name}": "Playlists featuring {name}",
    "Nghệ sĩ khác": "Other artists",
    "Tất cả": "All",
    'Tìm "{text}"': "Search “{text}”",
    'Kết quả cho "{text}"': "Results for “{text}”",
    'Không tìm thấy "{text}"': "No results found for “{text}”",
    "Thử gõ ít chữ hơn, hoặc gõ không dấu.":
      "Try fewer words, or type without accents.",
    "Không có kết quả ở mục này.": "No results in this section.",
    "Lọc kết quả": "Filter results",
    "Kết quả hàng đầu": "Top result",
    "Bấm trái tim cạnh một bài hát để lưu vào đây.":
      "Press the heart next to a song to save it here.",
    "Mở menu ba chấm cạnh một bài hát rồi chọn Thêm vào playlist.":
      "Open the three-dot menu next to a song and choose Add to playlist.",
    "Playlist này chưa có bài nào.": "This playlist has no songs yet.",
    "Tìm trong danh sách": "Search in this list",
    "Không có bài nào khớp.": "No matching songs.",
    "Thứ tự mặc định": "Default order",
    "Tên bài": "Title",
    "Thời lượng": "Duration",
    "Xem dạng danh sách": "List view",
    "Xem dạng gọn": "Compact view",
    "Không tải được danh sách nhạc. Hãy tải lại trang.":
      "Couldn’t load the music list. Reload the page.",

    /* ===== Luvify: phát nhạc và menu ===== */
    "Trình phát": "Player",
    "Đang phát": "Now playing",
    "Bảng đang phát": "Now playing panel",
    "Mở bảng đang phát": "Open the now playing panel",
    "Đóng bảng đang phát": "Close the now playing panel",
    "Nội dung bảng": "Panel content",
    "Hàng đợi": "Queue",
    "Vị trí phát": "Playback position",
    "{time} trên {total}": "{time} of {total}",
    "Chưa chọn bài": "No song selected",
    "Trộn bài": "Shuffle",
    "Lặp lại: tắt": "Repeat: off",
    "Lặp lại: cả danh sách": "Repeat: all",
    "Lặp lại: một bài": "Repeat: one",
    "Tốc độ phát": "Playback speed",
    "0,75x": "0.75x",
    "1,25x": "1.25x",
    "1,5x": "1.5x",
    "Tắt tiếng": "Mute",
    "Bật tiếng": "Unmute",
    "Âm lượng": "Volume",
    "Thích bài này": "Like this song",
    "Thích {name}": "Like {name}",
    "Bỏ thích": "Unlike",
    "Phát {name}": "Play {name}",
    "Tạm dừng {name}": "Pause {name}",
    "Tùy chọn cho {name}": "More options for {name}",
    "Tùy chọn playlist": "Playlist options",
    "Thêm vào hàng đợi": "Add to queue",
    "Thêm tất cả vào hàng đợi": "Add all to queue",
    "Đã thêm vào hàng đợi.": "Added to queue.",
    "Đã thêm playlist vào hàng đợi.": "Playlist added to queue.",
    "Đã thêm các bài của {name} vào hàng đợi.": "Added {name}’s songs to the queue.",
    "Bỏ {name} khỏi hàng đợi": "Remove {name} from queue",
    "Tiếp theo": "Next",
    "Tiếp theo trong hàng đợi": "Next in queue",
    "Tiếp theo từ:": "Next from:",
    "Đây là bài cuối của danh sách.": "This is the last song in the list.",
    "Cùng nghệ sĩ": "More by this artist",
    "Xóa hết": "Clear all",
    "Tìm bài để nghe": "Find something to play",
    "Thêm vào playlist…": "Add to playlist…",
    "Playlist mới": "New playlist",
    "Bỏ khỏi playlist này": "Remove from this playlist",
    "Chuyển lên": "Move up",
    "Chuyển xuống": "Move down",
    "Tới trang bài hát": "Go to song",
    "Tới nghệ sĩ {name}": "Go to {name}",
    "Sửa thông tin": "Edit details",
    "Ghim lên đầu": "Pin to top",
    "Bỏ ghim": "Unpin",
    "Sao chép liên kết": "Copy link",
    "Đã sao chép liên kết.": "Link copied.",
    "Trình duyệt không cho sao chép. Hãy chép địa chỉ trên thanh trình duyệt.":
      "Your browser blocked copying. Copy the address from the address bar.",
    "Danh sách này chưa có bài nào.": "This list has no songs yet.",
    "Không phát được bài này. Hãy thử bài khác.":
      "Couldn’t play this song. Try another one.",

    /* ===== Thông báo lỗi do máy chủ trả về ===== */
    "Sai tài khoản hoặc mật khẩu.": "Wrong username or password.",
    "Vui lòng nhập đầy đủ tài khoản và mật khẩu.":
      "Enter both your username and password.",
    "Đăng nhập sai quá nhiều lần. Hãy thử lại sau 15 phút.":
      "Too many failed attempts. Try again in 15 minutes.",
    "Không có token xác thực.": "Please log in first.",
    "Token không hợp lệ.": "Your session is no longer valid. Please log in again.",
    "Chỉ tài khoản editor mới có quyền chỉnh sửa thư viện.":
      "Only the editor account can change the library.",
    "Bạn không có quyền xóa bình luận này.": "You can’t delete this comment.",
    "Không xác định được người dùng bình luận.": "Couldn’t tell who is commenting.",
    "Nội dung bình luận không được để trống.": "Your comment is empty.",
    "Không tìm thấy bình luận.": "Couldn’t find this comment.",
    "Lỗi khi lấy bình luận.": "Couldn’t load comments.",
    "Lỗi khi tạo bình luận.": "Couldn’t send your comment.",
    "Lỗi khi xóa bình luận.": "Couldn’t delete the comment.",
    "Thiếu tiêu đề hoặc ngày kỷ niệm.": "Add a title and a date.",
    "Danh sách ảnh giữ lại không hợp lệ.": "The list of kept photos isn’t valid.",
    "Không tìm thấy khoảnh khắc.": "Couldn’t find this memory.",
    "Không tìm thấy khoảnh khắc cần sửa.": "Couldn’t find the memory to edit.",
    "Không tìm thấy khoảnh khắc để bình luận.":
      "Couldn’t find the memory to comment on.",
    "Lỗi khi lấy danh sách khoảnh khắc.": "Couldn’t load memories.",
    "Lỗi khi tạo khoảnh khắc.": "Couldn’t save the memory.",
    "Lỗi khi cập nhật khoảnh khắc.": "Couldn’t update the memory.",
    "Lỗi khi xóa khoảnh khắc.": "Couldn’t delete the memory.",
    "Lỗi khi lấy hồ sơ.": "Couldn’t load the profile.",
    "Lỗi khi cập nhật hồ sơ.": "Couldn’t update the profile.",
    "ID timeline không hợp lệ.": "This event ID isn’t valid.",
    "Ngày của timeline không hợp lệ.": "This event date isn’t valid.",
    "Không có dữ liệu hợp lệ để cập nhật timeline.": "There’s nothing valid to update.",
    "Không tìm thấy mốc thời gian cần cập nhật.": "Couldn’t find the event to update.",
    "Không tìm thấy mốc thời gian để xóa.": "Couldn’t find the event to delete.",
    "Lỗi khi lấy timeline.": "Couldn’t load the timeline.",
    "Lỗi khi tạo timeline.": "Couldn’t create the event.",
    "Lỗi khi cập nhật timeline.": "Couldn’t update the timeline.",
    "Lỗi khi xóa timeline.": "Couldn’t delete the event.",
    "Tên playlist không hợp lệ.": "This playlist name isn’t valid.",
    "Tên playlist không được để trống.": "Give your playlist a name.",
    "Không tìm thấy playlist.": "Couldn’t find this playlist.",
    "Không tìm thấy playlist để xóa.": "Couldn’t find the playlist to delete.",
    "Lỗi khi lấy danh sách playlist.": "Couldn’t load playlists.",
    "Lỗi khi tạo playlist.": "Couldn’t create the playlist.",
    "Lỗi khi cập nhật playlist.": "Couldn’t update the playlist.",
    "Lỗi khi xóa playlist.": "Couldn’t delete the playlist.",
  };

  function readLang() {
    try {
      return localStorage.getItem(STORAGE_KEY) === "en" ? "en" : DEFAULT_LANG;
    } catch {
      return DEFAULT_LANG;
    }
  }

  let lang = readLang();

  // Chưa có bản dịch thì hiện nguyên tiếng Việt, không để trống.
  function t(text, params = {}) {
    const found = lang === "en" && Object.hasOwn(EN, text) ? EN[text] : text;
    if (typeof found === "function") return found(params);
    return found.replace(/\{(\w+)\}/g, (hole, name) => params[name] ?? hole);
  }

  function date(value, options = {}) {
    return value.toLocaleDateString(lang === "en" ? "en-GB" : "vi-VN", {
      day: lang === "en" ? "numeric" : "2-digit",
      month: lang === "en" ? "short" : "2-digit",
      year: "numeric",
      ...options,
    });
  }

  /* Những chỗ tự dịch lại khi đổi ngôn ngữ: Map<nút, Map<tên thuộc tính, khóa>>.
     Tên rỗng nghĩa là phần chữ. data-n trong HTML chọn số ít hoặc số nhiều. */
  const bound = new Map();

  function paint(node, name, key) {
    const count = node.parentElement?.dataset?.n;
    const text = t(key, count ? { n: Number(count) } : {});
    if (name) node.setAttribute(name, text);
    else node.textContent = text;
  }

  function bind(node, name, key) {
    if (!bound.has(node)) bound.set(node, new Map());
    bound.get(node).set(name, key);
    paint(node, name, key);
  }

  // Dịch chữ và nhãn viết sẵn trong HTML.
  function bindDocument() {
    const walker = document.createTreeWalker(document, NodeFilter.SHOW_TEXT);
    const texts = [];
    while (walker.nextNode()) texts.push(walker.currentNode);
    for (const node of texts) {
      const key = node.data.trim().replace(/\s+/g, " ");
      if (!Object.hasOwn(EN, key)) continue;
      // Bỏ khoảng trắng xuống dòng trong mã, chỉ giữ dấu cách giữa các chữ.
      const [, before, after] = node.data.match(/^(\s*)[\s\S]*?(\s*)$/);
      if (before && node.previousSibling) node.before(" ");
      if (after && node.nextSibling) node.after(" ");
      bind(node, "", key);
    }
    for (const name of ATTRIBUTES) {
      document.querySelectorAll(`[${name}]`).forEach((element) => {
        const key = element.getAttribute(name);
        if (Object.hasOwn(EN, key)) bind(element, name, key);
      });
    }
  }

  function paintSwitch() {
    document.documentElement.lang = lang;
    document.querySelectorAll("[data-lang]").forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.lang === lang));
    });
  }

  function setLang(next) {
    if (next === lang) return;
    lang = next;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Không lưu được thì lần sau mở lại bằng tiếng Việt.
    }
    paintSwitch();
    for (const [node, keys] of bound) {
      if (!node.isConnected) bound.delete(node);
      else keys.forEach((key, name) => paint(node, name, key));
    }
    document.dispatchEvent(new CustomEvent("i18n:change"));
  }

  document.addEventListener("click", (event) => {
    const button = event.target.closest?.("[data-lang]");
    if (button) setLang(button.dataset.lang);
  });

  window.t = t;
  window.i18n = {
    date,
    text: (element, key) => bind(element, "", key),
    attr: bind,
  };

  bindDocument();
  paintSwitch();
})();
