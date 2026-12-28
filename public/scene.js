/*
  rarebit: scene.js (looks only, no game rules)

  Draws the pixel-art world behind the game: a neon city built out of computers,
  at dusk, with code raining from the sky. The rarer an answer, the
  higher the view climbs: rooftops, clouds, satellites, then the moon.

  Everything is drawn small and scaled up without smoothing, so one "pixel" here
  is 3 or 4 real pixels on screen. Pictures are written as rows of letters, and
  each letter is a color.

  Acknowledgment: written with AI (Claude), like the rest of the project.
*/

function reduceMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// ---------- Pictures ----------
const RABBIT_COLORS = { W: "#FFFFFF", S: "#B4A7E3", E: "#FF7DB5", P: "#39FF88", K: "#0A0618" };

const RABBIT_SIT = [
  "..........WS..WW....",
  "..........WES.WEW...",
  "..........WES.WEW...",
  "..........WES.WEW...",
  "..........WESWWEW...",
  "...........WWWWW....",
  "..........WWWWWWW...",
  ".........WWWWWWWWW..",
  ".........KKKKKKKKK..",
  ".........WWKPKWKPKP.",
  ".........SWKKKWKKK..",
  ".....WWWWWSWWWWWW...",
  "...WWWWWWWWSSSS.....",
  "..WWWWWWWWWWWWW.....",
  "..WWWWWWWWWWWWWS....",
  ".WWWWWSSWWWWWWWS....",
  "WWWWWSWWWSWWWWW.....",
  "WWWWSWWWWWSWWWW.....",
  ".WWWSWWWWWSWWWW.....",
  "..SSSWWWWWWSWWWW....",
];

const RABBIT_JUMP = [
  "....WWWW................",
  "...WEEEWWW..............",
  ".....SSEEEWWW...........",
  "....WWWWSSEEWWWW........",
  "...WEEEEWWWWWWWWWW......",
  "....SSSSWWWKKKKKKKK.....",
  ".........WWWWKPKWKPK....",
  "...WWWWWWWWWWWWWWWW.....",
  ".WWWWWWWWWWWWWSSSS......",
  "WWWWWWWWWWWWWWWW........",
  "WWWWWSSSWWWWWWWWWW......",
  ".WWWSWWWWSSWWWSWWWWWW...",
  "SWWWWWWSS.....SS.WWWWW..",
  "WWWWSS..............SS..",
  "WWS.....................",
];

const SATELLITE_COLORS = { B: "#2F55D4", L: "#6FC3FF", G: "#F4F1FF", D: "#A79FD8", Y: "#FFB627" };
const SATELLITE = [
  "..........D..........",
  ".........DGD.........",
  "BLBLBL...GGG...BLBLBL",
  "BBBBBB..GGGGG..BBBBBB",
  "LBLBLBDDGGYGGDDLBLBLB",
  "BBBBBB..GGGGG..BBBBBB",
  "BLBLBL...GDG...BLBLBL",
  "..........D..........",
];

function picture(rows, colors) {
  const canvas = document.createElement("canvas");
  canvas.width = rows[0].length;
  canvas.height = rows.length;
  const ctx = canvas.getContext("2d");
  rows.forEach((row, y) => [...row].forEach((letter, x) => {
    if (colors[letter]) {
      ctx.fillStyle = colors[letter];
      ctx.fillRect(x, y, 1, 1);
    }
  }));
  return canvas;
}

// The rabbit gets a dark edge, so it still stands out in front of the moon
function outlined(image, color) {
  const canvas = document.createElement("canvas");
  canvas.width = image.width + 2;
  canvas.height = image.height + 1;
  const ctx = canvas.getContext("2d");
  for (const [x, y] of [[0, 1], [2, 1], [1, 0], [1, 2]]) ctx.drawImage(image, x, y);
  ctx.globalCompositeOperation = "source-in";
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "source-over";
  ctx.drawImage(image, 1, 1);
  return canvas;
}

