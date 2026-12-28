/*
  rarebit: art.js (looks only, no game rules)

  All the pixel-art pictures: the hacker rabbit, its rooftop hideout, one animated
  scene for each Big Idea, and the circuit board that answer chips plug into.
  scene.js uses the same tools to draw the city behind the game.

  Everything is drawn small and scaled up without smoothing. Two of the scenes
  really do what they show: the maze is solved with a breadth-first search, and
  the globe is a map of the Earth wrapped around a ball.

  Acknowledgment: written with AI (Claude), like the rest of the project.
*/

function reduceMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// ---------- Palette: midnight steel, one green, and gold for the best things ----------
const INK = {
  black: "#03060B", night: "#060B13", deep: "#0A121D", slate: "#101C2A", steel: "#1A2B3B", edge: "#2C4558",
  mist: "#4C6B80", pale: "#93ADBC", white: "#EAF2F0",
  pine: "#0A2A20", moss: "#125C3E", leaf: "#1F9C62", green: "#3CF08A", mint: "#C9FFE0",
  brown: "#5C3D16", amber: "#B9781F", gold: "#F5B83D", cream: "#FFE7AE", ice: "#6CCBFF", red: "#FF5A52",
};

// ---------- Tools ----------
// Ordered dithering: mixes two colors in a checkered pattern
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);
const dither = (x, y) => DITHER[(y & 3) * 4 + (x & 3)];

function blank(width, tall) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(width));
  c.height = Math.max(1, Math.round(tall));
  return [c, c.getContext("2d")];
}

function rgb(hex) {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
}

// Random numbers that come out the same every time for the same seed
function randomFrom(seed) {
  let t = seed;
  return () => {
    t = (t * 1664525 + 1013904223) >>> 0;
    return t / 4294967296;
  };
}

