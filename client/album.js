/* Kỷ niệm: slideshow, lưới album, hộp xem nhiều ảnh, bình luận, form thêm/sửa.
   Dùng chung các hàm trợ giúp trong app.js. */

const SLIDE_INTERVAL_MS = 5000;
const MAX_UPLOAD = 10;

// Giới hạn mỗi ảnh của gói Cloudinary miễn phí là 10 MB và 25 triệu điểm ảnh.
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const MAX_PHOTO_PIXELS = 25_000_000;
const SHRUNK_PHOTO_EDGE = 3000;

let memoryCache = [];
const commentsCache = {};
let currentSlideIndex = 0;
let slideInterval = null;
let openAlbumId = null;
let openPhotoIndex = 0;

// Ảnh trong form: ảnh cũ được giữ lại và ảnh mới sắp tải lên.
let keptImages = [];
let newPhotos = [];

const slideshowImage = $("slideshowImage");
const memoryGrid = $("memoryGrid");
const albumDialog = $("albumDialog");
const albumStage = $("albumStage");
const memoryImageInput = $("memoryImage");

const findMemory = (id) => memoryCache.find((item) => item._id === id);

// Cloudinary trả ảnh đã thu nhỏ nếu thêm tham số sau /upload/.
function sizedImage(img, width) {
  return getImageSrc(img).replace(
    /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)/,
    `$1f_auto,q_auto,c_limit,w_${width}/`,
  );
}

// Dùng chung ít cỡ ảnh, để tấm đã tải ở mục này có sẵn ở mục khác.
const COVER_WIDTH = 600;
const DRAW_WIDTH = 1000;
const LARGE_WIDTH = 1400;

const photoLoads = new Map();
const loadedPhotos = new Set();

// Tải ngầm một tấm vào bộ nhớ đệm của trình duyệt.
function fetchPhoto(img, width, priority = "low") {
  const url = sizedImage(img, width);
  if (!photoLoads.has(url)) {
    const loader = new Image();
    loader.fetchPriority = priority;
    loader.src = url;
    photoLoads.set(
      url,
      loader.decode().then(
        () => loadedPhotos.add(url),
        () => photoLoads.delete(url),
      ),
    );
  }
  return photoLoads.get(url);
}

function preloadPhotos(photos, width) {
  if (navigator.connection?.saveData) return;
  for (const img of photos) if (img) fetchPhoto(img, width);
}

// Hiện bản nhẹ ngay, bản nét tải xong thì thay vào. Rồi mới tải trước các tấm kế tiếp,
// để không giành mạng với tấm đang xem.
function setPhoto(element, img, width, alt, upcoming = []) {
  const url = sizedImage(img, width);
  const show = () => {
    if (element.dataset.wanted !== url) return;
    if (element.getAttribute("src") !== url) element.src = url;
    preloadPhotos(upcoming, width);
  };
  element.dataset.original = getImageSrc(img);
  element.dataset.wanted = url;
  element.alt = alt;
  if (loadedPhotos.has(url)) {
    show();
    return;
  }
  element.src = sizedImage(img, COVER_WIDTH);
  fetchPhoto(img, width, "high").then(show);
}

function photoTag(img, width, alt) {
  return `<img src="${escapeHtml(sizedImage(img, width))}" data-original="${escapeHtml(getImageSrc(img))}" alt="${escapeHtml(alt)}" loading="lazy" />`;
}

// Bản thu nhỏ lỗi thì dùng ảnh gốc.
document.addEventListener(
  "error",
  (event) => {
    const { original } = event.target.dataset || {};
    if (original && event.target.src !== original) {
      event.target.src = original;
    }
  },
  true,
);

/* ===== Tải và vẽ danh sách ===== */

// Giữ danh sách của lần xem trước để hiện ngay, trong lúc chờ máy chủ thức dậy.
const MEMORY_STORE = "love_memories_v1";

