(() => {
  const BASE_URL = "https://love-story-mrnz.onrender.com";
  const MUSIC_JSON_PATH = "./assets/music/music.json";
  const DEFAULT_COVER = "./assets/images/cover.svg";
  const PLAYLIST_COVER_SIZE = 640;
  const tokenKey = "love_token";
  const userKey = "love_user";

  const playlistList = document.getElementById("playlistList");
  const playlistSearchInput = document.getElementById("playlistSearchInput");
  const playlistTracks = document.getElementById("playlistTracks");
  const finderResults = document.getElementById("finderResults");
  const finderInput = document.getElementById("finderInput");
  const clearFinderBtn = document.getElementById("clearFinderBtn");
  const finderHint = document.getElementById("finderHint");
  const finderCount = document.getElementById("finderCount");
  const globalTrackSearchInput = document.getElementById(
    "globalTrackSearchInput",
  );
  const searchSuggest = document.getElementById("searchSuggest");

  const createPlaylistBtn = document.getElementById("createPlaylistBtn");
  const favoritePlaylistBtn = document.getElementById("favoritePlaylistBtn");
  const openEditBtn = document.getElementById("openEditBtn");
  const changeImageBtn = document.getElementById("changeImageBtn");
  const deletePlaylistBtn = document.getElementById("deletePlaylistBtn");
  const playSelectedBtn = document.getElementById("playSelectedBtn");
  const heroImageInput = document.getElementById("heroImageInput");

  const playlistHeroCover = document.getElementById("playlistHeroCover");
  const playlistHeroTitle = document.getElementById("playlistHeroTitle");
  const playlistHeroMeta = document.getElementById("playlistHeroMeta");


  const miniCover = document.getElementById("miniCover");
  const miniTitle = document.getElementById("miniTitle");
  const miniArtist = document.getElementById("miniArtist");

  const audio = document.getElementById("audioPlayer");
  const playBtn = document.getElementById("playBtn");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const volumeInput = document.getElementById("volumeInput");
  const backBtn = document.getElementById("backBtn");

  const editModal = document.getElementById("editModal");
  const modalNameInput = document.getElementById("modalNameInput");
  const modalDescriptionInput = document.getElementById(
    "modalDescriptionInput",
  );
  const modalImageInput = document.getElementById("modalImageInput");
  const modalCoverPreview = document.getElementById("modalCoverPreview");
  const saveModalBtn = document.getElementById("saveModalBtn");

  const loginModal = document.getElementById("loginModal");
  const loginBtn = document.getElementById("loginBtn");
  const logoutBtn = document.getElementById("logoutBtn");
  const loginUsername = document.getElementById("loginUsername");
  const loginPassword = document.getElementById("loginPassword");
  const userBadge = document.getElementById("userBadge");

  const filterButtons = Array.from(document.querySelectorAll("[data-filter]"));

  const progressInput = document.getElementById("progressInput");
  const currentTimeLabel = document.getElementById("currentTimeLabel");
  const durationLabel = document.getElementById("durationLabel");
  const speedSelect = document.getElementById("speedSelect");

  const state = {
    tracks: [],
    playlists: [],
    selectedPlaylistId: null,
    currentTrackId: null,
    pendingModalImage: "",
    currentFilter: "all",
    user: null,
    activeSuggestIndex: -1,
    currentSuggestions: [],
    queue: [],
  };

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

  function paintRangeProgress(input) {
    if (!input) return;
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const value = Number(input.value || 0);
    const percent = max === min ? 0 : ((value - min) / (max - min)) * 100;
    input.style.setProperty("--range-progress", `${percent}%`);
  }

  function getToken() {
    return localStorage.getItem(tokenKey) || "";
  }

  function getUser() {
    try {
      return JSON.parse(localStorage.getItem(userKey)) || null;
    } catch {
      return null;
    }
  }

  function setAuth(token, user) {
    if (token) localStorage.setItem(tokenKey, token);
    if (user) localStorage.setItem(userKey, JSON.stringify(user));
  }

  function clearAuth() {
    localStorage.removeItem(tokenKey);
    localStorage.removeItem(userKey);
    state.user = null;
  }

  function isEditor() {
    return (
      !!state.user &&
      (state.user.role === "admin" || state.user.role === "editor")
    );
  }

  function applyPermissions() {
    if (userBadge) {
      userBadge.textContent = state.user
        ? state.user.displayName || state.user.username
        : "";
    }

    loginBtn?.classList.toggle("hidden", !!state.user);
    logoutBtn?.classList.toggle("hidden", !state.user);

    document.body.classList.toggle("is-editor", isEditor());

    if (finderHint) {
      finderHint.textContent = isEditor()
        ? "Bấm Thêm để đưa bài vào playlist đang mở."
        : "Nghe thoải mái. Đăng nhập để tạo playlist.";
    }
  }

  let toastTimer = null;

  // Mở lại để thông báo luôn nằm trên hộp thoại đang mở.
  function notify(text) {
    const toast = document.getElementById("toast");
    clearTimeout(toastTimer);
    toast.textContent = text;
    if (toast.matches(":popover-open")) toast.hidePopover();
    toast.showPopover();
    toastTimer = setTimeout(() => toast.hidePopover(), 5000);
  }

  function requireEditorAction() {
    if (isEditor()) return true;
    notify(
      "Hãy đăng nhập để tạo hoặc sửa playlist.",
    );
    return false;
  }

  async function api(path, options = {}) {
    const headers = { ...(options.headers || {}) };

    if (getToken()) {
      headers.Authorization = `Bearer ${getToken()}`;
    }

    if (
      !(options.body instanceof FormData) &&
      options.body &&
      !headers["Content-Type"]
    ) {
      headers["Content-Type"] = "application/json";
    }

    const response = await fetch(`${BASE_URL}${path}`, {
      ...options,
      headers,
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      let message = data?.message || "Yêu cầu thất bại.";

      if (response.status === 401) {
        clearAuth();
        applyPermissions();
        message = "Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.";
      }

      if (options.method) notify(message);
      throw new Error(message);
    }

    return data;
  }

  function normalizeTrack(item, index) {
    const filename = String(item.filename || "").trim();
    const src = item.src
      ? String(item.src).trim()
      : filename
        ? `./assets/music/${filename}`
        : "";

    if (!src) return null;

    return {
      id: String(item.id || filename || `track-${index + 1}`),
      title: String(item.title || `Track ${index + 1}`).trim(),
      artist: String(item.artist || "Unknown artist").trim(),
      duration: String(item.duration || "--:--").trim(),
      cover: String(item.cover || DEFAULT_COVER).trim(),
      filename,
      src,
    };
  }

  async function loadTracks() {
    const response = await fetch(MUSIC_JSON_PATH);
    if (!response.ok) {
      throw new Error(`Không thể tải ${MUSIC_JSON_PATH}`);
    }

    const data = await response.json();

    const rawTracks = Array.isArray(data)
      ? data
      : Array.isArray(data.tracks)
        ? data.tracks
        : [];

    state.tracks = rawTracks.map(normalizeTrack).filter(Boolean);

    if (state.tracks.length && !state.currentTrackId) {
      state.currentTrackId = state.tracks[0].id;
      setCurrentTrack(state.currentTrackId, false);
    }
  }

  async function loadPlaylists() {
    if (!state.playlists.length) {
      state.playlistStatus = "loading";
      renderPlaylistList();
    }
    try {
      const data = await api("/api/playlists");
      state.playlistStatus = "ready";
      state.playlists = Array.isArray(data?.playlists) ? data.playlists : [];
    } catch (error) {
      console.warn("Playlist API unavailable:", error);
      state.playlistStatus = "error";
      state.playlists = [];
    }

    if (
      state.playlists.length &&
      (!state.selectedPlaylistId ||
        !state.playlists.find((p) => p._id === state.selectedPlaylistId))
    ) {
      state.selectedPlaylistId = state.playlists[0]._id;
    }

    if (!state.playlists.length) {
      state.selectedPlaylistId = null;
    }

    renderAll();
  }

  function getSelectedPlaylist() {
    return (
      state.playlists.find((item) => item._id === state.selectedPlaylistId) ||
      null
    );
  }

  function getTrackById(trackId) {
    return state.tracks.find((item) => item.id === trackId) || null;
  }

  function getPlaylistSongs(playlist) {
    return playlist && Array.isArray(playlist.songs) ? playlist.songs : [];
  }

  function getPlaylistArtistLabel(playlist) {
    const s = getPlaylistSongs(playlist)[0];
    return s ? s.artist : "Chưa có bài";
  }

  function findPlaylistContainingTrack(trackId) {
    return (
      state.playlists.find((playlist) =>
        getPlaylistSongs(playlist).some((song) => song.id === trackId),
      ) || null
    );
  }

  function markCurrentTrack() {
    document.querySelectorAll("[data-track-id]").forEach((row) => {
      row.classList.toggle(
        "is-current",
        row.dataset.trackId === state.currentTrackId,
      );
    });
  }

  // Thu nhỏ ảnh bìa trước khi lưu: ảnh gốc từ điện thoại vượt giới hạn 8 MB của server.
  async function readCover(file) {
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();

      const side = Math.min(image.naturalWidth, image.naturalHeight);
      const size = Math.min(side, PLAYLIST_COVER_SIZE);
      const canvas = document.createElement("canvas");
      canvas.width = size;
      canvas.height = size;
      canvas
        .getContext("2d")
        .drawImage(
          image,
          (image.naturalWidth - side) / 2,
          (image.naturalHeight - side) / 2,
          side,
          side,
          0,
          0,
          size,
          size,
        );
      return canvas.toDataURL("image/jpeg", 0.85);
    } catch {
      notify("Không đọc được ảnh này. Hãy chọn ảnh JPG hoặc PNG.");
      return "";
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  // Bấm bài trong playlist thì Next/Previous chỉ đi trong playlist đó.
  function playFrom(songs, trackId) {
    state.queue = songs.map((song) => song.id).filter(getTrackById);
    setCurrentTrack(trackId, true);
  }

  function setCurrentTrack(trackId, autoplay = false) {
    const track = getTrackById(trackId);
    if (!track) return;

    state.currentTrackId = trackId;


    if (miniCover) miniCover.src = track.cover || DEFAULT_COVER;
    if (miniTitle) miniTitle.textContent = track.title;
    if (miniArtist) miniArtist.textContent = track.artist;

    markCurrentTrack();

    audio.src = track.src;
    audio.load();

    if (progressInput) progressInput.value = 0;
    if (currentTimeLabel) currentTimeLabel.textContent = "0:00";
    if (durationLabel) durationLabel.textContent = "0:00";

    audio.playbackRate = Number(speedSelect?.value || 1);
    paintRangeProgress(progressInput);

    if (autoplay) {
      void togglePlay(true);
    }
  }

  async function togglePlay(forcePlay = false) {
    if (!audio.src) return;

    try {
      if (forcePlay || audio.paused) {
        await audio.play();
        setPlayingUI(true);
      } else {
        audio.pause();
        setPlayingUI(false);
      }
    } catch (e) {
      console.error(e);
      notify("Không thể phát nhạc. Hãy kiểm tra file mp3 và music.json.");
    }
  }

  function playAdjacent(step) {
    if (!state.tracks.length) return;

    const queue = state.queue.length
      ? state.queue
      : state.tracks.map((track) => track.id);
    const i = queue.indexOf(state.currentTrackId);
    const next = i === -1 ? 0 : (i + step + queue.length) % queue.length;

    setCurrentTrack(queue[next], true);
  }

  function filteredPlaylists() {
    const kw = (playlistSearchInput?.value || "").trim().toLowerCase();

    return state.playlists.filter(
      (p) =>
        (state.currentFilter === "favorites" ? p.favorite : true) &&
        p.name.toLowerCase().includes(kw),
    );
  }

  function renderPlaylistList() {
    if (!playlistList) return;

    playlistList.innerHTML = "";
    const items = filteredPlaylists();

    if (!items.length) {
      const text = {
        loading: "Đang tải playlist… Bạn vẫn nghe được mọi bài hát.",
        error: "Chưa tải được playlist. Bạn vẫn nghe được mọi bài hát.",
      }[state.playlistStatus];
      playlistList.innerHTML = `<div class="empty-state" role="status">${text || "Chưa có playlist nào."}</div>`;
      if (state.playlistStatus === "error") {
        const retry = document.createElement("button");
        retry.type = "button";
        retry.className = "btn btn-quiet";
        retry.textContent = "Thử lại";
        retry.addEventListener("click", loadPlaylists);
        playlistList.append(retry);
      }
      return;
    }

    items.forEach((playlist) => {
      const btn = document.createElement("button");
      btn.className = `playlist-card ${
        playlist._id === state.selectedPlaylistId ? "is-active" : ""
      }`;

      btn.innerHTML = `
        <div class="playlist-card__cover">
          ${playlist.coverImage ? "" : "♪"}
        </div>
        <div class="playlist-card__meta">
          <strong>${escapeHtml(playlist.name)}</strong>
          <small>${escapeHtml(getPlaylistArtistLabel(playlist))}</small>
        </div>
      `;

      if (playlist.coverImage) {
        btn.querySelector(".playlist-card__cover").style.backgroundImage =
          `url(${JSON.stringify(playlist.coverImage)})`;
      }

      btn.addEventListener("click", () => {
        state.selectedPlaylistId = playlist._id;
        renderAll();
      });

      playlistList.appendChild(btn);
    });
  }

  function renderHero() {
    const playlist = getSelectedPlaylist();

    if (!playlist) {
      if (playlistHeroTitle) playlistHeroTitle.textContent = "Kho nhạc";
      if (playlistHeroMeta) {
        playlistHeroMeta.textContent = `${state.tracks.length} bài hát`;
      }
      if (playlistHeroCover) {
        playlistHeroCover.style.backgroundImage = "";
        playlistHeroCover.textContent = "♫";
      }
      favoritePlaylistBtn?.classList.remove("is-favorite");
            return;
    }

    if (playlistHeroTitle) playlistHeroTitle.textContent = playlist.name;
    if (playlistHeroMeta) {
      playlistHeroMeta.textContent = [
        `${getPlaylistSongs(playlist).length} bài hát`,
        playlist.description?.trim(),
      ]
        .filter(Boolean)
        .join(". ");
    }

    favoritePlaylistBtn?.classList.toggle("is-favorite", !!playlist.favorite);
    favoritePlaylistBtn?.setAttribute(
      "aria-pressed",
      String(!!playlist.favorite),
    );

    if (playlistHeroCover) {
      playlistHeroCover.style.backgroundImage = playlist.coverImage
        ? `url(${JSON.stringify(playlist.coverImage)})`
        : "";
      playlistHeroCover.textContent = playlist.coverImage ? "" : "♪";
    }
  }

  function renderPlaylistTracks() {
    if (!playlistTracks) return;

    const playlist = getSelectedPlaylist();
    const songs = getPlaylistSongs(playlist);
    playlistTracks.innerHTML = "";

    if (!playlist || !songs.length) {
      playlistTracks.innerHTML = "";
      return;
    }

    songs.forEach((song, index) => {
      const row = document.createElement("div");
      row.className = "track-row";
      row.dataset.trackId = song.id;

      row.innerHTML = `
        <span>${index + 1}</span>
        <button type="button" class="track-main" aria-label="Phát ${escapeHtml(song.title)}, ${escapeHtml(song.artist)}">
          <img src="${escapeHtml(song.cover || DEFAULT_COVER)}" width="48" height="48" loading="lazy" alt="">
          <span>
            <b>${escapeHtml(song.title)}</b>
            <small>${escapeHtml(song.artist)}</small>
          </span>
        </button>
        <span class="track-time">${escapeHtml(song.duration || "--:--")}</span>
        <button type="button" class="row-btn editor-only">Bỏ</button>
      `;

      row.querySelector(".track-main")?.addEventListener("click", () => {
        playFrom(songs, song.id);
      });

      row.querySelector(".row-btn")?.addEventListener("click", async () => {
        if (!requireEditorAction()) return;

        await updatePlaylist(playlist._id, {
          songs: songs.filter((it) => it.id !== song.id),
        });
      });

      playlistTracks.appendChild(row);
    });
  }

  function renderFinderResults() {
    if (!finderResults) return;

    const playlist = getSelectedPlaylist();
    const keyword = (finderInput?.value || "").trim().toLowerCase();

    const filtered = state.tracks.filter(
      (track) =>
        !keyword ||
        `${track.title} ${track.artist} ${track.filename}`
          .toLowerCase()
          .includes(keyword),
    );

    if (finderCount) {
      finderCount.textContent = `${filtered.length} bài hát`;
    }

    finderResults.innerHTML = "";

    if (!filtered.length) {
      finderResults.innerHTML =
        '<div class="empty-state">Không tìm thấy bài phù hợp.</div>';
      return;
    }

    filtered.forEach((track) => {
      const ownerPlaylist = findPlaylistContainingTrack(track.id);
      const inCurrentPlaylist = ownerPlaylist?._id === playlist?._id;
      const alreadyInAnotherPlaylist =
        !!ownerPlaylist && ownerPlaylist?._id !== playlist?._id;

      const playlistLabel = ownerPlaylist
        ? ownerPlaylist.name
        : "";

      const buttonText = ownerPlaylist ? "Đã thêm" : "Thêm";
      const buttonDisabled = !isEditor() || !!ownerPlaylist;

      const row = document.createElement("div");
      row.className = "finder-row";
      row.dataset.trackId = track.id;

      row.innerHTML = `
        <div><img src="${escapeHtml(track.cover || DEFAULT_COVER)}" width="48" height="48" loading="lazy" alt=""></div>
        <button type="button" class="finder-row__main" aria-label="Phát ${escapeHtml(track.title)}, ${escapeHtml(track.artist)}">
          <strong title="${escapeHtml(track.title)}">${escapeHtml(track.title)}</strong>
          <small>${escapeHtml(track.artist)}</small>
        </button>
        <div class="finder-row__meta" title="${escapeHtml(playlistLabel)}">${escapeHtml(playlistLabel)}</div>
        <div>${escapeHtml(track.duration || "--:--")}</div>
        <button type="button" class="row-btn editor-only ${buttonDisabled ? "disabled-ui" : ""}">
          ${buttonText}
        </button>
      `;

      row.querySelector(".row-btn")?.addEventListener("click", async () => {
        if (!requireEditorAction()) return;

        if (!playlist) {
          notify("Hãy tạo một playlist trước.");
          return;
        }

        if (ownerPlaylist) {
          if (alreadyInAnotherPlaylist) {
            notify(`Bài này đã có trong playlist "${ownerPlaylist.name}".`);
          }
          return;
        }

        const next = [
          ...getPlaylistSongs(playlist),
          {
            id: track.id,
            title: track.title,
            artist: track.artist,
            album: playlist.name,
            duration: track.duration,
            filename: track.filename,
            src: track.src,
            cover: track.cover,
          },
        ];

        await updatePlaylist(playlist._id, { songs: next });
      });

      row.querySelector(".finder-row__main")?.addEventListener("click", () => {
        playFrom([], track.id);
      });

      finderResults.appendChild(row);
    });
  }

  function getSuggestedTracks(keyword) {
    const q = keyword.trim().toLowerCase();
    if (!q) return [];

    return state.tracks
      .filter((track) =>
        `${track.title} ${track.artist} ${track.filename || ""}`
          .toLowerCase()
          .includes(q),
      )
      .slice(0, 8);
  }

  function updateSuggestActiveState() {
    if (!searchSuggest) return;

    const items = Array.from(
      searchSuggest.querySelectorAll(".search-suggest__item"),
    );

    items.forEach((item, index) => {
      const isActive = index === state.activeSuggestIndex;
      item.classList.toggle("is-active", isActive);
      item.setAttribute("aria-selected", String(isActive));
      if (isActive) item.scrollIntoView({ block: "nearest" });
    });
    globalTrackSearchInput?.setAttribute(
      "aria-activedescendant",
      items[state.activeSuggestIndex]?.id || "",
    );
  }

  function applySuggestionSelection(trackId) {
    const track = getTrackById(trackId);
    if (!track) return;

    if (globalTrackSearchInput) globalTrackSearchInput.value = track.title;
    if (finderInput) finderInput.value = track.title;

    playFrom([], track.id);
    renderFinderResults();
    hideSearchSuggest();
  }

  function renderSearchSuggest(items) {
    if (!searchSuggest) return;

    state.currentSuggestions = items;
    state.activeSuggestIndex = -1;
    globalTrackSearchInput?.setAttribute("aria-expanded", "true");
    globalTrackSearchInput?.setAttribute("aria-activedescendant", "");

    if (!items.length) {
      searchSuggest.innerHTML =
        '<div class="search-suggest__empty">Không có gợi ý phù hợp</div>';
      searchSuggest.classList.remove("hidden");
      return;
    }

    searchSuggest.innerHTML = items
      .map(
        (track, index) => `
          <div class="search-suggest__item" role="option" aria-selected="false" id="suggest-${index}" data-track-id="${escapeHtml(track.id)}" data-index="${index}">
            <img class="search-suggest__cover" src="${escapeHtml(track.cover || DEFAULT_COVER)}" width="44" height="44" alt="">
            <div>
              <div class="search-suggest__title">${escapeHtml(track.title)}</div>
              <div class="search-suggest__meta">${escapeHtml(track.artist)}</div>
            </div>
          </div>
        `,
      )
      .join("");

    searchSuggest.classList.remove("hidden");

    searchSuggest.querySelectorAll(".search-suggest__item").forEach((item) => {
      item.addEventListener("mouseenter", () => {
        state.activeSuggestIndex = Number(item.dataset.index);
        updateSuggestActiveState();
      });

      item.addEventListener("click", () => {
        applySuggestionSelection(item.dataset.trackId);
      });
    });
  }

  function hideSearchSuggest() {
    if (!searchSuggest) return;
    searchSuggest.classList.add("hidden");
    globalTrackSearchInput?.setAttribute("aria-expanded", "false");
    globalTrackSearchInput?.setAttribute("aria-activedescendant", "");
    state.activeSuggestIndex = -1;
  }

  function handleTopSearchInput() {
    const value = globalTrackSearchInput?.value || "";
    const suggestions = getSuggestedTracks(value);

    if (finderInput) {
      finderInput.value = value;
    }

    renderFinderResults();

    if (!value.trim()) {
      hideSearchSuggest();
      return;
    }

    renderSearchSuggest(suggestions);
  }

  function handleTopSearchKeydown(event) {
    if (!searchSuggest || searchSuggest.classList.contains("hidden")) {
      return;
    }

    const items = state.currentSuggestions || [];
    if (!items.length) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      state.activeSuggestIndex =
        state.activeSuggestIndex < items.length - 1
          ? state.activeSuggestIndex + 1
          : 0;
      updateSuggestActiveState();
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      state.activeSuggestIndex =
        state.activeSuggestIndex > 0
          ? state.activeSuggestIndex - 1
          : items.length - 1;
      updateSuggestActiveState();
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      const selected =
        state.activeSuggestIndex >= 0
          ? items[state.activeSuggestIndex]
          : items[0];

      if (selected) {
        applySuggestionSelection(selected.id);
      }
      return;
    }

    if (event.key === "Escape") {
      hideSearchSuggest();
    }
  }

  async function createPlaylist() {
    if (!requireEditorAction()) return;

    const data = await api("/api/playlists", {
      method: "POST",
      body: JSON.stringify({
        name: `Playlist ${state.playlists.length + 1}`,
      }),
    });

    state.selectedPlaylistId = data.playlist._id;
    await loadPlaylists();
    openModal();
  }

  async function updatePlaylist(id, payload) {
    await api(`/api/playlists/${id}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });

    await loadPlaylists();
  }

  async function deletePlaylist() {
    if (!requireEditorAction()) return;

    const playlist = getSelectedPlaylist();
    if (!playlist) return;

    if (!confirm(`Xóa playlist "${playlist.name}"?`)) return;

    await api(`/api/playlists/${playlist._id}`, { method: "DELETE" });
    state.selectedPlaylistId = null;
    await loadPlaylists();
  }

  function openModal() {
    const p = getSelectedPlaylist();
    if (!p) return;

    state.pendingModalImage = p.coverImage || "";
    if (modalNameInput) modalNameInput.value = p.name || "";
    if (modalDescriptionInput)
      modalDescriptionInput.value = p.description || "";
    renderModalPreview();
    editModal?.showModal();
  }

  function closeModal() {
    editModal?.close();
  }

  function renderModalPreview() {
    if (!modalCoverPreview) return;

    if (state.pendingModalImage) {
      modalCoverPreview.style.backgroundImage = `url(${JSON.stringify(state.pendingModalImage)})`;
      modalCoverPreview.textContent = "";
    } else {
      modalCoverPreview.style.backgroundImage = "";
      modalCoverPreview.textContent = "♪";
    }
  }

  async function saveModal() {
    if (!requireEditorAction()) return;

    const p = getSelectedPlaylist();
    if (!p) return;

    const newName = modalNameInput?.value.trim() || p.name;

    const nextSongs = getPlaylistSongs(p).map((song) => ({
      ...song,
      album: newName,
    }));

    await updatePlaylist(p._id, {
      name: newName,
      description: modalDescriptionInput?.value.trim() || "",
      coverImage: state.pendingModalImage,
      songs: nextSongs,
    });

    closeModal();
  }

  function openLoginModal() {
    if (loginUsername) loginUsername.value = state.user?.username || "";
    if (loginPassword) loginPassword.value = "";
    document.getElementById("loginError").textContent = "";
    loginModal?.showModal();
  }

  function closeLoginModal() {
    loginModal?.close();
    document.getElementById("loginForm").reset();
    loginPassword.type = "password";
  }

  document.getElementById("showPassword").addEventListener("change", (event) => {
    loginPassword.type = event.target.checked ? "text" : "password";
  });

  async function submitLogin() {
    const loginError = document.getElementById("loginError");
    const submitButton = document.getElementById("submitLoginBtn");
    loginError.textContent = "";
    submitButton.disabled = true;
    submitButton.textContent = "Đang đăng nhập…";

    try {
      const res = await fetch(`${BASE_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: loginUsername?.value.trim(),
          password: loginPassword?.value.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const hint = res.status === 401 ? " Lưu ý chữ hoa và chữ thường." : "";
        throw new Error((data.message || "Đăng nhập thất bại.") + hint);
      }

      setAuth(data.token, data.user);
      state.user = data.user;
      applyPermissions();
      closeLoginModal();
    } catch (e) {
      loginError.textContent =
        e instanceof TypeError
          ? "Không kết nối được với máy chủ. Hãy kiểm tra mạng rồi thử lại."
          : e.message;
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = "Đăng nhập";
    }
  }

  function logout() {
    clearAuth();
    applyPermissions();
  }

  function renderAll() {
    renderPlaylistList();
    renderHero();
    renderPlaylistTracks();
    renderFinderResults();
    applyPermissions();
    markCurrentTrack();
  }

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${String(secs).padStart(2, "0")}`;
  }

  function setPlayingUI(isPlaying) {
    playBtn?.classList.toggle("is-playing", isPlaying);
    playBtn?.setAttribute("aria-label", isPlaying ? "Tạm dừng" : "Phát nhạc");
    // Nền phía sau playlist chỉ chuyển động khi nhạc đang phát.
    document.body.classList.toggle("is-music-playing", isPlaying);
  }

  function updateProgressUI() {
    const duration = audio.duration || 0;
    const current = audio.currentTime || 0;

    if (currentTimeLabel) currentTimeLabel.textContent = formatTime(current);
    if (durationLabel) durationLabel.textContent = formatTime(duration);

    if (progressInput) {
      progressInput.value = duration > 0 ? (current / duration) * 100 : 0;
      paintRangeProgress(progressInput);
    }
  }

  function bindEvents() {
    createPlaylistBtn?.addEventListener("click", createPlaylist);

    favoritePlaylistBtn?.addEventListener("click", async () => {
      if (!requireEditorAction()) return;
      const p = getSelectedPlaylist();
      if (p) await updatePlaylist(p._id, { favorite: !p.favorite });
    });

    openEditBtn?.addEventListener("click", () => {
      if (requireEditorAction()) openModal();
    });

    playlistHeroTitle?.addEventListener("click", () => {
      if (isEditor()) openModal();
    });

    changeImageBtn?.addEventListener("click", () => {
      if (requireEditorAction()) heroImageInput?.click();
    });

    deletePlaylistBtn?.addEventListener("click", deletePlaylist);

    playSelectedBtn?.addEventListener("click", () => {
      const songs = getPlaylistSongs(getSelectedPlaylist());
      const firstId = songs[0]?.id || state.tracks[0]?.id;
      if (firstId) playFrom(songs, firstId);
    });

    playlistSearchInput?.addEventListener("input", renderPlaylistList);

    finderInput?.addEventListener("input", () => {
      renderFinderResults();
      if (
        globalTrackSearchInput &&
        document.activeElement !== globalTrackSearchInput
      ) {
        globalTrackSearchInput.value = finderInput.value;
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key !== "/" || event.target.matches("input, textarea")) return;
      event.preventDefault();
      globalTrackSearchInput?.focus();
    });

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

    globalTrackSearchInput?.addEventListener("input", handleTopSearchInput);
    globalTrackSearchInput?.addEventListener("keydown", handleTopSearchKeydown);

    globalTrackSearchInput?.addEventListener("focus", () => {
      const value = globalTrackSearchInput.value || "";
      if (!value.trim()) return;
      renderSearchSuggest(getSuggestedTracks(value));
    });

    clearFinderBtn?.addEventListener("click", () => {
      if (finderInput) finderInput.value = "";
      if (globalTrackSearchInput) globalTrackSearchInput.value = "";
      renderFinderResults();
      hideSearchSuggest();
    });

    document.addEventListener("click", (event) => {
      if (!searchSuggest || !globalTrackSearchInput) return;

      const target = event.target;
      const clickedInsideSuggest = searchSuggest.contains(target);
      const clickedOnInput = globalTrackSearchInput.contains(target);

      if (!clickedInsideSuggest && !clickedOnInput) {
        hideSearchSuggest();
      }
    });

    filterButtons.forEach((button) =>
      button.addEventListener("click", () => {
        state.currentFilter = button.dataset.filter;
        filterButtons.forEach((item) => {
          item.classList.toggle("is-active", item === button);
          item.setAttribute("aria-pressed", String(item === button));
        });
        renderPlaylistList();
      }),
    );

    heroImageInput?.addEventListener("change", async (event) => {
      if (!requireEditorAction()) return;
      const file = event.target.files?.[0];
      if (!file) return;

      const coverImage = await readCover(file);
      const p = getSelectedPlaylist();
      if (p && coverImage) await updatePlaylist(p._id, { coverImage });
    });

    modalImageInput?.addEventListener("change", async (event) => {
      const file = event.target.files?.[0];
      if (!file) return;

      const coverImage = await readCover(file);
      if (!coverImage) return;
      state.pendingModalImage = coverImage;
      renderModalPreview();
    });

    saveModalBtn?.addEventListener("click", saveModal);

    document
      .querySelectorAll("[data-close-modal]")
      .forEach((b) => b.addEventListener("click", closeModal));

    document
      .querySelectorAll("[data-close-login]")
      .forEach((b) => b.addEventListener("click", closeLoginModal));

    loginBtn?.addEventListener("click", openLoginModal);
    logoutBtn?.addEventListener("click", logout);
    document.getElementById("loginForm")?.addEventListener("submit", (event) => {
      event.preventDefault();
      submitLogin();
    });

    playBtn?.addEventListener("click", () => togglePlay(false));
    prevBtn?.addEventListener("click", () => playAdjacent(-1));
    nextBtn?.addEventListener("click", () => playAdjacent(1));

    volumeInput?.addEventListener("input", (e) => {
      audio.volume = Number(e.target.value);
      paintRangeProgress(volumeInput);
    });

    progressInput?.addEventListener("input", () => {
      const duration = audio.duration || 0;
      if (!duration) return;
      audio.currentTime = (Number(progressInput.value) / 100) * duration;
      paintRangeProgress(progressInput);
    });

    speedSelect?.addEventListener("change", () => {
      audio.playbackRate = Number(speedSelect.value || 1);
    });

    audio.addEventListener("timeupdate", updateProgressUI);
    audio.addEventListener("loadedmetadata", updateProgressUI);
    audio.addEventListener("durationchange", updateProgressUI);

    audio.addEventListener("ended", () => {
      updateProgressUI();
      playAdjacent(1);
    });

    audio.addEventListener("pause", () => {
      setPlayingUI(false);
    });

    audio.addEventListener("play", () => {
      setPlayingUI(true);
    });

    backBtn?.addEventListener("click", () => {
      if (document.referrer) {
        window.history.back();
      } else {
        window.location.href = "./index.html";
      }
    });
  }

  async function init() {
    audio.volume = 0.7;
    bindEvents();

    state.user = getUser();
    applyPermissions();

    paintRangeProgress(volumeInput);
    paintRangeProgress(progressInput);

    try {
      await loadTracks();
    } catch (e) {
      console.error(e);
      if (finderResults) {
        finderResults.innerHTML = `<div class="empty-state">${e.message}</div>`;
      }
    }

    // Nhạc nằm ngay trên trang, không cần chờ máy chủ playlist.
    renderAll();
    await loadPlaylists();
  }

  init().catch((e) => {
    console.error(e);
    if (finderResults) {
      finderResults.innerHTML = `<div class="empty-state">${e.message}</div>`;
    }
  });
})();