// A fixed "random" number from 0 to 1 for any pair of whole numbers
function hash(a, b = 0) {
  let n = Math.imul(a + 11, 374761393) ^ Math.imul(b + 7, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function box(g, color, x, y, w = 1, h = 1) {
  g.fillStyle = color;
  g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// A hard-edged oval, optionally tilted
function oval(g, color, cx, cy, rx, ry, tilt = 0) {
  g.fillStyle = color;
  const reach = Math.ceil(Math.max(rx, ry)) + 1;
  const cos = Math.cos(tilt), sin = Math.sin(tilt);
  for (let y = Math.floor(cy - reach); y <= cy + reach; y++) {
    for (let x = Math.floor(cx - reach); x <= cx + reach; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy;
      const a = (dx * cos + dy * sin) / rx, b = (dy * cos - dx * sin) / ry;
      if (a * a + b * b <= 1) g.fillRect(x, y, 1, 1);
    }
  }
}

function line(g, color, x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  g.fillStyle = color;
  for (let i = 0; i <= steps; i++) g.fillRect(Math.round(x0 + (x1 - x0) * i / steps), Math.round(y0 + (y1 - y0) * i / steps), 1, 1);
}

// A cable that sags between two points
function cable(g, color, x0, y0, x1, y1, sag) {
  g.fillStyle = color;
  const steps = Math.abs(x1 - x0) + Math.abs(y1 - y0) + sag;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    g.fillRect(Math.round(x0 + (x1 - x0) * t), Math.round(y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag), 1, 1);
  }
}

// A soft light made of dots. Each one is drawn once and reused.
const glows = new Map();
function glow(g, color, cx, cy, r, strength = 0.5) {
  const key = [color, r, strength].join();
  if (!glows.has(key)) {
    const [c, p] = blank(r * 2, r * 2);
    p.fillStyle = color;
    p.globalAlpha = 0.3;
    for (let y = 0; y < r * 2; y++) {
      for (let x = 0; x < r * 2; x++) {
        const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
        if (d < 1 && (1 - d) * strength > dither(x, y) * 0.9) p.fillRect(x, y, 1, 1);
      }
    }
    glows.set(key, c);
  }
  g.drawImage(glows.get(key), Math.round(cx - r), Math.round(cy - r));
}

// A 3 by 5 pixel font
const FONT = {
  A: ".#.#.#####.##.#", B: "##.#.###.#.###.", C: ".###..#..#...##", D: "##.#.##.##.###.", E: "####..##.#..###",
  F: "####..##.#..#..", G: ".###..#.##.#.##", H: "#.##.#####.##.#", I: "###.#..#..#.###", J: "..#..#..##.#.#.",
  K: "#.##.###.#.##.#", L: "#..#..#..#..###", M: "#.#####.##.##.#", N: "##.#.##.##.##.#", O: ".#.#.##.##.#.#.",
  P: "##.#.###.#..#..", Q: ".#.#.##.####.##", R: "##.#.###.#.##.#", S: ".###...#...###.", T: "###.#..#..#..#.",
  U: "#.##.##.##.####", V: "#.##.##.##.#.#.", W: "#.##.##.#####.#", X: "#.##.#.#.#.##.#", Y: "#.##.#.#..#..#.", Z: "###..#.#.#..###",
  0: "####.##.##.####", 1: ".#.##..#..#.###", 2: "##...#.#.#..###", 3: "##...#.#...###.", 4: "#.##.####..#..#",
  5: "####..##...###.", 6: ".###..####.####", 7: "###..#.#..#..#.", 8: "####.#####.####", 9: "####.####..###.",
  ">": "#...#...#.#.#..", "<": "..#.#.#...#...#", "/": "..#..#.#.#..#..", "{": ".##.#.#...#..##", "}": "##..#...#.#.##.",
  "=": "...###...###...", "+": "....#.###.#....", ";": "....#.....#.#..", "#": "#.#####.#####.#", ".": ".............#.", "_": "............###", " ": "...............",
};

function write(g, text, x, y, color, zoom = 1) {
  g.fillStyle = color;
  [...text].forEach((letter, i) => {
    const dots = FONT[letter] || FONT[" "];
    for (let k = 0; k < 15; k++) {
      if (dots[k] === "#") g.fillRect(Math.round(x) + (i * 4 + k % 3) * zoom, Math.round(y) + Math.floor(k / 3) * zoom, zoom, zoom);
    }
  });
}

// ---------- The hacker rabbit ----------
const HOOD = { main: "#2B4256", light: "#4A6A82", dark: "#182838", line: "#050A11" };
const FUR = { main: "#F2F6F3", shade: "#B3C6CD", inner: "#C99BA0" };

// Puts a dark edge around a picture, so it stands out against anything
function outlined(paint, width, tall) {
  const [body, b] = blank(width, tall);
  paint(b);
  const [c, g] = blank(width, tall);
  for (const [x, y] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) g.drawImage(body, x, y);
  g.globalCompositeOperation = "source-in";
  box(g, HOOD.line, 0, 0, width, tall);
  g.globalCompositeOperation = "source-over";
  g.drawImage(body, 0, 0);
  return c;
}

function ear(g, x, y, tall, tilt) {
  oval(g, FUR.shade, x, y, 3.2, tall, tilt);
  oval(g, FUR.main, x - 0.6, y - 0.3, 2.6, tall - 0.6, tilt);
  oval(g, FUR.inner, x, y + 1.4, 1.2, tall - 3.4, tilt);
}

function hoodedHead(g, x, y, visor) {
  oval(g, HOOD.dark, x, y, 11, 9.6);
  oval(g, HOOD.main, x - 0.5, y - 0.4, 10.4, 9);
  oval(g, HOOD.light, x - 1, y - 1.4, 9.4, 7.8);
  oval(g, HOOD.main, x, y - 0.2, 9.2, 7.8);
  oval(g, HOOD.dark, x, y + 1.2, 8.2, 6.8);
  oval(g, FUR.shade, x, y + 2, 7.4, 5.8);
  oval(g, FUR.main, x - 0.3, y + 1.6, 7, 5.4);
  // visor
  box(g, HOOD.line, x - 8, y - 2, 16, 5);
  box(g, HOOD.line, x - 7, y - 3, 14, 7);
  const color = visor === "bad" ? INK.red : INK.green;
  if (visor === "happy") {
    for (const side of [-4, 3]) {
      box(g, color, x + side - 1, y, 1, 1); box(g, color, x + side, y - 1, 1, 1); box(g, color, x + side + 1, y, 1, 1);
    }
  } else if (visor === "bad") {
    for (const side of [-4, 3]) for (const [dx, dy] of [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]]) box(g, color, x + side + dx, y + dy);
  } else {
    box(g, INK.moss, x - 6, y, 12, 1);
    const at = visor === "blink" ? -1 : visor;
    if (at >= 0) { box(g, INK.leaf, x - 6 + at - 1, y, 4, 1); box(g, color, x - 6 + at, y - 1, 2, 2); }
  }
  // nose and mouth
  box(g, FUR.inner, x - 1, y + 4, 2, 1);
  box(g, FUR.shade, x - 1, y + 5, 2, 1);
}

// Sitting on the edge of a window, laptop open
function paintSitting(visor, paws) {
  return outlined((g) => {
    ear(g, 12, 9, 8.4, -0.16);
    ear(g, 24, 9, 8.4, 0.16);
    oval(g, HOOD.dark, 18, 37, 12, 11);
    oval(g, HOOD.main, 17.4, 37, 11.2, 10.4);
    hoodedHead(g, 18, 21, visor);
    // feet over the edge
    oval(g, FUR.shade, 6, 39, 4.4, 2.8); oval(g, FUR.main, 5.7, 38.6, 3.8, 2.3);
    oval(g, FUR.shade, 30, 39, 4.4, 2.8); oval(g, FUR.main, 29.7, 38.6, 3.8, 2.3);
    // laptop
    box(g, INK.edge, 8, 30, 20, 11);
    box(g, INK.slate, 9, 31, 18, 10);
    box(g, INK.mist, 8, 30, 20, 1);
    box(g, INK.green, 17, 34, 2, 3);
    box(g, INK.green, 16, 33, 1, 1); box(g, INK.green, 19, 33, 1, 1);
    // paws on top
    const [left, right] = paws;
    oval(g, FUR.main, 7.5, 32.5 - left, 2.4, 2.2); oval(g, FUR.main, 28.5, 32.5 - right, 2.4, 2.2);
  }, 36, 42);
}

// Leaping with both arms up
const paintLeaping = () => outlined((g) => {
  ear(g, 11, 9, 8.6, -0.36);
  ear(g, 25, 9, 8.6, 0.36);
  oval(g, HOOD.main, 4.5, 24, 2.6, 6, -0.5); oval(g, HOOD.main, 31.5, 24, 2.6, 6, 0.5);
  oval(g, FUR.main, 2.8, 18.5, 2.4, 2.4); oval(g, FUR.main, 33.2, 18.5, 2.4, 2.4);
  oval(g, HOOD.dark, 18, 32, 8.6, 7.4);
  oval(g, HOOD.main, 17.4, 32, 7.8, 7);
  box(g, HOOD.light, 17, 29, 2, 8);
  oval(g, FUR.shade, 11, 39, 3, 2.6, 0.5); oval(g, FUR.shade, 25, 39, 3, 2.6, -0.5);
  oval(g, FUR.main, 10.7, 38.6, 2.6, 2.2, 0.5); oval(g, FUR.main, 24.7, 38.6, 2.6, 2.2, -0.5);
  hoodedHead(g, 18, 21, "happy");
}, 36, 42);

// Seen from behind, at the desk
function paintBack(twitch) {
  return outlined((g) => {
    for (const [x, tilt] of [[10, -0.14 - twitch], [22, 0.14]]) {
      oval(g, "#6E8794", x, 9, 3, 8.2, tilt);
      oval(g, "#93ADB9", x + (x < 16 ? 0.7 : -0.7), 8.6, 2.2, 7.6, tilt);
    }
    oval(g, "#22364A", 16, 40, 15, 14);
    oval(g, "#1A2B3C", 16, 41, 13.4, 13);
    oval(g, "#2F4A60", 16, 20.5, 10, 9.2);
    oval(g, "#22364A", 16, 21.6, 9, 8.8);
    oval(g, "#1A2B3C", 16, 23, 6.6, 7);
    // light from the screens catches the edges
    for (let y = 12; y < 30; y++) {
      const dx = Math.sqrt(Math.max(0, 1 - ((y - 20.5) / 9.2) ** 2)) * 10;
      if (y < 24) { box(g, INK.leaf, 16 - dx, y); box(g, INK.leaf, 15 + dx, y); }
    }
    // chair
    box(g, INK.black, 5, 36, 22, 14); box(g, INK.steel, 5, 36, 22, 1); box(g, INK.slate, 7, 38, 18, 12);
  }, 32, 48);
}

const RABBIT = {
  sit: [0, 3, 6, 9, 10].map((at) => paintSitting(at, [0, 0])),
  type: [paintSitting(4, [2, 0]), paintSitting(6, [0, 2])],
  blink: paintSitting("blink", [0, 0]),
  flinch: paintSitting("bad", [0, 0]),
  leap: paintLeaping(),
  back: [paintBack(0), paintBack(0.16)],
};

// ---------- Screens ----------
// What a monitor shows. It fills the box from x, y with size w by h.
function screenPicture(g, x, y, w, h, kind, t) {
  g.save();
  g.beginPath(); g.rect(x, y, w, h); g.clip();
  box(g, "#04120D", x, y, w, h);
  const beat = Math.floor(t / 260);
  if (kind === "code") {
    const rows = Math.floor(h / 2);
    for (let r = 0; r < rows; r++) {
      const n = Math.floor(beat / 2) + r;
      const indent = [0, 2, 4, 4, 6, 4, 2, 0, 0][n % 9];
      let at = x + 1 + indent;
      if (hash(n, 9) < 0.14) continue;
      for (let part = 0; part < 3; part++) {
        const long = 2 + Math.floor(hash(n, part) * w * 0.24);
        const tone = hash(n, part + 20);
        const last = r === rows - 1;
        if (!last || at - x < (beat % 2 ? w * 0.7 : w * 0.35)) box(g, tone < 0.62 ? INK.leaf : tone < 0.84 ? INK.green : tone < 0.95 ? INK.pale : INK.gold, at, y + 1 + r * 2, long, 1);
        at += long + 1;
      }
    }
  } else if (kind === "wave") {
    for (let i = 0; i < w; i += 4) box(g, INK.pine, x + i, y, 1, h);
    for (let i = 0; i < w; i++) {
      const s = (i + beat * 2) * 0.38;
      const v = Math.sin(s) * 0.5 + Math.sin(s * 2.7) * 0.3;
      box(g, INK.green, x + i, y + h / 2 + v * h * 0.4, 1, 1);
      box(g, INK.moss, x + i, y + h / 2 + v * h * 0.4 + 1, 1, 1);
    }
  } else if (kind === "bars") {
    for (let i = 0; i * 3 < w; i++) {
      const v = 0.25 + 0.7 * Math.abs(Math.sin(i * 1.7 + Math.floor(beat / 2) * (0.3 + hash(i) * 0.4)));
      box(g, i % 5 === 3 ? INK.gold : INK.leaf, x + 1 + i * 3, y + h - Math.round(v * h), 2, h);
    }
  } else if (kind === "radar") {
    const r = Math.min(w, h) / 2 - 1, cx = x + w / 2, cy = y + h / 2;
    oval(g, INK.moss, cx, cy, r, r); oval(g, "#04120D", cx, cy, r - 1, r - 1);
    oval(g, INK.pine, cx, cy, r * 0.55, r * 0.55); oval(g, "#04120D", cx, cy, r * 0.55 - 1, r * 0.55 - 1);
    const a = t / 900;
    line(g, INK.green, cx, cy, cx + Math.cos(a) * (r - 1), cy + Math.sin(a) * (r - 1));
    line(g, INK.leaf, cx, cy, cx + Math.cos(a - 0.2) * (r - 1), cy + Math.sin(a - 0.2) * (r - 1));
    if (beat % 6 < 4) box(g, INK.gold, cx + r * 0.35, cy - r * 0.4);
  } else if (kind === "rain") {
    for (let i = 0; i < w; i += 2) {
      const front = (t / 60 * (0.4 + hash(i) * 0.6) + hash(i, 3) * 60) % (h + 14);
      for (let k = 0; k < 9; k++) if (hash(i, k + Math.floor(front)) > 0.3) box(g, k === 0 ? INK.mint : k < 4 ? INK.green : INK.moss, x + i, y + Math.floor(front) - k, 1, 1);
    }
  } else if (kind === "tier-none") {
    for (let r = 0; r < h; r++) for (let i = 0; i < w; i++) if (hash(i + beat * 31, r) > 0.72) box(g, hash(i, r + beat) > 0.5 ? INK.edge : INK.steel, x + i, y + r);
  } else if (kind === "tier-common") {
    const at = (beat * 2) % (w + 12);
    for (let i = 0; i < w; i++) {
      const d = i - at + 6;
      box(g, INK.pale, x + i, y + h / 2 + (d === 1 ? -3 : d === 2 ? 3 : 0), 1, 1);
    }
  } else if (kind === "tier-uncommon") {
    screenPicture(g, x, y, w, h, "wave", t);
  } else if (kind === "tier-rare") {
    box(g, "#071A29", x, y, w, h);
    for (let i = 0; i * 3 < w; i++) {
      const v = 0.3 + 0.65 * Math.abs(Math.sin(i * 0.5 - beat * 0.22));
      box(g, "#1E6FA3", x + i * 3, y + h - Math.round(v * h), 2, h);
      box(g, INK.ice, x + i * 3, y + h - Math.round(v * h), 2, 1);
    }
  } else if (kind === "tier-legendary") {
    box(g, "#2B1C07", x, y, w, h);
    const cx = x + Math.floor(w / 2), cy = y + Math.floor(h / 2);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2 + 0.26;
      const from = 3 + ((beat + i * 2) % 5) * 2;
      line(g, INK.amber, cx + Math.cos(a) * from, cy + Math.sin(a) * from, cx + Math.cos(a) * (from + 3), cy + Math.sin(a) * (from + 3));
    }
    const s = beat % 4 < 2 ? 4 : 3;
    for (let d = -s; d <= s; d++) box(g, INK.gold, cx + d, cy - (s - Math.abs(d)), 1, (s - Math.abs(d)) * 2 + 1);
    box(g, INK.cream, cx - 1, cy - 1, 2, 2);
  }
  // faint lines, like a real tube
  g.fillStyle = "rgba(0, 0, 0, 0.22)";
  for (let r = 1; r < h; r += 2) g.fillRect(x, y + r, w, 1);
  g.restore();
}

