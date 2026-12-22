// The tile cloth in the hero: every tile is drawn in code and turns over
// when the pointer, a tap, a scroll, or a tilting phone passes over it.
(() => {
  const hero = document.querySelector(".hero");
  const canvas = hero.querySelector(".cloth");
  const glaze = hero.querySelector(".glaze");
  const copy = hero.querySelector(".hero-copy");
  const ctx = canvas.getContext("2d", {alpha: false});
  if (!ctx) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const GROUT = "#0a1e18";
  const PLAIN = ["#113027", "#13352b", "#0f2c24", "#15392e"];
  const INKS = [
    ["#f4e8cf", "#1f6b70", "#b5432a", "#f2b544"],
    ["#1f6b70", "#f4e8cf", "#f2b544", "#0f2a22"],
    ["#b5432a", "#f4e8cf", "#0f2a22", "#f2b544"],
    ["#f2b544", "#0f2a22", "#f4e8cf", "#b5432a"],
    ["#1d4d3f", "#f2b544", "#f4e8cf", "#b5432a"],
    ["#f4e8cf", "#0f2a22", "#1f6b70", "#b5432a"],
  ];
  const TURN = 620;

  let size, dpr, cols, rows, offX, sprites, tiles, plainCount;
  let frame = 0, visible = true, width = 0, height = 0;
  let seed = 23;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  const poly = (g, pts, fill) => {
    g.fillStyle = fill;
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
    g.fill();
  };
  const disc = (g, x, y, r, fill) => {
    g.fillStyle = fill;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  };
  const star = (g, r, fill, inner = 0.765) => {
    const pts = [];
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8, q = i % 2 ? r * inner : r;
      pts.push([0.5 + Math.cos(a) * q, 0.5 + Math.sin(a) * q]);
    }
    poly(g, pts, fill);
  };
  const quarters = (g, draw) => {
    for (let i = 0; i < 4; i++) {
      g.save();
      g.translate(0.5, 0.5);
      g.rotate((i * Math.PI) / 2);
      g.translate(-0.5, -0.5);
      draw();
      g.restore();
    }
  };

  // Each motif draws in a 1 x 1 square and joins up with its neighbours.
  const MOTIFS = [
    (g, [a, b, c, d]) => { // eight-pointed star
      quarters(g, () => disc(g, 0, 0, 0.2, d));
      star(g, 0.47, b); star(g, 0.33, a); star(g, 0.25, c); disc(g, 0.5, 0.5, 0.075, d);
    },
    (g, [a, b, c, d]) => { // four petals
      quarters(g, () => {
        g.fillStyle = b;
        g.beginPath();
        g.moveTo(0, 0);
        g.quadraticCurveTo(0.56, 0.06, 0.5, 0.5);
        g.quadraticCurveTo(0.06, 0.56, 0, 0);
        g.fill();
        poly(g, [[0.5, 0], [0.6, 0.13], [0.5, 0.26], [0.4, 0.13]], c);
      });
      poly(g, [[0.5, 0.36], [0.64, 0.5], [0.5, 0.64], [0.36, 0.5]], d);
    },
    (g, [a, b, c, d]) => { // stepped diamonds, as on Amazigh weaving
      [[0.5, b], [0.38, a], [0.29, c], [0.17, a], [0.09, d]].forEach(([r, f]) =>
        poly(g, [[0.5, 0.5 - r], [0.5 + r, 0.5], [0.5, 0.5 + r], [0.5 - r, 0.5]], f));
      quarters(g, () => { for (let i = 0; i < 3; i++) poly(g, [[i * 0.1, 0], [i * 0.1 + 0.1, 0], [i * 0.1 + 0.05, 0.1]], c); });
    },
    (g, [a, b, c, d]) => { // ripples from opposite corners
      [[0, 0], [1, 1]].forEach(([x, y]) =>
        [[0.68, b], [0.55, a], [0.42, c], [0.29, a], [0.16, d]].forEach(([r, f]) => disc(g, x, y, r, f)));
    },
    (g, [a, b, c, d]) => { // pinwheel
      quarters(g, () => {
        poly(g, [[0, 0], [0.5, 0], [0.5, 0.5]], b);
        poly(g, [[0.5, 0], [0.75, 0.25], [0.5, 0.5]], c);
      });
      star(g, 0.17, a); disc(g, 0.5, 0.5, 0.07, d);
    },
  ];

  function sprite(draw, gloss = 1) {
    const s = Math.round(size * dpr), gap = Math.max(1, Math.round(1.1 * dpr));
    const el = document.createElement("canvas");
    el.width = el.height = s;
    const g = el.getContext("2d");
    g.save();
    g.beginPath();
    g.roundRect(gap, gap, s - gap * 2, s - gap * 2, 2.5 * dpr);
    g.clip();
    g.translate(gap, gap);
    g.scale(s - gap * 2, s - gap * 2);
    draw(g);
    const shine = g.createLinearGradient(0, 0, 1, 1);
    shine.addColorStop(0, `rgba(255,255,255,${0.15 * gloss})`);
    shine.addColorStop(0.35, "rgba(255,255,255,0)");
    shine.addColorStop(1, `rgba(0,0,0,${0.2 * gloss})`);
    g.fillStyle = shine;
    g.fillRect(0, 0, 1, 1);
    g.restore();
    return el;
  }

  function build() {
    const box = hero.getBoundingClientRect();
    width = box.width; height = box.height;
    dpr = Math.min(devicePixelRatio || 1, 2);
    size = Math.max(54, Math.min(104, Math.round(width / 15)));
    cols = Math.ceil(width / size) + 1;
    rows = Math.ceil(height / size) + 1;
    offX = Math.round((width - cols * size) / 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    sprites = PLAIN.map((fill) => sprite((g) => { g.fillStyle = fill; g.fillRect(0, 0, 1, 1); }, 0.4));
    plainCount = sprites.length;
    MOTIFS.forEach((motif, m) => INKS.forEach((inks, i) => {
      if ((m + i) % 2) return;
      sprites.push(sprite((g) => { g.fillStyle = inks[0]; g.fillRect(0, 0, 1, 1); motif(g, inks); }));
    }));

    // Tiles behind the words stay plain so the text is always readable.
    const c = copy.getBoundingClientRect();
    const area = {l: c.left - box.left, t: c.top - box.top, r: c.right - box.left, b: c.bottom - box.top};
    seed = 23;
    tiles = [];
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const px = offX + x * size, py = y * size;
      const dx = Math.max(px - area.r, area.l - (px + size), 0);
      const dy = Math.max(py - area.b, area.t - (py + size), 0);
      const away = width < 960 ? (py > area.b - size * 0.4 ? 9 : 0) : px + size < area.r ? 0 : dx / size;
      const plain = away < 0.12 || (away < 2.6 && random() > away / 2.8);
      tiles.push({x, y, plain: away < 0.12, face: plain ? pick(true) : pick(false), next: 0, start: -1, vertical: false, laid: true});
    }
  }

  const pick = (plain, not = -1) => {
    let i;
    do i = plain ? Math.floor(random() * plainCount) : plainCount + Math.floor(random() * (sprites.length - plainCount));
    while (i === not);
    return i;
  };

  function draw(tile, now) {
    const s = Math.round(size * dpr);
    const x = Math.round((offX + tile.x * size) * dpr), y = Math.round(tile.y * size * dpr);
    ctx.fillStyle = GROUT;
    ctx.fillRect(x, y, s, s);
    if (tile.start < 0) {
      if (tile.laid) ctx.drawImage(sprites[tile.face], x, y);
      return false;
    }
    const p = Math.min(1, (now - tile.start) / TURN);
    if (p <= 0) {
      if (tile.laid) ctx.drawImage(sprites[tile.face], x, y);
      return true;
    }
    const eased = p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) ** 2 / 2;
    const turn = Math.abs(Math.cos(eased * Math.PI));
    const front = eased < 0.5;
    if (!front || tile.laid) {
      const w = tile.vertical ? s : s * turn, h = tile.vertical ? s * turn : s;
      ctx.drawImage(sprites[front ? tile.face : tile.next], x + (s - w) / 2, y + (s - h) / 2, w, h);
      ctx.fillStyle = `rgba(4,16,12,${(1 - turn) * 0.45})`;
      ctx.fillRect(x + (s - w) / 2, y + (s - h) / 2, w, h);
    }
    if (p === 1) { tile.face = tile.next; tile.start = -1; tile.laid = true; draw(tile, now); return false; }
    return true;
  }

  const paint = () => { ctx.fillStyle = GROUT; ctx.fillRect(0, 0, canvas.width, canvas.height); tiles.forEach((t) => draw(t, 0)); };

  function tick(now) {
    frame = 0;
    let busy = false;
    for (const tile of tiles) if (tile.start >= 0 && draw(tile, now)) busy = true;
    if (busy && visible) frame = requestAnimationFrame(tick);
  }
  const wake = () => { if (!frame && visible) frame = requestAnimationFrame(tick); };

  function flip(tile, delay = 0, vertical = false) {
    if (!tile || tile.start >= 0) return;
    tile.next = tile.laid ? pick(tile.plain, tile.face) : tile.face;
    tile.start = performance.now() + delay;
    tile.vertical = vertical;
    wake();
  }
  const at = (x, y) => {
    const cx = Math.floor((x - offX) / size), cy = Math.floor(y / size);
    return cx < 0 || cy < 0 || cx >= cols || cy >= rows ? null : tiles[cy * cols + cx];
  };
  const shine = (x, y) => { glaze.style.transform = `translate(${x}px, ${y}px)`; };

  function ripple(x, y) {
    for (const tile of tiles) {
      const d = Math.hypot(offX + (tile.x + 0.5) * size - x, (tile.y + 0.5) * size - y) / size;
      if (d < 3.6) flip(tile, d * 75, tile.x % 2 === 0);
    }
  }

  function start() {
    build();
    shine(width * 0.72, height * 0.3);
    if (!still.matches) {
      // Lay the table, tile by tile, from the plate outwards.
      const cx = width < 960 ? 0.5 : 0.7, cy = width < 960 ? 0.8 : 0.5;
      const now = performance.now();
      for (const tile of tiles) {
        const d = Math.hypot(offX + (tile.x + 0.5) * size - width * cx, (tile.y + 0.5) * size - height * cy) / size;
        tile.laid = false; tile.next = tile.face; tile.start = now + d * 62 + random() * 90; tile.vertical = (tile.x + tile.y) % 2 === 0;
      }
    }
    paint();
    wake();
  }

  let last = null;
  hero.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "mouse" || still.matches) return;
    const box = hero.getBoundingClientRect(), x = event.clientX - box.left, y = event.clientY - box.top;
    shine(x, y);
    const tile = at(x, y);
    if (tile && tile !== last) {
      const vertical = last ? Math.abs(tile.y - last.y) > Math.abs(tile.x - last.x) : false;
      flip(tile, 0, vertical);
      const side = random() > 0.5 ? size : -size;
      flip(vertical ? at(x + side, y) : at(x, y + side), 90, vertical);
    }
    last = tile;
  });
  hero.addEventListener("click", (event) => {
    if (still.matches || event.target.closest("a, button")) return;
    const box = hero.getBoundingClientRect();
    ripple(event.clientX - box.left, event.clientY - box.top);
  });

  let scrolled = scrollY;
  addEventListener("scroll", () => {
    if (!visible || still.matches || Math.abs(scrollY - scrolled) < 28) return;
    scrolled = scrollY;
    for (let i = 0; i < 2; i++) flip(tiles[Math.floor(random() * tiles.length)], i * 60, true);
  }, {passive: true});

  // Android phones report tilt freely. iPhones ask permission first, so we don't use it there.
  if (matchMedia("(pointer: coarse)").matches && !still.matches && window.DeviceOrientationEvent && !DeviceOrientationEvent.requestPermission) {
    let rest = null;
    addEventListener("deviceorientation", ({beta, gamma}) => {
      if (beta === null || !visible) return;
      rest ??= {beta, gamma};
      const x = width * Math.max(0, Math.min(1, 0.5 + (gamma - rest.gamma) / 50));
      const y = height * Math.max(0, Math.min(1, 0.7 + (beta - rest.beta) / 50));
      shine(x, y);
      const tile = at(x, y);
      if (tile !== last) flip(tile);
      last = tile;
    });
  }

  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; if (visible && tiles) wake(); }).observe(hero);

  let timer;
  new ResizeObserver(() => {
    const box = hero.getBoundingClientRect();
    if (!tiles || (Math.abs(box.width - width) < 1 && Math.abs(box.height - height) < 1)) return;
    clearTimeout(timer);
    timer = setTimeout(() => { build(); paint(); }, 120);
  }).observe(hero);
  still.addEventListener("change", () => { build(); paint(); });

  start();
  document.fonts.ready.then(() => { if (Math.abs(hero.getBoundingClientRect().height - height) > 1) start(); });
})();