function readStoredMemories() {
  try {
    const stored = JSON.parse(localStorage.getItem(MEMORY_STORE));
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

function storeMemories() {
  try {
    localStorage.setItem(MEMORY_STORE, JSON.stringify(memoryCache));
  } catch {
    // Trình duyệt chặn lưu trữ thì lần sau tải lại như thường.
  }
}

function paintMemories() {
  i18n.text($("slideshowEmpty"), "Chưa có ảnh nào");
  renderMemories();
  renderMemoryReel();
  showSlide(currentSlideIndex);
  startSlideshowAuto();
  renderDraw();
}

async function loadMemories() {
  if (!memoryCache.length) {
    memoryCache = readStoredMemories();
    if (memoryCache.length) paintMemories();
  }
  if (!memoryCache.length) {
    showLoading(memoryGrid, "Đang tải kỷ niệm…");
    i18n.text($("slideshowEmpty"), "Đang tải ảnh…");
  }
  try {
    const res = await apiFetch("/api/memories", { headers: getAuthHeaders() });
    const data = await res.json().catch(() => []);
    if (!res.ok) throw new Error(data.message || `HTTP ${res.status}`);

    endLoading(memoryGrid);
    const latest = Array.isArray(data) ? data : [];
    const unchanged =
      memoryCache.length > 0 &&
      JSON.stringify(latest) === JSON.stringify(memoryCache);
    memoryCache = latest;
    storeMemories();
    if (!unchanged) paintMemories();
  } catch (error) {
    console.error("Load memories error:", error);
    endLoading(memoryGrid);
    // Đã có album trên màn hình thì giữ lại.
    if (memoryCache.length) return;
    i18n.text($("slideshowEmpty"), "Chưa tải được ảnh");
    showLoadError(
      memoryGrid,
      "Chưa tải được kỷ niệm. Máy chủ có thể đang khởi động.",
      reloadWholePageData,
    );
  }
}

function renderMemories() {
  if (!memoryCache.length) {
    memoryGrid.innerHTML = `<p class="empty"></p>`;
    i18n.text(
      memoryGrid.firstElementChild,
      "Chưa có kỷ niệm nào. Đăng nhập để thêm kỷ niệm đầu tiên.",
    );
    return;
  }

  memoryGrid.innerHTML = memoryCache
    .map((memory) => {
      const images = memory.images || [];
      return `
        <button type="button" class="album-card" data-memory-id="${escapeHtml(memory._id)}">
          <span class="album-cover">
            ${images.length ? photoTag(images[0], COVER_WIDTH, "") : t("Chưa có ảnh")}
            ${images.length > 1 ? `<em>${t("{n} ảnh", { n: images.length })}</em>` : ""}
          </span>
          <strong>${escapeHtml(memory.title)}</strong>
          <small>${formatDate(memory.memoryDate)}</small>
        </button>
      `;
    })
    .join("");
}

// Dải chữ chạy: tên và ngày kỷ niệm, như chữ in trên mép cuộn phim.
function renderMemoryReel() {
  const reel = $("memoryReel");
  reel.hidden = !memoryCache.length;
  reel.innerHTML = `
    <div data-fx="marquee" data-speed="45">
      ${memoryCache
        .slice(0, 20)
        .map(
          (memory) =>
            `<span class="reel-item">${escapeHtml(memory.title)} <small data-date="${escapeHtml(memory.memoryDate)}">${formatDate(memory.memoryDate)}</small></span>`,
        )
        .join("")}
    </div>`;
  window.LoveFX?.init(reel);
}

memoryGrid.addEventListener("click", (event) => {
  const card = event.target.closest(".album-card");
  if (card) openAlbum(card.dataset.memoryId);
});

$("toggleMemoryLayoutBtn").addEventListener("click", (event) => {
  const isList = memoryGrid.classList.toggle("is-list");
  i18n.text(event.currentTarget, isList ? "Xem ảnh bìa" : "Chỉ xem tiêu đề");
});

// Vẽ lại phần chữ của trang khi đổi ngôn ngữ, không động tới ảnh đang chạy.
function translateMemories() {
  if (memoryCache.length) renderMemories();
  document.querySelectorAll("#memoryReel [data-date]").forEach((element) => {
    element.textContent = formatDate(element.dataset.date);
  });
  const slide = getSlideshowItems()[currentSlideIndex];
  if (slide) {
    $("slideshowDateText").textContent = formatDate(slide.memory.memoryDate);
  }
  renderDraw();
  renderPhotoPreviews();
}

/* ===== Slideshow ===== */

function getSlideshowItems() {
  return memoryCache.flatMap((memory) =>
    (memory.images || []).map((img, imageIndex) => ({
      memory,
      img,
      imageIndex,
    })),
  );
}

function showSlide(index, direction = 0) {
  const items = getSlideshowItems();

  $("slideshowEmpty").hidden = items.length > 0;
  slideshowImage.hidden = !items.length;
  $("slideshowTitleText").textContent = "";
  $("slideshowDateText").textContent = "";
  if (!items.length) return;

  currentSlideIndex = (index + items.length) % items.length;
  const { memory, img } = items[currentSlideIndex];

  const next = items[(currentSlideIndex + 1) % items.length].img;
  const swap = () =>
    setPhoto(slideshowImage, img, LARGE_WIDTH, memory.title, [next]);
  if (direction && items.length > 1 && window.LoveMotion) {
    window.LoveMotion.slide(slideshowImage, direction, swap);
  } else {
    swap();
  }
  $("slideshowTitleText").textContent = memory.title;
  $("slideshowDateText").textContent = formatDate(memory.memoryDate);
}

let slideshowPaused = window.matchMedia(
  "(prefers-reduced-motion: reduce)",
).matches;

function setSlideshowPaused(paused) {
  slideshowPaused = paused;
  const button = $("toggleSlideBtn");
  button.classList.toggle("is-playing", !paused);
  i18n.attr(
    button,
    "aria-label",
    paused ? "Tự chuyển ảnh" : "Dừng tự chuyển ảnh",
  );
  startSlideshowAuto();
}

function startSlideshowAuto() {
  clearInterval(slideInterval);
  if (slideshowPaused) return;

  slideInterval = setInterval(() => {
    if (!document.hidden && !albumDialog.open) {
      showSlide(currentSlideIndex + 1, 1);
    }
  }, SLIDE_INTERVAL_MS);
}

function moveSlide(step) {
  showSlide(currentSlideIndex + step, step);
  startSlideshowAuto();
}

function openCurrentSlide() {
  const item = getSlideshowItems()[currentSlideIndex];
  if (item) openAlbum(item.memory._id, item.imageIndex);
}

$("toggleSlideBtn").addEventListener("click", () =>
  setSlideshowPaused(!slideshowPaused),
);
setSlideshowPaused(slideshowPaused);
$("prevSlideBtn").addEventListener("click", () => moveSlide(-1));
$("nextSlideBtn").addEventListener("click", () => moveSlide(1));
$("slideshowCaption").addEventListener("click", openCurrentSlide);
slideshowImage.addEventListener("click", openCurrentSlide);

/* ===== Mở một kỷ niệm bất kỳ ===== */

let drawn = null;
let drawDeck = [];

// Xáo cả album như một cỗ bài: xem hết mọi tấm rồi mới lặp lại.
function drawPhoto() {
  if (!drawDeck.length) drawDeck = shuffleArray(getSlideshowItems());
  const next = drawDeck.pop();
  // Vừa xáo lại mà trúng đúng tấm đang xem thì lấy tấm kế.
  if (next?.img === drawn?.img && drawDeck.length) {
    drawn = drawDeck.pop();
    drawDeck.push(next);
  } else drawn = next;
}

// Vẽ phần này khi không chỉnh sửa. Kỷ niệm vừa bị xóa thì rút tấm khác.
function renderDraw(direction = 0) {
  const items = getSlideshowItems();
  $("draw").hidden = !items.length || document.body.classList.contains("is-editing");
  if ($("draw").hidden) return;

  if (!items.some((item) => item.img === drawn?.img)) {
    drawDeck = [];
    drawPhoto();
  }
  $("drawBtn").hidden = items.length < 2;

  const { memory, img } = drawn;
  const image = $("drawImage");
  const swap = () =>
    setPhoto(image, img, DRAW_WIDTH, "", [
      drawDeck.at(-1)?.img,
      drawDeck.at(-2)?.img,
    ]);
  if (direction && window.LoveMotion) {
    window.LoveMotion.slide(image, direction, swap);
  } else if (image.dataset.original !== getImageSrc(img)) swap();
  $("drawTitle").textContent = memory.title;
  $("drawDate").textContent = formatDate(memory.memoryDate);
}

$("drawBtn").addEventListener("click", () => {
  drawPhoto();
  renderDraw(1);
});
$("drawOpen").addEventListener("click", () =>
  openAlbum(drawn.memory._id, drawn.imageIndex),
);

/* ===== Hộp xem album ===== */

function openAlbum(id, photoIndex = 0) {
  const memory = findMemory(id);
  if (!memory) return;

  openAlbumId = id;
  const images = memory.images || [];

  $("albumTitle").textContent = memory.title;
  $("albumDate").textContent = formatDate(memory.memoryDate);
  $("albumDescription").textContent = memory.description || "";
  albumDialog.classList.toggle("no-photo", !images.length);

  $("albumThumbs").innerHTML =
    images.length > 1
      ? images
          .map(
            (img, index) =>
              `<button type="button" data-index="${index}" aria-label="${t("Ảnh {n}", { n: index + 1 })}">${photoTag(img, 160, "")}</button>`,
          )
          .join("")
      : "";

  showAlbumPhoto(photoIndex);
  renderComments();
  loadComments(id);
  if (!albumDialog.open) albumDialog.showModal();
}

function showAlbumPhoto(index) {
  const memory = findMemory(openAlbumId);
  const images = memory?.images || [];
  if (!images.length) return;

  openPhotoIndex = (index + images.length) % images.length;
  setPhoto(
    $("albumImage"),
    images[openPhotoIndex],
    LARGE_WIDTH,
    t("{title}, ảnh {n}", { title: memory.title, n: openPhotoIndex + 1 }),
    [1, -1].map(
      (step) => images[(openPhotoIndex + step + images.length) % images.length],
    ),
  );

  const hasMany = images.length > 1;
  $("albumPrev").hidden = !hasMany;
  $("albumNext").hidden = !hasMany;
  $("albumCount").hidden = !hasMany;
  $("albumCount").textContent = `${openPhotoIndex + 1}/${images.length}`;

  document.querySelectorAll("#albumThumbs button").forEach((button, i) => {
    button.setAttribute("aria-current", String(i === openPhotoIndex));
  });
}

$("albumPrev").addEventListener("click", () =>
  showAlbumPhoto(openPhotoIndex - 1),
);
$("albumNext").addEventListener("click", () =>
  showAlbumPhoto(openPhotoIndex + 1),
);
$("albumClose").addEventListener("click", () => albumDialog.close());

$("albumThumbs").addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (button) showAlbumPhoto(Number(button.dataset.index));
});