// The shell of a chunky old monitor. Returns the box its picture goes in.
function monitorShell(g, x, y, w, h) {
  box(g, INK.black, x - 1, y, w + 2, h); box(g, INK.black, x, y - 1, w, h + 2);
  box(g, "#33485A", x, y, w, h);
  box(g, "#5B7688", x, y, w, 1); box(g, "#47606F", x, y, 1, h);
  box(g, "#1C2C3A", x + w - 1, y + 1, 1, h - 1); box(g, "#1C2C3A", x, y + h - 1, w, 1);
  const inside = { x: x + 3, y: y + 3, w: w - 6, h: h - 8 };
  box(g, INK.black, inside.x - 1, inside.y, inside.w + 2, inside.h);
  box(g, INK.black, inside.x, inside.y - 1, inside.w, inside.h + 2);
  for (let i = 0; i < 4; i++) box(g, "#1C2C3A", x + 4 + i * 2, y + h - 3, 1, 1);
  box(g, INK.green, x + w - 5, y + h - 3, 1, 1);
  return inside;
}

// ---------- The hideout: the rabbit at a desk with five screens ----------
const DEN = { w: 138, h: 66 };
const DEN_SCREENS = [
  { x: 10, y: 21, w: 32, h: 25, kind: "bars" }, { x: 17, y: 2, w: 23, h: 18, kind: "radar" },
  { x: 46, y: 8, w: 46, h: 38, kind: "code" },
  { x: 98, y: 2, w: 23, h: 18, kind: "wave" }, { x: 96, y: 21, w: 32, h: 25, kind: "rain" },
];
let denStill = null;

