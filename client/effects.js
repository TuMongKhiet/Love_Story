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

  // Mỗi mùa một hình rơi: cánh hoa, cánh phượng lẫn lá me, lá khô, bông tuyết.
  const petalShape = (ctx, size) => {
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(size, -size * 0.2, 0, size);
    ctx.quadraticCurveTo(-size, -size * 0.2, 0, -size);
    ctx.fill();
  };
  const SHAPES = {
    xuan: petalShape,
    ha(ctx, size, i) {
      if (i % 3 !== 1) {
        petalShape(ctx, size * 0.9);
        return;
      }
      ctx.beginPath();
      ctx.ellipse(0, 0, size * 0.7, size * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
    },
    thu(ctx, size) {
      const s = size * 1.25;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.bezierCurveTo(s * 0.8, -s * 0.5, s * 0.6, s * 0.6, 0, s);
      ctx.bezierCurveTo(-s * 0.6, s * 0.6, -s * 0.8, -s * 0.5, 0, -s);
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.9);
      ctx.lineTo(0, s * 1.5);
      ctx.stroke();
    },
    dong(ctx, size, i) {
      if (i % 4) {
        ctx.beginPath();
        ctx.arc(0, 0, size * 0.36, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      ctx.lineWidth = 1.3;
      ctx.lineCap = "round";
      ctx.beginPath();
      for (let arm = 0; arm < 6; arm++) {
        const x = Math.cos((arm * Math.PI) / 3) * size;
        const y = Math.sin((arm * Math.PI) / 3) * size;
        ctx.moveTo(0, 0);
        ctx.lineTo(x, y);
        for (const side of [-1, 1]) {
          const a = ((arm + side * 0.75) * Math.PI) / 3;
          ctx.moveTo(x * 0.55, y * 0.55);
          ctx.lineTo(x * 0.55 + Math.cos(a) * size * 0.32, y * 0.55 + Math.sin(a) * size * 0.32);
        }
      }
      ctx.stroke();
    },
  };

  function petals(root) {
    const count = Math.min(Number(root.dataset.count) || 24, 80);
    const canvas = document.createElement("canvas");
    canvas.className = "fx-petals-canvas";
    canvas.setAttribute("aria-hidden", "true");
    root.classList.add("fx-petals");
    root.prepend(canvas);
    root.append(
      pauseButton(
        { play: "Chạy hiệu ứng mùa", pause: "Dừng hiệu ứng mùa" },
        (value) => {
          paused = value;
          update();
        },
      ),
    );

    const ctx = canvas.getContext("2d");
    const css = getComputedStyle(root);
    let colors = [];
    let shape = SHAPES.xuan;
    const readSeason = () => {
      colors = ["#ecb3c3", "#dd8ba3", "#e2698c"].map(
        (fallback, i) => css.getPropertyValue(`--fx-${i + 1}`).trim() || fallback,
      );
      shape = SHAPES[document.documentElement.dataset.season] || SHAPES.xuan;
    };
    readSeason();
    document.addEventListener("season:change", readSeason);
    const random = (min, max) => min + Math.random() * (max - min);
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let visible = false;
    let paused = false;

    const items = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      size: random(5, 11),
      fall: random(18, 42),
      sway: random(10, 28),
      phase: random(0, Math.PI * 2),
      spin: random(-0.8, 0.8),
    }));

    const draw = (now) => {
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
      last = now;
      ctx.clearRect(0, 0, width, height);
      // Màn hình hẹp thì rơi thưa hơn, để không rối chữ.
      const shown = items.slice(0, Math.ceil(width / 26));
      for (const [i, p] of shown.entries()) {
        p.y += (p.fall * dt) / height;
        if (p.y * height > height + 20) {
          p.y = -20 / height;
          p.x = Math.random();
        }
        const t = now / 1000;
        ctx.save();
        ctx.translate(p.x * width + Math.sin(t * 0.8 + p.phase) * p.sway, p.y * height);
        ctx.rotate(p.phase + t * p.spin);
        if (shape !== SHAPES.dong) ctx.scale(1, 0.55 + 0.35 * Math.sin(t + p.phase));
        ctx.fillStyle = ctx.strokeStyle = colors[i % colors.length];
        shape(ctx, p.size, i);
        ctx.restore();
      }
      frame = requestAnimationFrame(draw);
    };

    // Chỉ vẽ khi khối đang hiện trên màn hình. Trình duyệt tự dừng khi ẩn tab.
    const update = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (visible && !paused && width && height && !reduced.matches) {
        frame = requestAnimationFrame(draw);
      }
    };

    new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      update();
    }).observe(root);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    }).observe(root);
    reduced.addEventListener("change", update);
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

  const EFFECTS = { marquee, words, petals, magnetic, ripple };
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

  window.LoveFX = { init };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => init());
  } else {
    init();
  }
})();