albumDialog.addEventListener("click", (event) => {
  if (event.target === albumDialog) albumDialog.close();
});

albumDialog.addEventListener("keydown", (event) => {
  if (event.target.matches("input")) return;
  if (event.key === "ArrowLeft") showAlbumPhoto(openPhotoIndex - 1);
  if (event.key === "ArrowRight") showAlbumPhoto(openPhotoIndex + 1);
});

let touchStartX = null;
albumStage.addEventListener(
  "touchstart",
  (event) => {
    touchStartX =
      event.touches.length === 1 ? event.touches[0].clientX : null;
  },
  { passive: true },
);
albumStage.addEventListener("touchend", (event) => {
  if (touchStartX === null) return;
  const distance = event.changedTouches[0].clientX - touchStartX;
  touchStartX = null;
  if (Math.abs(distance) > 45) {
    showAlbumPhoto(openPhotoIndex + (distance < 0 ? 1 : -1));
  }
});

/* ===== Bình luận ===== */

function renderComments() {
  const list = $("albumComments");

  if (!getToken()) {
    list.innerHTML = `<p class="muted">${t("Đăng nhập để xem bình luận.")}</p>`;
    return;
  }

  const comments = commentsCache[openAlbumId];
  if (!comments) {
    list.innerHTML = `<p class="muted">${t("Đang tải bình luận…")}</p>`;
    return;
  }

  list.innerHTML = comments.length
    ? comments
        .map(
          (comment) => `
            <div class="comment">
              <p>
                <strong>${escapeHtml(comment.user?.displayName || comment.user?.username || t("Ẩn danh"))}</strong>
                <span class="muted">${formatDate(comment.createdAt)}</span><br />
                ${escapeHtml(comment.content || "")}
              </p>
              <button type="button" data-comment-id="${escapeHtml(comment._id)}">${t("Xóa")}</button>
            </div>
          `,
        )
        .join("")
    : `<p class="muted">${t("Chưa có bình luận.")}</p>`;
}

