// Hiệu ứng theo mùa của trang chính: hoa, lá, tuyết rơi suốt trang, đáp xuống khung ảnh,
// cùng một luồng gió làm lay cành cây, xích đu và khói bếp.
(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const TAU = Math.PI * 2;
  const random = (min, max) => min + Math.random() * (max - min);
  const pickOne = (list) => list[Math.floor(Math.random() * list.length)];

  /* ===== Hình vẽ sẵn, mỗi hình nằm trong ô 100 x 100 quanh gốc tọa độ ===== */
  function vein(ctx, color, width, draw) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    draw();
    ctx.stroke();
  }

  // Cánh đào: gốc đậm, mép nhạt, đầu cánh khuyết.
  const blossomPetal = (edge, base) => (ctx) => {
    const fill = ctx.createRadialGradient(0, 42, 4, 0, 0, 78);
    fill.addColorStop(0, base);
    fill.addColorStop(0.45, edge);
    fill.addColorStop(1, "#fff4f6");
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, 46);
    ctx.bezierCurveTo(-30, 30, -44, -14, -20, -40);
    ctx.quadraticCurveTo(-9, -48, 0, -34);
    ctx.quadraticCurveTo(9, -48, 20, -40);
    ctx.bezierCurveTo(44, -14, 30, 30, 0, 46);
    ctx.fill();
    vein(ctx, "rgba(190, 60, 100, 0.22)", 1.6, () => {
      for (const x of [-20, -8, 8, 20]) {
        ctx.moveTo(0, 38);
        ctx.quadraticCurveTo(x * 0.9, 8, x, -20);
      }
    });
  };

  // Cánh phượng: cuống mảnh, phiến xòe tròn, mép gợn.
  const flamePetal = (light, dark) => (ctx) => {
    const fill = ctx.createLinearGradient(-20, -40, 14, 46);
    fill.addColorStop(0, light);
    fill.addColorStop(0.7, dark);
    fill.addColorStop(1, "#ffc861");
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-3, 47);
    ctx.bezierCurveTo(-4, 24, -40, 14, -37, -14);
    ctx.quadraticCurveTo(-36, -30, -24, -33);
    ctx.quadraticCurveTo(-18, -46, -6, -41);
    ctx.quadraticCurveTo(6, -49, 16, -39);
    ctx.quadraticCurveTo(31, -38, 34, -20);
    ctx.bezierCurveTo(42, 8, 4, 22, 3, 47);
    ctx.fill();
    vein(ctx, "rgba(110, 10, 10, 0.28)", 1.6, () => {
      for (const x of [-24, -11, 2, 14, 25]) {
        ctx.moveTo(0, 24);
        ctx.quadraticCurveTo(x * 0.8, 2, x, -26);
      }
    });
  };

  const leaflet = (ctx) => {
    const fill = ctx.createLinearGradient(-14, 0, 14, 0);
    fill.addColorStop(0, "#2f8a58");
    fill.addColorStop(0.5, "#2f8a58");
    fill.addColorStop(0.5, "#57ab6c");
    fill.addColorStop(1, "#6fbd7f");
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(0, 0, 13, 38, 0, 0, TAU);
    ctx.fill();
    vein(ctx, "rgba(20, 70, 45, 0.5)", 1.8, () => {
      ctx.moveTo(0, 46);
      ctx.lineTo(0, -34);
    });
  };

  // Lá khô: hai nửa phiến sáng tối khác nhau, gân lông chim, vài đốm úa.
  const dryLeaf = (light, dark, veinColor, width) => (ctx) => {
    const outline = (side) => {
      ctx.beginPath();
      ctx.moveTo(0, -47);
      ctx.bezierCurveTo(side * width, -30, side * width * 1.15, 12, 0, 34);
      ctx.closePath();
    };
    for (const [side, from, to] of [
      [-1, light, dark],
      [1, dark, light],
    ]) {
      const fill = ctx.createLinearGradient(0, -47, side * width, 34);
      fill.addColorStop(0, from);
      fill.addColorStop(1, to);
      ctx.fillStyle = fill;
      outline(side);
      ctx.fill();
      ctx.save();
      outline(side);
      ctx.clip();
      ctx.fillStyle = "rgba(80, 30, 8, 0.2)";
      for (const [x, y, r] of [
        [16, -8, 5],
        [9, 14, 3],
        [22, -20, 3],
      ]) {
        ctx.beginPath();
        ctx.arc(side * x, y + side * 5, r, 0, TAU);
        ctx.fill();
      }
      vein(ctx, veinColor, 1.3, () => {
        for (let y = -30; y < 26; y += 10) {
          ctx.moveTo(0, y + 6);
          ctx.quadraticCurveTo(side * width * 0.4, y + 2, side * width, y - 10);
        }
      });
      ctx.restore();
    }
    vein(ctx, veinColor, 2.6, () => {
      ctx.moveTo(0, -44);
      ctx.lineTo(0, 34);
      ctx.quadraticCurveTo(1, 42, 6, 48);
    });
  };

  const snowBlob = (core) => (ctx) => {
    const fill = ctx.createRadialGradient(-6, -8, 0, 0, 0, 46);
    fill.addColorStop(0, "#ffffff");
    fill.addColorStop(core, "rgba(255, 255, 255, 0.95)");
    fill.addColorStop(0.78, "rgba(150, 178, 212, 0.38)");
    fill.addColorStop(1, "rgba(150, 178, 212, 0)");
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, TAU);
    ctx.fill();
  };

  const snowCrystal = (ctx) => {
    for (let arm = 0; arm < 6; arm++) {
      ctx.save();
      ctx.rotate((arm * TAU) / 6);
      vein(ctx, "#7f9dc4", 5, () => {
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -45);
        for (const [y, length] of [
          [-17, 10],
          [-29, 13],
        ]) {
          for (const side of [-1, 1]) {
            ctx.moveTo(0, y);
            ctx.lineTo(side * length, y - length * 0.75);
          }
        }
      });
      ctx.restore();
    }
  };

  // Trái tim: khối tròn nhờ màu đậm dần về đáy và một vệt sáng.
  const heart = (light, dark) => (ctx) => {
    const fill = ctx.createRadialGradient(-14, -18, 4, 0, 4, 58);
    fill.addColorStop(0, light);
    fill.addColorStop(1, dark);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, 42);
    ctx.bezierCurveTo(-18, 26, -45, 8, -44, -16);
    ctx.bezierCurveTo(-43, -42, -10, -46, 0, -22);
    ctx.bezierCurveTo(10, -46, 43, -42, 44, -16);
    ctx.bezierCurveTo(45, 8, 18, 26, 0, 42);
    ctx.fill();
    vein(ctx, "rgba(255, 255, 255, 0.6)", 6, () => {
      ctx.moveTo(-31, -14);
      ctx.quadraticCurveTo(-30, -28, -19, -30);
    });
  };

  // Bong bóng: lòng trong suốt, viền ngả hai màu của mùa, hai vệt phản sáng.
  const bubble = (first, second) => (ctx) => {
    const film = ctx.createRadialGradient(0, 0, 22, 0, 0, 46);
    film.addColorStop(0, "rgba(255, 255, 255, 0.08)");
    film.addColorStop(0.7, "rgba(255, 255, 255, 0.28)");
    film.addColorStop(1, "rgba(255, 255, 255, 0.5)");
    ctx.fillStyle = film;
    ctx.beginPath();
    ctx.arc(0, 0, 46, 0, TAU);
    ctx.fill();
    const rim = ctx.createLinearGradient(-40, -40, 40, 40);
    rim.addColorStop(0, first);
    rim.addColorStop(0.5, second);
    rim.addColorStop(1, first);
    ctx.strokeStyle = rim;
    ctx.globalAlpha = 0.28;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, 41, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 45, 0, TAU);
    ctx.stroke();
    ctx.globalAlpha = 1;
    vein(ctx, "rgba(255, 255, 255, 0.95)", 6, () => {
      ctx.arc(0, 0, 32, Math.PI * 1.08, Math.PI * 1.38);
    });
    vein(ctx, "rgba(255, 255, 255, 0.7)", 4, () => {
      ctx.arc(0, 0, 34, Math.PI * 0.18, Math.PI * 0.3);
    });
  };

  // Hai loại bay cùng hạt của mọi mùa, chỉ đổi màu. fall âm là bay lên.
  const HEART = {
    size: [17, 30],
    fall: [20, 38],
    flutter: 24,
    weight: 0.8,
    flat: 0.6,
    upright: true,
  };
  const BUBBLE = {
    size: [16, 42],
    fall: [-16, -34],
    flutter: 16,
    weight: 0.9,
    round: true,
    floats: true,
  };
  const COMPANIONS = {
    xuan: {
      hearts: [
        ["#f8a9bf", "#cf3f6e"],
        ["#ffd0dc", "#e87a9a"],
      ],
      rim: ["#d9527c", "#b77fd0"],
    },
    ha: {
      hearts: [
        ["#ff8a6a", "#c8241b"],
        ["#8fd0a0", "#1f7a52"],
      ],
      rim: ["#1f8a5c", "#e0563a"],
    },
    thu: {
      hearts: [
        ["#f7a452", "#b8430f"],
        ["#fbd27a", "#dd8a1e"],
      ],
      rim: ["#c8590f", "#e0a52a"],
    },
    dong: {
      hearts: [
        ["#e8839a", "#b8324f"],
        ["#a9c2ea", "#4a69a8"],
      ],
      rim: ["#4a74b4", "#9a86cc"],
    },
  };

  // weight: gió đẩy mạnh hay nhẹ. flutter: chao qua lại khi rơi. flat: độ dẹt khi nằm yên.
  const SEASONS = {
    xuan: {
      shapes: [
        blossomPetal("#fbc6d3", "#d9527c"),
        blossomPetal("#f7a9bd", "#c93d6b"),
        blossomPetal("#fddbe3", "#e2698c"),
      ],
      size: [14, 25],
      fall: [26, 46],
      flutter: 30,
      weight: 1.1,
      density: 1,
      flat: 0.4,
    },
    ha: {
      shapes: [
        flamePetal("#f4583a", "#d42a1e"),
        flamePetal("#e8402c", "#b91c1c"),
        leaflet,
      ],
      size: [15, 27],
      fall: [30, 54],
      flutter: 26,
      weight: 0.9,
      density: 0.85,
      flat: 0.4,
    },
    thu: {
      shapes: [
        dryLeaf("#f6b04a", "#dd6f1b", "rgba(120, 50, 10, 0.55)", 34),
        dryLeaf("#e07a26", "#a83c10", "rgba(80, 25, 5, 0.55)", 40),
        dryLeaf("#c9531c", "#8a2c10", "rgba(60, 18, 5, 0.6)", 28),
        dryLeaf("#f9cf6a", "#e09a2c", "rgba(130, 70, 10, 0.5)", 36),
      ],
      size: [17, 31],
      fall: [32, 58],
      flutter: 52,
      weight: 1,
      density: 0.75,
      flat: 0.34,
    },
    dong: {
      shapes: [snowBlob(0.45), snowBlob(0.3), snowBlob(0.5), snowCrystal],
      size: [8, 20],
      fall: [24, 50],
      flutter: 14,
      weight: 0.8,
      density: 1.7,
      flat: 0.55,
      round: true,
    },
  };

  const sprites = {};
  function toSprite(shape, back) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 100;
    const ctx = canvas.getContext("2d");
    ctx.translate(50, 50);
    shape(ctx);
    // Mặt sau tối hơn một chút, để thấy được lúc cánh hoa lật.
    if (back) {
      ctx.globalCompositeOperation = "source-atop";
      ctx.fillStyle = "rgba(60, 20, 20, 0.2)";
      ctx.fillRect(-50, -50, 100, 100);
    }
    return canvas;
  }

  const companions = {};
  function companionSprites(name) {
    const { hearts, rim } = COMPANIONS[name];
    return (companions[name] ||= {
      hearts: hearts.map((colors) => {
        const shape = heart(...colors);
        return [toSprite(shape), toSprite(shape, true)];
      }),
      bubbles: [[toSprite(bubble(...rim))]],
    });
  }

  function seasonSprites(name) {
    return (sprites[name] ||= SEASONS[name].shapes.map((shape) =>
      [false, true].map((back) =>
        toSprite(shape, back && !SEASONS[name].round),
      ),
    ));
  }

  const root = document.documentElement;
  const seasonName = () =>
    SEASONS[root.dataset.season] ? root.dataset.season : "xuan";

  /* ===== Gió: nhịp nhẹ liên tục, thỉnh thoảng có một cơn mạnh ===== */
  const wind = { speed: 0, gust: 0, start: 6, length: 3, power: 80 };
  function updateWind(time) {
    const progress = (time - wind.start) / wind.length;
    if (progress > 1) {
      wind.start = time + random(9, 17);
      wind.length = random(2.4, 4);
      wind.power = random(60, 115) * (Math.random() < 0.75 ? -1 : 1);
    }
    wind.gust =
      progress > 0 && progress < 1
        ? wind.power * Math.sin(progress * Math.PI) ** 2
        : 0;
    wind.speed =
      12 * Math.sin(time * 0.23) + 8 * Math.sin(time * 0.61 + 1) + wind.gust;
  }

  /* ===== Chỗ đáp: mép trên của khung ảnh và thẻ ===== */
  // Lớp đọng sẵn trên mép: tuyết thành dải, hoa lá thành vài cụm nhỏ.
  function createPile(reach) {
    const season = seasonName();
    const { round, size } = SEASONS[season];
    if (round) {
      const count = Math.max(2, Math.round(reach / 8));
      const bumps = Array.from({ length: count + 1 }, (_, i) => {
        const edge = Math.min(1, Math.min(i, count - i) / 2.5);
        const wave =
          0.62 + 0.38 * Math.sin(i * 0.5 + reach) * Math.cos(i * 0.21);
        return edge * wave * random(0.85, 1.15);
      });
      return { season, reach, bumps };
    }
    const items = [];
    for (let i = 0; i < Math.max(1, Math.round(reach / 90)); i++) {
      const center = random(-0.92, 0.92) * reach;
      const many = 1 + Math.floor(Math.random() * 4);
      for (let k = 0; k < many; k++) {
        const x = center + random(-1.1, 1.1) * size[1];
        items.push({
          x: Math.max(-reach, Math.min(reach, x)),
          size: random(size[0] * 1.1, size[1]),
          turn: random(0, TAU),
          lean: random(-0.3, 0.3),
          sprite: pickOne(seasonSprites(season))[Math.random() < 0.4 ? 1 : 0],
        });
      }
    }
    return { season, reach, items };
  }

  function drawPiles(ctx, layer, time) {
    const { flat } = SEASONS[seasonName()];
    for (const { x, y, angle, pile } of ledges.values()) {
      const top = y - scrollY;
      if (top < -80 || top > layer.height + 80) continue;
      ctx.save();
      ctx.translate(x, top);
      ctx.rotate(angle);
      if (pile.bumps) {
        drawSnow(ctx, pile, time);
      } else {
        for (const p of pile.items) {
          ctx.save();
          ctx.translate(p.x, -p.size * flat * 0.34);
          ctx.rotate(p.lean);
          ctx.scale(1.15, flat);
          ctx.rotate(p.turn);
          ctx.drawImage(p.sprite, -p.size / 2, -p.size / 2, p.size, p.size);
          ctx.restore();
        }
      }
      ctx.restore();
    }
  }

  function drawSnow(ctx, pile, time) {
    // Tuyết dày dần trong nửa phút đầu kể từ lúc khung hiện ra.
    pile.since ??= time;
    const { bumps, reach } = pile;
    const height = 9 + 7 * Math.min(1, (time - pile.since) / 30);
    const step = (reach * 2) / (bumps.length - 1);
    ctx.beginPath();
    ctx.moveTo(-reach, 3);
    for (let i = 0; i < bumps.length - 1; i++) {
      const x = -reach + i * step;
      const middle = (bumps[i] + bumps[i + 1]) / 2;
      ctx.quadraticCurveTo(
        x,
        -bumps[i] * height,
        x + step / 2,
        -middle * height,
      );
    }
    ctx.lineTo(reach, 3);
    const fill = ctx.createLinearGradient(0, -height, 0, 2);
    fill.addColorStop(0, "#ffffff");
    fill.addColorStop(1, "#eaf2fb");
    ctx.fillStyle = fill;
    ctx.shadowColor = "rgba(60, 90, 145, 0.35)";
    ctx.shadowBlur = 4;
    ctx.fill();
  }

  const LEDGES =
    "main .film:not(.reel-band), main .player, main .upcoming-next, main .person-photo, main .album-grid:not(.is-list) .album-card";
  let ledges = new Map();
  function measureLedges() {
    const next = new Map();
    for (const el of document.querySelectorAll(LEDGES)) {
      const width = el.offsetWidth;
      if (!width) continue;
      const rect = el.getBoundingClientRect();
      const matrix = new DOMMatrix(getComputedStyle(el).transform);
      const angle = Math.atan2(matrix.b, matrix.a);
      const half = el.offsetHeight / 2;
      const ledge = ledges.get(el) || { pile: null };
      ledge.x = rect.left + rect.width / 2 + Math.sin(angle) * half;
      ledge.y = rect.top + rect.height / 2 - Math.cos(angle) * half + scrollY;
      ledge.reach = (width / 2) * Math.cos(angle) - 10;
      ledge.angle = angle;
      const { pile } = ledge;
      if (
        pile?.season !== seasonName() ||
        Math.abs(pile.reach - ledge.reach) > 20
      ) {
        ledge.pile = createPile(ledge.reach);
      }
      next.set(el, ledge);
    }
    ledges = next;
  }
  const ledgeY = (ledge, x) => ledge.y + (x - ledge.x) * Math.tan(ledge.angle);

  const pointer = { x: -999, y: -999, vx: 0, vy: 0 };

  const POP_TIME = 0.32;
  function drawPop(ctx, p, progress) {
    ctx.translate(p.x, p.y);
    ctx.globalAlpha = p.alpha * (1 - progress);
    ctx.strokeStyle = COMPANIONS[seasonName()].rim[0];
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    ctx.beginPath();
    const inner = (p.size / 2) * (0.8 + progress * 0.5);
    for (let i = 0; i < 8; i++) {
      const angle = p.phase + (i * TAU) / 8;
      ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      ctx.lineTo(Math.cos(angle) * (inner + 4), Math.sin(angle) * (inner + 4));
    }
    ctx.stroke();
  }

  /* ===== Một lớp hạt rơi ===== */
  // page: phủ cả trang, cuộn theo và đáp xuống khung. touch: hạt né chuột, bong bóng vỡ.
  function createLayer(canvas, { page, touch, amount, paint }) {
    const ctx = canvas.getContext("2d");
    const layer = { width: 0, height: 0, visible: page };
    let items = [];

    const reset = (p, anywhere) => {
      const { kind, art } = p;
      // Lớp gần to, nhanh và cuộn theo trang. Lớp xa nhỏ, chậm và mờ.
      p.depth = Math.random() ** 1.6;
      p.size = kind.size[0] + (kind.size[1] - kind.size[0]) * p.depth;
      p.fall = kind.fall[0] + (kind.fall[1] - kind.fall[0]) * p.depth;
      p.x = random(-20, layer.width + 20);
      const edge = kind.floats ? layer.height + 30 : -30;
      p.y = anywhere ? random(-30, layer.height) : edge;
      p.pop = 0;
      p.life = random(0.05, 0.6) * layer.height;
      p.vx = 0;
      p.vy = 0;
      p.phase = random(0, TAU);
      p.rhythm = random(1.1, 1.9);
      p.turn = random(0, TAU);
      p.spin = random(-0.9, 0.9);
      p.flip = random(0.7, 1.7);
      p.sprite = pickOne(art);
      p.rest = null;
      p.alpha = 0.5 + 0.45 * p.depth;
      // Bông sáu cánh chỉ đẹp khi đủ to, nên phần lớn tuyết là hạt tròn.
      if (art.length === 4 && kind.round && p.sprite === art[3]) {
        if (Math.random() < 0.6) p.sprite = art[0];
        else p.size += 6;
      }
      return p;
    };

    layer.reseed = () => {
      const name = seasonName();
      const total = amount(layer.width, layer.height);
      const { hearts, bubbles } = companionSprites(name);
      items = [
        [SEASONS[name], seasonSprites(name), total * SEASONS[name].density],
        [HEART, hearts, total * 0.22],
        [BUBBLE, bubbles, total * 0.2],
      ].flatMap(([kind, art, count]) =>
        Array.from({ length: Math.round(count) }, () =>
          reset({ kind, art }, true),
        ),
      );
    };

    layer.resize = () => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      const ratio = Math.min(devicePixelRatio || 1, 2);
      // Thanh địa chỉ điện thoại co giãn chỉ đổi chiều cao, không cần rải lại hạt.
      const spread = Math.abs(width - layer.width) > 40 || !items.length;
      layer.width = width;
      layer.height = height;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      if (spread) layer.reseed();
      layer.draw(performance.now() / 1000);
    };

    layer.thin = () => {
      items = items.filter((_, i) => i % 5 < 3);
    };

    layer.step = (time, dt, scrolled) => {
      const { width, height } = layer;
      const origin = touch && !page ? canvas.getBoundingClientRect() : null;
      const pointerX = pointer.x - (origin?.left ?? 0);
      const pointerY = pointer.y - (origin?.top ?? 0);
      for (const p of items) {
        const { kind } = p;
        if (p.pop) {
          if (time - p.pop > POP_TIME) reset(p, false);
          continue;
        }
        if (p.rest) {
          const { ledge, x } = p.rest;
          p.x = ledge.x + x;
          p.y = ledgeY(ledge, p.x) - scrollY;
          const left = p.rest.until - time;
          p.fade = Math.min(1, Math.max(0, left / 1.5));
          const blown =
            !kind.round && Math.abs(wind.gust) > 45 && Math.random() < dt * 1.2;
          if (blown) {
            // Bị gió cuốn đi tiếp, không đáp lại ngay chỗ cũ.
            p.rest = null;
            p.vy = -40;
            p.skip = time + 1.5;
          } else if (left <= 0 || p.y < -60 || p.y > height + 60) {
            reset(p, p.y < -60 || p.y > height + 60);
            if (left <= 0) p.y = -30;
          }
          continue;
        }

        const beat = time * p.rhythm + p.phase;
        const near = 0.5 + 0.5 * p.depth;
        let pushX = 0;
        let pushY = 0;
        if (touch) {
          const dx = p.x - pointerX;
          const dy = p.y - pointerY;
          const distance = Math.hypot(dx, dy);
          // Chạm chuột vào thì bong bóng vỡ.
          if (kind.floats && distance < p.size / 2 + 4) {
            p.pop = time;
            continue;
          }
          if (distance < 120) {
            const force = (1 - distance / 120) * near;
            pushX = pointer.vx * force * 0.5;
            pushY = pointer.vy * force * 0.35;
          }
        }
        const targetX =
          wind.speed * kind.weight * near +
          Math.cos(beat) * kind.flutter +
          pushX;
        // Rơi nhanh nhất ở giữa mỗi nhịp chao, gần như khựng lại ở hai đầu.
        const targetY = p.fall * (0.55 + 0.75 * Math.cos(beat) ** 2) + pushY;
        const ease = Math.min(1, dt * 3);
        p.vx += (targetX - p.vx) * ease;
        p.vy += (targetY - p.vy) * ease;
        const before = p.y;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (kind.upright) p.turn = 0.35 * Math.sin(beat);
        else if (kind.floats) p.turn = 0.12 * Math.sin(beat);
        else p.turn += (p.spin + p.vx * 0.006) * dt;
        if (kind.floats && p.y < p.life) {
          p.pop = time;
          continue;
        }

        if (page && p.depth > 0.35 && p.vy > 0 && !(p.skip > time)) {
          for (const ledge of ledges.values()) {
            if (Math.abs(p.x - ledge.x) > ledge.reach) continue;
            const y = ledgeY(ledge, p.x) - scrollY;
            if (before <= y && p.y >= y && Math.random() < 0.6) {
              // Bông tuyết chạm mép thì tan vào lớp tuyết đọng.
              if (kind.round) {
                reset(p, false);
                break;
              }
              p.rest = {
                ledge,
                x: p.x - ledge.x,
                until: time + random(7, 16),
                lean: random(-0.25, 0.25),
              };
              p.y = y;
              p.fade = 1;
              break;
            }
          }
        }

        p.y -= scrolled * (0.35 + 0.65 * p.depth);
        if (p.x < -40) p.x = width + 30;
        else if (p.x > width + 40) p.x = -30;
        if (scrolled && (p.y < -60 || p.y > height + 60)) {
          // Cuộn nhanh thì nối vòng, để hạt vẫn rải đều chứ không dồn thành hàng.
          const span = height + 120;
          p.y = ((((p.y + 60) % span) + span) % span) - 60;
        } else if (!kind.floats && p.y > height + 40) {
          reset(p, false);
        }
      }
    };

    layer.draw = (time) => {
      ctx.clearRect(0, 0, layer.width, layer.height);
      paint?.(ctx, layer, time);
      if (reduced.matches) return;
      for (const p of items) {
        const { kind } = p;
        const half = p.size / 2;
        ctx.save();
        if (p.pop) {
          drawPop(ctx, p, (time - p.pop) / POP_TIME);
        } else if (p.rest) {
          ctx.globalAlpha = p.alpha * p.fade;
          ctx.translate(p.x, p.y - half * kind.flat * 0.7);
          ctx.rotate(p.rest.ledge.angle + (kind.round ? 0 : p.rest.lean));
          ctx.scale(1.15, kind.flat);
          if (!kind.round && !kind.upright) ctx.rotate(p.turn);
          ctx.drawImage(p.sprite[0], -half, -half, p.size, p.size);
        } else if (kind.round) {
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.turn);
          if (kind.floats) {
            // Màng bong bóng rung nhẹ, lúc bẹt ngang lúc bẹt dọc.
            const wobble = 0.045 * Math.sin(time * 3 + p.phase);
            ctx.scale(1 + wobble, 1 - wobble);
          }
          ctx.drawImage(p.sprite[0], -half, -half, p.size, p.size);
        } else {
          // Lật trong không gian: bề ngang co theo cos, qua mặt sau thì đổi hình.
          const tilt = Math.cos(time * p.flip + p.phase);
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.turn - p.vx * 0.006);
          ctx.scale(Math.max(kind.upright ? 0.35 : 0.12, Math.abs(tilt)), 1);
          ctx.drawImage(
            p.sprite[tilt < 0 ? 1 : 0],
            -half,
            -half,
            p.size,
            p.size,
          );
        }
        ctx.restore();
      }
    };
    return layer;
  }

  /* ===== Cảnh cuối trang: xích đu và khói bếp vẽ khớp với tranh nền ===== */
  const SCENE = { width: 1440, height: 460, focus: 0.66 };
  function paintScene(ctx, layer, time) {
    const scale = Math.max(
      layer.width / SCENE.width,
      layer.height / SCENE.height,
    );
    const css = getComputedStyle(ctx.canvas);
    ctx.save();
    ctx.translate(
      (layer.width - SCENE.width * scale) * SCENE.focus,
      layer.height - SCENE.height * scale,
    );
    ctx.scale(scale, scale);

    const swing = reduced.matches
      ? 0
      : 0.09 * Math.sin(time * 1.7) + wind.speed * 0.0016;
    ctx.save();
    ctx.translate(904, 164);
    ctx.rotate(-swing);
    ctx.strokeStyle = css.getPropertyValue("--swing-rope");
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (const x of [-12, 12]) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 95);
    }
    ctx.stroke();
    ctx.fillStyle = css.getPropertyValue("--swing-seat");
    ctx.fillRect(-17, 94, 34, 4);
    ctx.restore();

    if (["thu", "dong"].includes(seasonName())) {
      const drift = reduced.matches ? 0 : wind.speed;
      const clock = reduced.matches ? 0 : time * 0.13;
      ctx.fillStyle = "#fff";
      for (let i = 0; i < 7; i++) {
        const life = (clock + i / 7) % 1;
        ctx.globalAlpha = 0.6 * Math.min(1, life * 6) * (1 - life);
        ctx.beginPath();
        ctx.arc(
          1051 + life * (16 + drift * 0.9) + Math.sin(life * 9 + i) * 3,
          204 - life * 92,
          4 + life * 15,
          0,
          TAU,
        );
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /* ===== Khởi động ===== */
  function start() {
    const pageCanvas = document.createElement("canvas");
    pageCanvas.className = "season-air";
    pageCanvas.setAttribute("aria-hidden", "true");
    document.body.prepend(pageCanvas);

    const sceneRoot = document.querySelector(".season-scene");
    const sceneCanvas = document.createElement("canvas");
    sceneCanvas.className = "season-scene-canvas";
    sceneCanvas.setAttribute("aria-hidden", "true");
    sceneRoot.prepend(sceneCanvas);

    const page = createLayer(pageCanvas, {
      page: true,
      touch: true,
      paint: (ctx, layer, time) => {
        if (!reduced.matches) drawPiles(ctx, layer, time);
      },
      amount: (width, height) =>
        Math.min(52, Math.max(13, (width * height) / 25000)),
    });
    const scene = createLayer(sceneCanvas, {
      page: false,
      amount: (width) => Math.min(18, Math.max(7, width / 70)),
      paint: paintScene,
    });

    // Ô đếm ngày có nền đậm che mất lớp rơi của trang, nên có lớp riêng bên trong.
    const upcoming = document.getElementById("upcomingList");
    const cardCanvas = document.createElement("canvas");
    cardCanvas.className = "upcoming-air";
    cardCanvas.setAttribute("aria-hidden", "true");
    const card = createLayer(cardCanvas, {
      page: false,
      touch: true,
      amount: (width, height) =>
        Math.min(22, Math.max(8, (width * height) / 11000)),
    });
    // Danh sách được vẽ lại khi đổi ngôn ngữ hoặc sang ngày, nên gắn lại khung vẽ.
    const placeCard = () => {
      const host = upcoming.querySelector(".upcoming-next");
      if (host && cardCanvas.parentNode !== host) host.prepend(cardCanvas);
    };
    placeCard();
    new MutationObserver(placeCard).observe(upcoming, { childList: true });

    const layers = [page, scene, card];
    const branch = document.querySelector(".season-branch");

    let paused = false;
    let frame = 0;
    let last = 0;
    let time = 0;
    let lastScroll = scrollY;
    let measured = -9;
    let slowFrames = 0;
    let thinned = 0;

    const tick = (now) => {
      frame = requestAnimationFrame(tick);
      const gap = last ? (now - last) / 1000 : 0;
      const dt = Math.min(gap, 0.05);
      last = now;
      time += dt;

      // Máy yếu thì bớt hạt, tối đa hai lần.
      slowFrames = gap > 0.03 ? slowFrames + 1 : Math.max(0, slowFrames - 0.5);
      if (slowFrames > 45 && thinned < 2) {
        thinned++;
        slowFrames = 0;
        layers.forEach((layer) => layer.thin());
      }

      if (time - measured > 1.5) {
        measured = time;
        measureLedges();
      }
      updateWind(time);
      pointer.vx *= 0.92;
      pointer.vy *= 0.92;
      const scrolled = scrollY - lastScroll;
      lastScroll = scrollY;
      for (const layer of layers) {
        if (!layer.visible) continue;
        layer.step(time, dt, layer === page ? scrolled : 0);
        layer.draw(time);
      }
      const sway =
        Math.sin(time * 0.9) * 0.7 +
        Math.sin(time * 2.3) * 0.25 -
        wind.speed * 0.022;
      branch.style.rotate = `${sway.toFixed(3)}deg`;
    };

    const update = () => {
      cancelAnimationFrame(frame);
      last = 0;
      lastScroll = scrollY;
      if (paused || reduced.matches)
        layers.forEach((layer) => layer.draw(time));
      else frame = requestAnimationFrame(tick);
    };

    // Hai nút, đầu trang và cuối trang, cùng điều khiển một hiệu ứng.
    const labels = { play: "Chạy hiệu ứng mùa", pause: "Dừng hiệu ứng mùa" };
    const buttons = [document.querySelector(".hero-stage"), sceneRoot].map(
      (host) => {
        const button = LoveFX.pauseButton(labels, (value) => {
          if (value === paused) return;
          paused = value;
          for (const other of buttons) {
            if (other !== button) other.click();
          }
          // Đứng yên giữa trang khi cuộn trông như vết bẩn, nên ẩn hẳn lớp rơi.
          pageCanvas.hidden = cardCanvas.hidden = paused;
          update();
        });
        host.append(button);
        return button;
      },
    );

    new ResizeObserver(() => page.resize()).observe(pageCanvas);
    new ResizeObserver(() => scene.resize()).observe(sceneCanvas);
    new ResizeObserver(() => card.resize()).observe(cardCanvas);
    for (const [layer, element] of [
      [scene, sceneRoot],
      [card, cardCanvas],
    ]) {
      new IntersectionObserver((entries) => {
        layer.visible = entries.at(-1).isIntersecting;
      }).observe(element);
    }
    document.addEventListener("season:change", () => {
      measureLedges();
      layers.forEach((layer) => {
        layer.reseed();
        layer.draw(time);
      });
    });
    if (finePointer.matches) {
      addEventListener(
        "pointermove",
        (event) => {
          pointer.vx += event.movementX * 6;
          pointer.vy += event.movementY * 6;
          const limit = (value) => Math.max(-500, Math.min(500, value));
          pointer.vx = limit(pointer.vx);
          pointer.vy = limit(pointer.vy);
          pointer.x = event.clientX;
          pointer.y = event.clientY;
        },
        { passive: true },
      );
    }
    reduced.addEventListener("change", update);
    update();
  }

  document.addEventListener("DOMContentLoaded", start);
})();