function makeDen() {
  const [c, g] = blank(DEN.w, DEN.h);
  // mast with a dish
  box(g, INK.edge, 131, 4, 1, 60); box(g, INK.edge, 128, 14, 7, 1);
  [[-5, 7], [-4, 8], [-3, 8], [-2, 7], [-1, 6], [0, 4]].forEach(([dy, w], i) => box(g, i < 2 ? INK.pale : INK.mist, 128 + i, 24 + dy, w, 1));
  // desk
  box(g, INK.black, 3, 45, 126, 6);
  box(g, "#3E5668", 4, 46, 124, 1); box(g, "#24384A", 4, 47, 124, 2); box(g, "#142331", 4, 49, 124, 1);
  box(g, "#142331", 8, 51, 3, 15); box(g, "#142331", 121, 51, 3, 15);
  // drawers on the right, computer on the left
  box(g, INK.black, 96, 50, 24, 16); box(g, "#1C2E3E", 97, 51, 22, 15);
  for (let i = 0; i < 3; i++) { box(g, "#142331", 98, 52 + i * 5, 20, 4); box(g, INK.mist, 106, 53 + i * 5, 4, 1); }
  box(g, INK.black, 15, 50, 18, 16); box(g, "#1C2E3E", 16, 50, 16, 16); box(g, "#33485A", 16, 50, 16, 1);
  box(g, INK.black, 18, 52, 12, 2); box(g, INK.black, 18, 55, 12, 1);
  // cables hanging behind the desk
  cable(g, "#1C2E3E", 34, 51, 52, 51, 9); cable(g, "#142331", 30, 58, 60, 51, 6); cable(g, "#1C2E3E", 84, 51, 97, 54, 7);
  // screens on their stands
  for (const s of DEN_SCREENS) monitorShell(g, s.x, s.y, s.w, s.h);
  // mug and floppy disks
  box(g, INK.pale, 5, 41, 4, 5); box(g, INK.mist, 8, 41, 1, 5); box(g, INK.pale, 3, 42, 2, 1); box(g, INK.pale, 3, 43, 1, 2);
  box(g, INK.steel, 122, 43, 7, 1); box(g, INK.leaf, 121, 44, 7, 1); box(g, INK.mist, 122, 45, 7, 1);
  return c;
}

// Draws the hideout with its top left corner at x, y. "kinds" picks what each screen shows.
function drawDen(g, x, y, t, { kinds = [], rabbit = true } = {}) {
  denStill = denStill || makeDen();
  glow(g, INK.green, x + 69, y + 28, 62, 0.42);
  g.drawImage(denStill, x, y);
  DEN_SCREENS.forEach((s, i) => screenPicture(g, x + s.x + 3, y + s.y + 3, s.w - 6, s.h - 8, kinds[i] || s.kind, t + i * 700));
  // computer lights and mug steam
  for (let i = 0; i < 4; i++) if (hash(i, Math.floor(t / 300)) > 0.4) box(g, i === 3 ? INK.gold : INK.green, x + 19 + i * 3, y + 58);
  for (let i = 0; i < 3; i++) {
    const up = (t / 160 + i * 5) % 14;
    if (up < 10) box(g, INK.mist, x + 6 + Math.round(Math.sin(up * 0.8 + i)), y + 39 - up);
  }
  if (Math.floor(t / 900) % 2) box(g, INK.red, x + 131, y + 3);
  if (rabbit) {
    const back = RABBIT.back[t % 4300 < 180 || (t % 4300 > 320 && t % 4300 < 460) ? 1 : 0];
    g.drawImage(back, x + 53, y + 18 + (Math.floor(t / 210) % 5 === 0 ? 1 : 0));
  }
}

// ---------- One scene for each Big Idea ----------
// make(w, h) prepares anything slow. draw(g, w, h, t, made) paints one frame.
const ART = {};

// 1. Creative Development: a workbench where a program is being written
ART.create = {
  // In a short, wide box the desk drops out of view so the screen still fits
  floor: (h) => (h < 58 ? Math.max(43, h - 6) : h - 13),
  make(w, h) {
    const [c, g] = blank(w, h);
    const floor = this.floor(h), cx = Math.floor(w / 2);
    box(g, "#0C1622", 0, 0, w, h);
    for (let y = 0; y < floor; y += 6) for (let x = (y / 6 % 2) * 7 - 7; x < w; x += 14) {      // brick wall
      box(g, hash(x, y) > 0.8 ? "#111F2E" : "#0E1A27", x + 1, y + 1, 13, 5);
    }
    // plans pinned to the wall
    const notes = [[-42, 5, 14, 11], [-24, 3, 10, 8], [30, 4, 12, 9], [-43, 22, 9, 8]];
    for (let up = floor - 58; up > -10; up -= 30) for (const [dx, dy, nw, nh] of up === floor - 58 ? notes : [[-36, 4, 16, 12], [-8, 8, 12, 9], [16, 2, 18, 13]]) {
      const nx = cx + dx, ny = up + dy;
      box(g, INK.black, nx + 1, ny + 1, nw, nh); box(g, "#24384A", nx, ny, nw, nh);
      for (let i = 2; i < nh - 1; i += 2) box(g, INK.mist, nx + 2, ny + i, (nw - 4) * (0.4 + hash(i, nx) * 0.6), 1);
      box(g, INK.gold, nx + nw / 2, ny, 1, 1);
    }
    // desk
    box(g, "#3E5668", 0, floor, w, 1); box(g, "#22364A", 0, floor + 1, w, 5); box(g, "#101C2A", 0, floor + 6, w, h);
    // lamp and its light
    const lx = cx + 36;
    for (let y = floor - 25; y < floor; y++) for (let x = lx - 22; x < lx + 14; x++) {
      const spread = (y - floor + 27) * 0.62;
      if (Math.abs(x - lx + 6) < spread && dither(x, y) > 0.62) box(g, "rgba(245, 184, 61, 0.35)", x, y);
    }
    line(g, INK.mist, lx + 4, floor - 1, lx + 9, floor - 16); line(g, INK.mist, lx + 9, floor - 16, lx - 3, floor - 30);
    box(g, INK.mist, lx, floor - 2, 9, 2);
    box(g, INK.pale, lx - 9, floor - 30, 8, 2); box(g, INK.mist, lx - 11, floor - 28, 12, 2); box(g, INK.cream, lx - 9, floor - 26, 8, 1);
    // monitor, keyboard, mug
    box(g, "#1C2C3A", cx - 9, floor - 6, 16, 6);
    monitorShell(g, cx - 25, floor - 41, 48, 37);
    box(g, INK.black, cx - 20, floor + 2, 38, 5); box(g, "#47606F", cx - 19, floor + 2, 36, 4);
    for (let r = 0; r < 2; r++) for (let i = 0; i < 17; i++) box(g, "#1C2C3A", cx - 18 + i * 2, floor + 3 + r * 2, 1, 1);
    box(g, INK.pale, cx - 38, floor - 5, 6, 6); box(g, INK.mist, cx - 33, floor - 5, 1, 6); box(g, INK.pale, cx - 40, floor - 4, 2, 1); box(g, INK.pale, cx - 40, floor - 2, 2, 1); box(g, INK.pale, cx - 40, floor - 3, 1, 1);
    box(g, INK.green, cx - 36, floor - 3, 2, 2);
    return c;
  },
  draw(g, w, h, t, still) {
    const floor = this.floor(h), cx = Math.floor(w / 2);
    g.drawImage(still, 0, 0);
    glow(g, INK.green, cx - 1, floor - 24, 40, 0.4);
    screenPicture(g, cx - 22, floor - 38, 42, 29, "code", t);
    const key = Math.floor(t / 130);
    box(g, INK.green, cx - 18 + Math.floor(hash(key) * 17) * 2, floor + 3 + (key % 2) * 2);
    for (let i = 0; i < 3; i++) { const up = (t / 170 + i * 4) % 12; box(g, INK.mist, cx - 36 + Math.round(Math.sin(up * 0.7 + i) * 1.4), floor - 7 - up); }
  },
};