async function loadComments(memoryId) {
  if (!getToken()) return;

  try {
    const res = await apiFetch(`/api/comments/${memoryId}`, {
      headers: getAuthHeaders(),
    });
    const data = await res.json().catch(() => []);
    if (res.ok) commentsCache[memoryId] = Array.isArray(data) ? data : [];
    if (openAlbumId === memoryId) renderComments();
  } catch (error) {
    console.error("Load comments error:", error);
    if (openAlbumId === memoryId && !commentsCache[memoryId]) {
      $("albumComments").innerHTML =
        `<p class="muted">${t("Không tải được bình luận.")}</p>`;
    }
  }
}

// Gửi yêu cầu ghi. Trả về dữ liệu nếu thành công, null nếu thất bại.
async function sendChange(path, options, failText) {
  try {
    const res = await apiFetch(path, options);
    const data = await res.json().catch(() => ({}));
    if (res.ok) return data;

    if (res.status === 401) albumDialog.close();
    else showMessage(authMessage, t(data.message || failText));
  } catch (error) {
    console.error(failText, error);
    showMessage(authMessage, t("Không kết nối được với máy chủ."));
  }
  return null;
}

$("commentForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const input = $("commentInput");
  const memoryId = openAlbumId;
  const content = input.value.trim();
  if (!content) return;

  const saved = await sendChange(
    `/api/comments/${memoryId}`,
    {
      method: "POST",
      headers: getAuthHeaders(true),
      body: JSON.stringify({ content }),
    },
    "Không gửi được bình luận.",
  );
  if (!saved) return;

  input.value = "";
  await loadComments(memoryId);
});

