const { SERVER: BASE_URL, request } = window.LoveAPI;

const $ = (id) => document.getElementById(id);

const LOVE_TIME_ZONE = "Asia/Ho_Chi_Minh";
const TOAST_DURATION_MS = 5000;
let toastTimer = null;

/* =========================
   HELPERS
========================= */
const navToggle = document.getElementById("navToggle");
const navbar = document.querySelector(".navbar");
const navLinks = document.querySelectorAll(".nav-links a");

if (navToggle && navbar) {
  navToggle.addEventListener("click", () => {
    const isOpen = navbar.classList.toggle("menu-open");
    navToggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
  });

  navLinks.forEach((link) => {
    link.addEventListener("click", () => {
      navbar.classList.remove("menu-open");
      navToggle.setAttribute("aria-expanded", "false");
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !navbar.classList.contains("menu-open")) return;
    navbar.classList.remove("menu-open");
    navToggle.setAttribute("aria-expanded", "false");
    navToggle.focus();
  });

  window.addEventListener("resize", () => {
    if (window.innerWidth > 1000) {
      navbar.classList.remove("menu-open");
      navToggle.setAttribute("aria-expanded", "false");
    }
  });
}
function showMessage(element, text) {
  if (!element) {
    console.warn(text);
    return;
  }
  element.textContent = text;
  element.classList.add("show");

  if (element === authMessage) {
    // Mở lại để thông báo luôn nằm trên hộp thoại đang mở.
    if (element.matches(":popover-open")) element.hidePopover();
    element.showPopover();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => hideMessage(element), TOAST_DURATION_MS);
  }
}

function hideMessage(element) {
  if (!element) return;
  element.textContent = "";
  element.classList.remove("show");
  if (element === authMessage && element.matches(":popover-open")) {
    element.hidePopover();
  }
}

function getToken() {
  return localStorage.getItem("love_token") || "";
}

function setToken(token) {
  localStorage.setItem("love_token", token);
}

function removeToken() {
  localStorage.removeItem("love_token");
}

function getUser() {
  try {
    return JSON.parse(localStorage.getItem("love_user")) || null;
  } catch {
    return null;
  }
}

function setUser(user) {
  localStorage.setItem("love_user", JSON.stringify(user));
}

function removeUser() {
  localStorage.removeItem("love_user");
}

function getAuthHeaders(withJson = false) {
  const headers = {};

  if (withJson) {
    headers["Content-Type"] = "application/json";
  }

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  return headers;
}

// Gọi API kèm token. Token hết hạn thì chuyển về trạng thái chưa đăng nhập.
async function apiFetch(path, options = {}) {
  const sentToken = getToken();
  const res = await request(path, options);

  if (res.status === 401 && sentToken && sentToken === getToken()) {
    handleSessionExpired((options.method || "GET") !== "GET");
  }

  return res;
}

function handleSessionExpired(openLogin) {
  const text = t("Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.");

  removeToken();
  removeUser();
  updateAuthUI();

  // Giữ nguyên nội dung đang nhập dở trên trang, chỉ mời đăng nhập lại.
  if (openLogin) {
    authModal.showModal();
    showMessage(modalMessage, text);
  } else {
    syncTimelineEditorUI();
    showMessage(authMessage, text);
  }
}

/* Máy chủ miễn phí ngủ khi vắng khách, lần mở đầu có thể chờ gần một phút.
   Báo rõ đang tải hay lỗi, để khách không tưởng là trang chưa có gì. */
const SLOW_LOAD_MS = 5000;
const slowLoadTimers = new Map();

function showLoading(element, text) {
  element.innerHTML = `<p class="empty" role="status"></p>`;
  const status = element.firstElementChild;
  i18n.text(status, text);
  clearTimeout(slowLoadTimers.get(element));
  slowLoadTimers.set(
    element,
    setTimeout(() => {
      i18n.text(status, "Máy chủ đang khởi động, có thể mất khoảng một phút…");
    }, SLOW_LOAD_MS),
  );
}

function endLoading(element) {
  clearTimeout(slowLoadTimers.get(element));
}

function showLoadError(element, text, retry) {
  endLoading(element);
  element.innerHTML = `
    <div class="empty" role="status">
      <p></p>
      <button type="button" class="btn btn-secondary"></button>
    </div>`;
  i18n.text(element.querySelector("p"), text);
  const button = element.querySelector("button");
  i18n.text(button, "Thử lại");
  button.addEventListener("click", retry);
}

// Bản ghi cũ lưu 00:00 UTC (tức 07:00 giờ Việt Nam). Hiểu đó là 00:00 giờ Việt Nam.
function parseLoveStartDate(value) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;

  const iso = parsed.toISOString();
  return iso.endsWith("T00:00:00.000Z")
    ? new Date(`${iso.slice(0, 10)}T00:00:00+07:00`)
    : parsed;
}

function formatDate(dateString) {
  if (!dateString) return t("Chưa cập nhật");
  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return t("Chưa cập nhật");
  return i18n.date(parsed);
}

