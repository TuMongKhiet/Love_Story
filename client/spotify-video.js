// Trình phát YouTube, dùng như một thẻ <audio>: cùng thuộc tính, cùng tên sự kiện.
// Nhờ vậy LuvifyPlayer không cần biết bài đang phát là file nhạc hay video.
// Khung video luôn hiện khi có bài YouTube, đúng yêu cầu của YouTube.
class YouTubeAudio extends EventTarget {
  static API = "https://www.youtube.com/iframe_api";
  static TICK_MS = 250;

  // Mã trạng thái của YouTube.
  static ENDED = 0;
  static PLAYING = 1;
  static PAUSED = 2;

  #host;
  #volumeSource;
  #player = null;
  #ready = null;
  #videoId = "";
  // Bài đang nằm trong khung. Khác #videoId thì bài mới chưa được nạp.
  #loadedId = "";
  #started = false;
  #paused = true;
  #rate = 1;
  #ticker = 0;

  // volumeSource là thẻ <audio> giữ âm lượng chung cho cả hai loại bài.
  constructor(host, volumeSource) {
    super();
    this.#host = host;
    this.#volumeSource = volumeSource;
    volumeSource.addEventListener("volumechange", () => this.#syncVolume());
  }

  #emit(name) {
    this.dispatchEvent(new Event(name));
  }

  get paused() {
    return this.#paused;
  }

  get readyState() {
    return this.#started ? 1 : 0;
  }

  get duration() {
    return (this.#started && this.#player.getDuration()) || 0;
  }

  get currentTime() {
    return (this.#started && this.#player.getCurrentTime()) || 0;
  }

  set currentTime(seconds) {
    if (!this.#started) return;
    this.#player.seekTo(seconds, true);
    this.#emit("timeupdate");
  }

  set playbackRate(rate) {
    this.#rate = rate;
    if (this.#started) this.#player.setPlaybackRate(rate);
  }

  // Chỉ ghi nhớ bài. Khung YouTube được tải khi người nghe bấm phát.
  load(videoId) {
    this.stop();
    this.#videoId = videoId;
  }

  stop() {
    this.#paused = true;
    this.#started = false;
    this.#loadedId = "";
    this.#stopTicking();
    this.#player?.stopVideo?.();
  }

  pause() {
    if (this.#paused) return;
    this.#paused = true;
    this.#stopTicking();
    if (this.#started) this.#player.pauseVideo();
    else {
      // Chưa kịp phát mà đã bấm dừng: bỏ lượt nạp, lần sau nạp lại.
      this.#loadedId = "";
      this.#player?.stopVideo?.();
    }
    this.#emit("pause");
  }

  async play() {
    this.#paused = false;
    this.#emit("play");
    try {
      await this.#prepare();
    } catch {
      if (!this.#paused) this.#fail();
      return;
    }
    // Trong lúc chờ, người nghe có thể đã dừng hoặc đổi sang bài khác.
    if (this.#paused) return;
    if (this.#loadedId === this.#videoId) {
      this.#player.playVideo();
      return;
    }
    this.#loadedId = this.#videoId;
    this.#started = false;
    this.#player.loadVideoById(this.#videoId);
  }

  #fail() {
    this.stop();
    this.#emit("pause");
    this.#emit("error");
  }

  #prepare() {
    this.#ready ??= this.#create().catch((error) => {
      this.#ready = null;
      throw error;
    });
    return this.#ready;
  }

  static #loadApi() {
    if (window.YT?.Player) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      window.onYouTubeIframeAPIReady = resolve;
      script.src = YouTubeAudio.API;
      script.onerror = () => {
        script.remove();
        reject(new Error("Không tải được trình phát YouTube."));
      };
      document.head.append(script);
    });
  }

  async #create() {
    await YouTubeAudio.#loadApi();
    const frame = document.createElement("div");
    this.#host.replaceChildren(frame);
    await new Promise((resolve) => {
      this.#player = new window.YT.Player(frame, {
        width: "100%",
        height: "100%",
        playerVars: { playsinline: 1, rel: 0 },
        events: {
          onReady: resolve,
          onStateChange: ({ data }) => this.#onState(data),
          onError: () => this.#fail(),
          // Điện thoại có thể bắt chạm vào video ở lần phát đầu.
          onAutoplayBlocked: () => this.#onPaused(),
        },
      });
    });
    this.#syncVolume();
  }

  #onPaused() {
    if (this.#paused) return;
    this.#paused = true;
    this.#stopTicking();
    this.#emit("pause");
  }

  #onState(code) {
    // Khung còn báo trạng thái của bài cũ sau khi đã chuyển bài.
    if (!this.#loadedId) return;
    if (code === YouTubeAudio.PLAYING) {
      if (!this.#started) {
        this.#started = true;
        this.#player.setPlaybackRate(this.#rate);
        this.#emit("loadedmetadata");
      }
      this.#startTicking();
      if (this.#paused) {
        this.#paused = false;
        this.#emit("play");
      }
    } else if (code === YouTubeAudio.PAUSED && this.#started) {
      this.#onPaused();
    } else if (code === YouTubeAudio.ENDED && this.#started) {
      this.#paused = true;
      this.#stopTicking();
      this.#emit("ended");
    }
  }

  #startTicking() {
    this.#stopTicking();
    this.#ticker = setInterval(
      () => this.#emit("timeupdate"),
      YouTubeAudio.TICK_MS,
    );
  }

  #stopTicking() {
    clearInterval(this.#ticker);
  }

  #syncVolume() {
    if (!this.#player?.setVolume) return;
    const { volume, muted } = this.#volumeSource;
    this.#player.setVolume(Math.round(volume * 100));
    if (muted) this.#player.mute();
    else this.#player.unMute();
  }
}