$("albumComments").addEventListener("click", async (event) => {
  const id = event.target.dataset.commentId;
  if (!id || !window.confirm(t("Xóa bình luận này?"))) return;

  const memoryId = openAlbumId;
  const deleted = await sendChange(
    `/api/comments/${id}`,
    { method: "DELETE", headers: getAuthHeaders() },
    "Không xóa được bình luận.",
  );
  if (deleted) await loadComments(memoryId);
});

/* ===== Thêm, sửa, xóa kỷ niệm ===== */

function renderPhotoPreviews() {
  const kept = keptImages.map(
    (img, index) => `
      <div>
        ${photoTag(img, 200, t("Ảnh đã lưu {n}", { n: index + 1 }))}
        <button type="button" data-kept="${index}" aria-label="${t("Bỏ ảnh đã lưu {n}", { n: index + 1 })}">×</button>
      </div>`,
  );
  const added = newPhotos.map(
    (photo, index) => `
      <div>
        <img class="is-new" src="${photo.url}" alt="${t("Ảnh mới {n}", { n: index + 1 })}" />
        <button type="button" data-new="${index}" aria-label="${t("Bỏ ảnh mới {n}", { n: index + 1 })}">×</button>
      </div>`,
  );
  $("photoPreviews").innerHTML = [...kept, ...added].join("");
}

// Ảnh vượt giới hạn thì thu nhỏ trước khi tải lên. Ảnh vừa đủ giữ nguyên bản gốc.
async function fitForUpload(file) {
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;

  const { width, height } = bitmap;
  if (file.size <= MAX_PHOTO_BYTES && width * height <= MAX_PHOTO_PIXELS) {
    bitmap.close();
    return file;
  }

  const scale = Math.min(1, SHRUNK_PHOTO_EDGE / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.9),
  );
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", {
    type: "image/jpeg",
  });
}

function clearNewPhotos() {
  newPhotos.forEach((photo) => URL.revokeObjectURL(photo.url));
  newPhotos = [];
}

memoryImageInput.addEventListener("change", () => {
  const files = [...memoryImageInput.files];
  const room = MAX_UPLOAD - newPhotos.length;

  if (files.length > room) {
    showMessage(
      authMessage,
      t("Mỗi lần lưu tải lên tối đa {n} ảnh.", { n: MAX_UPLOAD }),
    );
  }

  newPhotos.push(
    ...files
      .slice(0, room)
      .map((file) => ({ file, url: URL.createObjectURL(file) })),
  );
  dirtyForms.add($("memoryForm"));
  // Để trống ô chọn: danh sách thật nằm ở newPhotos, chọn thêm lần nữa vẫn được.
  memoryImageInput.value = "";
  renderPhotoPreviews();
});