// 2. Data: a wall of tape drives
ART.data = {
  make(w, h) {
    const [c, g] = blank(w, h);
    const floor = h < 56 ? 64 : h - 9, tall = Math.min(floor - 5, 62), wide = 30;
    box(g, INK.deep, 0, 0, w, h);
    // spare reels on shelves above
    for (let y = floor - tall - 17; y > -16; y -= 17) {
      box(g, INK.edge, 0, y + 14, w, 1); box(g, INK.night, 0, y + 15, w, 2);
      for (let x = 2; x < w; x += 7) if (hash(x, y) > 0.2) { box(g, hash(x, y + 1) > 0.88 ? INK.moss : "#1C2E3E", x, y + 2, 5, 12); box(g, INK.edge, x, y + 2, 1, 12); box(g, INK.mist, x + 1, y + 5, 3, 2); }
    }
    const count = Math.ceil(w / wide / 2);
    const drives = [];
    for (let i = -count; i <= count; i++) {
      const x = Math.floor(w / 2 - wide / 2) + i * wide, y = floor - tall;
      box(g, INK.black, x, y, wide, tall); box(g, "#24384A", x + 1, y + 1, wide - 2, tall - 1);
      box(g, "#47606F", x + 1, y + 1, wide - 2, 1); box(g, "#33485A", x + 1, y + 1, 1, tall - 1); box(g, "#142331", x + wide - 2, y + 2, 1, tall - 2);
      box(g, INK.night, x + 3, y + 8, wide - 6, 22);
      box(g, INK.night, x + 8, y + 32, 5, tall - 46); box(g, INK.night, x + 17, y + 32, 5, tall - 46);
      box(g, "#142331", x + 3, floor - 11, wide - 6, 8);
      for (let k = 0; k < 4; k++) box(g, INK.steel, x + 5, floor - 10 + k * 2, wide - 10, 1);
      drives.push({ x, y });
    }
    box(g, "#142331", 0, floor, w, 1); box(g, INK.night, 0, floor + 1, w, h);
    for (let x = -h; x < w + h; x += 12) line(g, "#0F1B28", w / 2 + (x - w / 2) * 0.9, floor + 1, w / 2 + (x - w / 2) * 1.3, h);
    return { still: c, drives, tall, wide, floor };
  },
  draw(g, w, h, t, { still, drives, tall, wide, floor }) {
    g.drawImage(still, 0, 0);
    drives.forEach(({ x, y }, i) => {
      const busy = Math.floor(t / 2600 + hash(i) * 5) % 3 !== 0;
      const turn = busy ? t / 340 * (i % 2 ? 1 : -1) : hash(i, 2) * 6;
      for (const cx of [x + 9, x + 21]) {
        const cy = y + 19;
        oval(g, INK.mist, cx, cy, 5.6, 5.6); oval(g, cx < x + 15 ? "#3B2A1A" : "#2A2118", cx, cy, 4.6, 4.6);
        for (let s = 0; s < 3; s++) { const a = turn + s * 2.094; line(g, INK.pale, cx - 0.5, cy - 0.5, cx - 0.5 + Math.cos(a) * 4, cy - 0.5 + Math.sin(a) * 4); }
        box(g, INK.white, cx - 1, cy - 1, 2, 2);
      }
      // loops of tape in the two columns
      const sag = busy ? Math.sin(t / 420 + i) * 4 : 0;
      const room = tall - 46;
      for (const [cx, long] of [[x + 9, room * 0.55 + sag], [x + 18, room * 0.55 - sag]]) {
        const deep = Math.max(2, Math.round(long));
        box(g, INK.amber, cx, y + 32, 1, deep); box(g, INK.amber, cx + 2, y + 32, 1, deep); box(g, INK.amber, cx, y + 32 + deep, 3, 1);
      }
      for (let k = 0; k < 8; k++) if (hash(k + i * 9, Math.floor(t / (busy ? 160 : 1400))) > 0.5) box(g, k === 7 ? INK.gold : INK.green, x + 4 + k * 3, y + 4, 2, 1);
      box(g, INK.moss, x + 4, floor + 2, wide - 8, 1);
    });
  },
};

