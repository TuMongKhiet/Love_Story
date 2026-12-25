/* Giao diện Luvify. Phần phát nhạc nằm trong spotify-player.js. */
(() => {
  const BASE_URL = "https://love-story-mrnz.onrender.com";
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

  const $ = (id) => document.getElementById(id);
  const all = (selector, root = document) => [...root.querySelectorAll(selector)];

  const player = new LuvifyPlayer($("audioPlayer"));
  const phone = window.matchMedia("(max-width: 800px)");
  const main = $("main");
  const view = $("view");
  const menu = $("menu");
  const sidePanel = $("sidePanel");

  const state = {
    tracks: [],
    artists: new Map(),
    playlists: [],
    playlistStatus: "loading",
    user: null,
    liked: readList(LIKED_KEY),
    recent: readList(RECENT_KEY),
    libraryFilter: "playlists",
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

  function formatTotal(tracks) {
    const minutes = Math.round(
      tracks.reduce((sum, track) => sum + track.seconds, 0) / 60,
    );
    const hours = Math.floor(minutes / 60);
    const length = hours ? `${hours} giờ ${minutes % 60} phút` : `${minutes} phút`;
    return tracks.length ? `${tracks.length} bài hát, ${length}` : "Chưa có bài nào";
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
    button.textContent = "Đang đăng nhập…";

    try {
      const response = await fetch(`${BASE_URL}/api/auth/login`, {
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
          response.status === 401 ? " Lưu ý chữ hoa và chữ thường." : "";
        throw new Error((data.message || "Đăng nhập thất bại.") + hint);
      }
      setUser(data.user, data.token);
      $("loginModal").close();
      notify("Đã đăng nhập.");
    } catch (error) {
      $("loginError").textContent =
        error instanceof TypeError
          ? "Không kết nối được với máy chủ. Hãy kiểm tra mạng rồi thử lại."
          : error.message;
    } finally {
      button.disabled = false;
      button.textContent = "Đăng nhập";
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
      response = await fetch(`${BASE_URL}${path}`, {
        method,
        headers,
        body: body && JSON.stringify(body),
      });
    } catch {
      throw new Error("Không kết nối được với máy chủ.");
    }
    const data = await response.json().catch(() => null);

    if (response.status === 401 && token) {
      setUser(null);
      openLogin("Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.");
    }
    if (!response.ok) throw new Error(data?.message || "Yêu cầu thất bại.");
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
      notify(`Bài này đã có trong "${playlist.name}".`);
      return;
    }
    const songs = [...playlist.songs, toSong(trackOf(trackId))];
    if (await savePlaylist(id, { songs })) {
      notify(`Đã thêm vào "${playlist.name}".`);
    }
  }

  async function removeFromPlaylist(id, trackId) {
    const { name, songs } = playlistOf(id);
    const left = songs.filter((song) => song.id !== trackId);
    if (await savePlaylist(id, { songs: left })) notify(`Đã bỏ khỏi "${name}".`);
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
    if (!window.confirm(`Xóa playlist "${name}"? Không thể hoàn tác.`)) return;
    try {
      await api(`/api/playlists/${id}`, "DELETE");
    } catch (error) {
      notify(error.message);
      return;
    }
    state.playlists = state.playlists.filter((item) => item._id !== id);
    notify(`Đã xóa "${name}".`);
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
    notify(liked ? "Đã bỏ khỏi Bài hát đã thích." : "Đã thêm vào Bài hát đã thích.");

    if (state.route.name === "liked") renderView();
    renderLibrary();
    paintPlaying();
  }

  function rememberRecent(id) {
    if (state.recent[0] === id) return;
    state.recent = [id, ...state.recent.filter((item) => item !== id)].slice(
      0,
      RECENT_LIMIT,
    );
    store(RECENT_KEY, state.recent);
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
    if (name === "artist") {
      return make(value, link("artist", value), state.artists.get(value) || []);
    }
    const playlist = playlistOf(value);
    if (!playlist) return null;
    return make(playlist.name, link("playlist", value), playlistTracks(playlist));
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
      const cover = state.artists.get(value)?.[0]?.cover || DEFAULT_COVER;
      return `<span class="cover cover-artist"><img src="${escapeHtml(cover)}" alt="" loading="lazy" /></span>`;
    }
    return playlistCover(playlistOf(value));
  }

  // Chưa có ảnh bìa riêng thì ghép bìa của bốn bài đầu, giống Spotify.
  function playlistCover(playlist) {
    if (playlist.coverImage) {
      return `<span class="cover"><img src="${escapeHtml(playlist.coverImage)}" alt="" /></span>`;
    }
    const covers = playlistTracks(playlist).map((track) => track.cover);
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
    `<button type="button" class="round like" data-action="like" aria-label="Thích ${escapeHtml(track.title)}" aria-pressed="${isLiked(track.id)}">${icon("heart")}</button>`;

  function rowHtml(track, index) {
    const title = escapeHtml(track.title);
    return `
      <li class="row" data-track="${escapeHtml(track.id)}" draggable="${isEditor()}">
        <button type="button" class="row-play" data-action="play-row" aria-label="Phát ${title}">
          <span class="row-number">${index + 1}</span>
          <span class="bars" aria-hidden="true"><i></i><i></i><i></i></span>
          ${icon("play", "i-play")}${icon("pause", "i-pause")}
        </button>
        <img src="${escapeHtml(track.cover)}" width="44" height="44" alt="" loading="lazy" />
        <div class="row-text">
          <strong data-action="play-row">${title}</strong>
          <span>${artistLinks(track)}</span>
        </div>
        ${likeButton(track)}
        <span class="row-time">${escapeHtml(track.duration)}</span>
        <button type="button" class="round more" data-action="track-menu" aria-haspopup="menu" aria-label="Tùy chọn cho ${title}">${icon("more")}</button>
      </li>`;
  }

  const rowsHtml = (tracks) =>
    `<ol class="rows">${tracks.map(rowHtml).join("")}</ol>`;

  function cardHtml(kind, value, title, subtitle) {
    return `
      <div class="card" data-kind="${kind}" data-value="${escapeHtml(value)}">
        <a href="${escapeHtml(link(kind, value))}">
          ${coverHtml(kind, value)}
          <strong>${escapeHtml(title)}</strong>
          <span>${escapeHtml(subtitle)}</span>
        </a>
        <button type="button" class="round round-main card-play" data-action="play-card" aria-label="Phát ${escapeHtml(title)}">${icon("play")}</button>
      </div>`;
  }

  const artistCard = (name) => cardHtml("artist", name, name, "Nghệ sĩ");
  const playlistCard = (playlist) =>
    cardHtml(
      "playlist",
      playlist._id,
      playlist.name,
      `${playlist.songs.length} bài hát`,
    );

  const trackCard = (track) => `
    <div class="card" data-track="${escapeHtml(track.id)}">
      <button type="button" class="card-track" data-action="play-shelf">
        <span class="cover"><img src="${escapeHtml(track.cover)}" alt="" loading="lazy" /></span>
        <strong>${escapeHtml(track.title)}</strong>
        <span>${escapeHtml(track.artist)}</span>
      </button>
    </div>`;

  const shelf = (title, cards, name = "") =>
    cards.length
      ? `<section class="shelf" ${name ? `data-shelf="${name}"` : ""}>
          <h2>${title}</h2>
          <div class="cards">${cards.join("")}</div>
        </section>`
      : "";

  /* ===== Các trang ===== */

  function greeting() {
    const hour = new Date().getHours();
    if (hour < 11) return "Chào buổi sáng";
    if (hour < 14) return "Chào buổi trưa";
    if (hour < 18) return "Chào buổi chiều";
    return "Chào buổi tối";
  }

  // Mỗi ngày một bộ gợi ý, tải lại trang trong ngày vẫn giữ nguyên.
  function dailyPicks() {
    const day = new Date().toDateString();
    const score = (text) =>
      [...(day + text)].reduce(
        (hash, char) => (Math.imul(hash, 31) + char.codePointAt(0)) >>> 0,
        7,
      );
    return [...state.tracks]
      .sort((a, b) => score(a.id) - score(b.id))
      .slice(0, CARD_LIMIT);
  }

  const topArtists = () =>
    [...state.artists]
      .sort((a, b) => b[1].length - a[1].length)
      .map(([name]) => name);

  function homeHtml() {
    const tile = (kind, value, title) => `
      <div class="tile" data-kind="${kind}" data-value="${escapeHtml(value)}">
        <a href="${escapeHtml(link(kind, value))}">${coverHtml(kind, value)}<strong>${escapeHtml(title)}</strong></a>
        <button type="button" class="round round-main card-play" data-action="play-card" aria-label="Phát ${escapeHtml(title)}">${icon("play")}</button>
      </div>`;

    return `
      <div class="page page-home">
        <h1>${greeting()}</h1>
        <div class="tiles">
          ${tile("liked", "", "Bài hát đã thích")}
          ${tile("all", "", "Tất cả bài hát")}
          ${state.playlists
            .slice(0, 6)
            .map((item) => tile("playlist", item._id, item.name))
            .join("")}
        </div>
        ${shelf("Nghe gần đây", tracksOf(state.recent).slice(0, CARD_LIMIT).map(trackCard), "recent")}
        ${shelf("Gợi ý hôm nay", dailyPicks().map(trackCard), "daily")}
        ${shelf("Nghệ sĩ nhiều bài nhất", topArtists().slice(0, CARD_LIMIT).map(artistCard))}
      </div>`;
  }

  function searchHtml(text) {
    const words = searchable(text).split(/\s+/).filter(Boolean);
    if (!words.length) {
      return `<div class="page"><h1>Tìm kiếm</h1>${shelf("Duyệt theo nghệ sĩ", topArtists().map(artistCard))}</div>`;
    }

    const matches = (key) => words.every((word) => key.includes(word));
    const tracks = state.tracks.filter((track) => matches(track.key));
    const artists = topArtists().filter((name) => matches(searchable(name)));
    const playlists = state.playlists.filter((item) => matches(searchable(item.name)));

    state.list = {
      context: { name: `Tìm "${text}"`, route: location.hash, ids: idsOf(tracks) },
      tracks,
    };
    if (!tracks.length && !artists.length && !playlists.length) {
      return `<div class="page"><h1>Không tìm thấy "${escapeHtml(text)}"</h1><p class="muted">Thử gõ ít chữ hơn, hoặc gõ không dấu.</p></div>`;
    }
    return `
      <div class="page">
        <h1 class="visually-hidden">Kết quả cho "${escapeHtml(text)}"</h1>
        ${tracks.length ? `<h2>Bài hát</h2>${rowsHtml(tracks)}` : ""}
        ${shelf("Nghệ sĩ", artists.slice(0, CARD_LIMIT).map(artistCard))}
        ${shelf("Playlist", playlists.map(playlistCard))}
      </div>`;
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
    if (!context) {
      const text = {
        loading: "Đang tải playlist…",
        error: "Chưa tải được playlist. Hãy thử lại sau ít phút.",
        ready: "Không tìm thấy playlist này.",
      }[state.playlistStatus];
      return `<div class="page"><p class="muted" role="status">${text}</p></div>`;
    }

    const playlist = kind === "playlist" ? playlistOf(value) : null;
    const tracks = tracksOf(context.ids);
    state.list = { context, tracks, playlist };

    const label = { artist: "Nghệ sĩ", playlist: "Playlist" }[kind] || "Bộ sưu tập";
    const empty = {
      liked: "Bấm trái tim cạnh một bài hát để lưu vào đây.",
      playlist: isEditor()
        ? "Mở menu ba chấm cạnh một bài hát rồi chọn Thêm vào playlist."
        : "Playlist này chưa có bài nào.",
    }[kind];

    return `
      <div class="page page-list" data-kind="${kind}">
        <header class="hero">
          ${coverHtml(kind, value)}
          <div>
            <p>${label}</p>
            <h1>${escapeHtml(context.name)}</h1>
            ${playlist?.description ? `<p class="muted">${escapeHtml(playlist.description)}</p>` : ""}
            <p class="muted">${formatTotal(tracks)}</p>
          </div>
        </header>
        <div class="list-tools">
          <button type="button" class="round round-main round-big" data-action="play-list" aria-label="Phát ${escapeHtml(context.name)}" ${tracks.length ? "" : "disabled"}>
            ${icon("play", "i-play")}${icon("pause", "i-pause")}
          </button>
          <button type="button" class="round toggle" data-action="shuffle" aria-label="Trộn bài" aria-pressed="${player.shuffle}">${icon("shuffle")}</button>
          ${playlist ? `<button type="button" class="round editor-only" data-action="playlist-menu" data-value="${escapeHtml(value)}" aria-haspopup="menu" aria-label="Tùy chọn playlist">${icon("more")}</button>` : ""}
          <input type="search" id="listFilter" aria-label="Tìm trong danh sách" placeholder="Tìm trong danh sách…" value="${escapeHtml(state.listFilter)}" autocomplete="off" />
          <select id="listSort" aria-label="Sắp xếp">
            ${[
              ["custom", "Thứ tự mặc định"],
              ["title", "Tên bài"],
              ["artist", "Nghệ sĩ"],
              ["duration", "Thời lượng"],
            ]
              .map(
                ([key, text]) =>
                  `<option value="${key}" ${key === state.listSort ? "selected" : ""}>${text}</option>`,
              )
              .join("")}
          </select>
        </div>
        <div id="listRows">${tracks.length ? rowsHtml(sortedTracks()) : `<p class="empty">${empty || ""}</p>`}</div>
      </div>`;
  }

  function renderListRows() {
    const tracks = sortedTracks();
    $("listRows").innerHTML = tracks.length
      ? rowsHtml(tracks)
      : `<p class="empty">Không có bài nào khớp.</p>`;
    paintPlaying();
  }

  function renderView() {
    const { name, value } = state.route;
    state.list = null;
    if (!state.tracks.length) return;

    if (name === "search") view.innerHTML = searchHtml(value);
    else if (["all", "liked", "artist", "playlist"].includes(name)) {
      view.innerHTML = listHtml(name, value);
    } else view.innerHTML = homeHtml();
    paintPlaying();
  }

  /* ===== Thư viện ===== */

  function libraryItem(kind, value, title, subtitle, pinned = false) {
    const active = state.route.name === kind && state.route.value === value;
    return `
      <a class="lib-item" href="${escapeHtml(link(kind, value))}" data-kind="${kind}" data-value="${escapeHtml(value)}" ${active ? 'aria-current="page"' : ""}>
        ${coverHtml(kind, value)}
        <span><strong>${escapeHtml(title)}</strong><small>${pinned ? "Đã ghim, " : ""}${escapeHtml(subtitle)}</small></span>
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
        .sort((a, b) => a.localeCompare(b, "vi"))
        .map((name) => libraryItem("artist", name, name, "Nghệ sĩ"))
        .join("");
      list.scrollTop = scroll;
      return;
    }

    const items = [
      ["liked", "", "Bài hát đã thích", `${tracksOf(state.liked).length} bài hát`],
      ["all", "", "Tất cả bài hát", `${state.tracks.length} bài hát`],
      ...state.playlists.map((item) => [
        "playlist",
        item._id,
        item.name,
        `${item.songs.length} bài hát`,
        item.favorite,
      ]),
    ].filter(([, , title]) => matches(title));

    const status = {
      loading: `<p class="muted" role="status">Đang tải playlist… Bạn vẫn nghe được mọi bài hát.</p>`,
      error: `<p class="muted" role="status">Chưa tải được playlist.</p><button type="button" class="btn" data-action="retry">Thử lại</button>`,
    }[state.playlistStatus];
    list.innerHTML =
      items.map((item) => libraryItem(...item)).join("") + (status || "");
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
        ${removable ? `<button type="button" class="round" data-action="dequeue" data-position="${position}" aria-label="Bỏ ${escapeHtml(track.title)} khỏi hàng đợi">${icon("close")}</button>` : ""}
      </li>`;
  }

  function renderPanel() {
    const track = player.current;
    if (!sidePanel.open || !track) return;

    all("[data-tab]").forEach((button) =>
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.tab === state.panelTab),
      ),
    );

    const body = $("sideBody");
    if (state.panelTab === "queue") {
      const queue = tracksOf(player.userQueue);
      const upcoming = tracksOf(player.upcoming).slice(0, 50);
      body.innerHTML = `
        <h3>Đang phát</h3>
        <ol class="minis">${miniRow(track, "toggle", 0)}</ol>
        ${
          queue.length
            ? `<div class="queue-head"><h3>Tiếp theo trong hàng đợi</h3><button type="button" class="btn" data-action="clear-queue">Xóa hết</button></div>
               <ol class="minis">${queue.map((item, i) => miniRow(item, "play-queued", i, true)).join("")}</ol>`
            : ""
        }
        <h3>Tiếp theo từ: ${escapeHtml(player.context.name)}</h3>
        ${
          upcoming.length
            ? `<ol class="minis">${upcoming.map((item, i) => miniRow(item, "play-upcoming", i)).join("")}</ol>`
            : `<p class="muted">Đây là bài cuối của danh sách.</p>`
        }`;
      return;
    }

    const next = trackOf(player.userQueue[0] || player.upcoming[0]);
    const more = track.artists
      .flatMap((name) => state.artists.get(name))
      .filter((item, i, items) => item !== track && items.indexOf(item) === i)
      .slice(0, 5);
    body.innerHTML = `
      <a class="from" href="${escapeHtml(player.context.route)}">${escapeHtml(player.context.name)}</a>
      <img class="big-cover" src="${escapeHtml(track.cover)}" alt="" />
      <div class="now-title" data-track="${escapeHtml(track.id)}">
        <div><strong>${escapeHtml(track.title)}</strong><span>${artistLinks(track)}</span></div>
        ${likeButton(track)}
        <button type="button" class="round" data-action="track-menu" aria-haspopup="menu" aria-label="Tùy chọn cho ${escapeHtml(track.title)}">${icon("more")}</button>
      </div>
      <div class="now-more">
        ${next ? `<h3>Tiếp theo</h3><ol class="minis">${miniRow(next, "next", 0)}</ol>` : ""}
        ${more.length ? `<h3>Cùng nghệ sĩ</h3><ol class="minis">${more.map((item) => miniRow(item, "play-artist", 0)).join("")}</ol>` : ""}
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

    all("[data-track]").forEach((element) => {
      const { track } = element.dataset;
      element.classList.toggle("is-current", track === current?.id);
      const like = element.querySelector(".like");
      like?.setAttribute("aria-pressed", String(isLiked(track)));
    });
    all('[data-action="toggle"].round').forEach((button) =>
      button.setAttribute("aria-label", playing ? "Tạm dừng" : "Phát nhạc"),
    );
    all('[data-action="shuffle"]').forEach((button) =>
      button.setAttribute("aria-pressed", String(player.shuffle)),
    );
    all('[data-action="repeat"]').forEach((button) => {
      const label = { off: "tắt", all: "cả danh sách", one: "một bài" }[player.repeat];
      button.setAttribute("aria-label", `Lặp lại: ${label}`);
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
        .querySelector(`[data-action="panel-${tab}"]`)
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
    if (current && current.id !== shownId) {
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
        : "Luvify, nhạc của Nhật & Bình";
    renderPanel();
    paintPlaying();
  }

  function onTime() {
    const { time, duration } = player;
    all('[data-time="now"]').forEach((el) => (el.textContent = formatTime(time)));
    all('[data-time="total"]').forEach(
      (el) => (el.textContent = formatTime(duration)),
    );
    all("[data-progress]").forEach((input) => {
      input.value = duration ? (time / duration) * 100 : 0;
      input.setAttribute(
        "aria-valuetext",
        `${formatTime(time)} trên ${formatTime(duration)}`,
      );
      paintRange(input);
    });
  }

  function onVolume() {
    const { volume, muted } = $("audioPlayer");
    $("volumeInput").value = muted ? 0 : volume;
    paintRange($("volumeInput"));
    $("muteBtn").setAttribute("aria-pressed", String(muted));
    $("muteBtn").setAttribute("aria-label", muted ? "Bật tiếng" : "Tắt tiếng");
  }

  /* ===== Menu ===== */

  let menuActions = [];
  let menuAnchor = null;

  function showMenu(items, x, y) {
    menuActions = items.map((item) => item.run);
    menu.innerHTML = items
      .map(
        (item, index) =>
          `<button type="button" role="menuitem" tabindex="-1" data-index="${index}" class="${item.danger ? "is-danger" : ""}">${escapeHtml(item.label)}</button>`,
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

  function trackMenu(id) {
    const track = trackOf(id);
    const items = [
      {
        label: "Thêm vào hàng đợi",
        run: () => {
          player.enqueue([id]);
          notify("Đã thêm vào hàng đợi.");
        },
      },
      {
        label: isLiked(id) ? "Bỏ thích" : "Thích bài này",
        run: () => toggleLike(id),
      },
    ];
    if (isEditor()) {
      items.push({
        label: "Thêm vào playlist…",
        run: () => showMenu(playlistChoices(id), menu.offsetLeft, menu.offsetTop),
      });
    }

    const playlist = state.list?.playlist;
    if (isEditor() && playlist && playlistIds(playlist).includes(id)) {
      items.push(
        {
          label: "Chuyển lên",
          run: () => shiftInPlaylist(playlist._id, id, -1),
        },
        {
          label: "Chuyển xuống",
          run: () => shiftInPlaylist(playlist._id, id, 1),
        },
        {
          label: "Bỏ khỏi playlist này",
          run: () => removeFromPlaylist(playlist._id, id),
        },
      );
    }
    track.artists.forEach((name) =>
      items.push({
        label: `Tới nghệ sĩ ${name}`,
        run: () => {
          location.hash = link("artist", name);
        },
      }),
    );
    return items;
  }

  const playlistChoices = (trackId) => [
    { label: "+ Playlist mới", run: () => openPlaylistForm(null, trackId) },
    ...state.playlists.map((item) => ({
      label: item.name,
      run: () => addToPlaylist(item._id, trackId),
    })),
  ];

  function playlistMenu(id) {
    const playlist = playlistOf(id);
    const items = [
      {
        label: "Thêm vào hàng đợi",
        run: () => {
          player.enqueue(playlistIds(playlist));
          notify("Đã thêm playlist vào hàng đợi.");
        },
      },
    ];
    if (!isEditor()) return items;
    return [
      ...items,
      { label: "Sửa thông tin", run: () => openPlaylistForm(id) },
      {
        label: playlist.favorite ? "Bỏ ghim" : "Ghim lên đầu",
        run: () => savePlaylist(id, { favorite: !playlist.favorite }),
      },
      { label: "Xóa playlist", danger: true, run: () => deletePlaylist(id) },
    ];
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
    $("playlistModalTitle").textContent = id ? "Sửa playlist" : "Tạo playlist";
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
        "Không đọc được ảnh này. Hãy chọn ảnh JPG hoặc PNG.";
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
      $("playlistError").textContent = "Hãy đặt tên cho playlist.";
      return;
    }

    button.disabled = true;
    button.textContent = "Đang lưu…";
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
      notify("Đã lưu playlist.");
      await loadPlaylists();
    } catch (error) {
      $("playlistError").textContent = error.message;
    } finally {
      button.disabled = false;
      button.textContent = "Lưu";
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
    back: () => history.back(),
    forward: () => history.forward(),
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
      else notify("Danh sách này chưa có bài nào.");
    },
    "play-shelf": (button) => {
      const { shelf: name } = button.closest("[data-shelf]").dataset;
      const daily = name === "daily";
      player.playContext(
        {
          name: daily ? "Gợi ý hôm nay" : "Nghe gần đây",
          route: "#/",
          ids: daily ? idsOf(dailyPicks()) : [...state.recent],
        },
        trackIdOf(button),
      );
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
      openMenuAt(event, button, trackMenu(trackIdOf(button))),
    "playlist-menu": (button, event) =>
      openMenuAt(event, button, playlistMenu(button.dataset.value)),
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
      '[data-kind="playlist"][data-value]:is(.lib-item, .card, .tile)',
    );
    if (!row && !item) return;
    event.preventDefault();
    if (row) openMenuAt(event, row, trackMenu(row.dataset.track));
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
  $("searchInput").addEventListener("focus", () => {
    if (state.route.name !== "search") search($("searchInput").value);
  });
  $("searchForm").addEventListener("submit", (event) => {
    event.preventDefault();
    main.focus();
  });
  $("librarySearch").addEventListener("input", renderLibrary);
  all("[data-filter]").forEach((button) =>
    button.addEventListener("click", () => {
      state.libraryFilter = button.dataset.filter;
      all("[data-filter]").forEach((item) =>
        item.setAttribute("aria-pressed", String(item === button)),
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
  view.addEventListener("change", (event) => {
    if (event.target.id !== "listSort") return;
    state.listSort = event.target.value;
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

  $("createPlaylistBtn").addEventListener("click", () => openPlaylistForm());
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

  // Lần đầu: màn hình rộng thì mở sẵn bảng, sau đó theo lựa chọn của người dùng.
  function wantsPanel() {
    try {
      const saved = JSON.parse(localStorage.getItem(PANEL_KEY));
      return saved ?? window.innerWidth >= 1280;
    } catch {
      return false;
    }
  }

  player.addEventListener("change", onPlayerChange);
  player.addEventListener("time", onTime);
  player.addEventListener("fail", () =>
    notify("Không phát được bài này. Hãy thử bài khác."),
  );
  window.addEventListener("hashchange", onRoute);

  async function init() {
    state.user = readUser();
    renderUser();
    try {
      await loadTracks();
    } catch (error) {
      console.error("Load tracks error:", error);
      view.innerHTML = `<div class="page"><p role="alert">Không tải được danh sách nhạc. Hãy tải lại trang.</p></div>`;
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