$("photoPreviews").addEventListener("click", (event) => {
  const { kept, new: added } = event.target.dataset;
  if (kept !== undefined) keptImages.splice(Number(kept), 1);
  if (added !== undefined) {
    const [removed] = newPhotos.splice(Number(added), 1);
    URL.revokeObjectURL(removed.url);
  }
  renderPhotoPreviews();
});

trackUnsaved($("memoryForm"));

function resetMemoryForm() {
  $("memoryForm").reset();
  dirtyForms.delete($("memoryForm"));
  $("editingMemoryId").value = "";
  i18n.text($("memoryFormTitle"), "Thêm kỷ niệm");
  i18n.text($("saveMemoryBtn"), "Lưu kỷ niệm");
  $("cancelEditBtn").hidden = true;
  keptImages = [];
  clearNewPhotos();
  renderPhotoPreviews();
}

function startEditMemory(id) {
  const memory = findMemory(id);
  if (!memory) return;

  setEditMode(true);
  resetMemoryForm();
  $("editingMemoryId").value = memory._id;
  $("memoryTitle").value = memory.title || "";
  $("memoryDate").value = memory.memoryDate
    ? new Date(memory.memoryDate).toISOString().split("T")[0]
    : "";
  $("memoryDescription").value = memory.description || "";
  i18n.text($("memoryFormTitle"), "Sửa kỷ niệm");
  i18n.text($("saveMemoryBtn"), "Lưu thay đổi");
  $("cancelEditBtn").hidden = false;
  keptImages = [...(memory.images || [])];
  renderPhotoPreviews();

  scrollToElement($("memoryForm"), -16);
}

$("albumEdit").addEventListener("click", () => {
  albumDialog.close();
  startEditMemory(openAlbumId);
});

$("albumDelete").addEventListener("click", async () => {
  const id = openAlbumId;
  if (!window.confirm(t("Xóa kỷ niệm này? Không thể hoàn tác."))) return;

  const deleted = await sendChange(
    `/api/memories/${id}`,
    { method: "DELETE", headers: getAuthHeaders() },
    "Không xóa được kỷ niệm.",
  );
  if (!deleted) return;

  albumDialog.close();
  if ($("editingMemoryId").value === id) resetMemoryForm();
  showMessage(authMessage, t("Đã xóa kỷ niệm."));
  await loadMemories();
});

$("memoryForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const editingId = $("editingMemoryId").value;
  const formData = new FormData();
  formData.append("title", $("memoryTitle").value.trim());
  formData.append("description", $("memoryDescription").value.trim());
  formData.append("memoryDate", $("memoryDate").value);
  if (editingId) formData.append("keepImages", JSON.stringify(keptImages));
  const button = $("saveMemoryBtn");
  button.disabled = true;
  i18n.text(button, "Đang lưu…");

  // Lần lượt từng ảnh để điện thoại không hết bộ nhớ.
  for (const { file } of [...newPhotos]) {
    formData.append("images", await fitForUpload(file));
  }

  const saved = await sendChange(
    editingId ? `/api/memories/${editingId}` : "/api/memories",
    {
      method: editingId ? "PUT" : "POST",
      headers: getAuthHeaders(),
      body: formData,
    },
    "Không lưu được kỷ niệm.",
  );

  button.disabled = false;
  i18n.text(button, editingId ? "Lưu thay đổi" : "Lưu kỷ niệm");
  if (!saved) return;

  resetMemoryForm();
  showMessage(authMessage, t("Đã lưu kỷ niệm."));
  await loadMemories();
  // Cloudinary tạo từng cỡ ảnh ở lần xem đầu. Xem trước luôn để khách không phải chờ.
  const images = findMemory(editingId || saved.memory?._id)?.images || [];
  for (const width of [COVER_WIDTH, DRAW_WIDTH, LARGE_WIDTH]) {
    preloadPhotos(images, width);
  }
});

$("cancelEditBtn").addEventListener("click", resetMemoryForm);