// 3. Algorithms: a maze, searched one step at a time (breadth-first), then the shortest way out
const CELL = 6;
ART.algorithms = {
  make(w, h) { return this.maze(w, h, 1); },
  maze(w, h, number) {
    const cols = Math.max(5, Math.floor((w - 1) / CELL)), rows = Math.max(4, Math.floor((h - 1) / CELL));
    const random = randomFrom(number * 7919 + cols);
    const open = Array.from({ length: cols * rows }, () => []);
    const near = (n) => [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => [n % cols + dx, Math.floor(n / cols) + dy])
      .filter(([x, y]) => x >= 0 && y >= 0 && x < cols && y < rows).map(([x, y]) => y * cols + x);
    const join = (a, b) => { open[a].push(b); open[b].push(a); };
    // Carve the maze: walk at random, and back up when stuck
    const seen = new Set([0]), path = [0];
    while (path.length) {
      const here = path[path.length - 1];
      const next = near(here).filter((n) => !seen.has(n));
      if (!next.length) { path.pop(); continue; }
      const pick = next[Math.floor(random() * next.length)];
      join(here, pick); seen.add(pick); path.push(pick);
    }
    for (let i = 0; i < cols * rows * 0.06; i++) {       // a few extra doors, so there's more than one way
      const a = Math.floor(random() * cols * rows), b = near(a)[0];
      if (!open[a].includes(b)) join(a, b);
    }
    // Breadth-first search: look at every room 1 step away, then 2 steps, and so on
    const start = 0, goal = cols * rows - 1;
    const from = new Map([[start, null]]), steps = new Map([[start, 0]]), queue = [start];
    while (queue.length) {
      const here = queue.shift();
      if (here === goal) break;
      for (const n of open[here]) if (!from.has(n)) { from.set(n, here); steps.set(n, steps.get(here) + 1); queue.push(n); }
    }
    const route = [];
    for (let n = goal; n !== null; n = from.get(n)) route.unshift(n);

    const [c, g] = blank(w, h);
    const ox = Math.floor((w - cols * CELL - 1) / 2), oy = Math.floor((h - rows * CELL - 1) / 2);
    box(g, INK.night, 0, 0, w, h);
    box(g, INK.edge, ox, oy, cols * CELL + 1, rows * CELL + 1);
    for (let n = 0; n < cols * rows; n++) {
      const x = ox + n % cols * CELL + 1, y = oy + Math.floor(n / cols) * CELL + 1;
      box(g, INK.deep, x, y, CELL - 1, CELL - 1);
      if (open[n].includes(n + 1)) box(g, INK.deep, x + CELL - 1, y, 1, CELL - 1);
      if (open[n].includes(n + cols)) box(g, INK.deep, x, y + CELL - 1, CELL - 1, 1);
    }
    return { still: c, cols, open, steps, route, ox, oy, number, startedAt: null, longest: steps.get(goal) };
  },
  draw(g, w, h, t, m) {
    if (m.startedAt === null) m.startedAt = t;
    const STEP = 70, WALK = 90;
    let clock = t - m.startedAt;
    if (reduceMotion()) clock = m.longest * STEP + m.route.length * WALK * 0.6;
    g.drawImage(m.still, 0, 0);
    const at = (n) => [m.ox + n % m.cols * CELL + 1, m.oy + Math.floor(n / m.cols) * CELL + 1];
    const wave = clock / STEP;
    for (const [n, d] of m.steps) {
      if (d > wave) continue;
      const [x, y] = at(n);
      const fresh = wave - d < 3;
      const color = fresh ? INK.leaf : dither(d, 1) > 0.5 ? "#0E3A2A" : "#0C3226";
      box(g, color, x, y, CELL - 1, CELL - 1);
      if (m.open[n].includes(n + 1) && m.steps.get(n + 1) <= wave) box(g, color, x + CELL - 1, y, 1, CELL - 1);
      if (m.open[n].includes(n + m.cols) && m.steps.get(n + m.cols) <= wave) box(g, color, x, y + CELL - 1, CELL - 1, 1);
    }
    // the carrot
    const [gx, gy] = at(m.route[m.route.length - 1]);
    const walked = (clock - m.longest * STEP - 300) / WALK;
    if (walked < m.route.length - 1) { box(g, INK.gold, gx + 1, gy + 1, 3, 2); box(g, INK.amber, gx + 2, gy + 3, 1, 2); box(g, INK.green, gx + 1, gy, 1, 1); box(g, INK.green, gx + 3, gy, 1, 1); }
    // the shortest way, with the rabbit walking it
    const last = Math.min(m.route.length - 1, Math.floor(walked));
    for (let i = 0; i < last; i++) {
      const [ax, ay] = at(m.route[i]), [bx, by] = at(m.route[i + 1]);
      box(g, INK.green, Math.min(ax, bx) + 2, Math.min(ay, by) + 2, Math.abs(ax - bx) + 1, Math.abs(ay - by) + 1);
    }
    const [rx, ry] = at(m.route[Math.max(0, last)]);
    box(g, INK.white, rx + 1, ry, 1, 2); box(g, INK.white, rx + 3, ry, 1, 2); box(g, INK.white, rx + 1, ry + 2, 3, 3); box(g, INK.black, rx + 1, ry + 3, 3, 1);
    if (walked > m.route.length + 22) Object.assign(m, this.maze(w, h, m.number + 1));
  },
};

// 4. Computer Systems and Networks: walking down an aisle of servers
ART.systems = {
  make(w, h) {
    const [c] = blank(w, h);
    return { frame: c, image: c.getContext("2d").createImageData(w, h), colors: Object.fromEntries(Object.entries(INK).map(([k, v]) => [k, rgb(v)])) };
  },
  draw(g, w, h, t, { frame, image, colors }) {
    const cx = w / 2, cy = h * 0.5, half = Math.min(w, h * 1.5) * 0.2, walk = t / 2600;
    const put = (at, color, light) => { for (let k = 0; k < 3; k++) image.data[at + k] = color[k] * light; image.data[at + 3] = 255; };
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const at = (y * w + x) * 4;
      const dx = (x + 0.5 - cx) / half, dy = (y + 0.5 - cy) / (half * 1.35);
      const side = Math.abs(dx) > Math.abs(dy);
      const near = Math.max(Math.abs(dx), Math.abs(dy));        // 1 / distance
      const far = 1 / near;
      let light = Math.min(1, near * 0.62) + (dither(x, y) - 0.5) * 0.1;
      if (near < 0.16) { put(at, colors.green, 0.55 + (dither(x, y) > 0.5 ? 0.2 : 0)); continue; }      // light at the end
      const along = far * 1.6 + walk;
      if (side) {
        const up = dy / near;                                    // -1 at the ceiling, 1 at the floor
        const cabinet = Math.floor(along), u = along - cabinet;
        const row = Math.floor((up + 1) * 11), inRow = (up + 1) * 11 - row;
        const wall = dx < 0 ? 0 : 500;
        if (u < 0.07 || row < 1 || row > 20) put(at, colors.night, 1);
        else if (inRow < 0.24) put(at, colors.black, 1);
        else {
          const slot = Math.floor(u * 9);
          const blink = hash(cabinet * 13 + row + wall, slot + Math.floor(t / 420 + hash(row, slot) * 9) * 17);
          if (inRow > 0.45 && inRow < 0.8 && slot > 0 && slot < 6 && blink > 0.66) put(at, hash(cabinet + wall, row * 5 + slot) > 0.88 ? colors.gold : colors.green, Math.min(1, light + 0.25));
          else put(at, hash(cabinet + wall, row) > 0.5 ? colors.edge : colors.steel, light);
        }
      } else if (dy > 0) {
        const across = dx / near;
        const lane = Math.abs(across) > 0.56 && Math.abs(across) < 0.64;
        const pulse = (along * 0.5 - t / 700) % 1;
        if (lane) put(at, (pulse + 1) % 1 < 0.2 ? colors.mint : colors.leaf, light);
        else put(at, (Math.floor(along * 2) + Math.floor(across * 3 + 9)) % 2 ? colors.slate : colors.deep, 0.5 + light * 0.9);
      } else {
        const across = Math.abs(dx / near);
        if (across < 0.2 && along % 1 < 0.55) put(at, colors.white, Math.min(1, light + 0.2));
        else if (across > 0.45 && across < 0.7) put(at, Math.floor(across * 40) % 2 ? colors.moss : colors.edge, light * 0.8);
        else put(at, colors.night, 1);
      }
    }
    frame.getContext("2d").putImageData(image, 0, 0);
    g.drawImage(frame, 0, 0);
  },
};