function formatDateForInput(dateString) {
  if (!dateString) return "";

  const parsed = new Date(dateString);
  if (Number.isNaN(parsed.getTime())) return "";

  const localDate = new Date(
    parsed.getTime() - parsed.getTimezoneOffset() * 60000,
  );
  return localDate.toISOString().split("T")[0];
}

function getImageSrc(img) {
  if (!img) return "";
  if (img.startsWith("http") || img.startsWith("data:")) return img;
  return `${BASE_URL}${img}`;
}

function scrollToElement(element, offset = 0) {
  if (!window.LoveMotion) {
    element.scrollIntoView({ block: "center" });
    return;
  }
  // Chờ một khung hình để hộp thoại vừa đóng kịp mở khóa cuộn.
  // Đo lại trang vì khung vừa mở làm trang dài ra.
  requestAnimationFrame(() => {
    window.LoveMotion.lenis.resize();
    window.LoveMotion.lenis.scrollTo(element, { offset });
  });
}

/* Nội dung nhập dở: hỏi lại trước khi rời trang. */
const dirtyForms = new Set();

function trackUnsaved(form) {
  form.addEventListener("input", () => dirtyForms.add(form));
}

window.addEventListener("beforeunload", (event) => {
  if (dirtyForms.size || unsavedTimelineIds.size) event.preventDefault();
});

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[char] || char;
  });
}

/* =========================
   TIMELINE HELPERS
========================= */

const TIMELINE_STICKERS = ["💖", "🎀", "🧸", "✨", "🌷", "🍓", "🌙", "🫶"];

