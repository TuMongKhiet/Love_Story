// Hiệu ứng dựng sẵn. Cách dùng: .claude/skills/hieu-ung/SKILL.md
(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  const ICONS = {
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>',
  };

  // Nút tạm dừng cho hiệu ứng tự chạy lâu hơn 5 giây.
  function pauseButton(labels, onChange) {
    const button = document.createElement("button");
    let paused = false;
    const render = () => {
      button.innerHTML = paused ? ICONS.play : ICONS.pause;
      button.dataset.paused = paused;
      const label = paused ? labels.play : labels.pause;
      if (window.i18n) i18n.attr(button, "aria-label", label);
      else button.setAttribute("aria-label", label);
    };
    button.type = "button";
    button.className = "fx-toggle";
    button.addEventListener("click", () => {
      paused = !paused;
      render();
      onChange(paused);
    });
    render();
    return button;
  }

  function marquee(root) {
    const speed = Number(root.dataset.speed) || 60;
    const view = document.createElement("div");
    const track = document.createElement("div");
    const group = document.createElement("div");
    view.className = "fx-marquee-view";
    track.className = "fx-marquee-track";
    group.className = "fx-marquee-group";
    group.append(...root.childNodes);
    track.append(group);
    view.append(track);

    const toggle = pauseButton(
      { play: "Chạy chữ", pause: "Dừng chữ chạy" },
      (paused) => root.classList.toggle("is-paused", paused),
    );

    root.classList.add("fx-marquee");
    root.append(view, toggle);

    // Lặp nội dung cho đủ lấp khung, rồi dịch đúng một nhóm để vòng lặp liền mạch.
    const layout = () => {
      const width = group.getBoundingClientRect().width;
      if (!width) return;
      const copies = Math.ceil(view.clientWidth / width);
      while (track.children.length - 1 > copies) track.lastChild.remove();
      while (track.children.length - 1 < copies) {
        const copy = group.cloneNode(true);
        copy.setAttribute("aria-hidden", "true");
        copy.inert = true;
        copy.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
        track.append(copy);
      }
      track.style.setProperty("--fx-shift", `${-width}px`);
      track.style.setProperty("--fx-duration", `${width / speed}s`);
    };
    const observer = new ResizeObserver(layout);
    observer.observe(view);
    observer.observe(group);
  }

  function words(root) {
    // Chỉ tách phần tử thuần chữ, để không phá liên kết hay thẻ con.
    if (reduced.matches || root.children.length) return;
    const parts = root.textContent.trim().split(/\s+/);
    root.textContent = "";
    parts.forEach((part, i) => {
      const span = document.createElement("span");
      span.className = "fx-word";
      span.style.setProperty("--i", i);
      span.textContent = part;
      root.append(span, " ");
    });
    root.classList.add("fx-words-ready");
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        root.classList.add("is-shown");
        observer.disconnect();
      },
      { threshold: 0.2 },
    );
    observer.observe(root);
  }

  function magnetic(root) {
    if (!finePointer.matches) return;
    root.classList.add("fx-magnetic");
    let rect = null;
    root.addEventListener("pointerenter", () => {
      rect = root.getBoundingClientRect();
    });
    root.addEventListener("pointermove", (event) => {
      if (!rect || reduced.matches) return;
      const x = (event.clientX - rect.left - rect.width / 2) * 0.25;
      const y = (event.clientY - rect.top - rect.height / 2) * 0.25;
      root.style.translate = `${x}px ${y}px`;
    });
    root.addEventListener("pointerleave", () => {
      rect = null;
      root.style.translate = "";
    });
  }

  function ripple(root) {
    root.classList.add("fx-ripple");
    root.addEventListener("click", (event) => {
      if (reduced.matches) return;
      const rect = root.getBoundingClientRect();
      const size = Math.max(rect.width, rect.height) * 2;
      // Bấm bằng bàn phím không có tọa độ, nên gợn sóng từ giữa nút.
      const keyboard = event.detail === 0;
      const x = keyboard ? rect.width / 2 : event.clientX - rect.left;
      const y = keyboard ? rect.height / 2 : event.clientY - rect.top;
      const dot = document.createElement("span");
      dot.className = "fx-ripple-dot";
      dot.style.cssText = `width:${size}px;height:${size}px;left:${x - size / 2}px;top:${y - size / 2}px`;
      dot.addEventListener("animationend", () => dot.remove());
      root.append(dot);
    });
  }

  const EFFECTS = { marquee, words, magnetic, ripple };
  const done = new WeakMap();

  function init(scope = document) {
    const targets = [...scope.querySelectorAll("[data-fx]")];
    if (scope instanceof Element && scope.matches("[data-fx]")) targets.unshift(scope);
    for (const el of targets) {
      const applied = done.get(el) || new Set();
      done.set(el, applied);
      for (const name of el.dataset.fx.split(/\s+/)) {
        if (!EFFECTS[name] || applied.has(name)) continue;
        applied.add(name);
        EFFECTS[name](el);
      }
    }
  }

  window.LoveFX = { init, pauseButton };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => init());
  } else {
    init();
  }
})();