// 5. Impact of Computing: the Earth at night, with messages crossing it
// Land for every 5 degrees of latitude from 80 north: pairs of longitudes where it starts and ends
const LAND = [
  [-60, -20], [-125, -75, -60, -20, 95, 115], [-165, -70, -55, -22, 18, 30, 50, 180], [-168, -94, -78, -62, -53, -40, -23, -14, 11, 180],
  [-165, -95, -78, -64, 5, 12, 15, 163], [-131, -82, -79, -60, -6, -2, 8, 14, 20, 138, 156, 162], [-127, -56, -5, 1, 2, 142], [-124, -64, -1, 38, 40, 50, 53, 145],
  [-124, -74, -9, 0, 14, 18, 20, 26, 27, 49, 53, 125, 139, 142], [-121, -76, -6, 10, 33, 50, 52, 119, 127, 129, 132, 140], [-115, -90, -84, -81, -10, 33, 35, 48, 51, 121],
  [-112, -98, -81, -80, -15, 35, 37, 50, 52, 56, 60, 119, 120, 122], [-105, -97, -90, -87, -78, -70, -17, 37, 40, 58, 73, 86, 94, 106, 108, 111],
  [-96, -84, -17, 39, 43, 52, 74, 80, 95, 109, 120, 122], [-86, -83, -75, -62, -15, 40, 42, 51, 76, 81, 98, 100, 104, 106, 122, 126], [-77, -52, -8, -2, 5, 48, 100, 103, 114, 118],
  [-80, -50, 9, 42, 100, 104, 109, 117, 119, 121], [-81, -36, 12, 39, 103, 106, 119, 121, 133, 146], [-78, -36, 13, 40, 142, 150], [-75, -39, 12, 40, 47, 50, 126, 136, 141, 145],
  [-70, -40, 13, 35, 44, 48, 119, 148], [-70, -47, 15, 33, 44, 47, 114, 152], [-71, -50, 17, 31, 115, 153], [-72, -57, 18, 26, 117, 119, 136, 150, 173, 175],
  [-73, -62, 144, 148, 173, 177], [-74, -66, 168, 171], [-75, -68], [-70, -66], [], [], [-62, -56], [-180, 180], [-180, 180], [-180, 180],
];
const CITIES = [[-122, 37], [-74, 41], [-99, 19], [-47, -23], [0, 51], [3, 6], [31, 30], [37, 55], [73, 19], [104, 1], [116, 40], [140, 36], [151, -34], [28, -26]];
const isLand = (lon, lat) => {
  const row = LAND[Math.round((80 - lat) / 5)];
  if (!row) return lat < -80;
  for (let i = 0; i < row.length; i += 2) if (lon >= row[i] && lon <= row[i + 1]) return true;
  return false;
};
ART.impact = {
  make(w, h) {
    const [c, g] = blank(w, h);
    const r = Math.floor(Math.min(w, h) * 0.4), cx = Math.floor(w / 2), cy = Math.floor(h / 2);
    box(g, INK.night, 0, 0, w, h);
    for (let i = 0; i < w * h / 90; i++) box(g, hash(i, 5) > 0.7 ? INK.pale : INK.edge, hash(i, 1) * w, hash(i, 2) * h);
    glow(g, INK.leaf, cx, cy, Math.round(r * 1.35), 0.95);
    // where on the Earth each pixel of the ball looks
    const dots = [];
    const tilt = 0.32;
    for (let y = -r; y < r; y++) for (let x = -r; x < r; x++) {
      const a = (x + 0.5) / r, b = -(y + 0.5) / r, d = a * a + b * b;
      if (d > 1) continue;
      const z = Math.sqrt(1 - d);
      const b2 = b * Math.cos(tilt) + z * Math.sin(tilt), z2 = z * Math.cos(tilt) - b * Math.sin(tilt);
      dots.push({ x: cx + x, y: cy + y, lat: Math.asin(b2) * 57.3, lon: Math.atan2(a, z2) * 57.3, light: z * 0.55 + (-a * 0.5 + b * 0.55) * 0.6 + (dither(x + r, y + r) - 0.5) * 0.24, rim: d > 0.9 });
    }
    return { still: c, dots, r, cx, cy, tilt };
  },
  // where a place on the Earth shows up, or null when it's around the back
  spot({ r, cx, cy, tilt }, lon, lat, turn, up = 1) {
    const a = (lon - turn) / 57.3, b = lat / 57.3;
    const x = Math.cos(b) * Math.sin(a), y0 = Math.sin(b), z0 = Math.cos(b) * Math.cos(a);
    const y = y0 * Math.cos(tilt) - z0 * Math.sin(tilt), z = z0 * Math.cos(tilt) + y0 * Math.sin(tilt);
    return z > 0.08 ? [cx + x * r * up, cy - y * r * up] : null;
  },
  draw(g, w, h, t, m) {
    const turn = -100 + (reduceMotion() ? 0 : t / 110);
    g.drawImage(m.still, 0, 0);
    for (const d of m.dots) {
      const lon = ((d.lon + turn + 540) % 360 + 360) % 360 - 180;
      const land = isLand(lon, d.lat);
      const shade = d.light > 0.62 ? 0 : d.light > 0.34 ? 1 : 2;
      g.fillStyle = land ? [INK.green, INK.leaf, INK.moss][shade] : d.rim ? "#1C4A50" : ["#17394A", "#102838", "#0B1B28"][shade];
      g.fillRect(d.x, d.y, 1, 1);
    }
    CITIES.forEach(([lon, lat]) => { const p = this.spot(m, lon, lat, turn); if (p) box(g, INK.gold, p[0], p[1]); });
    // messages hopping between cities
    for (let i = 0; i < 5; i++) {
      const trip = t / 1700 + i * 0.37, leg = Math.floor(trip), go = trip - leg;
      const from = CITIES[Math.floor(hash(leg, i) * CITIES.length)], to = CITIES[Math.floor(hash(leg, i + 40) * CITIES.length)];
      if (Math.abs(from[0] - to[0]) > 170) continue;
      for (let k = 0; k < 16; k++) {
        const s = go * 1.5 - k * 0.028;
        if (s < 0 || s > 1) continue;
        const p = this.spot(m, from[0] + (to[0] - from[0]) * s, from[1] + (to[1] - from[1]) * s, turn, 1 + Math.sin(s * Math.PI) * 0.22);
        if (p) box(g, k < 2 ? INK.cream : INK.gold, p[0], p[1]);
      }
    }
    // a satellite on its orbit
    const a = t / 2300, sx = m.cx + Math.cos(a) * m.r * 1.3, sy = m.cy + Math.sin(a) * m.r * 0.42;
    if (Math.sin(a) > 0 || Math.abs(Math.cos(a) * 1.3) > 0.98) { box(g, INK.ice, sx - 3, sy, 2, 1); box(g, INK.white, sx - 1, sy - 1, 2, 3); box(g, INK.ice, sx + 1, sy, 2, 1); }
  },
};

