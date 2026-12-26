// Cuộn mượt (Lenis) và chuyển động theo cuộn (GSAP), dùng chung cho cả hai trang.
// Thiếu thư viện thì trang vẫn chạy bình thường, chỉ không có chuyển động.
(() => {
  const { gsap, ScrollTrigger, Lenis } = window;
  if (!gsap || !ScrollTrigger || !Lenis) return;

  gsap.registerPlugin(ScrollTrigger);
  const canMove = window.matchMedia("(prefers-reduced-motion: no-preference)");

  /* ===== Cuộn mượt ===== */
  const lenis = new Lenis({
    autoRaf: true,
    anchors: true,
    allowNestedScroll: true,
  });
  lenis.on("scroll", ScrollTrigger.update);

  // Hộp thoại đang mở thì trang phía sau đứng yên.
  const dialogs = [...document.querySelectorAll("dialog")];
  const syncDialogs = () =>
    dialogs.some((dialog) => dialog.open) ? lenis.stop() : lenis.start();
  dialogs.forEach((dialog) =>
    new MutationObserver(syncDialogs).observe(dialog, {
      attributeFilter: ["open"],
    }),
  );

  // Dữ liệu và ảnh tải xong làm trang dài ra, nên phải đo lại vị trí.
  let refreshTimer = null;
  new ResizeObserver(() => {
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(() => ScrollTrigger.refresh(), 200);
  }).observe(document.body);

  /* ===== Dải phim của slideshow chạy theo cuộn ===== */
  const reel = document.getElementById("slideshow");
  if (reel) {
    gsap.matchMedia().add("(prefers-reduced-motion: no-preference)", () => {
      gsap.fromTo(
        reel,
        { "--reel-scroll": "0px" },
        {
          "--reel-scroll": "-360px",
          ease: "none",
          scrollTrigger: {
            trigger: reel,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        },
      );
    });
  }

  /* ===== Đổi ảnh: khung cũ trượt ra, khung mới kéo vào như cuộn phim ===== */
  let finishSlide = null;

  function slide(image, direction, swap) {
    finishSlide?.();
    if (!canMove.matches || image.hidden || !image.currentSrc) {
      swap();
      return;
    }

    const frame = image.parentElement;
    const film = image.closest(".film");
    const old = image.cloneNode();
    old.removeAttribute("id");
    old.alt = "";
    old.setAttribute("aria-hidden", "true");
    old.className = "slide-old";
    frame.append(old);
    swap();

    let timeline = null;
    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      timeline?.kill();
      old.remove();
      gsap.set(image, { clearProps: "transform" });
      film.style.setProperty("--reel-slide", "0px");
      finishSlide = null;
    };
    finishSlide = finish;

    // Đợi ảnh mới sẵn sàng rồi mới kéo phim, nhưng không đợi mãi khi mạng chậm.
    const ready = image.decode().catch(() => {});
    const timeout = new Promise((resolve) => setTimeout(resolve, 1500));
    Promise.race([ready, timeout]).then(() => {
      if (ended) return;
      // 600px là bội số của 30px, đúng khoảng cách giữa hai lỗ phim.
      timeline = gsap
        .timeline({
          defaults: { duration: 0.7, ease: "power3.inOut" },
          onComplete: finish,
        })
        .fromTo(old, { xPercent: 0 }, { xPercent: -100 * direction }, 0)
        .fromTo(image, { xPercent: 100 * direction }, { xPercent: 0 }, 0)
        .fromTo(
          film,
          { "--reel-slide": "0px" },
          { "--reel-slide": `${-600 * direction}px` },
          0,
        );
    });
  }

  /* ===== Dòng thời gian: đường nối vẽ dần theo cuộn ===== */
  let timelineContext = null;

  function timeline(list) {
    timelineContext?.revert();
    timelineContext = gsap.matchMedia();
    timelineContext.add("(prefers-reduced-motion: no-preference)", () => {
      list.querySelectorAll(".timeline-view li:not(:last-child)").forEach((item) => {
        gsap.fromTo(
          item,
          { "--draw": 0 },
          {
            "--draw": 1,
            ease: "none",
            scrollTrigger: {
              trigger: item,
              start: "top 75%",
              end: "bottom 75%",
              scrub: true,
            },
          },
        );
      });
    });
  }

  window.LoveMotion = { lenis, slide, timeline };
})();