function createTimelineId() {
  return `timeline-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyTimelineEvent(overrides = {}) {
  return {
    id: createTimelineId(),
    eventDate: "",
    description: "",
    icon: "💖",
    ...overrides,
  };
}

function createStarterTimelineEvents() {
  return [
    createEmptyTimelineEvent({
      icon: "💖",
      description: "Ngày đầu tiên tụi mình gặp nhau...",
    }),
    createEmptyTimelineEvent({
      icon: "🎀",
      description: "Một kỷ niệm mà cả hai muốn nhớ thật lâu...",
    }),
    createEmptyTimelineEvent({
      icon: "✨",
      description: "Một lời nhắn ngắn ngọt dành cho nhau...",
    }),
  ];
}

function normalizeTimelineEvent(event = {}) {
  const title = (event.title || "").trim();
  const description = (event.description || event.content || "").trim();
  const mergedDescription = [title, description].filter(Boolean).join("\n");

  return {
    id: event.id || event._id || createTimelineId(),
    eventDate: formatDateForInput(event.eventDate || event.date || ""),
    description: mergedDescription,
    icon: event.icon || event.sticker || "💖",
  };
}

function sortTimelineEvents(events = []) {
  return [...events].sort((a, b) => {
    const timeA = a.eventDate
      ? new Date(a.eventDate).getTime()
      : Number.MAX_SAFE_INTEGER;
    const timeB = b.eventDate
      ? new Date(b.eventDate).getTime()
      : Number.MAX_SAFE_INTEGER;
    return timeA - timeB;
  });
}

function canEditTimeline() {
  return !!getToken();
}

/* =========================
   DOM
========================= */

const authModal = $("authModal");
const openAuthBtn = $("openAuthBtn");
const closeModalBtn = $("closeModalBtn");
const logoutBtn = $("logoutBtn");
const modalMessage = $("modalMessage");
const authMessage = $("authMessage");

const profileEditorPanel = $("profileEditorPanel");
const openProfileModalBtn = $("openProfileModalBtn");

const bgMusic = $("bgMusic");
const toggleMusicBtn = $("toggleMusicBtn");
const prevSongBtn = $("prevSongBtn");
const nextSongBtn = $("nextSongBtn");
const currentTrackNameEl = $("currentTrackName");


const timelineList = $("timelineList");
const addTimelineCardBtn = $("addTimelineCardBtn");
const resetTimelineBtn = $("resetTimelineBtn");
const timelineModeToggleBtn = $("timelineModeToggleBtn");
const timelineEditorActions = $("timelineEditorActions");
const timelineStatus = $("timelineStatus");

/* =========================
   STATE
========================= */

let loveStartDate = new Date("2026-03-08T00:00:00+07:00");

let currentProfile = {};
let coupleBirthDates = { male: "01/11/2005", female: "08/02/2004" };

let timelineCache = [];
let timelineMode = "view";
// Góc chỉnh sửa chỉ hiện khi bật, mở lại trang thì luôn tắt.
let editMode = false;
let timelineStatusTimer = null;
let timelineUpdateTimers = new Map();
const timelineSaveQueues = new Map();
const unsavedTimelineIds = new Set();

let isMusicPlaying = false;
let shuffledPlaylist = [];
let currentTrackIndex = 0;
let hasPreparedPlaylist = false;

const PROFILE_FIELD_MAP = {
  profileQuote: "quote",
  profileMaleHobbies: "maleHobbies",
  profileFemaleHobbies: "femaleHobbies",
  profileMaleMessage: "maleMessage",
  profileFemaleMessage: "femaleMessage",
};

/* =========================
   AUTH UI
========================= */

function updateAuthUI() {
  const user = getUser();
  const loggedIn = !!user;

  document.body.classList.toggle("is-editor", loggedIn);
  paintEditMode();
  openAuthBtn.hidden = loggedIn;
  logoutBtn.hidden = !loggedIn;

  $("userName").hidden = !loggedIn;
  $("userName").textContent = user?.displayName || user?.username || "";
}

function paintEditMode() {
  const isEditing = editMode && !!getUser();
  document.body.classList.toggle("is-editing", isEditing);
  $("vault").hidden = !isEditing;
  $("editModeBtn").setAttribute("aria-pressed", String(isEditing));
  i18n.text($("editModeBtn"), isEditing ? "Tắt chỉnh sửa" : "Chỉnh sửa");
  renderDraw();
}

// Tắt chỉ ẩn đi, chữ đang nhập dở trong form vẫn còn khi bật lại.
function setEditMode(isOn) {
  if (isOn === editMode) return;
  editMode = isOn;
  if (!isOn && timelineMode === "edit") setTimelineMode("view");
  paintEditMode();
}

$("editModeBtn").addEventListener("click", () => {
  setEditMode(!editMode);
  navbar.classList.remove("menu-open");
  navToggle.setAttribute("aria-expanded", "false");
  if (editMode) scrollToElement($("vault"), -68);
});

if (openAuthBtn) {
  openAuthBtn.addEventListener("click", () => {
    authModal.showModal();
  });
}

if (closeModalBtn) {
  closeModalBtn.addEventListener("click", () => {
    authModal.close();
  });
}

authModal.addEventListener("close", () => hideMessage(modalMessage));

if (authModal) {
  authModal.addEventListener("click", (event) => {
    if (event.target === authModal) {
      authModal.close();
    }
  });
}

$("showPassword").addEventListener("change", (event) => {
  $("loginPassword").type = event.target.checked ? "text" : "password";
});

const loginForm = $("loginForm");
if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = $("loginSubmitBtn");
    button.disabled = true;
    i18n.text(button, "Đang đăng nhập…");

    try {
      const username = $("loginUsername")?.value.trim() || "";
      const password = $("loginPassword")?.value.trim() || "";

      const res = await request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        const hint =
          res.status === 401 ? ` ${t("Lưu ý chữ hoa và chữ thường.")}` : "";
        showMessage(
          modalMessage,
          t(data.message || "Đăng nhập thất bại.") + hint,
        );
        return;
      }

      setToken(data.token);
      setUser(data.user);

      loginForm.reset();
      $("loginPassword").type = "password";
      authModal.close();

      updateAuthUI();
      syncTimelineEditorUI();
      // Lưu lại các mốc bị từ chối do phiên cũ hết hạn trước khi tải lại.
      await Promise.allSettled([...unsavedTimelineIds].map(saveTimelineEvent));
      await reloadWholePageData();
      showMessage(authMessage, t("Đã đăng nhập. Bấm Chỉnh sửa trên thanh menu khi muốn thêm hoặc sửa."));
    } catch (error) {
      console.error("Login error:", error);
      showMessage(
        modalMessage,
        t("Không kết nối được với máy chủ. Hãy kiểm tra mạng rồi thử lại."),
      );
    } finally {
      button.disabled = false;
      i18n.text(button, "Đăng nhập");
    }
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    removeToken();
    removeUser();
    timelineUpdateTimers.forEach((timer) => clearTimeout(timer));
    timelineUpdateTimers.clear();
    unsavedTimelineIds.clear();

    Object.keys(commentsCache).forEach((key) => delete commentsCache[key]);

    timelineMode = "view";
    editMode = false;

    updateAuthUI();
    syncTimelineEditorUI();
    setProfileEditorOpen(false);
    resetMemoryForm();

    await reloadWholePageData();
    showMessage(authMessage, t("Đã đăng xuất."));
  });
}

/* =========================
   PROFILE
========================= */

function renderProfile(profile) {
  // Chỉ dịch chữ có sẵn của trang. Chữ hai người tự viết giữ nguyên.
  $("heroQuote").textContent =
    `“${t(profile.quote || "Mọi khoảnh khắc bên em đều là phép màu.")}”`;

  for (const key of ["maleHobbies", "femaleHobbies", "maleMessage", "femaleMessage"]) {
    $(key).textContent = profile[key] || t("Chưa cập nhật");
  }

  if (profile.loveStartDate) {
    loveStartDate = parseLoveStartDate(profile.loveStartDate) || loveStartDate;
  }
  coupleBirthDates = {
    male: profile.maleBirthDate || coupleBirthDates.male,
    female: profile.femaleBirthDate || coupleBirthDates.female,
  };
}

function fillProfileForm() {
  for (const [fieldId, key] of Object.entries(PROFILE_FIELD_MAP)) {
    $(fieldId).value = currentProfile[key] || "";
  }
}

function setProfileEditorOpen(isOpen) {
  // Đang mở sẵn thì giữ nguyên nội dung nhập dở.
  if (isOpen && !profileEditorPanel.classList.contains("show")) {
    fillProfileForm();
  }
  profileEditorPanel.classList.toggle("show", isOpen);
  openProfileModalBtn.setAttribute("aria-expanded", String(isOpen));
  if (!isOpen) dirtyForms.delete($("profileForm"));
  i18n.text(openProfileModalBtn, isOpen ? "Đóng" : "Sửa hồ sơ");
}

async function loadProfile() {
  try {
    const res = await apiFetch("/api/profile", { headers: getAuthHeaders() });
    if (!res.ok) return;

    currentProfile = await res.json();
    renderProfile(currentProfile);
  } catch (error) {
    console.error("Load profile error:", error);
  }
}

function openProfileEditorAndFocus(fieldId) {
  setProfileEditorOpen(true);
  const field = $(fieldId);
  scrollToElement(field, -60);
  field.focus({ preventScroll: true });
}

openProfileModalBtn.addEventListener("click", () => {
  setProfileEditorOpen(!profileEditorPanel.classList.contains("show"));
});

trackUnsaved($("profileForm"));

$("profileForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const payload = {};
  for (const [fieldId, key] of Object.entries(PROFILE_FIELD_MAP)) {
    payload[key] = $(fieldId).value.trim();
  }

  try {
    const res = await apiFetch("/api/profile", {
      method: "PUT",
      headers: getAuthHeaders(true),
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      if (res.status !== 401) {
        showMessage(authMessage, t(data.message || "Không lưu được hồ sơ."));
      }
      return;
    }

    currentProfile = data.profile || payload;
    renderProfile(currentProfile);
    setProfileEditorOpen(false);
    showMessage(authMessage, t("Đã lưu hồ sơ."));
  } catch (error) {
    console.error("Update profile error:", error);
    showMessage(authMessage, t("Không kết nối được với máy chủ."));
  }
});

/* =========================
   TIMELINE
========================= */

function showTimelineStatus(text) {
  if (!timelineStatus || !text) return;

  clearTimeout(timelineStatusTimer);
  timelineStatus.textContent = text;
  timelineStatus.classList.add("show");

  timelineStatusTimer = setTimeout(() => {
    timelineStatus.classList.remove("show");
  }, 1800);
}

function ensureTimelineEditor() {
  if (canEditTimeline()) return true;

  authModal.showModal();
  showMessage(modalMessage, t("Đăng nhập để sửa dòng thời gian."));
  return false;
}

function syncTimelineEditorUI() {
  const isEditMode = timelineMode === "edit" && canEditTimeline();
  i18n.text(timelineModeToggleBtn, isEditMode ? "Xong" : "Sửa dòng thời gian");
  timelineEditorActions.style.display = isEditMode ? "flex" : "none";
}

function setTimelineMode(mode) {
  timelineMode = mode === "edit" && ensureTimelineEditor() ? "edit" : "view";
  renderTimeline(timelineCache);
}

function getTimelinePayload(event = {}) {
  return {
    title: "",
    description: (event.description || "").trim(),
    eventDate: event.eventDate || null,
    icon: event.icon || "💖",
  };
}

async function fetchTimelineEventsFromApi() {
  const res = await apiFetch(`/api/timeline`, {
    headers: getAuthHeaders(),
  });

  const data = await res.json().catch(() => []);
  if (!res.ok) {
    throw new Error(t(data.message || "Không thể tải dòng thời gian."));
  }

  return Array.isArray(data)
    ? data.map((event) => normalizeTimelineEvent(event))
    : [];
}

async function createTimelineEventOnServer(event = {}) {
  const res = await apiFetch(`/api/timeline`, {
    method: "POST",
    headers: getAuthHeaders(true),
    body: JSON.stringify(getTimelinePayload(event)),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(t(data.message || "Không thể tạo mốc."));
  }

  return normalizeTimelineEvent(data.event || data);
}

async function updateTimelineEventOnServer(id, event = {}) {
  const res = await apiFetch(`/api/timeline/${id}`, {
    method: "PUT",
    headers: getAuthHeaders(true),
    body: JSON.stringify(getTimelinePayload(event)),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(t(data.message || "Không thể cập nhật dòng thời gian."));
  }

  return normalizeTimelineEvent(data.event || data);
}

// Lưu lần lượt theo từng box để bản cũ không ghi đè bản mới hơn.
function saveTimelineEvent(id) {
  unsavedTimelineIds.add(id);
  const previous = timelineSaveQueues.get(id) || Promise.resolve();
  const next = previous
    .catch(() => {})
    .then(async () => {
      const event = timelineCache.find((item) => item.id === id);
      if (event) await updateTimelineEventOnServer(id, event);
      unsavedTimelineIds.delete(id);
    });

  timelineSaveQueues.set(id, next);
  return next;
}

async function deleteTimelineEventOnServer(id) {
  const res = await apiFetch(`/api/timeline/${id}`, {
    method: "DELETE",
    headers: getAuthHeaders(),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(t(data.message || "Không thể xóa dòng thời gian."));
  }

  return data;
}

async function loadTimeline() {
  if (!timelineCache.length) showLoading(timelineList, "Đang tải dòng thời gian…");
  try {
    const remoteEvents = await fetchTimelineEventsFromApi();
    endLoading(timelineList);
    timelineCache = sortTimelineEvents(remoteEvents);
    renderTimeline(timelineCache);
  } catch (error) {
    console.error("Load timeline error:", error);
    endLoading(timelineList);
    // Đã có dữ liệu trên màn hình thì giữ lại, không xóa vì một lần mất mạng.
    if (timelineCache.length) return;
    showLoadError(
      timelineList,
      "Chưa tải được dòng thời gian.",
      reloadWholePageData,
    );
  }
}

function renderTimeline(events) {
  timelineCache = sortTimelineEvents(events || []);
  const isEditMode = timelineMode === "edit" && canEditTimeline();
  syncTimelineEditorUI();

  if (!timelineCache.length) {
    timelineList.innerHTML = `<p class="empty"></p>`;
    i18n.text(timelineList.firstElementChild, "Chưa có mốc nào.");
    return;
  }

  if (!isEditMode) {
    timelineList.innerHTML = `
      <ol class="timeline-view">
        ${timelineCache
          .map(
            (event) => `
              <li>
                <time>${event.eventDate ? formatDate(event.eventDate) : t("Chưa có ngày")}</time>
                <span class="timeline-icon" aria-hidden="true">${escapeHtml(event.icon)}</span>
                <p class="prewrap">${escapeHtml(event.description || t("Chưa có nội dung"))}</p>
              </li>
            `,
          )
          .join("")}
      </ol>
    `;
    window.LoveMotion?.timeline(timelineList);
    return;
  }

  timelineList.innerHTML = `
    <div class="timeline-edit">
      ${timelineCache
        .map(
          (event) => `
            <article class="timeline-card" data-timeline-id="${event.id}">
              <div class="timeline-sticker-picker">
                ${TIMELINE_STICKERS.map(
                  (sticker) => `
                    <button
                      type="button"
                      class="timeline-sticker-btn ${sticker === event.icon ? "active" : ""}"
                      aria-label="${t("Chọn biểu tượng {icon}", { icon: sticker })}"
                      aria-pressed="${sticker === event.icon}"
                      onclick="selectTimelineSticker('${event.id}', '${sticker}')"
                    >${sticker}</button>
                  `,
                ).join("")}
              </div>

              <label for="date-${event.id}">${t("Ngày")}</label>
              <input
                id="date-${event.id}"
                type="date"
                value="${escapeHtml(event.eventDate)}"
                onchange="updateTimelineField('${event.id}', 'eventDate', this.value)"
              />

              <label for="text-${event.id}">${t("Nội dung")}</label>
              <textarea
                id="text-${event.id}"
                class="timeline-textarea"
                rows="4"
                oninput="updateTimelineField('${event.id}', 'description', this.value)"
              >${escapeHtml(event.description)}</textarea>

              <button
                type="button"
                class="btn btn-danger timeline-delete-btn"
                onclick="removeTimelineCard('${event.id}')"
              >${t("Xóa mốc")}</button>
            </article>
          `,
        )
        .join("")}
    </div>
  `;
}

async function addTimelineCard() {
  if (!ensureTimelineEditor()) return;

  try {
    const createdEvent = await createTimelineEventOnServer(
      createEmptyTimelineEvent(),
    );
    timelineCache = sortTimelineEvents([...timelineCache, createdEvent]);
    renderTimeline(timelineCache);
    showTimelineStatus(t("Đã thêm một mốc."));
  } catch (error) {
    console.error("Add timeline error:", error);
    showTimelineStatus(error.message || t("Không thể thêm mốc."));
  }
}

async function seedTimelineStarterCards() {
  if (!ensureTimelineEditor()) return;

  try {
    const starterEvents = createStarterTimelineEvents();
    const created = [];

    for (const starter of starterEvents) {
      const event = await createTimelineEventOnServer(starter);
      created.push(event);
    }

    timelineCache = sortTimelineEvents(created);
    renderTimeline(timelineCache);
    showTimelineStatus(t("Đã tạo 3 mốc mẫu."));
  } catch (error) {
    console.error("Seed timeline error:", error);
    showTimelineStatus(error.message || t("Không thể tạo mốc mẫu."));
  }
}

async function resetTimelineCards() {
  if (!ensureTimelineEditor()) return;

  const confirmed = window.confirm(
    t("Xóa toàn bộ mốc hiện tại và thay bằng 3 mốc mẫu? Không thể hoàn tác."),
  );
  if (!confirmed) return;

  try {
    for (const item of timelineCache) {
      clearTimeout(timelineUpdateTimers.get(item.id));
      timelineUpdateTimers.delete(item.id);
      await deleteTimelineEventOnServer(item.id);
    }

    timelineCache = [];
    renderTimeline([]);
    await seedTimelineStarterCards();
  } catch (error) {
    console.error("Reset timeline error:", error);
    showTimelineStatus(error.message || t("Không thể reset dòng thời gian."));
  }
}

async function removeTimelineCard(id) {
  if (!ensureTimelineEditor()) return;
  if (!window.confirm(t("Xóa mốc này? Không thể hoàn tác."))) return;

  try {
    clearTimeout(timelineUpdateTimers.get(id));
    timelineUpdateTimers.delete(id);

    await deleteTimelineEventOnServer(id);
    timelineCache = timelineCache.filter((event) => event.id !== id);
    renderTimeline(timelineCache);
    showTimelineStatus(t("Đã xóa mốc."));
  } catch (error) {
    console.error("Remove timeline error:", error);
    showTimelineStatus(error.message || t("Không thể xóa mốc."));
  }
}

function updateTimelineField(id, field, value) {
  if (!ensureTimelineEditor()) return;

  timelineCache = timelineCache.map((event) =>
    event.id === id
      ? {
          ...event,
          [field]: value,
        }
      : event,
  );

  clearTimeout(timelineUpdateTimers.get(id));

  const timer = setTimeout(async () => {
    try {
      // Không vẽ lại timeline ở đây để ô đang gõ giữ được con trỏ.
      await saveTimelineEvent(id);
      renderMilestones();
      showTimelineStatus(t("Đã lưu."));
    } catch (error) {
      console.error("Update timeline error:", error);
      showTimelineStatus(error.message || t("Không thể cập nhật dòng thời gian."));
    }
  }, 300);

  timelineUpdateTimers.set(id, timer);
}

async function selectTimelineSticker(id, sticker) {
  if (!ensureTimelineEditor()) return;

  timelineCache = timelineCache.map((event) =>
    event.id === id
      ? {
          ...event,
          icon: sticker,
        }
      : event,
  );

  renderTimeline(timelineCache);

  try {
    await saveTimelineEvent(id);
    showTimelineStatus(t("Đã đổi biểu tượng."));
  } catch (error) {
    console.error("Update sticker error:", error);
    showTimelineStatus(error.message || t("Không thể đổi biểu tượng."));
  }
}

if (timelineModeToggleBtn) {
  timelineModeToggleBtn.addEventListener("click", () => {
    const nextMode = timelineMode === "view" ? "edit" : "view";
    setTimelineMode(nextMode);
  });
}

if (addTimelineCardBtn) {
  addTimelineCardBtn.addEventListener("click", () => {
    addTimelineCard();
  });
}

if (resetTimelineBtn) {
  resetTimelineBtn.addEventListener("click", () => {
    resetTimelineCards();
  });
}

/* =========================
   MUSIC
========================= */

const musicPlaylist = [
  {
    name: "[MV] Crush - Love You With All My Heart(미안해 미워해 사랑해)",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236325/luvify/mv-crush-love-you-with-all-my-heart-84581a.mp3",
  },
  {
    name: "[MV] Kim Na Young(김나영) - From Bottom of My Heart(일기)",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236326/luvify/mv-kim-na-young-from-bottom-of-my-heart-ffeb2d.mp3",
  },
  {
    name: "[MV] YOON MI RAE(윤미래) _ You are my world(그대라는 세상) (The Legend of The Blue Sea(푸른 바다의 전설) OST Part.2)",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236326/luvify/mv-yoon-mi-rae-you-are-my-world-the-legend-of-the-blue-sea-o-551274.mp3",
  },
  {
    name: "[Vietsub] Năm mươi năm về sau (五十年以后) - Hải Lai A Mộc",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236326/luvify/vietsub-nam-muoi-nam-ve-sau-hai-lai-a-moc-da3352.mp3",
  },
  {
    name: "Chờ Anh Nhé (feat. Hoàng Rob)",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236319/luvify/cho-anh-nhe-feat-hoang-rob-acba10.mp3",
  },
  {
    name: "Ellie Goulding - Love Me Like You Do (Lyrics)",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236319/luvify/ellie-goulding-love-me-like-you-do-lyrics-0de6f2.mp3",
  },
  {
    name: "EM ĐỒNG Ý (I DO) - ĐỨC PHÚC x 911 x KHẮC HƯNG  OFFICIAL MUSIC VIDEO  VALENTINE 2023",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236319/luvify/em-dong-y-i-do-duc-phuc-x-911-x-khac-hung-official-music-vid-89e4e8.mp3",
  },
  {
    name: "I Will Go To You Like The First Snow - Ailee Lyrics [Han,Rom,Eng]",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236319/luvify/i-will-go-to-you-like-the-first-snow-ailee-lyrics-han-rom-en-387c2a.mp3",
  },
  {
    name: "LỄ ĐƯỜNG của Hải Long & Salim  KAI ĐINH  Official MV",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236320/luvify/le-duong-cua-hai-long-salim-kai-dinh-official-mv-1f503f.mp3",
  },
  {
    name: "Nothing's Gonna Change My Love For You - Music Travel Love ft. Bugoy Drilon",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236321/luvify/nothing-s-gonna-change-my-love-for-you-music-travel-love-ft-e0bc51.mp3",
  },
  {
    name: "Pretty Boy Lyrics M2M (Lyrics)",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236322/luvify/pretty-boy-lyrics-m2m-lyrics-6f3ff7.mp3",
  },
  {
    name: "Proud of You  - Fiona Fung (Vietsub)  LEE Speak",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236322/luvify/proud-of-you-fiona-fung-vietsub-lee-speak-0f4e43.mp3",
  },
  {
    name: "Shane Filan - Beautiful In White (Official Video)",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236322/luvify/shane-filan-beautiful-in-white-official-video-cfa489.mp3",
  },
  {
    name: "Shayne Ward - Until You (Audio)",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236322/luvify/shayne-ward-until-you-audio-0d9a35.mp3",
  },
  {
    name: "Taylor Swift - Enchanted (Taylor's Version) (Lyric Video)",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236323/luvify/taylor-swift-enchanted-taylor-s-version-lyric-video-6bed6b.mp3",
  },
  {
    name: "Taylor Swift - Love Story (Lyrics)",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236324/luvify/taylor-swift-love-story-lyrics-e574f4.mp3",
  },
  {
    name: "Only love",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236322/luvify/only-love-4d84c1.mp3",
  },
  {
    name: "Vạn Vật Như Muốn Ta Bên Nhau - RIO  Lyrics Video",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236325/luvify/van-vat-nhu-muon-ta-ben-nhau-rio-lyrics-video-c7dda6.mp3",
  },
  {
    name: "Vợ Yêu",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236325/luvify/vo-yeu-d0e3ae.mp3",
  },
  {
    name: "Westlife - My Love (Lyrics)",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236325/luvify/westlife-my-love-lyrics-77dc13.mp3",
  },
  {
    name: "Zack Tabudlo - Give Me Your Forever (Lyric Video)",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236325/luvify/zack-tabudlo-give-me-your-forever-lyric-video-3336ff.mp3",
  },
  {
    name: "王灝兒 JW - Wish",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236373/luvify/jw-wish-2b67dd.mp3",
  },
  {
    name: "Stephanie Poetri - I Love You 3000 (Official Music Video)",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236324/luvify/stephanie-poetri-i-love-you-3000-official-music-video-384391.mp3",
  },
  {
    name: "Ed Sheeran - Perfect (Official Music Video)",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236318/luvify/ed-sheeran-perfect-official-music-video-c66acf.mp3",
  },
  {
    name: "Alex Warren - Ordinary (Wedding Version) [Official Music Video]",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798236319/luvify/alex-warren-ordinary-wedding-version-official-music-video-5ec4f8.mp3",
  },
  {
    name: "Kai Đinh x ERIK - Váy Cưới",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798316130/luvify/kai-dinh-vay-cuoi-05142c_aw97nl.mp3",
  },
  {
    name: "Tokyo Square - Say You Will (Lofi Cover)",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798316132/luvify/tokyo-square-say-you-will-831a9c_ghrchf.mp3",
  },
  {
    name: "Quang Đăng Trần x ViAM - Anh Vẫn Ở Đây",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798316133/luvify/quang-dang-tran-anh-van-o-day-41a7a4_neumg6.mp3",
  },
  {
    name: "蔡佩軒 Ariel Tsai - Canon in Love",
    src: "https://res.cloudinary.com/djzchynal/video/upload/v1798316133/luvify/ariel-tsai-canon-in-love-cb0b47_xbrtu8.mp3",
  },
];

function cleanTrackTitle(name) {
  return name
    .replace(/\s*[[(](official|lyric|lyrics|audio|vietsub|mv)[^\])]*[\])]/gi, "")
    .replace(/_+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function shuffleArray(array) {
  const arr = [...array];

  for (let i = arr.length - 1; i > 0; i -= 1) {
    const randomIndex = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[randomIndex]] = [arr[randomIndex], arr[i]];
  }

  return arr;
}

function updateMusicUI() {
  const currentTrack = shuffledPlaylist[currentTrackIndex];

  if (currentTrackNameEl) {
    currentTrackNameEl.textContent = currentTrack
      ? cleanTrackTitle(currentTrack.name)
      : t("Chưa phát bài nào");
  }

  if (toggleMusicBtn) {
    toggleMusicBtn.classList.toggle("is-playing", isMusicPlaying);
    toggleMusicBtn.setAttribute(
      "aria-label",
      isMusicPlaying ? t("Tạm dừng") : t("Phát nhạc"),
    );
  }
}

function prepareMusicPlaylist(forceShuffle = false) {
  if (!musicPlaylist.length) return;

  if (!hasPreparedPlaylist || forceShuffle || !shuffledPlaylist.length) {
    shuffledPlaylist = shuffleArray(musicPlaylist);
    currentTrackIndex = 0;
    hasPreparedPlaylist = true;
  }
}

function loadCurrentTrack() {
  if (!bgMusic || !musicPlaylist.length) return;

  prepareMusicPlaylist();

  const currentTrack = shuffledPlaylist[currentTrackIndex];
  if (!currentTrack) return;

  if (bgMusic.getAttribute("src") !== currentTrack.src) {
    bgMusic.src = currentTrack.src;
    bgMusic.load();
  }

  updateMusicUI();
}

async function playCurrentTrack() {
  if (!bgMusic || !musicPlaylist.length) return;

  loadCurrentTrack();

  try {
    await bgMusic.play();
    isMusicPlaying = true;
    updateMusicUI();
  } catch (error) {
    console.error("Music play error:", error);
    showMessage(
      authMessage,
      t("Không thể phát nhạc lúc này. Hãy bấm lại nút phát."),
    );
  }
}

async function playNextTrack() {
  if (!bgMusic || !musicPlaylist.length) return;

  prepareMusicPlaylist();

  currentTrackIndex += 1;
  if (currentTrackIndex >= shuffledPlaylist.length) {
    shuffledPlaylist = shuffleArray(musicPlaylist);
    currentTrackIndex = 0;
  }

  await playCurrentTrack();
}

async function playPrevTrack() {
  if (!bgMusic || !musicPlaylist.length) return;

  prepareMusicPlaylist();

  currentTrackIndex -= 1;
  if (currentTrackIndex < 0) {
    currentTrackIndex = shuffledPlaylist.length - 1;
  }

  await playCurrentTrack();
}

if (bgMusic) {
  bgMusic.addEventListener("ended", () => {
    playNextTrack();
  });

  bgMusic.addEventListener("pause", () => {
    isMusicPlaying = false;
    updateMusicUI();
  });

  bgMusic.addEventListener("play", () => {
    isMusicPlaying = true;
    updateMusicUI();
  });
}

if (toggleMusicBtn && bgMusic) {
  toggleMusicBtn.addEventListener("click", async () => {
    if (!isMusicPlaying) {
      await playCurrentTrack();
    } else {
      bgMusic.pause();
      isMusicPlaying = false;
      updateMusicUI();
    }
  });
}

if (nextSongBtn) {
  nextSongBtn.addEventListener("click", () => {
    playNextTrack();
  });
}

if (prevSongBtn) {
  prevSongBtn.addEventListener("click", () => {
    playPrevTrack();
  });
}

/* =========================
   COUNTER
========================= */

function calculateLoveDuration(startDate, endDate) {
  let temp = new Date(startDate);
  let years = 0;
  let months = 0;

  while (true) {
    const nextYear = new Date(temp);
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    if (nextYear <= endDate) {
      years += 1;
      temp = nextYear;
    } else {
      break;
    }
  }

  while (true) {
    const nextMonth = new Date(temp);
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    if (nextMonth <= endDate) {
      months += 1;
      temp = nextMonth;
    } else {
      break;
    }
  }

  let diff = endDate - temp;
  const dayMs = 24 * 60 * 60 * 1000;
  const hourMs = 60 * 60 * 1000;
  const minuteMs = 60 * 1000;
  const secondMs = 1000;

  const days = Math.floor(diff / dayMs);
  diff -= days * dayMs;

  const hours = Math.floor(diff / hourMs);
  diff -= hours * hourMs;

  const minutes = Math.floor(diff / minuteMs);
  diff -= minutes * minuteMs;

  const seconds = Math.floor(diff / secondMs);

  return { years, months, days, hours, minutes, seconds };
}

const COUNTER_UNITS = {
  years: "năm",
  months: "tháng",
  days: "ngày",
  hours: "giờ",
  minutes: "phút",
  seconds: "giây",
};

function updateCounter() {
  if (
    !(loveStartDate instanceof Date) ||
    Number.isNaN(loveStartDate.getTime())
  ) {
    return;
  }

  const now = new Date();
  const result = calculateLoveDuration(loveStartDate, now);

  for (const [id, unit] of Object.entries(COUNTER_UNITS)) {
    const number = $(id);
    number.textContent = result[id];
    const text = t(unit, { n: result[id] });
    const label = number.nextElementSibling;
    if (label.textContent !== text) label.textContent = text;
  }
  $("years").parentElement.hidden = result.years === 0;
}

/* =========================
   GLOBAL EXPORTS FOR INLINE HTML
========================= */

window.openProfileEditorAndFocus = openProfileEditorAndFocus;
window.selectTimelineSticker = selectTimelineSticker;
window.updateTimelineField = updateTimelineField;
window.removeTimelineCard = removeTimelineCard;

/* =========================
   INIT
========================= */

async function reloadWholePageData() {
  await Promise.all([loadProfile(), loadMemories(), loadTimeline()]);
  renderMilestones();
}

// Đổi ngôn ngữ ngay tại chỗ: nhạc vẫn phát, ô đang nhập dở vẫn còn chữ.
document.addEventListener("i18n:change", () => {
  renderProfile(currentProfile);
  if (timelineCache.length) renderTimeline(timelineCache);
  updateMusicUI();
  updateCounter();
  renderMilestones();
  translateMemories();
});

async function init() {
  updateAuthUI();
  syncTimelineEditorUI();
  updateCounter();
  refreshMilestonesDaily();

  prepareMusicPlaylist(true);
  loadCurrentTrack();
  updateMusicUI();

  try {
    await reloadWholePageData();
  } catch (error) {
    console.error("Init error:", error);
  }
}

setInterval(updateCounter, 1000);

// album.js và milestones.js cũng nạp bằng defer nên đã sẵn sàng ở thời điểm này.
document.addEventListener("DOMContentLoaded", init);