const PICTURES = {
  sit: outlined(picture(RABBIT_SIT, RABBIT_COLORS), RABBIT_COLORS.K),
  blink: outlined(picture(RABBIT_SIT.map((row) => row.replace(/KPK/g, "KKK")), RABBIT_COLORS), RABBIT_COLORS.K),
  jump: outlined(picture(RABBIT_JUMP, RABBIT_COLORS), RABBIT_COLORS.K),
  satellite: picture(SATELLITE, SATELLITE_COLORS),
};

// ---------- The world ----------
const Scene = (() => {
  const CLIMB = 470;          // how far the view travels between 0 and 100 points
  const FRAME_MS = 1000 / 24;
  const NEON = ["#3FD8FF", "#FF6FAE", "#39FF88", "#B48CFF", "#FFB627", "#7C9DFF"];   // rooftops
  const LIGHTS = ["#39FF88", "#3FD8FF", "#FF6FAE", "#FFFFFF", "#FFB627", "#FF5C5C"];

  // Sky colors, by height above the ground
  const SKY = [
    [0, "#FF8A5C"], [26, "#F2527F"], [54, "#A8358F"], [92, "#5E2690"], [140, "#321C70"],
    [210, "#1C134E"], [340, "#110D35"], [520, "#0A0822"], [760, "#050413"],
  ];
  // Ordered dithering: mixes two colors in a checkered pattern
  const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((n) => (n + 0.5) / 16);

  // Letters for the code rain, 3 pixels wide and 5 tall
  const GLYPHS = [
    "### #.# #.# #.# ###", ".#. ##. .#. .#. ###", "..# .#. #.. .#. ..#", "#.. .#. ..# .#. #..",
    "..# ..# .#. #.. #..", ".## .#. #.. .#. .##", "##. .#. ..# .#. ##.", "... ### ... ### ...",
    "... .#. ### .#. ...", ".#. #.# ### #.# #.#", "### #.. ##. #.. #..", "### ..# .#. .#. .#.",
    "##. #.# ##. #.# ##.", ".## #.. #.. #.. .##", "... .#. ... .#. #..", "#.# ### #.# ### #.#",
  ].map((g) => g.split(" "));
  // Each drop is one of these, from its front to its tail
  const RAIN_COLORS = [
    ["#E4FFF0", "#39FF88", "#22B372", "#23706F", "#2A4A6B"],
    ["#E0F8FF", "#3FD8FF", "#2C93C9", "#2F62A0", "#2F3F7E"],
    ["#FFE6F1", "#FF6FAE", "#C04A9A", "#7F3A8C", "#532F78"],
  ];
  const LINE = 7;             // space between letters in a drop

  const canvas = document.getElementById("scene");
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, size = 4;     // width and height in big pixels, and the size of one (3 means a phone-style single column)
  let screen = "title";
  let height = 0, goal = 0;       // how high the view is now, and where it's heading (0 to 100)
  let sky, far, near, clouds = [], stars = [], satellites = [], roofs = [], lights = [], sparks = [], rain = [], letters = [];
  let moonCache = { r: 0, image: null };
  let rabbit = { roof: 0, from: 0, startedAt: 0, step: 1 };
  let lastDraw = 0;

  function randomFrom(seed) {
    let t = seed;
    return () => {
      t = (t * 1664525 + 1013904223) >>> 0;
      return t / 4294967296;
    };
  }

  function blank(width, tall) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, width);
    c.height = Math.max(1, tall);
    return [c, c.getContext("2d")];
  }

  function rgb(hex) {
    return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  }

  // ---------- Making the pieces ----------
  function makeSky() {
    const tall = H + CLIMB;
    const [c, g] = blank(4, tall);
    const image = g.createImageData(4, tall);
    for (let y = 0; y < tall; y++) {
      const up = tall - 1 - y;
      let i = SKY.findIndex(([at]) => at > up);
      if (i === -1) i = SKY.length - 1;
      const [a, colorA] = SKY[Math.max(0, i - 1)];
      const [b, colorB] = SKY[i];
      const from = rgb(colorA), to = rgb(colorB);
      const t = Math.min(1, (up - a) / Math.max(1, b - a)) * 4;     // 4 shades between each pair
      for (let x = 0; x < 4; x++) {
        const shade = (Math.floor(t) + (t % 1 > DITHER[(y % 4) * 4 + x] ? 1 : 0)) / 4;
        const at = (y * 4 + x) * 4;
        for (let k = 0; k < 3; k++) image.data[at + k] = from[k] + (to[k] - from[k]) * Math.min(1, shade);
        image.data[at + 3] = 255;
      }
    }
    g.putImageData(image, 0, 0);
    return c;
  }

  function makeMoon(r) {
    if (moonCache.r === r) return moonCache.image;
    const pad = Math.round(r * 0.5);
    const full = (r + pad) * 2;
    const [c, g] = blank(full, full);
    const craters = [[-0.35, -0.2, 0.2], [0.3, 0.25, 0.26], [0.12, -0.5, 0.13], [-0.3, 0.45, 0.15], [0.55, -0.2, 0.1], [-0.02, 0.05, 0.08]];
    for (let y = 0; y < full; y++) {
      for (let x = 0; x < full; x++) {
        const dx = (x - full / 2 + 0.5) / r, dy = (y - full / 2 + 0.5) / r;
        const d = Math.hypot(dx, dy);
        const dot = DITHER[(y % 4) * 4 + (x % 4)];
        if (d <= 1) {
          const light = 0.75 - (dx + dy) * 0.42 - d * d * 0.2 + (dot - 0.5) * 0.28;
          let shade = light > 0.72 ? 0 : light > 0.36 ? 1 : 2;
          if (craters.some(([cx, cy, cr]) => Math.hypot(dx - cx, dy - cy) < cr)) shade = Math.min(3, shade + 1);
          g.fillStyle = ["#FFF6EA", "#FFD2BE", "#F794AE", "#B05FA6"][shade];
          g.fillRect(x, y, 1, 1);
        } else if (d < 1.5 && dot > 0.55 + (d - 1) * 0.9) {
          g.fillStyle = "rgba(255, 158, 190, 0.26)";
          g.fillRect(x, y, 1, 1);
        }
      }
    }
    moonCache = { r, image: c };
    return c;
  }

  function makeCloud(random) {
    const width = 36 + Math.floor(random() * 34);
    const tall = 20;
    const [c, g] = blank(width, tall);
    const puffs = [];
    for (let i = 0; i < 5; i++) {
      const at = i / 4;
      const r = 4 + Math.sin(at * Math.PI) * 6 + random() * 4 - (i % 2) * 2.5;
      puffs.push([r + at * (width - 2 * r), r]);
    }
    for (let x = 0; x < width; x += 2) {
      let top = 0;
      for (const [px, r] of puffs) {
        const dx = Math.abs(x + 1 - px) / r;
        if (dx < 1) top = Math.max(top, Math.sqrt(1 - dx * dx) * r * 1.35);
      }
      const rows = Math.min(tall / 2, Math.round(top / 2));
      for (let row = 0; row < rows; row++) {
        const fromTop = rows - 1 - row;
        g.fillStyle = row === 0 ? "#3E2380" : fromTop < Math.max(1, rows * 0.4) ? "#FF9CC2" : fromTop < rows * 0.75 ? "#C464BC" : "#7E44AC";
        g.fillRect(x, tall - 2 - row * 2, 2, 2);
      }
    }
    return c;
  }

  // One strip of letters for each color and brightness
  function makeLetters() {
    const strip = [0, 1, 2, 3, 4].map((row) => GLYPHS.map((g) => g[row]).join(""));
    return RAIN_COLORS.map((shades) => shades.map((color) => picture(strip, { "#": color })));
  }

  function drawRain(now) {
    for (const drop of rain) {
      const front = Math.floor(now / 1000 * drop.speed + drop.off) % drop.loop;
      for (let i = 0; i < drop.long; i++) {
        const row = front - i;
        const y = row * LINE;
        if (row < 0 || y > H) continue;
        // keep it faint behind the headline so the words stay easy to read
        const faint = screen === "title" && (size === 3 || drop.x < W * 0.53);
        const shade = Math.max(faint ? 3 : 0, i === 0 ? 0 : 1 + Math.floor(i / drop.long * 4));
        const letter = (drop.x * 7 + row * 13 + (row % 4 === 0 ? Math.floor(now / 500) : 0)) % GLYPHS.length;
        ctx.drawImage(letters[drop.hue][shade], letter * 3, 0, 3, 5, drop.x, y, 3, 5);
      }
    }
  }

  // The city. Every building is a piece of a computer.
  function makeCity() {
    const random = randomFrom(77);
    const [farCanvas, f] = blank(W, 110);
    for (let x = -4; x < W;) {
      const w = 9 + Math.floor(random() * 15);
      const h = 34 + Math.floor(random() * 46);
      f.fillStyle = "#45207C";
      f.fillRect(x, 110 - h, w, h);
      f.fillStyle = "#7A3AAE";
      f.fillRect(x, 110 - h, w, 1);
      if (random() < 0.35) f.fillRect(x + Math.floor(w / 2), 110 - h - 9, 1, 9);
      for (let i = 0; i < 5; i++) {
        f.fillStyle = ["#FFC36B", "#FF8FC0", "#6FDCFF"][i % 3];
        if (random() < 0.7) f.fillRect(x + 2 + Math.floor(random() * (w - 4)), 110 - h + 4 + Math.floor(random() * (h - 8)), 1, 1);
      }
      x += w + Math.floor(random() * 3);
    }

    const [nearCanvas, n] = blank(W, 100);
    roofs = [];
    lights = [];
    const kinds = ["rack", "monitor", "rack", "chip", "rack", "dish"];
    for (let x = -3, i = 0; x < W; i++) {
      const kind = kinds[i % kinds.length];
      const w = kind === "monitor" ? 32 : kind === "chip" ? 28 : 20 + Math.floor(random() * 8);
      const h = kind === "monitor" ? 40 + Math.floor(random() * 8) : kind === "chip" ? 22 + Math.floor(random() * 8) : 26 + Math.floor(random() * 30);
      const top = 100 - h;
      n.fillStyle = "#120C2E";
      n.fillRect(x, top, w, h);
      n.fillStyle = NEON[i % NEON.length];
      n.fillRect(x, top, w, 1);
      n.fillRect(x, top, 1, h);
      n.fillStyle = "#080518";
      n.fillRect(x + w - 2, top + 1, 2, h);

      if (kind === "monitor") {
        n.fillStyle = "#05030F";
        n.fillRect(x + 3, top + 4, w - 7, 21);
        const code = ["#39FF88", "#FF6FAE", "#3FD8FF", "#FFB627"];
        for (let line = 0; line < 6; line++) {
          const indent = [0, 2, 4, 4, 2, 0][line];
          n.fillStyle = code[Math.floor(random() * 4)];
          n.fillRect(x + 5 + indent, top + 6 + line * 3, 4 + Math.floor(random() * 6), 1);
          n.fillStyle = "#8574C9";
          n.fillRect(x + 17 + indent, top + 6 + line * 3, 2 + Math.floor(random() * 4), 1);
        }
        lights.push({ x: x + 5, y: h - 24, w: 2, color: "#FFFFFF", rate: 500, off: 0 });
      } else if (kind === "chip") {
        n.fillStyle = "#C98F1D";
        for (let p = x + 3; p < x + w - 3; p += 4) n.fillRect(p, top - 3, 2, 3);
        n.fillStyle = "#2C5BD0";
        n.fillRect(x + 6, top + 6, w - 13, 9);
      } else {
        for (let y = top + 4; y < 96; y += 5) {
          n.fillStyle = "#080518";
          n.fillRect(x + 3, y, w - 7, 3);
          for (let k = x + 4; k < x + w - 6; k += 3) {
            if (random() < 0.42) lights.push({ x: k, y: 100 - y - 2, w: 1, color: LIGHTS[Math.floor(random() * LIGHTS.length)], rate: 400 + random() * 2600, off: random() * 3000 });
          }
        }
        if (kind === "dish") {
          n.fillStyle = "#D9D0FF";
          n.fillRect(x + 9, top - 5, 2, 5);
          // a bowl tipped up and to the right, with a red light at its focus
          [[4, 13, 2], [4, 12, 3], [4, 11, 5], [5, 10, 6], [6, 9, 6], [7, 8, 6], [8, 7, 6], [9, 6, 4]].forEach(([dx, dy, len]) => n.fillRect(x + dx, top - dy, len, 1));
          n.fillStyle = "#8574C9";
          n.fillRect(x + 10, top - 12, 1, 1);
          n.fillRect(x + 11, top - 13, 1, 1);
          n.fillStyle = "#FF5C5C";
          n.fillRect(x + 12, top - 15, 2, 2);
        }
      }
      if (kind !== "dish" && x > 4 && x + w < W - 4) roofs.push({ x: x + Math.floor(w / 2), y: h + (kind === "chip" ? 3 : 0) });
      x += w + 2 + Math.floor(random() * 5);
    }
    return [farCanvas, nearCanvas];
  }

  // Bits buried under the city, used as the page background below the scene
  function makeSoil() {
    const random = randomFrom(9);
    const [c, g] = blank(64 * size, 64 * size);
    g.scale(size, size);
    g.fillStyle = "#0A0618";
    g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 46; i++) {
      g.fillStyle = ["#150D2E", "#150D2E", "#06030F", "#251748"][Math.floor(random() * 4)];
      g.fillRect(Math.floor(random() * 60), Math.floor(random() * 62), 1 + Math.floor(random() * 4), 1 + Math.floor(random() * 2));
    }
    document.documentElement.style.setProperty("--soil", `url(${c.toDataURL()})`);
  }

  // ---------- Fitting the window ----------
  function layout() {
    const wide = document.documentElement.clientWidth;
    size = wide <= 760 ? 3 : 4;
    document.documentElement.style.setProperty("--px", size + "px");
    // The home screen's ground is at the bottom of the headline area, and the page carries on below it
    const hero = document.getElementById("hero");
    let tall = window.innerHeight;
    if (screen === "title") {
      tall = hero.offsetHeight;
      for (let node = hero; node; node = node.offsetParent) tall += node.offsetTop;
    }
    const newW = Math.ceil(wide / size), newH = Math.ceil(tall / size);
    canvas.classList.toggle("pinned", screen !== "title");
    if (newW === W && newH === H) return;
    const widthChanged = newW !== W;
    W = canvas.width = newW;
    H = canvas.height = newH;
    canvas.style.width = W * size + "px";
    canvas.style.height = H * size + "px";
    sky = makeSky();
    const random = randomFrom(31);
    letters = makeLetters();
    rain = [];
    for (let x = 1; x < W; x += 5) {
      if (random() > 0.5) continue;
      const long = 6 + Math.floor(random() * 14);
      const loop = Math.ceil(H / LINE) + long + Math.floor(random() * 20);
      rain.push({ x, long, loop, speed: 4 + random() * 8, off: random() * loop, hue: [0, 1, 0, 2][rain.length % 4] });
    }
    stars = Array.from({ length: Math.round(W * 0.25) }, () => ({
      x: Math.floor(random() * W), up: 130 + Math.floor(random() * (H + CLIMB * 0.5)),
      big: random() < 0.14, off: random() * 6000, color: ["#3FD8FF", "#FF8FC0", "#FFC36B"][Math.floor(random() * 3)],
    }));
    if (widthChanged) {
      [far, near] = makeCity();
      makeSoil();
      // Two low clouds over the city, then a bank of them above where the headline sits
      const bank = 4 + Math.round(W / 36);
      clouds = Array.from({ length: bank + 2 }, (_, i) => ({
        image: makeCloud(random), x: random() * (W + 80), speed: 0.8 + random() * 1.6,
        up: i < 2 ? 64 + i * 16 : Math.max(250, H + 14) + (i - 2) * (170 / bank),
      }));
      satellites = [0, 1, 2].map((i) => ({ x: random() * W, up: 455 + i * 62, speed: 5 + i * 2 }));
      rabbit = { roof: Math.max(0, roofs.length - 2), from: Math.max(0, roofs.length - 2), startedAt: -9999, step: -1 };
    }
  }

  // ---------- Drawing one frame ----------
  function draw(now) {
    const climbed = Math.round(height / 100 * CLIMB);
    ctx.fillStyle = ctx.createPattern(sky, "repeat");
    ctx.save();
    ctx.translate(0, H + climbed - sky.height);
    ctx.fillRect(0, -(H + climbed - sky.height), W, H);
    ctx.restore();

    const starShift = climbed * 0.5;
    for (const s of stars) {
      const y = Math.round(H - s.up + starShift);
      if (y < 0 || y >= H) continue;
      const bright = (now + s.off) % 6000 > 700;
      ctx.fillStyle = bright ? "#FFFFFF" : "#7A6BC4";
      ctx.fillRect(s.x, y, 1, 1);
      if (s.big && bright) {
        ctx.fillStyle = s.color;
        ctx.fillRect(s.x - 1, y, 1, 1);
        ctx.fillRect(s.x + 1, y, 1, 1);
        ctx.fillRect(s.x, y - 1, 1, 1);
        ctx.fillRect(s.x, y + 1, 1, 1);
      }
    }

    drawRain(now);

    // The moon grows as the view gets closer to it
    const near01 = (height / 100) ** 2;
    const r = Math.round((size === 3 ? 15 : 24) + near01 * (size === 3 ? 17 : 32));
    const moon = makeMoon(r);
    const moonX = screen === "title" ? W * (size === 3 ? 0.9 : 0.665) : W - (size === 3 ? 30 : 34);
    const moonY = screen === "title" ? H * (size === 3 ? 0.655 : 0.2) : H * 0.1 + near01 * H * 0.1 + 10;
    ctx.drawImage(moon, Math.round(moonX - moon.width / 2), Math.round(moonY - moon.height / 2));

    for (const s of satellites) {
      const x = ((s.x + now / 1000 * s.speed) % (W + 40)) - 21;
      ctx.drawImage(PICTURES.satellite, Math.round(x), Math.round(H - s.up + climbed));
    }
    for (const c of clouds) {
      if (screen === "title" && c.up > 130) continue;     // keep the sky behind the headline clear
      const x = ((c.x + now / 1000 * c.speed) % (W + 80)) - 76;
      // On a wide home screen, clouds fade out before they pass behind the words
      if (screen === "title" && size === 4) ctx.globalAlpha = Math.max(0, Math.min(1, (x - W * 0.5) / 16));
      ctx.drawImage(c.image, Math.round(x), Math.round(H - c.up + climbed));
      ctx.globalAlpha = 1;
    }

    ctx.drawImage(far, 0, Math.round(H - 104 + climbed * 0.8));
    const base = H - 5 + climbed;
    if (base - 100 < H) {
      ctx.drawImage(near, 0, base - 100);
      for (const l of lights) {
        if ((now + l.off) % l.rate < l.rate * 0.6) {
          ctx.fillStyle = l.color;
          ctx.fillRect(l.x, base - l.y, l.w, 1);
        }
      }
      ctx.fillStyle = "#0A0618";
      ctx.fillRect(0, base, W, H);
      ctx.fillStyle = "#3FD8FF";
      ctx.fillRect(0, base, W, 1);
      ctx.fillStyle = "#7A3AAE";
      for (let x = 0; x < W; x += 3) ctx.fillRect(x, base + 1, 1 + (x * 7) % 3, 1);
      if (screen === "title") drawRoofRabbit(now, base);
    }
    drawSparks(now);
  }

  // On the home screen the rabbit hops from roof to roof
  function drawRoofRabbit(now, base) {
    if (roofs.length === 0) return;
    const HOP = 750, REST = 2300;
    if (!reduceMotion() && roofs.length > 1 && now - rabbit.startedAt > HOP + REST) {
      if (!roofs[rabbit.roof + rabbit.step]) rabbit.step *= -1;
      rabbit.from = rabbit.roof;
      rabbit.roof += rabbit.step;
      rabbit.startedAt = now;
    }
    const t = Math.min(1, (now - rabbit.startedAt) / HOP);
    const a = roofs[rabbit.from], b = roofs[rabbit.roof];
    const x = a.x + (b.x - a.x) * t;
    const up = a.y + (b.y - a.y) * t + Math.sin(t * Math.PI) * 26;
    const image = t < 1 ? PICTURES.jump : now % 3100 < 140 ? PICTURES.blink : PICTURES.sit;
    ctx.save();
    ctx.translate(Math.round(x), Math.round(base - up));
    ctx.scale(rabbit.step, 1);
    ctx.drawImage(image, -Math.round(image.width / 2), -image.height);
    ctx.restore();
  }

  // ---------- Fireworks ----------
  function fireworks(colors, bursts) {
    if (reduceMotion() || document.hidden) return;
    const now = performance.now();
    for (let b = 0; b < bursts; b++) {
      // aim for the sky that shows beside the panel, or above it on a phone
      const margin = size === 3 ? W : Math.max(24, W * 0.14);
      const x = Math.random() < 0.5 ? Math.random() * margin : W - Math.random() * margin;
      const y = size === 3 ? 6 + Math.random() * 40 : H * (0.12 + Math.random() * 0.6);
      const count = 18;
      for (let i = 0; i < count; i++) {
        const angle = i / count * Math.PI * 2;
        const speed = i % 2 ? 26 : 16;
        sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, at: now + b * 170, color: colors[(b + i) % colors.length] });
      }
    }
  }

  function drawSparks(now) {
    const LIFE = 1000;
    for (const s of sparks) {
      const t = (now - s.at) / 1000;
      if (t < 0) continue;
      if (t > 0.6 && Math.floor(t * 20) % 2) continue;      // flicker out
      const ease = 1 - Math.exp(-t * 3.2);
      ctx.fillStyle = s.color;
      ctx.fillRect(Math.round(s.x + s.vx * ease), Math.round(s.y + s.vy * ease + t * t * 12), t < 0.35 ? 2 : 1, t < 0.35 ? 2 : 1);
    }
    sparks = sparks.filter((s) => now - s.at < LIFE);
  }

  // ---------- Running ----------
  function frame(now) {
    requestAnimationFrame(frame);
    if (now - lastDraw < FRAME_MS) return;
    const elapsed = Math.min(100, now - lastDraw);
    lastDraw = now;
    height += (goal - height) * (1 - Math.exp(-elapsed / 380));
    if (Math.abs(goal - height) < 0.05) height = goal;
    draw(now);
  }

  function refresh() {
    layout();
    if (reduceMotion()) {
      height = goal;
      draw(5000);
    }
  }

  // Called when the game changes screens
  function show(name) {
    const changed = (name === "title") !== (screen === "title");
    screen = name;
    if (name === "title" || name === "prompt") goal = 0;
    if (changed) height = goal;
    refresh();
  }

  function climbTo(points) {
    goal = points;
    if (reduceMotion()) refresh();
  }

  function start() {
    window.addEventListener("resize", refresh);
    document.fonts.ready.then(refresh);    // the headline changes size when its font arrives
    if (!reduceMotion()) requestAnimationFrame(frame);
  }

  return { start, show, climbTo, fireworks };
})();

// ---------- The rabbit that sits on the game panel ----------
const Rabbit = (() => {
  const canvas = document.getElementById("rabbit");
  const ctx = canvas.getContext("2d");
  let busyUntil = 0;

  function pose(name) {
    const image = PICTURES[name];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, Math.floor((canvas.width - image.width) / 2), canvas.height - image.height);
  }

  // act("hop" | "leap" | "flinch"): plays the matching CSS animation once
  function act(name) {
    if (reduceMotion()) return;
    const ms = { hop: 320, leap: 1300, flinch: 360 }[name];
    if (name === "hop" && performance.now() < busyUntil) return;
    busyUntil = performance.now() + ms;
    canvas.className = "rabbit";
    void canvas.offsetWidth;      // restart the animation
    canvas.classList.add(name);
    pose(name === "leap" ? "jump" : name === "flinch" ? "blink" : "sit");
    setTimeout(() => { if (performance.now() >= busyUntil - 20) pose("sit"); }, ms);
  }

  pose("sit");
  setInterval(() => {
    if (performance.now() < busyUntil || reduceMotion()) return;
    pose("blink");
    setTimeout(() => { if (performance.now() >= busyUntil) pose("sit"); }, 130);
  }, 3400);

  return { act };
})();
