// Bộ phát nhạc của Luvify: hàng đợi, trộn bài, lặp, nhớ bài đang nghe.
// Không đụng tới giao diện; spotify.js nghe sự kiện "change" và "time" để vẽ.
class LuvifyPlayer extends EventTarget {
  // Bài đang nghe chỉ nhớ trong thẻ đang mở, nên mở Luvify lại từ đầu thì thanh phát trống.
  // Âm lượng, trộn và lặp thì nhớ lâu dài.
  static SONG_KEY = "luvify_song_v1";
  static STORAGE_KEY = "luvify_player_v1";
  static RESTART_AFTER_SECONDS = 3;

  // file là thẻ <audio>, video là trình phát YouTube có cùng cách dùng.
  // audio luôn trỏ tới cái đang giữ bài hiện tại.
  constructor(file, video) {
    super();
    this.file = file;
    this.video = video;
    this.audio = file;
    this.tracks = new Map();
    this.currentId = null;
    // Nguồn đang phát: { name, route, ids }. order là thứ tự phát thực tế.
    this.context = { name: "", route: "", ids: [] };
    this.order = [];
    this.index = -1;
    this.userQueue = [];
    this.shuffle = false;
    this.repeat = "off";
    this.rate = 1;
    this.pendingTime = 0;

    this.#listen(file);
    this.#listen(video);
    window.addEventListener("pagehide", () => this.save());
    this.#bindMediaKeys();
  }

  #listen(source) {
    const on = (name, handler) =>
      source.addEventListener(name, () => {
        if (source === this.audio) handler();
      });
    on("play", () => this.#changed());
    on("pause", () => {
      this.#changed();
      this.save();
    });
    on("ended", () => this.next(true));
    on("loadedmetadata", () => {
      if (this.pendingTime) source.currentTime = this.pendingTime;
      this.pendingTime = 0;
      this.#ticked();
    });
    on("timeupdate", () => this.#ticked());
    on("error", () => {
      if (source === this.video || source.getAttribute("src")) {
        this.dispatchEvent(new Event("fail"));
      }
    });
  }

  #changed() {
    this.dispatchEvent(new Event("change"));
  }