// The results picture: the hideout indoors, with one screen for each answer
ART.den = {
  make(w, h) {
    const [c, g] = blank(w, h);
    const floor = h - 5, cx = Math.floor(w / 2);
    box(g, "#0A131E", 0, 0, w, h);
    for (let x = cx % 22 - 22; x < w; x += 22) { box(g, "#0E1A27", x, 0, 21, h); box(g, "#132333", x, 0, 1, h); }
    box(g, "#132333", 0, 6, w, 2); box(g, "#1C2E3E", 0, 6, w, 1);
    // shelves at both ends
    for (const side of [cx - 112, cx + 74]) {
      for (let row = 0; row < 3; row++) {
        const y = 24 + row * 18;
        box(g, INK.edge, side, y, 38, 1); box(g, INK.black, side, y + 1, 38, 1);
        for (let x = side + 1; x < side + 36;) {
          const bw = 2 + Math.floor(hash(x, row) * 4), bh = 6 + Math.floor(hash(x, row + 9) * 7);
          box(g, [INK.edge, "#24384A", INK.moss, "#33485A", INK.mist][Math.floor(hash(x, row + 4) * 5)], x, y - bh, bw, bh);
          if (bw > 3) box(g, INK.pale, x + 1, y - bh + 2, bw - 2, 1);
          x += bw + (hash(x, 3) > 0.8 ? 4 : 1);
        }
      }
    }
    box(g, INK.steel, 0, floor, w, 1); box(g, INK.night, 0, floor + 1, w, 5);
    return c;
  },
  draw(g, w, h, t, still, options) {
    g.drawImage(still, 0, 0);
    drawDen(g, Math.floor(w / 2) - 69, h - 5 - DEN.h, t, options);
  },
};

// ---------- The circuit board that chips plug into ----------
// Wires run out from every pin of every chip on it. "power" from 0 to 1 sends light down them.
ART.board = {
  make(w, h, { chips = [] } = {}) {
    const [c, g] = blank(w, h);
    box(g, "#06140F", 0, 0, w, h);
    for (let y = 3; y < h; y += 6) for (let x = 3; x < w; x += 6) box(g, "#0A1E17", x, y);
    const wires = [];
    chips.forEach((chip, n) => {
      for (let i = 0; i < 8; i++) {
        const along = 0.15 + i * 0.1, spread = i - 3.5;
        for (const [side, dx, dy] of [[0, 0, -1], [1, 1, 0], [2, 0, 1], [3, -1, 0]]) {
          let x = side === 1 ? chip.x + chip.w - 1 : side === 3 ? chip.x : chip.x + chip.w * along;
          let y = side === 2 ? chip.y + chip.h - 1 : side === 0 ? chip.y : chip.y + chip.h * along;
          x = Math.round(x); y = Math.round(y);
          const dots = [];
          const straight = 3 + Math.floor(Math.abs(spread) * (chips.length > 1 ? 0.8 : 1.6)), bend = Math.floor(Math.abs(spread) * 1.4);
          const stop = hash(i + n * 8, side) > 0.55 ? 6 + Math.floor(hash(i, side + n) * 16) + straight + bend : 999;
          for (let k = 0; k < 200 && x >= 0 && y >= 0 && x < w && y < h && k < stop; k++) {
            dots.push([x, y]);
            const turning = k >= straight && k < straight + bend;
            x += dx + (turning && dx === 0 ? Math.sign(spread) : 0);
            y += dy + (turning && dy === 0 ? Math.sign(spread) : 0);
          }
          for (const [px, py] of dots) box(g, "#124532", px, py);
          const end = dots[dots.length - 1];
          if (end && stop !== 999) { box(g, "#1F6B4C", end[0] - 1, end[1] - 1, 3, 3); box(g, "#06140F", end[0], end[1]); }
          wires.push(dots);
        }
      }
    });
    return { still: c, wires };
  },
  draw(g, w, h, t, { still, wires }, { power = 0, color = INK.green } = {}) {
    g.drawImage(still, 0, 0);
    wires.forEach((dots, i) => {
      if (dots.length < 2 || hash(i, 6) > 0.25 + power * 0.75) return;
      const front = Math.floor(t / 45 + hash(i, 7) * 60) % (dots.length + 22);
      for (let k = 0; k < 5; k++) if (dots[front - k]) box(g, k === 0 && power > 0.7 ? INK.white : power ? color : INK.moss, ...dots[front - k]);
    });
  },
};

// ---------- Showing art on the page ----------
// Each picture fits itself to its box, runs at 12 frames a second, and rests when it's off screen.
const Art = (() => {
  const shown = new Map();
  const watcher = new IntersectionObserver((entries) => entries.forEach((e) => {
    const a = shown.get(e.target);
    if (a) { a.visible = e.isIntersecting; if (a.visible) paint(a, performance.now()); }
  }), { rootMargin: "60px" });
  const sizer = new ResizeObserver((entries) => entries.forEach((e) => {
    const a = shown.get(e.target);
    if (a) { a.made = null; paint(a, performance.now()); }
  }));

  function paint(a, now) {
    const { canvas, scale } = a;
    const w = Math.ceil(canvas.parentElement.clientWidth / scale), h = Math.ceil(canvas.parentElement.clientHeight / scale);
    if (w < 8 || h < 8) return;
    if (!a.made || canvas.width !== w || canvas.height !== h) {
      canvas.width = w; canvas.height = h;
      canvas.style.width = w * scale + "px"; canvas.style.height = h * scale + "px";
      const options = typeof a.options === "function" ? a.options(scale) : a.options;
      a.made = ART[a.name].make(w, h, options);
      a.live = options;
    }
    const g = canvas.getContext("2d");
    ART[a.name].draw(g, w, h, reduceMotion() ? 5000 : now, a.made, a.live);
  }

  // Put a picture on a canvas. Its parent decides the size; "scale" is how big one art pixel is.
  function show(canvas, name, { scale = 2, options = {} } = {}) {
    hide(canvas);
    const a = { canvas, name, scale, options, made: null, visible: true };
    shown.set(canvas, a);
    canvas.dataset.art = name;
    shown.set(canvas.parentElement, a);
    watcher.observe(canvas);
    sizer.observe(canvas.parentElement);
    paint(a, performance.now());
  }

  function hide(canvas) {
    if (!shown.has(canvas)) return;
    watcher.unobserve(canvas);
    sizer.unobserve(canvas.parentElement);
    shown.delete(canvas.parentElement);
    shown.delete(canvas);
  }

  // Change what a picture shows without redrawing its background
  function update(canvas, options) {
    const a = shown.get(canvas);
    if (!a) return;
    a.live = { ...a.live, ...options };
    if (reduceMotion()) paint(a, 5000);
  }

  if (!reduceMotion()) {
    let last = 0;
    requestAnimationFrame(function frame(now) {
      requestAnimationFrame(frame);
      if (now - last < 1000 / 12) return;
      last = now;
      for (const [el, a] of shown) if (el === a.canvas && a.visible && a.canvas.offsetParent) paint(a, now);
    });
  }

  return { show, hide, update };
})();
