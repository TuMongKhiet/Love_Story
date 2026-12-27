/* Giao diện Luvify. Phần phát nhạc nằm trong spotify-player.js. */
(() => {
  const { request } = window.LoveAPI;
  const MUSIC_JSON_PATH = "./assets/music/music.json";
  const DEFAULT_COVER = "./assets/images/cover.svg";
  const PLAYLIST_COVER_SIZE = 640;
  const RECENT_LIMIT = 20;
  const CARD_LIMIT = 12;
  const TOAST_DURATION_MS = 4000;
  const TOKEN_KEY = "love_token";
  const USER_KEY = "love_user";
  const LIKED_KEY = "luvify_liked_v1";
  const RECENT_KEY = "luvify_recent_v1";
  const PANEL_KEY = "luvify_panel_v1";
  const FOLLOWED_KEY = "luvify_followed_v1";
  const PLAYS_KEY = "luvify_plays_v1";
  const COMPACT_KEY = "luvify_compact_v1";
  const NARROW_KEY = "luvify_narrow_v1";
  const SECTION_LIMIT = 50;
  const RELATED_LIMIT = 10;
  const BROWSE_ARTISTS = 12;
  const ARTIST_PREVIEW = 5;
  const SEARCH_PREVIEW = 4;
  const SORTS = {
    custom: "Thứ tự mặc định",
    title: "Tên bài",
    artist: "Nghệ sĩ",
    duration: "Thời lượng",
  };
  const REGIONS = {
    viet: "Nhạc Việt",
    hoa: "Nhạc Hoa",
    han: "Nhạc Hàn",
    "quoc-te": "Nhạc quốc tế",
  };
  // Màu ô ở trang Duyệt tìm, đều đủ tối để chữ trắng đọc được.
  const TILE_COLORS = [
    "#c2185b",
    "#00695c",
    "#283593",
    "#6a1bd1",
    "#1e3a6e",
    "#8d3b1f",
    "#4f6b0f",
    "#8c1932",
    "#2f6d85",
    "#a63d2a",
    "#7b3f97",
    "#4a4a4a",
  ];
  const SEARCH_KINDS = {
    all: "Tất cả",
    tracks: "Bài hát",
    artists: "Nghệ sĩ",
    playlists: "Playlist",
  };

  const $ = (id) => document.getElementById(id);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];

  const player = new LuvifyPlayer($("audioPlayer"));
  const canHover = window.matchMedia("(hover: hover)");
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
  const phone = window.matchMedia("(max-width: 800px)");
  const main = $("main");
  const view = $("view");
  const menu = $("menu");
  const sidePanel = $("sidePanel");

  const state = {
    tracks: [],
    artists: new Map(),
    artistPhotos: {},
    playlists: [],
    playlistStatus: "loading",
    user: null,
    liked: readList(LIKED_KEY),
    recent: readList(RECENT_KEY),
    followed: readList(FOLLOWED_KEY),
    plays: new Map(readList(PLAYS_KEY)),
    compact: readList(COMPACT_KEY).length > 0,
    libraryFilter: "",
    searchKind: "all",
    artistExpanded: false,
    panelTab: "now",
    route: { name: "home", value: "" },
    // Danh sách đang hiện ở khung giữa: { context, tracks, playlist }.
    list: null,
    listFilter: "",
    listSort: "custom",
    editingId: null,
    pendingTrackId: null,
    editingCover: "",
    dragId: null,
  };

  /* ===== Tiện ích ===== */

  function readList(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  }

  function store(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Không lưu được thì chỉ mất phần ghi nhớ.
    }
  }

  function escapeHtml(value = "") {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return String(value).replace(/[&<>"']/g, (char) => entities[char]);
  }

  // Bỏ dấu để gõ "em dong y" vẫn tìm ra "Em Đồng Ý".
  const searchable = (text) =>
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .replace(/đ/g, "d");

  const icon = (name, className = "") =>
    `<svg aria-hidden="true" class="${className}"><use href="#i-${name}" /></svg>`;

  const link = (name, value = "") =>
    `#/${name}${value ? `/${encodeURIComponent(value)}` : ""}`;

  const trackOf = (id) => player.tracks.get(id);
  const tracksOf = (ids) => ids.map(trackOf).filter(Boolean);
  const idsOf = (tracks) => tracks.map((track) => track.id);

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const minutes = Math.floor(seconds / 60);
    return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
  }

  const songsText = (n) => t("{n} bài hát", { n });

  function formatTotal(tracks) {
    const minutes = Math.round(
      tracks.reduce((sum, track) => sum + track.seconds, 0) / 60,
    );
    const hours = Math.floor(minutes / 60);
    const length = hours
      ? t("{h} giờ {m} phút", { h: hours, m: minutes % 60 })
      : t("{n} phút", { n: minutes });
    return tracks.length ? `${songsText(tracks.length)}, ${length}` : t("Chưa có bài nào");
  }

  let toastTimer = null;
  function notify(text) {
    const toast = $("toast");
    clearTimeout(toastTimer);
    toast.textContent = text;
    // Mở lại để thông báo luôn nằm trên hộp thoại đang mở.
    if (toast.matches(":popover-open")) toast.hidePopover();
    toast.showPopover();
    toastTimer = setTimeout(() => toast.hidePopover(), TOAST_DURATION_MS);
  }

  function paintRange(input) {
    const min = Number(input.min);
    const percent = ((input.value - min) / (input.max - min)) * 100;
    input.style.setProperty("--fill", `${percent}%`);
  }

  /* ===== Tài khoản ===== */

  const isEditor = () => ["admin", "editor"].includes(state.user?.role);

  function readUser() {
    try {
      return JSON.parse(localStorage.getItem(USER_KEY)) || null;
    } catch {
      return null;
    }
  }

  function setUser(user, token) {
    state.user = user;
    if (user) {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    }
    renderUser();
    render();
  }

  function renderUser() {
    $("userBadge").hidden = !state.user;
    $("userBadge").textContent =
      state.user?.displayName || state.user?.username || "";
    $("loginBtn").hidden = Boolean(state.user);
    $("logoutBtn").hidden = !state.user;
    document.body.classList.toggle("is-editor", isEditor());
  }

  // Lời nhắc cạnh nút khi khách bấm tạo playlist.
  function openCoach(button) {
    const coach = $("coach");
    const box = button.getBoundingClientRect();
    coach.showPopover();
    const { offsetWidth, offsetHeight } = coach;
    const fits = box.right + 16 + offsetWidth < innerWidth;
    coach.style.left = `${fits ? box.right + 16 : Math.max(8, innerWidth - offsetWidth - 8)}px`;
    coach.style.top = `${Math.min(fits ? box.top - 20 : box.bottom + 8, innerHeight - offsetHeight - 8)}px`;
    coach.classList.toggle("has-arrow", fits);
  }

  function paintNarrow() {
    const narrow = document.body.classList.contains("is-narrow");
    $("libraryToggle").setAttribute("aria-expanded", String(!narrow));
    $("libraryToggle").setAttribute(
      "aria-label",
      narrow ? t("Mở rộng thư viện") : t("Thu gọn thư viện"),
    );
  }

  function openLogin(message = "") {
    $("loginForm").reset();
    $("loginPassword").type = "password";
    $("loginError").textContent = message;
    $("loginModal").showModal();
  }

  async function submitLogin(event) {
    event.preventDefault();
    const button = $("submitLoginBtn");
    $("loginError").textContent = "";
    button.disabled = true;
    i18n.text(button, "Đang đăng nhập…");

    try {
      const response = await request("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: $("loginUsername").value.trim(),
          password: $("loginPassword").value.trim(),
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        const hint =
          response.status === 401
            ? ` ${t("Lưu ý chữ hoa và chữ thường.")}`
            : "";
        throw new Error(t(data.message || "Đăng nhập thất bại.") + hint);
      }
      setUser(data.user, data.token);
      $("loginModal").close();
      notify(t("Đã đăng nhập."));
    } catch (error) {
      $("loginError").textContent =
        error instanceof TypeError
          ? t("Không kết nối được với máy chủ. Hãy kiểm tra mạng rồi thử lại.")
          : error.message;
    } finally {
      button.disabled = false;
      i18n.text(button, "Đăng nhập");
    }
  }

  /* ===== Dữ liệu ===== */

  async function api(path, method = "GET", body) {
    const headers = {};
    const token = localStorage.getItem(TOKEN_KEY);
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body) headers["Content-Type"] = "application/json";

    let response;
    try {
      response = await request(path, {
        method,
        headers,
        body: body && JSON.stringify(body),
      });
    } catch {
      throw new Error(t("Không kết nối được với máy chủ."));
    }
    const data = await response.json().catch(() => null);

    if (response.status === 401 && token) {
      setUser(null);
      openLogin(t("Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại."));
    }
    if (!response.ok) throw new Error(t(data?.message || "Yêu cầu thất bại."));
    return data;
  }

  function normalizeTrack(item) {
    const title = String(item.title || item.filename).trim();
    const artist = String(item.artist || "Chưa rõ nghệ sĩ").trim();
    const [minutes, seconds] = String(item.duration || "").split(":").map(Number);
    return {
      id: String(item.id || item.filename),
      title,
      artist,
      artists: artist.split(/\s*,\s*/).filter(Boolean),
      duration: item.duration || "",
      seconds: minutes * 60 + seconds || 0,
      region: item.region,
      cover: item.cover || DEFAULT_COVER,
      filename: item.filename,
      src: item.src || `./assets/music/${encodeURIComponent(item.filename)}`,
      key: searchable(`${title} ${artist}`),
    };
  }

  async function loadTracks() {
    const response = await fetch(MUSIC_JSON_PATH);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();

    state.artistPhotos = data.artists || {};
    state.tracks = data.tracks.filter((item) => item.filename).map(normalizeTrack);
    for (const track of state.tracks) {
      for (const name of track.artists) {
        if (!state.artists.has(name)) state.artists.set(name, []);
        state.artists.get(name).push(track);
      }
    }
    player.setTracks(state.tracks);
  }

  async function loadPlaylists() {
    state.playlistStatus = "loading";
    renderLibrary();
    try {
      const data = await api("/api/playlists");
      state.playlists = data.playlists;
      state.playlistStatus = "ready";
    } catch (error) {
      console.warn("Load playlists error:", error);
      state.playlistStatus = "error";
    }
    render();
  }

  const playlistOf = (id) => state.playlists.find((item) => item._id === id);
  const playlistIds = (playlist) => playlist.songs.map((song) => song.id);
  const playlistTracks = (playlist) => tracksOf(playlistIds(playlist));

  const toSong = ({ id, title, artist, duration, filename, src, cover }) => ({
    id,
    title,
    artist,
    duration,
    filename,
    src,
    cover,
  });

  async function savePlaylist(id, changes) {
    try {
      const { playlist } = await api(`/api/playlists/${id}`, "PATCH", changes);
      state.playlists = state.playlists
        .map((item) => (item._id === id ? playlist : item))
        .sort((a, b) => Number(b.favorite) - Number(a.favorite));
      render();
      return true;
    } catch (error) {
      notify(error.message);
      return false;
    }
  }

  async function addToPlaylist(id, trackId) {
    const playlist = playlistOf(id);
    if (playlistIds(playlist).includes(trackId)) {
      notify(t('Bài này đã có trong "{name}".', { name: playlist.name }));
      return;
    }
    const songs = [...playlist.songs, toSong(trackOf(trackId))];
    if (await savePlaylist(id, { songs })) {
      notify(t('Đã thêm vào "{name}".', { name: playlist.name }));
    }
  }

  async function removeFromPlaylist(id, trackId) {
    const { name, songs } = playlistOf(id);
    const left = songs.filter((song) => song.id !== trackId);
    if (await savePlaylist(id, { songs: left })) notify(t('Đã bỏ khỏi "{name}".', { name }));
  }

  async function moveInPlaylist(id, trackId, beforeId) {
    if (trackId === beforeId) return;
    const songs = [...playlistOf(id).songs];
    const from = songs.findIndex((song) => song.id === trackId);
    const [moved] = songs.splice(from, 1);
    const to = songs.findIndex((song) => song.id === beforeId);
    songs.splice(to === -1 ? songs.length : to, 0, moved);
    await savePlaylist(id, { songs });
  }

  async function shiftInPlaylist(id, trackId, step) {
    const songs = [...playlistOf(id).songs];
    const from = songs.findIndex((song) => song.id === trackId);
    const to = from + step;
    if (to < 0 || to >= songs.length) return;
    [songs[from], songs[to]] = [songs[to], songs[from]];
    await savePlaylist(id, { songs });
  }

  async function deletePlaylist(id) {
    const { name } = playlistOf(id);
    if (!window.confirm(t('Xóa playlist "{name}"? Không thể hoàn tác.', { name }))) return;
    try {
      await api(`/api/playlists/${id}`, "DELETE");
    } catch (error) {
      notify(error.message);
      return;
    }
    state.playlists = state.playlists.filter((item) => item._id !== id);
    notify(t('Đã xóa "{name}".', { name }));
    if (state.route.value === id) location.hash = "#/";
    else render();
  }

  /* ===== Bài đã thích và nghe gần đây, lưu trên thiết bị này ===== */

  const isLiked = (id) => state.liked.includes(id);

  function toggleLike(id) {
    const liked = isLiked(id);
    state.liked = liked
      ? state.liked.filter((item) => item !== id)
      : [id, ...state.liked];
    store(LIKED_KEY, state.liked);
    notify(liked ? t("Đã bỏ khỏi Bài hát đã thích.") : t("Đã thêm vào Bài hát đã thích."));

    if (state.route.name === "liked") renderView();
    renderLibrary();
    paintPlaying();
  }

  // Số lần nghe chỉ đếm trên thiết bị này.
  // Nhớ riêng bài vừa ghi, để bài đang phát không tự quay lại sau khi bị xóa khỏi danh sách.
  let countedId = state.recent[0];
  function rememberRecent(id) {
    if (countedId === id) return;
    countedId = id;
    state.plays.set(id, (state.plays.get(id) || 0) + 1);
    store(PLAYS_KEY, [...state.plays]);
    state.recent = [id, ...state.recent.filter((item) => item !== id)].slice(
      0,
      RECENT_LIMIT,
    );
    store(RECENT_KEY, state.recent);
  }

  // Hai hàng ghi lại việc nghe. Xóa từng bài bằng menu của bài đó.
  const HISTORY = {
    recent: {
      label: "Xóa khỏi Nghe gần đây",
      done: "Đã xóa khỏi Nghe gần đây.",
      remove: (id) => {
        state.recent = state.recent.filter((item) => item !== id);
        store(RECENT_KEY, state.recent);
      },
    },
    top: {
      label: "Xóa khỏi Nghe nhiều nhất",
      done: "Đã xóa khỏi Nghe nhiều nhất.",
      remove: (id) => {
        state.plays.delete(id);
        store(PLAYS_KEY, [...state.plays]);
      },
    },
  };

  function forgetTrack(name, id) {
    HISTORY[name].remove(id);
    renderInPlace(renderView);
    paintPlaying();
    notify(t(HISTORY[name].done));
  }

  const isFollowed = (name) => state.followed.includes(name);

  function toggleFollow(name) {
    const followed = isFollowed(name);
    state.followed = followed
      ? state.followed.filter((item) => item !== name)
      : [name, ...state.followed];
    store(FOLLOWED_KEY, state.followed);
    notify(t(followed ? "Đã bỏ theo dõi {name}." : "Đã theo dõi {name}.", { name }));
    renderLibrary();
    const button = view.querySelector('[data-action="follow"]');
    if (button) paintFollow(button, name);
  }

  function paintFollow(button, name) {
    button.textContent = isFollowed(name) ? t("Đang theo dõi") : t("Theo dõi");
    button.setAttribute("aria-pressed", String(isFollowed(name)));
  }

  async function copyLink(route) {
    try {
      await navigator.clipboard.writeText(new URL(route, location.href).href);
      notify(t("Đã sao chép liên kết."));
    } catch {
      notify(t("Trình duyệt không cho sao chép. Hãy chép địa chỉ trên thanh trình duyệt."));
    }
  }

  /* ===== Màu nền lấy từ ảnh bìa ===== */

  const tints = new Map();

  function luminance(rgb) {
    const [r, g, b] = rgb.map((value) => {
      const part = value / 255;
      return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }

  async function coverTint(src) {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.src = src;
    await image.decode();

    const size = 16;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext("2d");
    context.drawImage(image, 0, 0, size, size);
    const { data } = context.getImageData(0, 0, size, size);

    // Điểm ảnh càng tươi càng nặng, nếu không mọi bìa đều ra màu xám.
    const total = [0, 0, 0];
    let weights = 0;
    for (let i = 0; i < data.length; i += 4) {
      const pixel = [data[i], data[i + 1], data[i + 2]];
      const weight = Math.max(...pixel) - Math.min(...pixel) + 8;
      pixel.forEach((value, channel) => (total[channel] += value * weight));
      weights += weight;
    }
    let color = total.map((value) => value / weights);
    // Giữ nền đủ tối để chữ trắng luôn đọc được.
    while (luminance(color) > 0.1) color = color.map((value) => value * 0.92);
    return `rgb(${color.map(Math.round).join(" ")})`;
  }

  async function applyTint() {
    const { hash } = location;
    const src = view.querySelector("[data-tint]")?.dataset.tint;
    view.style.removeProperty("--glow");
    if (!src) return;
    try {
      if (!tints.has(src)) tints.set(src, await coverTint(src));
      if (location.hash === hash) view.style.setProperty("--glow", tints.get(src));
    } catch {
      // Trang chứa ảnh không cho đọc màu thì giữ màu mặc định.
    }
  }

  /* ===== Các danh sách có thể phát ===== */

  function contextFor(name, value = "") {
    const make = (title, route, tracks) => ({
      name: title,
      route,
      ids: idsOf(tracks),
    });
    if (name === "all") return make("Tất cả bài hát", "#/all", state.tracks);
    if (name === "liked") {
      return make("Bài hát đã thích", "#/liked", tracksOf(state.liked));
    }
    if (name === "track") {
      return make(trackOf(value).title, link("track", value), [
        trackOf(value),
        ...relatedTracks(trackOf(value)),
      ]);
    }
    if (name === "daily") {
      return make("Gợi ý hôm nay", link("section", "daily"), dailyPicks());
    }
    if (name === "recent") {
      return make("Nghe gần đây", link("section", "recent"), tracksOf(state.recent));
    }
    if (name === "top") {
      return make("Nghe nhiều nhất", link("section", "top"), mostPlayed());
    }
    if (name === "region") {
      return make(REGIONS[value], link("region", value), regionTracks(value));
    }
    if (name === "artist") {
      return make(value, link("artist", value), state.artists.get(value) || []);
    }
    const playlist = playlistOf(value);
    if (!playlist) return null;
    return make(playlist.name, link("playlist", value), playlistTracks(playlist));
  }

  // Tên danh sách có sẵn được dịch lúc hiện, vì bài đang nghe nhớ cả tên cũ.
  // Tên playlist, nghệ sĩ và bài hát là tên riêng nên giữ nguyên.
  function contextTitle({ name, route }) {
    const [, kind] = route.split("/");
    if (["playlist", "artist", "track"].includes(kind)) return name;
    return kind === "search" ? t('Tìm "{text}"', { text: name }) : t(name);
  }

  const regionTracks = (region) =>
    state.tracks.filter((track) => track.region === region);

  const mostPlayed = () =>
    [...state.plays]
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => trackOf(id))
      .filter(Boolean)
      .slice(0, SECTION_LIMIT);

  // Bài cùng nghệ sĩ đứng trước, sau đó tới bài cùng vùng nhạc.
  function relatedTracks(track) {
    const same = track.artists.flatMap((name) => state.artists.get(name));
    const near = dailyOrder(regionTracks(track.region), (item) => item.id);
    return [...new Set([...same, ...near])]
      .filter((item) => item !== track)
      .slice(0, RELATED_LIMIT);
  }

  /* ===== Mảnh giao diện dùng lại ===== */

  function coverHtml(kind, value = "") {
    if (kind === "liked") {
      return `<span class="cover cover-liked">${icon("heart")}</span>`;
    }
    if (kind === "all") {
      return `<span class="cover cover-all">${icon("lib")}</span>`;
    }
    if (kind === "artist") {
      return `<span class="cover cover-artist"><img src="${escapeHtml(artistPhoto(value))}" alt="" loading="lazy" /></span>`;
    }
    if (kind === "track") return imageCover(trackOf(value).cover);
    if (kind === "region") {
      const covers = dailyOrder(regionTracks(value), (track) => track.id);
      return tracksCover(covers.map((track) => track.cover));
    }
    return playlistCover(playlistOf(value));
  }

  // Ảnh nghệ sĩ lấy từ mục "artists" trong music.json. Ai chưa có ảnh thì dùng bìa
  // bài hát riêng của họ, không có nữa thì dùng chữ cái đầu, để hai người
  // hát chung một bài không bị hiện cùng một ảnh.
  function artistPhoto(name) {
    const solo = state.artists.get(name)?.find((track) => track.artists.length === 1);
    return state.artistPhotos[name] || solo?.cover || initialPhoto(name);
  }

  function initialPhoto(name) {
    const letter = [...name.trim()][0]?.toUpperCase() || "?";
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300"><rect width="300" height="300" fill="#5b2438"/><text x="150" y="150" dy=".36em" text-anchor="middle" font-family="system-ui, sans-serif" font-size="140" font-weight="700" fill="#f6cbd6">${escapeHtml(letter)}</text></svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
  }

  const imageCover = (src) =>
    `<span class="cover"><img src="${escapeHtml(src)}" alt="" loading="lazy" /></span>`;

  // Chưa có ảnh bìa riêng thì ghép bìa của bốn bài đầu, giống Spotify.
  function playlistCover(playlist) {
    if (playlist.coverImage) {
      return `<span class="cover"><img src="${escapeHtml(playlist.coverImage)}" alt="" /></span>`;
    }
    return tracksCover(playlistTracks(playlist).map((track) => track.cover));
  }

  function tracksCover(covers) {
    if (!covers.length) return `<span class="cover">${icon("lib")}</span>`;
    const shown = covers.length >= 4 ? covers.slice(0, 4) : covers.slice(0, 1);
    return `<span class="cover ${shown.length === 4 ? "cover-mosaic" : ""}">${shown
      .map((src) => `<img src="${escapeHtml(src)}" alt="" loading="lazy" />`)
      .join("")}</span>`;
  }

  const artistLinks = (track) =>
    track.artists
      .map(
        (name) =>
          `<a href="${escapeHtml(link("artist", name))}">${escapeHtml(name)}</a>`,
      )
      .join(", ");

  const likeButton = (track) =>
    `<button type="button" class="round like" data-action="like" aria-label="${t("Thích {name}", { name: escapeHtml(track.title) })}" aria-pressed="${isLiked(track.id)}">${icon("heart")}</button>`;

  function rowHtml(track, index) {
    const title = escapeHtml(track.title);
    return `
      <li class="row" data-track="${escapeHtml(track.id)}" draggable="${isEditor()}">
        <button type="button" class="row-play" data-action="play-row" aria-label="${t("Phát {name}", { name: title })}">
          <span class="row-number">${index + 1}</span>
          <span class="bars" aria-hidden="true"><i></i><i></i><i></i></span>
          ${icon("play", "i-play")}${icon("pause", "i-pause")}
        </button>
        <img src="${escapeHtml(track.cover)}" width="44" height="44" alt="" loading="lazy" />
        <div class="row-text">
          <strong data-action="open-track">${title}</strong>
          <span>${artistLinks(track)}</span>
        </div>
        <span class="row-plays">${playsText(track.id)}</span>
        ${likeButton(track)}
        <span class="row-time">${escapeHtml(track.duration)}</span>
        <button type="button" class="round more" data-action="track-menu" aria-haspopup="menu" aria-label="${t("Tùy chọn cho {name}", { name: title })}">${icon("more")}</button>
      </li>`;
  }

  const playsText = (id) =>
    state.plays.has(id) ? t("{n} lần nghe", { n: state.plays.get(id) }) : "";

  // `from` là số bài đã hiện ở danh sách phía trước, để đánh số nối tiếp.
  const rowsHtml = (tracks, from = 0) =>
    `<ol class="rows ${state.compact ? "is-compact" : ""}" start="${from + 1}">${tracks
      .map((track, index) => rowHtml(track, from + index))
      .join("")}</ol>`;

  const rowsHead = () => `
    <div class="rows-head" aria-hidden="true">
      <span>#</span><span>${t("Tiêu đề")}</span>${icon("clock")}
    </div>`;

  // Thanh dính ở đầu khung, hiện khi nút phát lớn đã cuộn khuất.
  const stickyBar = (title) => `
    <div class="sticky-bar" inert>
      <button type="button" class="round round-main" data-action="play-list" aria-label="${t("Phát {name}", { name: escapeHtml(title) })}">${icon("play", "i-play")}${icon("pause", "i-pause")}</button>
      <strong>${escapeHtml(title)}</strong>
    </div>`;

  const bigPlay = (title, disabled) => `
    <button type="button" class="round round-main round-big" data-action="play-list" aria-label="${t("Phát {name}", { name: escapeHtml(title) })}" ${disabled ? "disabled" : ""}>
      ${icon("play", "i-play")}${icon("pause", "i-pause")}
    </button>
    <button type="button" class="round toggle" data-action="shuffle" aria-label="${t("Trộn bài")}" aria-pressed="${player.shuffle}">${icon("shuffle")}</button>`;

  // Thẻ gồm ảnh, tên và dòng phụ. Tên và ảnh mở trang riêng, nút tròn phát nhạc.
  function cardShell({ data, href, cover, title, subtitle, action, menu = false }) {
    const name = escapeHtml(title);
    const url = escapeHtml(href);
    return `
      <div class="card" ${data}>
        <div class="card-art">
          <a href="${url}" tabindex="-1" aria-hidden="true">${cover}</a>
          <button type="button" class="round round-main card-play" data-action="${action}" aria-label="${t("Phát {name}", { name })}">${icon("play", "i-play")}${icon("pause", "i-pause")}</button>
          ${menu ? `<button type="button" class="round card-more" data-action="track-menu" aria-haspopup="menu" aria-label="${t("Tùy chọn cho {name}", { name })}">${icon("more")}</button>` : ""}
        </div>
        <a class="card-title" href="${url}"><strong>${name}</strong></a>
        <span>${subtitle}</span>
      </div>`;
  }

  const cardHtml = (kind, value, title, subtitle) =>
    cardShell({
      data: `data-kind="${kind}" data-value="${escapeHtml(value)}"`,
      href: link(kind, value),
      cover: coverHtml(kind, value),
      title,
      subtitle: escapeHtml(subtitle),
      action: "play-card",
    });

  const artistCard = (name) => cardHtml("artist", name, name, t("Nghệ sĩ", { n: 1 }));
  const playlistCard = (playlist) =>
    cardHtml(
      "playlist",
      playlist._id,
      playlist.name,
      songsText(playlist.songs.length),
    );
  const regionCard = (region) =>
    cardHtml(
      "region",
      region,
      t(REGIONS[region]),
      songsText(regionTracks(region).length),
    );

  const trackCard = (track, action = "play-shelf", menu = false) =>
    cardShell({
      data: `data-track="${escapeHtml(track.id)}"`,
      href: link("track", track.id),
      cover: imageCover(track.cover),
      title: track.title,
      subtitle: artistLinks(track),
      action,
      menu,
    });

  const shelfOf = (element) => element.closest("[data-shelf]")?.dataset.shelf;

  // Hàng cuộn ngang, có nút tròn hai bên như trang chủ Spotify.
  function shelf(title, cards, name = "", more = "") {
    if (!cards.length) return "";
    return `
      <section class="shelf" ${name ? `data-shelf="${name}"` : ""}>
        <div class="shelf-head">
          <h2>${more ? `<a href="${more}">${title}</a>` : title}</h2>
          ${more ? `<a href="${more}" aria-label="${t("Xem tất cả")}: ${title}">${t("Xem tất cả")}</a>` : ""}
        </div>
        <div class="shelf-body is-start">
          <div class="cards">${cards.join("")}</div>
          <button type="button" class="round shelf-nav" data-action="scroll-shelf" data-value="-1" aria-label="${t("Cuộn {name} sang trái", { name: title })}">${icon("back")}</button>
          <button type="button" class="round shelf-nav" data-action="scroll-shelf" data-value="1" aria-label="${t("Cuộn {name} sang phải", { name: title })}">${icon("fwd")}</button>
        </div>
      </section>`;
  }

  const gridHtml = (cards) => `<div class="cards is-grid">${cards.join("")}</div>`;

  /* ===== Các trang ===== */

  // Mỗi ngày một thứ tự, tải lại trang trong ngày vẫn giữ nguyên.
  function dailyOrder(items, keyOf) {
    const day = new Date().toDateString();
    const score = (text) =>
      [...(day + text)].reduce(
        (hash, char) => (Math.imul(hash, 31) + char.codePointAt(0)) >>> 0,
        7,
      );
    return [...items].sort((a, b) => score(keyOf(a)) - score(keyOf(b)));
  }

  const dailyPicks = () =>
    dailyOrder(state.tracks, (track) => track.id).slice(0, SECTION_LIMIT);

  const topArtists = () =>
    [...state.artists]
      .sort((a, b) => b[1].length - a[1].length)
      .map(([name]) => name);

  // Mỗi mục là một hàng ở trang chủ và một trang "Xem tất cả".
  function sectionOf(name) {
    const songs = (title) => ({
      title,
      cards: tracksOf(contextFor(name).ids).map((track) =>
        trackCard(track, "play-shelf", Object.hasOwn(HISTORY, name)),
      ),
    });
    const sections = {
      daily: () => songs(t("Gợi ý hôm nay")),
      recent: () => songs(t("Nghe gần đây")),
      top: () => songs(t("Nghe nhiều nhất")),
      artists: () => ({
        title: t("Nghệ sĩ nổi bật"),
        cards: topArtists().map(artistCard),
      }),
      playlists: () => ({
        title: t("Playlist của Nhật &amp; Bình"),
        cards: state.playlists.map(playlistCard),
      }),
      regions: () => ({
        title: t("Nhạc theo vùng"),
        cards: Object.keys(REGIONS).map(regionCard),
      }),
    };
    return Object.hasOwn(sections, name) ? sections[name]() : null;
  }

  const homeFooter = () => `
    <footer class="home-footer">
      <nav aria-label="${t("Các mục trang chính")}">
        <h2>Nhật &amp; Bình</h2>
        <a href="./index.html">${t("Trang chính")}</a>
        <a href="./index.html#about">${t("Hai đứa mình")}</a>
        <a href="./index.html#gallery">${t("Album ảnh")}</a>
        <a href="./index.html#timeline">${t("Dòng thời gian")}</a>
      </nav>
      <nav aria-label="Luvify">
        <h2>Luvify</h2>
        <a href="#/all">${t("Tất cả bài hát")}</a>
        <a href="#/section/artists">${t("Nghệ sĩ")}</a>
        <a href="#/search">${t("Duyệt tìm")}</a>
      </nav>
    </footer>`;

  function homeHtml() {
    const chip = (kind, value, title) =>
      `<a class="chip" data-kind="${kind}" data-value="${escapeHtml(value)}" href="${escapeHtml(link(kind, value))}">${escapeHtml(title)}</a>`;
    // Nút mở nhanh chỉ hiện khi đã đăng nhập, khách thấy ngay các hàng bài hát.
    const quickLinks = `
      <nav class="chips home-chips" aria-label="${t("Mở nhanh")}">
        <a class="chip" href="#/" aria-current="page">${t("Trang chủ")}</a>
        ${chip("liked", "", t("Bài hát đã thích"))}
        ${chip("all", "", t("Tất cả bài hát"))}
        ${state.playlists
          .slice(0, 6)
          .map((item) => chip("playlist", item._id, item.name))
          .join("")}
      </nav>`;
    const row = (name) => {
      const { title, cards } = sectionOf(name);
      return shelf(
        title,
        cards.slice(0, CARD_LIMIT),
        name,
        cards.length > CARD_LIMIT / 2 ? link("section", name) : "",
      );
    };

    return `
      <div class="page page-home">
        <h1 class="visually-hidden">${t("Trang chủ Luvify")}</h1>
        ${state.user ? quickLinks : ""}
        ${["daily", "artists", "recent", "top", "playlists", "regions"].map(row).join("")}
        ${homeFooter()}
      </div>`;
  }

  function sectionHtml(name) {
    const section = sectionOf(name);
    if (!section) return `<div class="page"><h1>${t("Không tìm thấy mục này")}</h1></div>`;
    return `
      <div class="page page-section" data-shelf="${escapeHtml(name)}">
        <h1>${section.title}</h1>
        ${section.cards.length ? gridHtml(section.cards) : `<p class="empty">${t("Mục này chưa có gì.")}</p>`}
      </div>`;
  }

  function browseHtml() {
    const tiles = [
      ["all", "", t("Tất cả bài hát"), state.tracks[0].cover],
      ...Object.entries(REGIONS).map(([region, title]) => [
        "region",
        region,
        t(title),
        dailyOrder(regionTracks(region), (track) => track.id)[0].cover,
      ]),
      ["section", "daily", t("Gợi ý hôm nay"), dailyPicks()[0].cover],
      ["section", "artists", t("Nghệ sĩ nổi bật"), artistPhoto(topArtists()[0])],
      ...state.playlists
        .filter((item) => playlistTracks(item).length)
        .map((item) => [
          "playlist",
          item._id,
          item.name,
          item.coverImage || playlistTracks(item)[0].cover,
        ]),
      ...topArtists()
        .slice(0, BROWSE_ARTISTS)
        .map((name) => ["artist", name, name, artistPhoto(name)]),
    ];
    return `
      <div class="page page-browse">
        <h1>${t("Duyệt tìm tất cả")}</h1>
        <div class="browse">
          ${tiles
            .map(
              ([kind, value, title, cover], index) => `
                <a href="${escapeHtml(link(kind, value))}" style="background:${TILE_COLORS[index % TILE_COLORS.length]}">
                  <strong>${escapeHtml(title)}</strong>
                  <img src="${escapeHtml(cover)}" alt="" loading="lazy" />
                </a>`,
            )
            .join("")}
        </div>
      </div>`;
  }

  /* Trang bài hát: mở khi bấm tên bài hoặc ảnh bìa. */
  function trackHtml(id) {
    const track = trackOf(id);
    if (!track) return `<div class="page"><h1>${t("Không tìm thấy bài hát này")}</h1></div>`;
    const context = contextFor("track", id);
    const related = tracksOf(context.ids.slice(1));
    state.list = { context, tracks: related };
    const details = [artistLinks(track), escapeHtml(track.duration), playsText(id)];

    return `
      <div class="page page-list" data-tint="${escapeHtml(track.cover)}">
        ${stickyBar(track.title)}
        <header class="hero">
          ${coverHtml("track", id)}
          <div>
            <p>${t("Bài hát", { n: 1 })}</p>
            <h1>${escapeHtml(track.title)}</h1>
            <p class="muted">${details.filter(Boolean).join(" • ")}</p>
          </div>
        </header>
        <div class="list-tools" data-track="${escapeHtml(id)}">
          ${bigPlay(track.title)}
          ${likeButton(track)}
          <button type="button" class="round" data-action="track-menu" aria-haspopup="menu" aria-label="${t("Tùy chọn cho {name}", { name: escapeHtml(track.title) })}">${icon("more")}</button>
        </div>
        <div class="track-artists">
          ${track.artists
            .map(
              (name) =>
                `<a href="${escapeHtml(link("artist", name))}">${coverHtml("artist", name)}<span><small>${t("Nghệ sĩ", { n: 1 })}</small><strong>${escapeHtml(name)}</strong></span></a>`,
            )
            .join("")}
        </div>
        <h2>${t("Đề xuất")}</h2>
        <p class="muted">${t("Dựa trên bài hát này")}</p>
        ${rowsHtml(related)}
      </div>`;
  }

  /* Trang nghệ sĩ: ảnh lớn, bài hát, nghệ sĩ hát cùng, playlist có mặt. */
  function artistHtml(name) {
    const context = contextFor("artist", name);
    if (!context.ids.length) {
      return `<div class="page"><p class="muted">${t("Không tìm thấy nghệ sĩ này.")}</p></div>`;
    }
    const plays = (track) => state.plays.get(track.id) || 0;
    const tracks = tracksOf(context.ids).sort((a, b) => plays(b) - plays(a));
    context.ids = idsOf(tracks);
    state.list = { context, tracks };

    const cover = artistPhoto(name);
    const shown = state.artistExpanded ? tracks : tracks.slice(0, ARTIST_PREVIEW);
    const partners = [...new Set(tracks.flatMap((track) => track.artists))].filter(
      (item) => item !== name,
    );
    const playlists = state.playlists.filter((item) =>
      playlistIds(item).some((id) => context.ids.includes(id)),
    );
    const others = dailyOrder([...state.artists.keys()], (item) => item).filter(
      (item) => item !== name && !partners.includes(item),
    );

    return `
      <div class="page page-list page-artist" data-tint="${escapeHtml(cover)}">
        ${stickyBar(name)}
        <header class="banner">
          <img class="banner-back" src="${escapeHtml(cover)}" alt="" />
          <img class="banner-photo" src="${escapeHtml(cover)}" alt="" />
          <div>
            <p>${t("Nghệ sĩ", { n: 1 })}</p>
            <h1>${escapeHtml(name)}</h1>
            <p>${formatTotal(tracks)}</p>
          </div>
        </header>
        <div class="page-body">
          <div class="list-tools">
            ${bigPlay(name)}
            <button type="button" class="btn" data-action="follow" data-value="${escapeHtml(name)}" aria-pressed="${isFollowed(name)}">${isFollowed(name) ? t("Đang theo dõi") : t("Theo dõi")}</button>
            <button type="button" class="round" data-action="artist-menu" data-value="${escapeHtml(name)}" aria-haspopup="menu" aria-label="${t("Tùy chọn cho {name}", { name: escapeHtml(name) })}">${icon("more")}</button>
          </div>
          <h2>${t("Bài hát")}</h2>
          ${rowsHtml(shown)}
          ${tracks.length > ARTIST_PREVIEW ? `<button type="button" class="see-more" data-action="see-more" aria-expanded="${state.artistExpanded}">${state.artistExpanded ? t("Thu gọn") : t("Xem thêm")}</button>` : ""}
          ${shelf(t("Hát cùng {name}", { name: escapeHtml(name) }), partners.map(artistCard))}
          ${shelf(t("Playlist có {name}", { name: escapeHtml(name) }), playlists.map(playlistCard))}
          ${shelf(t("Nghệ sĩ khác"), others.slice(0, CARD_LIMIT).map(artistCard), "", "#/section/artists")}
        </div>
      </div>`;
  }

  function searchHtml(text) {
    const words = searchable(text).split(/\s+/).filter(Boolean);
    if (!words.length) {
      return browseHtml();
    }

    const query = words.join(" ");
    const matches = (key) => words.every((word) => key.includes(word));
    // Tên bắt đầu bằng chữ đang tìm đứng trước, rồi tới tên có chứa chữ đó.
    // Cùng mức thì tên đúng cả dấu đứng trước: gõ "tình" ưu tiên "Tình" hơn "Tinh".
    const typed = text.trim().toLowerCase().normalize("NFC");
    const rank = (name) => {
      const key = searchable(name);
      const accent = name.toLowerCase().normalize("NFC").includes(typed) ? 0 : 0.5;
      if (key.startsWith(query)) return accent;
      return (key.includes(query) ? 1 : 2) + accent;
    };
    const byRank = (nameOf) => (a, b) => rank(nameOf(a)) - rank(nameOf(b));
    const tracks = state.tracks
      .filter((track) => matches(track.key))
      .sort(byRank((track) => track.title));
    const artists = topArtists()
      .filter((name) => matches(searchable(name)))
      .sort(byRank((name) => name));
    const playlists = state.playlists
      .filter((item) => matches(searchable(item.name)))
      .sort(byRank((item) => item.name));

    state.list = {
      context: { name: text, route: location.hash, ids: idsOf(tracks) },
      tracks,
    };
    if (!tracks.length && !artists.length && !playlists.length) {
      return `<div class="page"><h1>${t('Không tìm thấy "{text}"', { text: escapeHtml(text) })}</h1><p class="muted">${t("Thử gõ ít chữ hơn, hoặc gõ không dấu.")}</p></div>`;
    }

    const kind = state.searchKind;
    const counts = {
      tracks: tracks.length,
      artists: artists.length,
      playlists: playlists.length,
    };
    const none = `<p class="empty">${t("Không có kết quả ở mục này.")}</p>`;
    const sections = {
      all: () => `
        <div class="search-top">
          <section><h2>${t("Kết quả hàng đầu")}</h2>${topResult(tracks, artists, playlists, rank)}</section>
          ${tracks.length ? `<section><h2>${t("Bài hát")}</h2>${rowsHtml(tracks.slice(0, SEARCH_PREVIEW))}</section>` : ""}
        </div>
        ${tracks.length > SEARCH_PREVIEW ? `<section class="search-rest" aria-label="${t("Các bài hát khác")}">${rowsHtml(tracks.slice(SEARCH_PREVIEW), SEARCH_PREVIEW)}</section>` : ""}
        ${shelf(t("Nghệ sĩ"), artists.slice(0, CARD_LIMIT).map(artistCard))}
        ${shelf(t("Playlist"), playlists.map(playlistCard))}`,
      tracks: () => (tracks.length ? rowsHead() + rowsHtml(tracks) : none),
      artists: () => (artists.length ? gridHtml(artists.map(artistCard)) : none),
      playlists: () =>
        playlists.length ? gridHtml(playlists.map(playlistCard)) : none,
    };
    return `
      <div class="page page-search">
        <h1 class="visually-hidden">${t('Kết quả cho "{text}"', { text: escapeHtml(text) })}</h1>
        <div class="chips" role="group" aria-label="${t("Lọc kết quả")}">
          ${Object.entries(SEARCH_KINDS)
            .map(
              ([key, label]) =>
                `<button type="button" class="chip" data-action="search-kind" data-value="${key}" aria-pressed="${key === kind}">${t(label)}${key === "all" ? "" : ` <span class="chip-count">${counts[key]}</span>`}</button>`,
            )
            .join("")}
        </div>
        ${sections[kind]()}
      </div>`;
  }

  function topResult(tracks, artists, playlists, rank) {
    const [name] = artists;
    const [playlist] = playlists;
    const [track] = tracks;
    const best = [
      name && { rank: rank(name), html: () => cardHtml("artist", name, name, t("Nghệ sĩ", { n: 1 })) },
      playlist && { rank: rank(playlist.name), html: () => playlistCard(playlist) },
      track && { rank: rank(track.title), html: () => trackCard(track, "play-row") },
    ]
      .filter(Boolean)
      .sort((a, b) => a.rank - b.rank)[0];
    return `<div class="top-result">${best.html()}</div>`;
  }

  function sortedTracks() {
    const { tracks } = state.list;
    const words = searchable(state.listFilter).split(/\s+/).filter(Boolean);
    const shown = tracks.filter((track) =>
      words.every((word) => track.key.includes(word)),
    );
    const compare = {
      title: (a, b) => a.title.localeCompare(b.title, "vi"),
      artist: (a, b) => a.artist.localeCompare(b.artist, "vi"),
      duration: (a, b) => a.seconds - b.seconds,
    }[state.listSort];
    return compare ? shown.sort(compare) : shown;
  }

  function listHtml(kind, value) {
    const context = contextFor(kind, value);
    if (!context?.name) {
      const text = {
        loading: t("Đang tải playlist…"),
        error: t("Chưa tải được playlist. Hãy thử lại sau ít phút."),
        ready: t("Không tìm thấy playlist này."),
      }[state.playlistStatus];
      return `<div class="page"><p class="muted" role="status">${text}</p></div>`;
    }

    const name = contextTitle(context);
    const playlist = kind === "playlist" ? playlistOf(value) : null;
    const tracks = tracksOf(context.ids);
    state.list = { context, tracks, playlist };

    const label = kind === "playlist" ? "Playlist" : t("Bộ sưu tập");
    const empty = {
      liked: t("Bấm trái tim cạnh một bài hát để lưu vào đây."),
      playlist: isEditor()
        ? t("Mở menu ba chấm cạnh một bài hát rồi chọn Thêm vào playlist.")
        : t("Playlist này chưa có bài nào."),
    }[kind];

    return `
      <div class="page page-list" data-kind="${kind}" ${tracks.length && ["playlist", "region"].includes(kind) ? `data-tint="${escapeHtml(tracks[0].cover)}"` : ""}>
        ${stickyBar(name)}
        <header class="hero">
          ${coverHtml(kind, value)}
          <div>
            <p>${label}</p>
            <h1>${escapeHtml(name)}</h1>
            ${playlist?.description ? `<p class="muted">${escapeHtml(playlist.description)}</p>` : ""}
            <p class="muted">${formatTotal(tracks)}</p>
          </div>
        </header>
        <div class="list-tools">
          ${bigPlay(name, !tracks.length)}
          ${playlist ? `<button type="button" class="round editor-only" data-action="playlist-menu" data-value="${escapeHtml(value)}" aria-haspopup="menu" aria-label="${t("Tùy chọn playlist")}">${icon("more")}</button>` : ""}
          <input type="search" id="listFilter" aria-label="${t("Tìm trong danh sách")}" placeholder="${t("Tìm trong danh sách")}…" value="${escapeHtml(state.listFilter)}" autocomplete="off" />
          <button type="button" class="btn btn-quiet" data-action="view-menu" aria-haspopup="menu"><span id="listSort">${t(SORTS[state.listSort], { n: 1 })}</span>${icon("queue")}</button>
        </div>
        ${tracks.length ? rowsHead() : ""}
        <div id="listRows">${tracks.length ? rowsHtml(sortedTracks()) : `<p class="empty">${empty || ""}</p>`}</div>
      </div>`;
  }

  function renderListRows() {
    const tracks = sortedTracks();
    $("listRows").innerHTML = tracks.length
      ? rowsHtml(tracks)
      : `<p class="empty">${t("Không có bài nào khớp.")}</p>`;
    paintPlaying();
  }

  // Vẽ lại mà giữ nguyên vị trí đang xem, cả trang lẫn từng hàng cuộn ngang.
  function renderInPlace(draw) {
    const top = main.scrollTop;
    const lefts = new Map(
      all(".shelf", view).map((shelf) => [
        shelf.dataset.shelf,
        shelf.querySelector(".cards").scrollLeft,
      ]),
    );
    draw();
    main.scrollTop = top;
    for (const shelf of all(".shelf", view)) {
      shelf.querySelector(".cards").scrollLeft =
        lefts.get(shelf.dataset.shelf) || 0;
    }
  }

  function renderView() {
    const { name, value } = state.route;
    state.list = null;
    if (!state.tracks.length) return;

    if (name === "search") view.innerHTML = searchHtml(value);
    else if (name === "artist") view.innerHTML = artistHtml(value);
    else if (name === "section") view.innerHTML = sectionHtml(value);
    else if (name === "track") view.innerHTML = trackHtml(value);
    else if (["all", "liked", "playlist", "region"].includes(name)) {
      view.innerHTML = listHtml(name, value);
    } else view.innerHTML = homeHtml();
    paintPlaying();
    void applyTint();
    watchSticky();
    all(".shelf .cards", view).forEach(markShelfEnds);
  }

  // Ẩn nút cuộn ở đầu và cuối hàng.
  function markShelfEnds(cards) {
    const { scrollLeft, scrollWidth, clientWidth, parentElement } = cards;
    parentElement.classList.toggle("is-start", scrollLeft < 8);
    parentElement.classList.toggle(
      "is-end",
      scrollLeft + clientWidth > scrollWidth - 8,
    );
  }

  let stickyWatcher = null;
  function watchSticky() {
    stickyWatcher?.disconnect();
    const bar = view.querySelector(".sticky-bar");
    if (!bar) return;
    stickyWatcher = new IntersectionObserver(
      ([entry]) => {
        const passed = !entry.isIntersecting && entry.boundingClientRect.top < 200;
        bar.classList.toggle("is-shown", passed);
        bar.inert = !passed;
      },
      { root: main },
    );
    stickyWatcher.observe(view.querySelector(".round-big"));
  }

  /* ===== Thư viện ===== */

  function libraryItem(kind, value, title, subtitle, pinned = false) {
    const active = state.route.name === kind && state.route.value === value;
    return `
      <a class="lib-item" href="${escapeHtml(link(kind, value))}" aria-label="${escapeHtml(title)}" data-kind="${kind}" data-value="${escapeHtml(value)}" ${active ? 'aria-current="page"' : ""}>
        ${coverHtml(kind, value)}
        <span><strong>${escapeHtml(title)}</strong><small>${pinned ? `${t("Đã ghim")}, ` : ""}${escapeHtml(subtitle)}</small></span>
      </a>`;
  }

  function renderLibrary() {
    const text = searchable($("librarySearch").value.trim());
    const matches = (name) => searchable(name).includes(text);
    const list = $("libraryList");
    const scroll = list.scrollTop;

    if (state.libraryFilter === "artists") {
      list.innerHTML = [...state.artists.keys()]
        .filter(matches)
        .sort(
          (a, b) => isFollowed(b) - isFollowed(a) || a.localeCompare(b, "vi"),
        )
        .map((name) =>
          libraryItem(
            "artist",
            name,
            name,
            isFollowed(name) ? t("Nghệ sĩ, đang theo dõi") : t("Nghệ sĩ", { n: 1 }),
          ),
        )
        .join("");
      list.scrollTop = scroll;
      return;
    }

    const items = [
      ["liked", "", t("Bài hát đã thích"), songsText(tracksOf(state.liked).length)],
      ["all", "", t("Tất cả bài hát"), songsText(state.tracks.length)],
      ...state.playlists.map((item) => [
        "playlist",
        item._id,
        item.name,
        songsText(item.songs.length),
        item.favorite,
      ]),
      ...(state.libraryFilter ? [] : state.followed)
        .filter((name) => state.artists.has(name))
        .map((name) => ["artist", name, name, t("Nghệ sĩ", { n: 1 })]),
    ].filter(([, , title]) => matches(title));

    const status = {
      loading: `<p class="muted" role="status">${t("Đang tải playlist… Bạn vẫn nghe được mọi bài hát.")}</p>`,
      error: `<p class="muted" role="status">${t("Chưa tải được playlist.")}</p><button type="button" class="btn" data-action="retry">${t("Thử lại")}</button>`,
    }[state.playlistStatus];
    const plain = !text && !state.libraryFilter && state.playlistStatus === "ready";
    const promo = (title, note, control) =>
      `<section class="promo"><h3>${title}</h3><p>${note}</p>${control}</section>`;
    const promos = plain
      ? [
          !state.playlists.length &&
            promo(
              t("Tạo playlist đầu tiên"),
              t("Rất dễ, chỉ cần đặt một cái tên"),
              `<button type="button" class="btn btn-main" data-action="new-playlist">${t("Tạo playlist")}</button>`,
            ),
          !state.followed.length &&
            promo(
              t("Tìm vài nghệ sĩ để theo dõi"),
              t("Nghệ sĩ bạn theo dõi sẽ hiện ở đây"),
              `<a class="btn btn-main" href="#/section/artists">${t("Duyệt nghệ sĩ")}</a>`,
            ),
        ]
          .filter(Boolean)
          .join("")
      : "";
    list.innerHTML =
      items.map((item) => libraryItem(...item)).join("") + (status || "") + promos;
    list.scrollTop = scroll;
  }

  /* ===== Bảng Đang phát và Hàng đợi ===== */

  function miniRow(track, action, position, removable = false) {
    return `
      <li class="mini" data-track="${escapeHtml(track.id)}">
        <button type="button" class="mini-play" data-action="${action}" data-position="${position}">
          <img src="${escapeHtml(track.cover)}" width="44" height="44" alt="" loading="lazy" />
          <span><strong>${escapeHtml(track.title)}</strong><small>${escapeHtml(track.artist)}</small></span>
        </button>
        ${removable ? `<button type="button" class="round" data-action="dequeue" data-position="${position}" aria-label="${t("Bỏ {name} khỏi hàng đợi", { name: escapeHtml(track.title) })}">${icon("close")}</button>` : ""}
      </li>`;
  }

  function renderPanel() {
    const track = player.current;
    if (!sidePanel.open) return;

    all("[data-tab]").forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.tab === state.panelTab),
      ),
    );

    const body = $("sideBody");
    const queue = tracksOf(player.userQueue);
    if (!track && !(queue.length && state.panelTab === "queue")) {
      body.innerHTML = `
        <div class="side-empty">
          <p>${t("Tìm bài để nghe")}</p>
          <a class="btn btn-main" href="#/search">${t("Tìm kiếm")}</a>
        </div>`;
      return;
    }
    if (state.panelTab === "queue") {
      const upcoming = tracksOf(player.upcoming).slice(0, 50);
      body.innerHTML = `
        ${track ? `<h3>${t("Đang phát")}</h3><ol class="minis">${miniRow(track, "toggle", 0)}</ol>` : ""}
        ${
          queue.length
            ? `<div class="queue-head"><h3>${t("Tiếp theo trong hàng đợi")}</h3><button type="button" class="btn" data-action="clear-queue">${t("Xóa hết")}</button></div>
               <ol class="minis">${queue.map((item, i) => miniRow(item, "play-queued", i, true)).join("")}</ol>`
            : ""
        }
        ${track ? `<h3>${t("Tiếp theo từ:")} ${escapeHtml(contextTitle(player.context))}</h3>` : ""}
        ${
          upcoming.length || !track
            ? `<ol class="minis">${upcoming.map((item, i) => miniRow(item, "play-upcoming", i)).join("")}</ol>`
            : `<p class="muted">${t("Đây là bài cuối của danh sách.")}</p>`
        }`;
      return;
    }

    const next = trackOf(player.userQueue[0] || player.upcoming[0]);
    const more = track.artists
      .flatMap((name) => state.artists.get(name))
      .filter((item, i, items) => item !== track && items.indexOf(item) === i)
      .slice(0, 5);
    body.innerHTML = `
      <a class="from" href="${escapeHtml(player.context.route)}">${escapeHtml(contextTitle(player.context))}</a>
      <img class="big-cover" src="${escapeHtml(track.cover)}" alt="" />
      <div class="now-title" data-track="${escapeHtml(track.id)}">
        <div><strong>${escapeHtml(track.title)}</strong><span>${artistLinks(track)}</span></div>
        ${likeButton(track)}
        <button type="button" class="round" data-action="track-menu" aria-haspopup="menu" aria-label="${t("Tùy chọn cho {name}", { name: escapeHtml(track.title) })}">${icon("more")}</button>
      </div>
      <div class="now-more">
        ${next ? `<h3>${t("Tiếp theo")}</h3><ol class="minis">${miniRow(next, "next", 0)}</ol>` : ""}
        ${more.length ? `<h3>${t("Cùng nghệ sĩ")}</h3><ol class="minis">${more.map((item) => miniRow(item, "play-artist", 0)).join("")}</ol>` : ""}
      </div>`;
  }

  // Máy tính: bảng nằm cạnh nội dung. Điện thoại: mở toàn màn hình.
  function openPanel(tab) {
    state.panelTab = tab;
    if (!sidePanel.open) {
      const focused = document.activeElement;
      if (phone.matches) sidePanel.showModal();
      else {
        sidePanel.show();
        focused?.focus({ preventScroll: true });
        store(PANEL_KEY, true);
      }
    }
    renderPanel();
    paintPlaying();
  }

  function closePanel() {
    if (!phone.matches) store(PANEL_KEY, false);
    sidePanel.close();
  }

  function togglePanel(tab) {
    if (sidePanel.open && state.panelTab === tab) closePanel();
    else openPanel(tab);
  }

  /* ===== Cập nhật theo trạng thái phát ===== */

  function paintPlaying() {
    const { current, playing } = player;
    document.body.classList.toggle("is-playing", playing);
    // Chưa chọn bài thì thanh phát trống và các nút mờ đi.
    document.body.classList.toggle("is-empty", !current);
    all(".playerbar .controls button, [data-progress]").forEach((control) => {
      control.disabled = control.matches("input") ? !current : !player.ready;
    });

    all("[data-track]").forEach((element) => {
      const { track } = element.dataset;
      const isCurrent = track === current?.id;
      element.classList.toggle("is-current", isCurrent);
      element
        .querySelector(".card-play")
        ?.setAttribute(
          "aria-label",
          t(isCurrent && playing ? "Tạm dừng {name}" : "Phát {name}", {
            name: trackOf(track).title,
          }),
        );
      const like = element.querySelector(".like");
      like?.setAttribute("aria-pressed", String(isLiked(track)));
    });
    all('[data-action="toggle"].round').forEach((button) =>
      button.setAttribute("aria-label", playing ? t("Tạm dừng") : t("Phát nhạc")),
    );
    all('[data-action="shuffle"]').forEach((button) =>
      button.setAttribute("aria-pressed", String(player.shuffle)),
    );
    all('[data-action="repeat"]').forEach((button) => {
      const label = {
        off: "Lặp lại: tắt",
        all: "Lặp lại: cả danh sách",
        one: "Lặp lại: một bài",
      }[player.repeat];
      button.setAttribute("aria-label", t(label));
      button.setAttribute("aria-pressed", String(player.repeat !== "off"));
      button.classList.toggle("is-one", player.repeat === "one");
    });
    view
      .querySelector(".page-list")
      ?.classList.toggle(
        "is-context",
        state.list?.context.route === player.context.route,
      );

    for (const tab of ["now", "queue"]) {
      document
        .querySelector(`.extra [data-action="panel-${tab}"]`)
        .setAttribute(
          "aria-pressed",
          String(sidePanel.open && state.panelTab === tab),
        );
    }

    document.querySelector('[data-action="like-current"]').hidden = !current;
    if (!current) return;
    document
      .querySelector('[data-action="like-current"]')
      .setAttribute("aria-pressed", String(isLiked(current.id)));
  }

  let shownId = null;
  function onPlayerChange() {
    const { current, playing } = player;
    if (!current) onTime();
    else if (current.id !== shownId) {
      shownId = current.id;
      $("nowCover").src = current.cover;
      $("nowTitle").textContent = current.title;
      $("nowArtist").innerHTML = artistLinks(current);
      onTime();
    }
    if (playing) rememberRecent(current.id);
    document.title =
      playing && current
        ? `${current.title}, ${current.artist}`
        : t("Luvify, nhạc của Nhật & Bình");
    renderPanel();
    paintPlaying();
  }

  function onTime() {
    const { current, time, duration } = player;
    const show = (seconds) => (current ? formatTime(seconds) : "-:--");
    all('[data-time="now"]').forEach((el) => (el.textContent = show(time)));
    all('[data-time="total"]').forEach(
      (el) => (el.textContent = show(duration)),
    );
    all("[data-progress]").forEach((input) => {
      input.value = duration ? (time / duration) * 100 : 0;
      input.setAttribute(
        "aria-valuetext",
        current
          ? t("{time} trên {total}", {
              time: formatTime(time),
              total: formatTime(duration),
            })
          : t("Chưa chọn bài"),
      );
      paintRange(input);
    });
  }

  function onVolume() {
    const { volume, muted } = $("audioPlayer");
    $("volumeInput").value = muted ? 0 : volume;
    paintRange($("volumeInput"));
    $("muteBtn").setAttribute("aria-pressed", String(muted));
    $("muteBtn").setAttribute("aria-label", muted ? t("Bật tiếng") : t("Tắt tiếng"));
  }

  /* ===== Menu ===== */

  let menuActions = [];
  let menuAnchor = null;

  function showMenu(items, x, y) {
    menuActions = items.map((item) => item.run);
    menu.innerHTML = items
      .map(
        (item, index) =>
          `<button type="button" ${item.checked === undefined ? 'role="menuitem"' : `role="menuitemradio" aria-checked="${item.checked}"`} tabindex="-1" data-index="${index}" class="${item.danger ? "is-danger" : ""}">${item.icon ? icon(item.icon) : ""}<span>${escapeHtml(item.label)}</span></button>`,
      )
      .join("");
    // Hộp thoại đang mở khóa mọi thứ bên ngoài, nên menu phải nằm trong nó.
    const host = sidePanel.matches(":modal") ? sidePanel : document.body;
    if (menu.parentElement !== host) host.append(menu);
    if (!menu.matches(":popover-open")) menu.showPopover();

    const { offsetWidth, offsetHeight } = menu;
    menu.style.left = `${Math.max(8, Math.min(x, innerWidth - offsetWidth - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(y, innerHeight - offsetHeight - 8))}px`;
    menu.firstElementChild.focus();
  }

  function openMenuAt(event, element, items) {
    menuAnchor = document.activeElement;
    const box = element.getBoundingClientRect();
    const pointed = event.type === "contextmenu" && event.clientX;
    showMenu(
      items,
      pointed ? event.clientX : box.right - 220,
      pointed ? event.clientY : box.bottom,
    );
  }

  // section là hàng chứa bài, để biết có thể xóa bài khỏi hàng đó không.
  function trackMenu(id, section) {
    const track = trackOf(id);
    const items = [
      {
        icon: "queue",
        label: t("Thêm vào hàng đợi"),
        run: () => {
          player.enqueue([id]);
          notify(t("Đã thêm vào hàng đợi."));
        },
      },
      {
        icon: "heart",
        label: isLiked(id) ? t("Bỏ thích") : t("Thích bài này"),
        run: () => toggleLike(id),
      },
    ];
    if (isEditor()) {
      items.push({
        icon: "plus",
        label: t("Thêm vào playlist…"),
        run: () => showMenu(playlistChoices(id), menu.offsetLeft, menu.offsetTop),
      });
    }

    const playlist = state.list?.playlist;
    if (isEditor() && playlist && playlistIds(playlist).includes(id)) {
      items.push(
        {
          icon: "up",
        label: t("Chuyển lên"),
          run: () => shiftInPlaylist(playlist._id, id, -1),
        },
        {
          icon: "down",
        label: t("Chuyển xuống"),
          run: () => shiftInPlaylist(playlist._id, id, 1),
        },
        {
          icon: "close",
        label: t("Bỏ khỏi playlist này"),
          run: () => removeFromPlaylist(playlist._id, id),
        },
      );
    }
    if (state.route.name !== "track" || state.route.value !== id) {
      items.push({
        icon: "note",
        label: t("Tới trang bài hát"),
        run: () => {
          location.hash = link("track", id);
        },
      });
    }
    track.artists.forEach((name) =>
      items.push({
        icon: "user",
        label: t("Tới nghệ sĩ {name}", { name }),
        run: () => {
          location.hash = link("artist", name);
        },
      }),
    );
    items.push({
      icon: "link",
      label: t("Sao chép liên kết"),
      run: () => copyLink(link("track", id)),
    });
    if (Object.hasOwn(HISTORY, section)) {
      items.push({
        icon: "trash",
        label: t(HISTORY[section].label),
        danger: true,
        run: () => forgetTrack(section, id),
      });
    }
    return items;
  }

  const playlistChoices = (trackId) => [
    { icon: "plus", label: t("Playlist mới"), run: () => openPlaylistForm(null, trackId) },
    ...state.playlists.map((item) => ({
      label: item.name,
      run: () => addToPlaylist(item._id, trackId),
    })),
  ];

  function playlistMenu(id) {
    const playlist = playlistOf(id);
    const items = [
      {
        icon: "queue",
        label: t("Thêm vào hàng đợi"),
        run: () => {
          player.enqueue(playlistIds(playlist));
          notify(t("Đã thêm playlist vào hàng đợi."));
        },
      },
    ];
    items.push({
      icon: "link",
        label: t("Sao chép liên kết"),
      run: () => copyLink(link("playlist", id)),
    });
    if (!isEditor()) return items;
    return [
      ...items,
      { icon: "edit", label: t("Sửa thông tin"), run: () => openPlaylistForm(id) },
      {
        icon: "pin",
        label: playlist.favorite ? t("Bỏ ghim") : t("Ghim lên đầu"),
        run: () => savePlaylist(id, { favorite: !playlist.favorite }),
      },
      { icon: "trash", label: t("Xóa playlist"), danger: true, run: () => deletePlaylist(id) },
    ];
  }

  function artistMenu(name) {
    return [
      {
        icon: "queue",
        label: t("Thêm tất cả vào hàng đợi"),
        run: () => {
          player.enqueue(state.list.context.ids);
          notify(t("Đã thêm các bài của {name} vào hàng đợi.", { name }));
        },
      },
      {
        icon: "user",
        label: isFollowed(name) ? t("Bỏ theo dõi") : t("Theo dõi"),
        run: () => toggleFollow(name),
      },
      { icon: "link", label: t("Sao chép liên kết"), run: () => copyLink(link("artist", name)) },
    ];
  }

  function viewMenu() {
    const sorts = Object.entries(SORTS).map(([key, label]) => ({
      label: t(label, { n: 1 }),
      checked: key === state.listSort,
      run: () => {
        state.listSort = key;
        $("listSort").textContent = t(label, { n: 1 });
        renderListRows();
      },
    }));
    const layouts = [
      [t("Xem dạng danh sách"), false],
      [t("Xem dạng gọn"), true],
    ].map(([label, compact]) => ({
      label,
      checked: compact === state.compact,
      run: () => {
        state.compact = compact;
        store(COMPACT_KEY, compact ? [1] : []);
        renderListRows();
      },
    }));
    return [...sorts, ...layouts];
  }

  menu.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const run = menuActions[button.dataset.index];
    const before = menuActions;
    run();
    // Mục mở menu con đã thay nội dung menu, nên không đóng.
    if (menuActions === before) menu.hidePopover();
  });

  menu.addEventListener("keydown", (event) => {
    const items = [...menu.children];
    const index = items.indexOf(document.activeElement);
    const target = {
      ArrowDown: items[(index + 1) % items.length],
      ArrowUp: items[(index - 1 + items.length) % items.length],
      Home: items[0],
      End: items.at(-1),
    }[event.key];
    if (event.key === "Tab") menu.hidePopover();
    if (!target) return;
    event.preventDefault();
    target.focus();
  });

  menu.addEventListener("toggle", (event) => {
    if (event.newState !== "closed") return;
    if (document.activeElement === document.body && menuAnchor?.isConnected) {
      menuAnchor.focus({ preventScroll: true });
    }
  });

  /* ===== Tạo và sửa playlist ===== */

  // Playlist chỉ được tạo khi bấm Lưu, nên bấm Hủy không để lại playlist rỗng.
  function openPlaylistForm(id = null, trackId = null) {
    const playlist = id ? playlistOf(id) : null;
    state.editingId = id;
    state.pendingTrackId = trackId;
    state.editingCover = playlist?.coverImage || "";
    $("playlistForm").reset();
    i18n.text($("playlistModalTitle"), id ? "Sửa playlist" : "Tạo playlist");
    $("playlistName").value = playlist?.name || "";
    $("playlistDescription").value = playlist?.description || "";
    $("playlistError").textContent = "";
    renderCoverPreview();
    if (sidePanel.matches(":modal")) sidePanel.close();
    $("playlistModal").showModal();
    $("playlistName").focus();
  }

  function renderCoverPreview() {
    $("playlistCoverPreview").innerHTML = state.editingCover
      ? `<img src="${escapeHtml(state.editingCover)}" alt="" />`
      : icon("lib");
  }

  // Thu nhỏ ảnh bìa trước khi lưu: ảnh gốc từ điện thoại vượt giới hạn 8 MB của server.
  async function readCover(file) {
    const bitmap = await createImageBitmap(file);
    const side = Math.min(bitmap.width, bitmap.height);
    const size = Math.min(side, PLAYLIST_COVER_SIZE);
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    canvas
      .getContext("2d")
      .drawImage(
        bitmap,
        (bitmap.width - side) / 2,
        (bitmap.height - side) / 2,
        side,
        side,
        0,
        0,
        size,
        size,
      );
    bitmap.close();
    return canvas.toDataURL("image/jpeg", 0.85);
  }

  $("playlistImage").addEventListener("change", async (event) => {
    const [file] = event.target.files;
    if (!file) return;
    try {
      state.editingCover = await readCover(file);
      renderCoverPreview();
    } catch {
      $("playlistError").textContent =
        t("Không đọc được ảnh này. Hãy chọn ảnh JPG hoặc PNG.");
    }
  });

  $("playlistForm").addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = $("playlistSave");
    const body = {
      name: $("playlistName").value.trim(),
      description: $("playlistDescription").value.trim(),
      coverImage: state.editingCover,
    };
    if (!body.name) {
      $("playlistError").textContent = t("Hãy đặt tên cho playlist.");
      return;
    }

    button.disabled = true;
    i18n.text(button, "Đang lưu…");
    try {
      if (state.editingId) {
        await api(`/api/playlists/${state.editingId}`, "PATCH", body);
      } else {
        const track = trackOf(state.pendingTrackId);
        const { playlist } = await api("/api/playlists", "POST", {
          ...body,
          songs: track ? [toSong(track)] : [],
        });
        location.hash = link("playlist", playlist._id);
      }
      $("playlistModal").close();
      notify(t("Đã lưu playlist."));
      await loadPlaylists();
    } catch (error) {
      $("playlistError").textContent = error.message;
    } finally {
      button.disabled = false;
      i18n.text(button, "Lưu");
    }
  });

  /* ===== Điều hướng ===== */

  const scrollPositions = new Map();
  let shownHash = null;

  function readRoute() {
    const [name = "", ...rest] = location.hash.replace(/^#\/?/, "").split("/");
    let value = rest.join("/");
    try {
      value = decodeURIComponent(value);
    } catch {
      // Địa chỉ gõ tay bị sai mã hóa thì dùng nguyên văn.
    }
    return { name: name || "home", value };
  }

  function onRoute() {
    if (shownHash !== null) scrollPositions.set(shownHash, main.scrollTop);
    shownHash = location.hash;
    state.route = readRoute();
    state.listFilter = "";
    state.listSort = "custom";
    state.artistExpanded = false;

    const { name, value } = state.route;
    document.body.dataset.view = name;
    if (document.activeElement !== $("searchInput")) {
      $("searchInput").value = name === "search" ? value : "";
    }
    all("[data-tab-view]").forEach((item) => {
      if (item.dataset.tabView === name) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });

    if (sidePanel.matches(":modal")) sidePanel.close();
    render();
    main.scrollTop = scrollPositions.get(location.hash) || 0;
    if (document.activeElement === document.body) {
      main.focus({ preventScroll: true });
    }
  }

  function render() {
    renderLibrary();
    renderView();
  }

  function search(text) {
    const hash = link("search", text);
    if (state.route.name === "search") {
      history.replaceState(null, "", hash);
      onRoute();
    } else location.hash = hash;
  }

  /* ===== Sự kiện ===== */

  const trackIdOf = (element) => element.closest("[data-track]").dataset.track;

  function playRow(element) {
    const id = trackIdOf(element);
    if (id === player.currentId) {
      player.toggle();
      return;
    }
    const { context } = state.list;
    const filtered = $("listRows") ? idsOf(sortedTracks()) : context.ids;
    player.playContext({ ...context, ids: filtered }, id);
  }

  const actions = {
    toggle: () => player.toggle(),
    next: () => player.next(),
    prev: () => player.previous(),
    shuffle: () => player.toggleShuffle(),
    repeat: () => player.cycleRepeat(),
    retry: loadPlaylists,
    "play-row": playRow,
    "play-list": () => {
      const { context } = state.list;
      if (context.route === player.context.route) player.toggle();
      else player.playContext(context);
    },
    "play-card": (button) => {
      const { kind, value } = button.closest("[data-kind]").dataset;
      const context = contextFor(kind, value);
      if (context.ids.length) player.playContext(context);
      else notify(t("Danh sách này chưa có bài nào."));
    },
    "play-shelf": (button) => {
      const id = trackIdOf(button);
      if (id === player.currentId) {
        player.toggle();
        return;
      }
      const { shelf: name } = button.closest("[data-shelf]").dataset;
      player.playContext(contextFor(name), id);
    },
    "scroll-shelf": (button) => {
      const cards = button.parentElement.querySelector(".cards");
      cards.scrollBy({
        left: Number(button.dataset.value) * cards.clientWidth * 0.8,
        behavior: calm.matches ? "auto" : "smooth",
      });
    },
    // Máy tính: bấm tên bài mở trang bài hát. Điện thoại: chạm để phát.
    "open-track": (title) => {
      if (phone.matches) playRow(title);
      else location.hash = link("track", trackIdOf(title));
    },
    "new-playlist": (button) => {
      if (isEditor()) openPlaylistForm();
      else openCoach(button);
    },
    "coach-login": () => {
      $("coach").hidePopover();
      openLogin();
    },
    "coach-close": () => $("coach").hidePopover(),
    "narrow-library": () => {
      const narrow = document.body.classList.toggle("is-narrow");
      store(NARROW_KEY, narrow ? [1] : []);
      paintNarrow();
    },
    "play-artist": (button) => {
      const id = trackIdOf(button);
      player.playContext(contextFor("artist", trackOf(id).artists[0]), id);
    },
    "play-queued": (button) => player.playQueued(Number(button.dataset.position)),
    "play-upcoming": (button) =>
      player.playUpcoming(Number(button.dataset.position)),
    dequeue: (button) => player.dequeue(Number(button.dataset.position)),
    "clear-queue": () => player.clearQueue(),
    like: (button) => toggleLike(trackIdOf(button)),
    "like-current": () => toggleLike(player.currentId),
    "track-menu": (button, event) =>
      openMenuAt(event, button, trackMenu(trackIdOf(button), shelfOf(button))),
    "playlist-menu": (button, event) =>
      openMenuAt(event, button, playlistMenu(button.dataset.value)),
    "artist-menu": (button, event) =>
      openMenuAt(event, button, artistMenu(button.dataset.value)),
    "view-menu": (button, event) => openMenuAt(event, button, viewMenu()),
    follow: (button) => toggleFollow(button.dataset.value),
    "see-more": () => {
      state.artistExpanded = !state.artistExpanded;
      renderView();
      view.querySelector(".see-more").focus({ preventScroll: true });
    },
    "search-kind": (button) => {
      state.searchKind = button.dataset.value;
      renderView();
      view.querySelector('.chip[aria-pressed="true"]').focus();
    },
    "open-now": () => openPanel("now"),
    "panel-now": () => togglePanel("now"),
    "panel-queue": () => togglePanel("queue"),
    "close-panel": closePanel,
    mute: () => {
      $("audioPlayer").muted = !$("audioPlayer").muted;
    },
  };

  document.addEventListener("click", (event) => {
    const button = event.target.closest("[data-action]");
    if (button) {
      actions[button.dataset.action](button, event);
      return;
    }
    if (event.target.closest("a, button, input, select")) {
      // Bấm liên kết trong bảng toàn màn hình tới đúng trang đang mở thì chỉ đóng bảng.
      const anchor = event.target.closest("a");
      if (anchor && sidePanel.matches(":modal") && sidePanel.contains(anchor)) {
        sidePanel.close();
      }
      return;
    }
    // Điện thoại: chạm vào cả hàng để phát.
    const row = event.target.closest(".row");
    if (row && phone.matches) playRow(row);
    const now = event.target.closest(".now");
    if (now && phone.matches) openPanel("now");
  });

  document.addEventListener("dblclick", (event) => {
    const row = event.target.closest(".row");
    if (!row || phone.matches || event.target.closest("[data-action], a")) return;
    playRow(row);
  });

  document.addEventListener("contextmenu", (event) => {
    const row = event.target.closest(".row, .mini, .card[data-track]");
    const item = event.target.closest(
      '[data-kind="playlist"][data-value]:is(.lib-item, .card, .chip)',
    );
    if (!row && !item) return;
    event.preventDefault();
    if (row) openMenuAt(event, row, trackMenu(row.dataset.track, shelfOf(row)));
    else openMenuAt(event, item, playlistMenu(item.dataset.value));
  });

  /* Kéo thả: vào playlist trong thư viện, hoặc đổi thứ tự trong playlist đang mở. */
  function dropTarget(event) {
    if (!state.dragId) return null;
    const item = event.target.closest('.lib-item[data-kind="playlist"]');
    if (item) return item;
    const canReorder =
      state.list?.playlist && state.listSort === "custom" && !state.listFilter;
    return canReorder ? event.target.closest("#listRows .row") : null;
  }

  const clearDrop = () =>
    all(".is-drop").forEach((element) => element.classList.remove("is-drop"));

  document.addEventListener("dragstart", (event) => {
    const row = event.target.closest?.(".row");
    if (!row || !isEditor()) return;
    state.dragId = row.dataset.track;
    event.dataTransfer.effectAllowed = "copyMove";
    event.dataTransfer.setData("text/plain", trackOf(state.dragId).title);
  });
  document.addEventListener("dragover", (event) => {
    const target = dropTarget(event);
    clearDrop();
    if (!target) return;
    event.preventDefault();
    target.classList.add("is-drop");
  });
  document.addEventListener("drop", (event) => {
    const target = dropTarget(event);
    if (!target) return;
    event.preventDefault();
    const id = state.dragId;
    if (target.matches(".lib-item")) addToPlaylist(target.dataset.value, id);
    else moveInPlaylist(state.list.playlist._id, id, target.dataset.track);
  });
  document.addEventListener("dragend", () => {
    state.dragId = null;
    clearDrop();
  });

  document.addEventListener("keydown", (event) => {
    if (document.querySelector("dialog.modal[open]")) return;
    const typing = event.target.matches("input:not([type=range]), textarea, select");
    const key = event.key.toLowerCase();
    let run = null;

    if (event.ctrlKey && key === "k") run = () => $("searchInput").focus();
    else if (typing) return;
    else if (event.key === " " && !event.target.closest("button, a, input")) {
      run = actions.toggle;
    } else if (event.ctrlKey && key === "arrowright") run = actions.next;
    else if (event.ctrlKey && key === "arrowleft") run = actions.prev;
    else if (event.altKey && event.code === "KeyS") run = actions.shuffle;
    else if (event.altKey && event.code === "KeyR") run = actions.repeat;

    if (!run) return;
    event.preventDefault();
    run();
  });

  $("searchInput").addEventListener("input", (event) => search(event.target.value));
  $("searchForm").addEventListener("submit", (event) => {
    event.preventDefault();
    main.focus();
  });
  $("librarySearch").addEventListener("input", renderLibrary);
  // Sự kiện cuộn không nổi lên, nên nghe ở pha bắt.
  view.addEventListener(
    "scroll",
    (event) => {
      if (event.target.matches(".shelf .cards")) markShelfEnds(event.target);
    },
    { capture: true, passive: true },
  );
  window.addEventListener("resize", () =>
    all(".shelf .cards", view).forEach(markShelfEnds),
  );

  // Chú thích nhỏ khi rê chuột vào nút chỉ có biểu tượng.
  const tip = $("tip");
  document.addEventListener("mouseover", (event) => {
    const button = event.target.closest?.(".round[aria-label], #libraryToggle");
    if (!button || !canHover.matches || button.matches(".card-play")) {
      if (tip.matches(":popover-open")) tip.hidePopover();
      return;
    }
    tip.textContent = button.getAttribute("aria-label");
    if (!tip.matches(":popover-open")) tip.showPopover();
    const box = button.getBoundingClientRect();
    const left = box.left + (box.width - tip.offsetWidth) / 2;
    const below = box.bottom + 8 + tip.offsetHeight < innerHeight;
    tip.style.left = `${Math.max(8, Math.min(left, innerWidth - tip.offsetWidth - 8))}px`;
    tip.style.top = `${below ? box.bottom + 8 : box.top - tip.offsetHeight - 8}px`;
  });
  document.addEventListener("mousedown", () => {
    if (tip.matches(":popover-open")) tip.hidePopover();
  });
  all("[data-filter]").forEach((button) =>
    button.addEventListener("click", () => {
      // Bấm lại bộ lọc đang chọn thì bỏ lọc, giống Spotify.
      const { filter } = button.dataset;
      state.libraryFilter = state.libraryFilter === filter ? "" : filter;
      all("[data-filter]").forEach((item) =>
        item.setAttribute(
          "aria-pressed",
          String(item.dataset.filter === state.libraryFilter),
        ),
      );
      renderLibrary();
    }),
  );
  all("[data-tab]").forEach((button) =>
    button.addEventListener("click", () => openPanel(button.dataset.tab)),
  );
  view.addEventListener("input", (event) => {
    if (event.target.id !== "listFilter") return;
    state.listFilter = event.target.value;
    renderListRows();
  });
  all("[data-progress]").forEach((input) =>
    input.addEventListener("input", () => player.seek(input.value / 100)),
  );
  $("volumeInput").addEventListener("input", (event) => {
    $("audioPlayer").muted = false;
    $("audioPlayer").volume = Number(event.target.value);
  });
  $("audioPlayer").addEventListener("volumechange", onVolume);
  $("speedSelect").addEventListener("change", (event) =>
    player.setRate(Number(event.target.value)),
  );

  $("loginBtn").addEventListener("click", () => openLogin());
  $("logoutBtn").addEventListener("click", () => setUser(null));
  $("loginForm").addEventListener("submit", submitLogin);
  $("showPassword").addEventListener("change", (event) => {
    $("loginPassword").type = event.target.checked ? "text" : "password";
  });
  all("dialog.modal").forEach((dialog) =>
    dialog.addEventListener("click", (event) => {
      if (event.target === dialog || event.target.closest("[data-close]")) {
        dialog.close();
      }
    }),
  );

  // Ảnh bìa bài hát nằm ở trang ngoài, hỏng thì thay bằng bìa mặc định.
  document.addEventListener(
    "error",
    (event) => {
      const image = event.target;
      if (image.tagName !== "IMG" || image.src.endsWith("/cover.svg")) return;
      image.src = DEFAULT_COVER;
    },
    true,
  );

  phone.addEventListener("change", () => {
    sidePanel.close();
    if (!phone.matches && wantsPanel()) openPanel("now");
    paintPlaying();
  });
  sidePanel.addEventListener("close", paintPlaying);

  // Lần đầu bảng thu vào mép phải như Spotify, sau đó theo lựa chọn của người dùng.
  function wantsPanel() {
    try {
      const saved = JSON.parse(localStorage.getItem(PANEL_KEY));
      return saved ?? false;
    } catch {
      return false;
    }
  }

  player.addEventListener("change", onPlayerChange);
  player.addEventListener("time", onTime);
  player.addEventListener("fail", () =>
    notify(t("Không phát được bài này. Hãy thử bài khác.")),
  );
  window.addEventListener("hashchange", onRoute);

  // Đổi ngôn ngữ ngay tại chỗ: giữ nhạc đang phát và vị trí đang xem.
  document.addEventListener("i18n:change", () => {
    renderInPlace(render);
    paintNarrow();
    onVolume();
    onTime();
    onPlayerChange();
  });

  async function init() {
    state.user = readUser();
    renderUser();
    document.body.classList.toggle("is-narrow", readList(NARROW_KEY).length > 0);
    paintNarrow();
    try {
      await loadTracks();
    } catch (error) {
      console.error("Load tracks error:", error);
      view.innerHTML = `<div class="page"><p role="alert"></p></div>`;
      i18n.text(
        view.querySelector("p"),
        "Không tải được danh sách nhạc. Hãy tải lại trang.",
      );
      return;
    }
    onVolume();
    onRoute();
    if (!phone.matches && wantsPanel()) openPanel("now");
    // Nhạc nằm ngay trên trang, không cần chờ máy chủ playlist.
    await loadPlaylists();
  }

  void init();
})();