  #ticked() {
    this.dispatchEvent(new Event("time"));
  }

  get current() {
    return this.tracks.get(this.currentId) || null;
  }

  get playing() {
    return !this.audio.paused;
  }

  // Chưa tải file thì dùng thời lượng ghi trong danh sách nhạc.
  get duration() {
    return this.audio.duration || this.current?.seconds || 0;
  }

  get time() {
    return this.pendingTime || this.audio.currentTime || 0;
  }

  get upcoming() {
    return this.order.slice(this.index + 1);
  }

  setTracks(tracks) {
    this.tracks = new Map(tracks.map((track) => [track.id, track]));
    this.#restore();
  }

  #load(id) {
    this.currentId = id;
    this.pendingTime = 0;
    const { youtube, src } = this.current;
    if (youtube) {
      this.audio = this.video;
      this.file.pause();
      this.video.load(youtube);
    } else {
      if (this.audio === this.video) this.video.stop();
      this.audio = this.file;
      this.file.src = src;
    }
    this.audio.playbackRate = this.rate;
    this.#updateMediaInfo();
    this.#changed();
  }

  async play() {
    if (!this.current) return;
    try {
      await this.audio.play();
    } catch (error) {
      // Đổi bài liên tiếp làm lệnh phát trước bị hủy, không phải lỗi.
      if (error.name !== "AbortError") this.dispatchEvent(new Event("fail"));
    }
  }

  // Có gì để phát không: một bài đang chọn hoặc bài chờ trong hàng đợi.
  get ready() {
    return Boolean(this.current || this.userQueue.length);
  }

  toggle() {
    if (!this.current) this.next();
    else if (this.playing) this.audio.pause();
    else void this.play();
  }

  static #shuffled(ids) {
    const result = [...ids];
    for (let i = result.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  // Phát một danh sách. Không chỉ định bài thì bắt đầu từ đầu (hoặc ngẫu nhiên khi trộn).
  playContext(context, id = null) {
    const ids = context.ids.filter((item) => this.tracks.has(item));
    if (!ids.length) return;
    this.context = { ...context, ids };

    const first =
      id || (this.shuffle ? ids[Math.floor(Math.random() * ids.length)] : ids[0]);
    this.#buildOrder(first);
    this.#load(first);
    void this.play();
  }

  #buildOrder(id) {
    const { ids } = this.context;
    if (this.shuffle) {
      const rest = ids.filter((item) => item !== id);
      this.order = [id, ...LuvifyPlayer.#shuffled(rest)];
      this.index = 0;
    } else {
      this.order = [...ids];
      this.index = ids.indexOf(id);
    }
  }

  next(automatic = false) {
    if (automatic && this.repeat === "one") {
      this.audio.currentTime = 0;
      void this.play();
      return;
    }
    if (this.userQueue.length) {
      this.#load(this.userQueue.shift());
      void this.play();
      return;
    }
    if (!this.order.length) return;

    const finished = this.index + 1 >= this.order.length;
    this.index = finished ? 0 : this.index + 1;
    this.#load(this.order[this.index]);
    // Hết danh sách mà không lặp thì dừng ở bài đầu, giống Spotify.
    if (!finished || !automatic || this.repeat === "all") void this.play();
  }

  previous() {
    if (this.audio.currentTime > LuvifyPlayer.RESTART_AFTER_SECONDS) {
      this.audio.currentTime = 0;
      return;
    }
    if (!this.order.length) return;
    // Đang nghe bài từ hàng đợi thì quay về đúng bài vừa rời khỏi.
    if (this.currentId === this.order[this.index]) {
      this.index = (this.index - 1 + this.order.length) % this.order.length;
    }
    this.#load(this.order[this.index]);
    void this.play();
  }

  playUpcoming(position) {
    this.index += position + 1;
    this.#load(this.order[this.index]);
    void this.play();
  }

  playQueued(position) {
    const [id] = this.userQueue.splice(position, 1);
    this.#load(id);
    void this.play();
  }

  enqueue(ids) {
    this.userQueue.push(...ids.filter((id) => this.tracks.has(id)));
    this.#changed();
    this.save();
  }

  dequeue(position) {
    this.userQueue.splice(position, 1);
    this.#changed();
    this.save();
  }

  clearQueue() {
    this.userQueue = [];
    this.#changed();
    this.save();
  }

  seek(ratio) {
    const time = ratio * this.duration;
    if (this.audio.readyState) this.audio.currentTime = time;
    else this.pendingTime = time;
    this.#ticked();
  }

  toggleShuffle() {
    this.shuffle = !this.shuffle;
    const anchor = this.order[this.index];
    if (anchor) this.#buildOrder(anchor);
    this.#changed();
    this.save();
  }

  cycleRepeat() {
    this.repeat = { off: "all", all: "one", one: "off" }[this.repeat];
    this.#changed();
    this.save();
  }

  setRate(rate) {
    this.rate = rate;
    this.audio.playbackRate = rate;
  }

  static #write(storage, key, value) {
    try {
      window[storage].setItem(key, JSON.stringify(value));
    } catch {
      // Trình duyệt chặn lưu trữ thì chỉ mất phần ghi nhớ, nhạc vẫn phát.
    }
  }

  static #read(storage, key) {
    try {
      return JSON.parse(window[storage].getItem(key));
    } catch {
      return null;
    }
  }

  save() {
    LuvifyPlayer.#write("localStorage", LuvifyPlayer.STORAGE_KEY, {
      shuffle: this.shuffle,
      repeat: this.repeat,
      volume: this.file.volume,
    });
    if (!this.currentId) return;
    LuvifyPlayer.#write("sessionStorage", LuvifyPlayer.SONG_KEY, {
      id: this.currentId,
      time: this.time,
      context: this.context,
      order: this.order,
      index: this.index,
      queue: this.userQueue,
    });
  }

  #restore() {
    const settings = LuvifyPlayer.#read("localStorage", LuvifyPlayer.STORAGE_KEY);
    this.file.volume =
      settings?.volume >= 0 && settings.volume <= 1 ? settings.volume : 0.7;
    this.shuffle = settings?.shuffle === true;
    this.repeat = ["all", "one"].includes(settings?.repeat)
      ? settings.repeat
      : "off";

    const saved = LuvifyPlayer.#read("sessionStorage", LuvifyPlayer.SONG_KEY);
    const known = (ids) =>
      Array.isArray(ids) && ids.length > 0 && ids.every((id) => this.tracks.has(id));
    const usable =
      saved &&
      this.tracks.has(saved.id) &&
      known(saved.order) &&
      known(saved.context?.ids) &&
      saved.order[saved.index];
    if (!usable) {
      this.#changed();
      return;
    }
    this.context = saved.context;
    this.order = saved.order;
    this.index = saved.index;
    this.userQueue = known(saved.queue) ? saved.queue : [];
    this.#load(saved.id);
    this.pendingTime = Number(saved.time) || 0;
    this.#ticked();
  }

  // Phím nhạc trên bàn phím, tai nghe và màn hình khóa điện thoại.
  #bindMediaKeys() {
    if (!("mediaSession" in navigator)) return;
    const actions = {
      play: () => this.play(),
      pause: () => this.audio.pause(),
      previoustrack: () => this.previous(),
      nexttrack: () => this.next(),
      seekto: (details) => {
        this.audio.currentTime = details.seekTime;
      },
    };
    for (const [name, handler] of Object.entries(actions)) {
      try {
        navigator.mediaSession.setActionHandler(name, handler);
      } catch {
        // Trình duyệt cũ không hỗ trợ một số phím.
      }
    }
  }

  #updateMediaInfo() {
    if (!("mediaSession" in navigator)) return;
    const { title, artist, cover } = this.current;
    navigator.mediaSession.metadata = new MediaMetadata({
      title,
      artist,
      album: "Luvify",
      artwork: [{ src: new URL(cover, location.href).href }],
    });
  }
}
