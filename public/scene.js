/*
  rarebit: scene.js (looks only, no game rules)

  Draws the world behind the game: a city at night built out of computers, with
  the hacker rabbit's hideout on a rooftop. The rarer an answer, the higher the
  view climbs: rooftops, clouds, satellites, then the moon.

  One "pixel" here is 2 to 4 real pixels on screen. The drawing tools, colors
  and pictures come from art.js.

  Acknowledgment: written with AI (Claude), like the rest of the project.
*/

const SATELLITE = (() => {
  const [c, g] = blank(27, 12);
  for (const x of [0, 18]) {
    box(g, INK.edge, x, 2, 9, 7);
    for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) box(g, "#1E4E6E", x + i * 3, 2 + k * 4, 2, 3);
    box(g, INK.ice, x, 2, 2, 1);
  }
  box(g, INK.mist, 9, 5, 9, 1);
  box(g, INK.pale, 11, 2, 5, 7); box(g, INK.white, 11, 2, 5, 1); box(g, INK.mist, 15, 3, 1, 6);
  box(g, INK.gold, 12, 4, 2, 2); box(g, INK.pale, 13, 0, 1, 2); box(g, INK.mist, 12, 9, 3, 2);
  return c;
})();

// ---------- The world ----------
const Scene = (() => {
  const CLIMB = 520;          // how far the view travels between 0 and 100 points
  const FRAME_MS = 1000 / 24;
  const ROOF = 11;            // height of the rooftop wall at the bottom

  // Sky colors, by height above the ground
  const SKY = [
    [0, "#2A5B5E"], [34, "#1F474F"], [70, "#163542"], [116, "#0F2535"], [180, "#0A1928"],
    [270, "#07111D"], [400, "#050B14"], [560, "#03070D"], [800, "#020409"],
  ];
  // Code rain, from the front of a drop to its tail
  const RAIN = ["#A9F5C9", "#2CB873", "#1B7A50", "#12523A", "#0E3A30"];
  const GLYPHS = "01<>/{}=+;#7FAC";
  const LINE = 7;             // space between letters in a drop
  const WINDOWS = ["#2F5064", "#2F5064", "#3D6478", "#1F9C62", "#D9A94F"];
  const SIGNS = ["ROOT", "SUDO", "NULL", "BYTE", "ECHO"];

  const canvas = document.getElementById("scene");
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, size = 3;     // width and height in big pixels, and the size of one
  let phone = false, headingY = 100;
  let screen = "title";
  let height = 0, goal = 0;       // how high the view is now, and where it's heading (0 to 100)
  let sky, far, middle, near, roof, clouds = [], stars = [], satellites = [], sparks = [], rain = [], letters = [];
  let lights = [], fans = [], boards = [], signs = [], steam = [], beams = [];
  let moonCache = { r: 0, image: null };
  let lastDraw = 0;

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
        const shade = (Math.floor(t) + (t % 1 > dither(x, y) ? 1 : 0)) / 4;
        const at = (y * 4 + x) * 4;
        for (let k = 0; k < 3; k++) image.data[at + k] = from[k] + (to[k] - from[k]) * Math.min(1, shade);
        image.data[at + 3] = 255;
      }
    }
    g.putImageData(image, 0, 0);
    return c;
  }

  // The moon's dark patches make a rabbit, as in the old stories
  function makeMoon(r) {
    if (moonCache.r === r) return moonCache.image;
    const pad = Math.round(r * 0.6);
    const full = (r + pad) * 2;
    const [c, g] = blank(full, full);
    const patches = [   // x, y, width, height, tilt
      [0.16, 0.34, 0.36, 0.3, 0.2], [-0.2, 0.02, 0.21, 0.18, 0], [-0.36, -0.42, 0.09, 0.32, -0.28], [-0.1, -0.44, 0.09, 0.31, 0.16],
      [0.5, 0.16, 0.1, 0.09, 0], [-0.2, 0.52, 0.17, 0.08, 0],
    ];
    const craters = [[0.48, -0.42, 0.13], [0.72, -0.08, 0.07], [-0.66, 0.24, 0.1], [0.24, -0.72, 0.07], [-0.5, 0.6, 0.06]];
    for (let y = 0; y < full; y++) {
      for (let x = 0; x < full; x++) {
        const dx = (x - full / 2 + 0.5) / r, dy = (y - full / 2 + 0.5) / r;
        const d = Math.hypot(dx, dy);
        const dot = dither(x, y);
        if (d <= 1) {
          const light = 0.86 - (dx + dy) * 0.34 - d * d * 0.2 + (dot - 0.5) * 0.26;
          let shade = light > 0.74 ? 0 : light > 0.42 ? 1 : 2;
          const inPatch = patches.some(([px, py, rx, ry, tilt]) => {
            const a = dx - px, b = dy - py;
            return ((a * Math.cos(tilt) + b * Math.sin(tilt)) / rx) ** 2 + ((b * Math.cos(tilt) - a * Math.sin(tilt)) / ry) ** 2 < 1;
          });
          const rim = craters.find(([cx, cy, cr]) => Math.hypot(dx - cx, dy - cy) < cr);
          if (inPatch) shade += 1;
          if (rim) shade += dx - rim[0] + dy - rim[1] < 0 ? 1 : -1;
          g.fillStyle = ["#F1F5EC", "#CBD9D3", "#93ACB0", "#627F89"][Math.max(0, Math.min(3, shade))];
          g.fillRect(x, y, 1, 1);
        } else if (d < 1.6 && dot > 0.5 + (d - 1) * 0.86) {
          g.fillStyle = "rgba(190, 225, 215, 0.2)";
          g.fillRect(x, y, 1, 1);
        }
      }
    }
    moonCache = { r, image: c };
    return c;
  }

  function makeCloud(random) {
    const width = 54 + Math.floor(random() * 60), tall = 24;
    const [c, g] = blank(width, tall);
    const puffs = Array.from({ length: 6 }, (_, i) => {
      const at = i / 5, r = 6 + Math.sin(at * Math.PI) * 9 + random() * 5 - (i % 2) * 3;
      return [r + at * (width - 2 * r), r];
    });
    for (let x = 0; x < width; x++) {
      let top = 0;
      for (const [px, r] of puffs) {
        const dx = Math.abs(x + 0.5 - px) / r;
        if (dx < 1) top = Math.max(top, Math.sqrt(1 - dx * dx) * r * 1.2);
      }
      top = Math.min(tall, Math.round(top));
      for (let row = 0; row < top; row++) {
        const fromTop = top - 1 - row, deep = fromTop / top + (dither(x, row) - 0.5) * 0.3;
        g.fillStyle = fromTop < 1 ? "#6F909E" : deep < 0.34 ? "#3B5969" : deep < 0.68 ? "#284151" : "#1A2F3F";
        g.fillRect(x, tall - 1 - row, 1, 1);
      }
    }
    return c;
  }

  function drawRain(now) {
    for (const drop of rain) {
      const front = Math.floor(now / 1000 * drop.speed + drop.off) % drop.loop;
      for (let i = 0; i < drop.long; i++) {
        const row = front - i;
        const y = row * LINE;
        if (row < 0 || y > H) continue;
        // keep it faint behind the headline so the words stay easy to read
        const faint = screen === "title" && (phone || drop.x < W * 0.55);
        const shade = Math.max(faint ? 3 : 0, i === 0 ? 0 : 1 + Math.floor(i / drop.long * 4));
        const letter = (drop.x * 7 + row * 13 + (row % 4 === 0 ? Math.floor(now / 500) : 0)) % GLYPHS.length;
        ctx.drawImage(letters[shade], letter * 4, 0, 3, 5, drop.x, y, 3, 5);
      }
    }
  }

  // Mist that gathers at the bottom of a layer of buildings
  function haze(g, color, from, tall, width) {
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = color;
    for (let y = 0; y < tall; y++) for (let x = 0; x < width; x++) if (y / tall * 0.62 > dither(x, y)) g.fillRect(x, from + y, 1, 1);
    g.globalCompositeOperation = "source-over";
  }

  // Two layers of buildings in the distance
  function makeDistance() {
    const random = randomFrom(77);
    const [farCanvas, f] = blank(W, 150);
    for (let x = -6; x < W;) {
      const w = 10 + Math.floor(random() * 18), h = 58 + Math.floor(random() ** 2 * 84);
      box(f, "#163443", x, 150 - h, w, h);
      box(f, "#22495A", x, 150 - h, w, 1); box(f, "#1C3F4F", x, 150 - h, 1, h);
      if (random() < 0.3) { box(f, "#163443", x + 3, 146 - h, w - 6, 4); box(f, "#22495A", x + Math.floor(w / 2), 134 - h, 1, 12); }
      for (let i = 0; i < w * h / 70; i++) box(f, random() < 0.86 ? "#2B5668" : "#8A7A4C", x + 2 + Math.floor(random() * (w - 4) / 2) * 2, 154 - h + Math.floor(random() * (h - 8) / 3) * 3);
      x += w + Math.floor(random() * 3) - 1;
    }
    haze(f, "#2A5B5E", 66, 84, W);

    const [midCanvas, m] = blank(W, 120);
    for (let x = -10; x < W;) {
      const w = 18 + Math.floor(random() * 24), h = 48 + Math.floor(random() * 50), top = 120 - h;
      box(m, "#0E2230", x, top, w, h);
      box(m, "#1D3E4F", x, top, w, 1); box(m, "#163241", x, top, 1, h); box(m, "#0A1924", x + w - 2, top + 1, 2, h);
      if (random() < 0.45) { box(m, "#0E2230", x + 4, top - 5, 8, 5); box(m, "#1D3E4F", x + 4, top - 5, 8, 1); }
      if (random() < 0.4) { const ax = x + w - 6; box(m, "#1D3E4F", ax, top - 14, 1, 14); box(m, "#1D3E4F", ax - 2, top - 10, 5, 1); }
      const style = random();
      for (let y = top + 5; y < 116; y += 4) for (let k = x + 3; k < x + w - 4; k += style < 0.5 ? 3 : 4) {
        const lit = random();
        box(m, lit < 0.2 ? WINDOWS[Math.floor(random() * 5)] : "#132B3A", k, y, style < 0.5 ? 1 : 2, 2);
      }
      x += w + 1 + Math.floor(random() * 6);
    }
    haze(m, "#1F474F", 62, 58, W);
    return [farCanvas, midCanvas];
  }

  // The nearest buildings. Every one is a piece of a computer.
  function makeNear() {
    const random = randomFrom(41);
    const [c, n] = blank(W, 110);
    lights = []; fans = []; boards = []; signs = []; steam = [];
    const kinds = ["rack", "flats", "board", "fan", "chip", "flats", "rack", "flats"];
    const tops = [];
    for (let x = -8, i = 0; x < W; i++) {
      const kind = kinds[i % kinds.length];
      const w = kind === "board" ? 48 : kind === "fan" ? 32 : kind === "chip" ? 40 : 26 + Math.floor(random() * 14);
      const h = kind === "chip" ? 26 + Math.floor(random() * 6) : kind === "board" ? 52 + Math.floor(random() * 12) : 34 + Math.floor(random() * 36);
      const top = 110 - h, right = x + w;
      box(n, "#091521", x, top, w, h);
      box(n, "#24465A", x, top, w, 1); box(n, "#16303F", x, top + 1, w, 1); box(n, "#183646", x, top, 1, h);
      box(n, "#050D15", right - 3, top + 2, 3, h);

      if (kind === "flats") {
        for (let y = top + 6; y < 106; y += 7) for (let k = x + 4; k < right - 7; k += 6) {
          const lit = random() < 0.34;
          const color = WINDOWS[Math.floor(random() * 5)];
          box(n, INK.black, k - 1, y - 1, 5, 5); box(n, lit ? color : "#0F2331", k, y, 3, 4);
          if (lit) { box(n, "rgba(255, 255, 255, 0.25)", k, y, 3, 1); if (random() < 0.3) box(n, "#091521", k + 1, y + 2, 1, 2); }
        }
      } else if (kind === "rack") {
        for (let y = top + 5; y < 106; y += 5) {
          box(n, INK.black, x + 3, y, w - 8, 4); box(n, "#12283A", x + 3, y, w - 8, 1);
          for (let k = right - 13; k < right - 6; k += 2) box(n, "#12283A", k, y + 2, 1, 1);
          for (let k = x + 5; k < right - 15; k += 3) if (random() < 0.5) lights.push({ x: k, y: 110 - y - 2, w: random() < 0.3 ? 2 : 1, color: random() < 0.86 ? INK.green : INK.gold, rate: 400 + random() * 2600, off: random() * 3000 });
        }
      } else if (kind === "board") {
        box(n, "#16303F", x + 5, top + 5, w - 13, 26); box(n, INK.black, x + 6, top + 6, w - 15, 24);
        boards.push({ x: x + 7, y: h - 7, w: w - 17, h: 22, kind: ["code", "wave", "rain"][boards.length % 3] });
        for (let y = top + 36; y < 106; y += 6) for (let k = x + 5; k < right - 7; k += 5) box(n, random() < 0.2 ? "#2F5064" : "#0F2331", k, y, 3, 3);
      } else if (kind === "fan") {
        fans.push({ x: x + 15, y: h - 17, r: 11 });
        box(n, "#12283A", x + 3, top + 4, w - 8, 26);
        for (const [dx, dy] of [[4, 5], [w - 8, 5], [4, 27], [w - 8, 27]]) box(n, INK.mist, x + dx, top + dy, 1, 1);
        for (let y = top + 34; y < 106; y += 3) box(n, INK.black, x + 4, y, w - 10, 1);
      } else if (kind === "chip") {
        for (let p = x + 3; p < right - 3; p += 5) { box(n, INK.amber, p, top - 4, 3, 4); box(n, INK.gold, p, top - 4, 1, 4); }
        box(n, "#0F2331", x + 5, top + 6, w - 13, 13); box(n, "#24465A", x + 5, top + 6, w - 13, 1);
        write(n, "6502", x + 12, top + 10, INK.mist);
        box(n, INK.mist, x + 7, top + 8, 1, 1);
      }

      // things on the roof
      const roofTop = kind === "chip" ? 0 : random();
      if (roofTop > 0.72) {              // water tank
        const tx = x + 5; box(n, "#0C1B28", tx, top - 13, 11, 10); box(n, "#24465A", tx, top - 13, 1, 10); box(n, "#16303F", tx + 1, top - 15, 9, 2); box(n, "#24465A", tx + 3, top - 16, 5, 1);
        box(n, "#16303F", tx + 1, top - 3, 1, 3); box(n, "#16303F", tx + 9, top - 3, 1, 3); box(n, "#16303F", tx, top - 9, 11, 1);
      } else if (roofTop > 0.44) {       // antenna with a warning light
        const ax = x + Math.floor(w * 0.6); box(n, "#24465A", ax, top - 22, 1, 22);
        for (const [dy, half] of [[18, 3], [14, 2], [10, 3]]) box(n, "#24465A", ax - half, top - dy, half * 2 + 1, 1);
        lights.push({ x: ax, y: h + 23, w: 1, color: INK.red, rate: 1800, off: i * 400 });
      } else if (roofTop > 0.16) {       // air conditioner
        box(n, "#12283A", x + 6, top - 6, 12, 6); box(n, "#24465A", x + 6, top - 6, 12, 1); for (let k = 0; k < 4; k++) box(n, INK.black, x + 8 + k * 2, top - 4, 1, 3);
        steam.push({ x: x + 11, y: h + 7 });
      }
      if (kind === "flats" && h > 44 && signs.length < SIGNS.length) {
        const word = SIGNS[signs.length];
        const sx = right - 2, sy = top + 5;
        box(n, "#24465A", sx - 1, sy + 2, 1, 1); box(n, "#24465A", sx - 1, sy + 22, 1, 1);
        box(n, INK.black, sx, sy, 7, word.length * 6 + 3); box(n, "#16303F", sx, sy, 7, 1); box(n, "#16303F", sx, sy + word.length * 6 + 2, 7, 1);
        signs.push({ x: sx + 2, y: h - 7, word, color: signs.length % 3 === 1 ? INK.gold : INK.green });
      }
      tops.push([x + Math.floor(w / 2), top]);
      x += w + (i % 3 === 2 ? 26 + Math.floor(random() * 22) : 4 + Math.floor(random() * 5));
    }
    for (let i = 1; i < tops.length; i++) if (hash(i, 3) > 0.4) cable(n, "#16303F", ...tops[i - 1], ...tops[i], 7);
    return c;
  }

  // The rooftop the hideout stands on: a low brick wall across the bottom
  function makeRoof() {
    const [c, g] = blank(W, 40);
    const base = 40 - ROOF;
    // pipes, a vent and crates on the left
    if (!phone) {
      const v = Math.round(W * 0.05);
      box(g, INK.black, v, base - 12, 16, 12); box(g, "#1C2E3E", v + 1, base - 11, 14, 11); box(g, "#33485A", v + 1, base - 11, 14, 1); for (let k = 0; k < 4; k++) box(g, INK.black, v + 3, base - 8 + k * 2, 10, 1);
      box(g, INK.black, v + 22, base - 18, 6, 18); box(g, "#24384A", v + 23, base - 17, 4, 17); box(g, "#47606F", v + 23, base - 17, 1, 17); box(g, "#33485A", v + 21, base - 20, 8, 3);
      box(g, INK.black, v + 40, base - 9, 13, 9); box(g, INK.brown, v + 41, base - 8, 11, 8); box(g, INK.amber, v + 41, base - 8, 11, 1); line(g, INK.amber, v + 41, base - 1, v + 51, base - 8);
    }
    box(g, INK.black, 0, base - 1, W, ROOF + 1);
    box(g, "#3E5668", 0, base, W, 1); box(g, "#24384A", 0, base + 1, W, 2); box(g, INK.black, 0, base + 3, W, 1);
    for (let y = 0; y < 2; y++) for (let x = (y % 2) * -5; x < W; x += 10) box(g, hash(x, y + 60) > 0.75 ? "#15273A" : "#101F2E", x, base + 4 + y * 4, 9, 3);
    return c;
  }

  // The inside of the building, used as the page background below the roof
  function makeBricks() {
    const [c, g] = blank(80 * size, 64 * size);
    g.scale(size, size);
    box(g, "#050A12", 0, 0, 80, 64);
    for (let y = 0; y < 16; y++) for (let x = (y % 2) * -5; x < 80; x += 10) {
      const edge = x < 0 ? x + 80 : x;
      box(g, hash(edge, y) > 0.86 ? "#0E1A28" : hash(edge, y) > 0.4 ? "#0A1420" : "#08111B", x, y * 4, 9, 3);
      if (x < 0) box(g, hash(edge, y) > 0.86 ? "#0E1A28" : hash(edge, y) > 0.4 ? "#0A1420" : "#08111B", x + 80, y * 4, 9, 3);
    }
    document.documentElement.style.setProperty("--wall", `url(${c.toDataURL()})`);
  }

  // ---------- Fitting the window ----------
  function layout() {
    const wide = document.documentElement.clientWidth;
    phone = wide <= 760;
    size = phone ? 2 : wide >= 1800 ? 4 : 3;
    document.documentElement.style.setProperty("--px", (phone ? 2 : 3) + "px");
    document.documentElement.style.setProperty("--art", size + "px");
    // On a phone, the home screen's moon sits in the gap beside the headline
    const heading = document.getElementById("title-heading");
    if (phone && heading.offsetHeight) {
      headingY = heading.offsetHeight / 2;
      for (let node = heading; node; node = node.offsetParent) headingY += node.offsetTop;
      headingY = headingY / size - 2;
    }
    // The home screen's rooftop is at the bottom of the headline area, and the page carries on below it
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
    letters = RAIN.map((color) => {
      const [c, g] = blank(GLYPHS.length * 4, 5);
      write(g, GLYPHS, 0, 0, color);
      return c;
    });
    rain = [];
    for (let x = 2; x < W; x += 6) {
      if (random() > 0.32) continue;
      const long = 8 + Math.floor(random() * 16);
      const loop = Math.ceil(H / LINE) + long + Math.floor(random() * 30);
      rain.push({ x, long, loop, speed: 4 + random() * 8, off: random() * loop });
    }
    stars = Array.from({ length: Math.round(W * 0.6) }, () => ({
      x: Math.floor(random() * W), up: 170 + Math.floor(random() * (H + CLIMB * 0.5)),
      big: random() < 0.08, dim: random() < 0.6, off: random() * 6000,
    }));
    beams = [{ x: W * 0.22, lean: -0.1, sway: 0.24, rate: 5200 }, { x: W * 0.86, lean: 0.06, sway: 0.3, rate: 6700 }];
    if (widthChanged) {
      [far, middle] = makeDistance();
      near = makeNear();
      roof = makeRoof();
      makeBricks();
      // Two low clouds over the city, then a bank of them above where the headline sits
      const bank = 5 + Math.round(W / 60);
      clouds = Array.from({ length: bank + 2 }, (_, i) => ({
        image: makeCloud(random), x: random() * (W + 120), speed: 1 + random() * 2,
        up: i < 2 ? 128 + i * 26 : Math.max(300, H + 16) + (i - 2) * (190 / bank),
      }));
      satellites = [0, 1, 2].map((i) => ({ x: random() * W, up: 540 + i * 70, speed: 5 + i * 2 }));
    }
  }

  // ---------- Drawing one frame ----------
  function draw(now) {
    const title = screen === "title";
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
      box(ctx, s.dim || !bright ? "#3C5566" : INK.pale, s.x, y);
      if (s.big && bright) {
        box(ctx, INK.white, s.x, y);
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) box(ctx, INK.mist, s.x + dx, y + dy);
      }
    }

    if (climbed < 200) for (const b of beams) drawBeam(b, now, climbed);
    drawRain(now);

    // The moon grows as the view gets closer to it
    const near01 = (height / 100) ** 2;
    const r = Math.round((phone ? (title ? 18 : 24) : 34) + near01 * (phone ? 22 : 44));
    const moon = makeMoon(r);
    const moonX = title ? (phone ? Math.max(156, W * 0.86) : W * 0.64) : W - (phone ? 42 : 44);
    const moonY = title ? (phone ? headingY : H * 0.24) : H * 0.1 + near01 * H * 0.1 + 14;
    ctx.drawImage(moon, Math.round(moonX - moon.width / 2), Math.round(moonY - moon.height / 2));

    for (const s of title ? [] : satellites) {
      const x = ((s.x + now / 1000 * s.speed) % (W + 60)) - 30;
      const y = Math.round(H - s.up + climbed);
      ctx.drawImage(SATELLITE, Math.round(x), y);
      if (Math.floor(now / 700) % 2) box(ctx, INK.red, x + 13, y);
    }
    for (const c of clouds) {
      if (title && (c.up > 200 || phone)) continue;     // keep the sky behind the headline clear
      const x = ((c.x + now / 1000 * c.speed) % (W + 120)) - 118;
      // On a wide home screen, clouds fade out before they pass behind the words
      if (title) ctx.globalAlpha = Math.max(0, Math.min(1, (x - W * 0.5) / 20));
      ctx.drawImage(c.image, Math.round(x), Math.round(H - c.up + climbed));
      ctx.globalAlpha = 1;
    }
    drawAirship(now, H - 330 + climbed);
    drawDrones(now, H - 118 + climbed);

    const ground = H - ROOF + climbed;
    ctx.drawImage(far, 0, Math.round(H - 160 + climbed * 0.75));
    ctx.drawImage(middle, 0, Math.round(H - 128 + climbed * 0.9));
    if (ground - 135 < H) {
      drawTrain(now, ground);
      drawNear(now, ground);
      ctx.drawImage(roof, 0, ground - 40 + ROOF);
      box(ctx, INK.night, 0, ground + ROOF, W, H);
      if (title) drawDen(ctx, denX(), ground - DEN.h, now);
    }
    drawSparks(now);
  }

  // The hideout lines up with the example chips on wide screens
  function denX() {
    return phone ? Math.round((W - DEN.w) / 2) + 14 : Math.round(Math.min(W - DEN.w - 6, W / 2 + Math.min(W, 1040 / size) * 0.27 - DEN.w / 2));
  }

  // A searchlight: dots that thin out with distance
  const BEAM_DOTS = [0.5, 0.38, 0.25, 0.13].map((share) => {
    const [c, g] = blank(4, 4);
    g.fillStyle = "rgba(170, 225, 205, 0.15)";
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) if (dither(x, y) < share) g.fillRect(x, y, 1, 1);
    return ctx.createPattern(c, "repeat");
  });

  function drawBeam({ x, lean, sway, rate }, now, climbed) {
    const angle = lean + Math.sin(now / rate) * sway;
    const long = 210, y = H - 60 + climbed;
    for (let i = 0; i < long; i++) {
      const row = Math.round(y - i);
      if (row < 0 || row > H) continue;
      const wide = 1 + i * 0.1, cx = x + Math.sin(angle) * i;
      ctx.fillStyle = BEAM_DOTS[Math.floor(i / long * 4)];
      ctx.fillRect(Math.round(cx - wide), row, Math.round(wide * 2), 1);
    }
  }

  function drawAirship(now, y) {
    if (y < -30 || y > H) return;
    const x = Math.round(W + 40 - (now / 1000 * 6) % (W + 160));
    y = Math.round(y + Math.sin(now / 1700) * 2);
    oval(ctx, INK.black, x + 40, y + 12, 41, 13); oval(ctx, "#24384A", x + 40, y + 12, 40, 12); oval(ctx, "#33485A", x + 38, y + 9, 35, 8); oval(ctx, "#47606F", x + 36, y + 6, 26, 4);
    box(ctx, INK.black, x + 16, y + 8, 50, 9);
    const text = "THINK RARE   ";
    const at = Math.floor(now / 160) % (text.length * 4);
    ctx.save(); ctx.beginPath(); ctx.rect(x + 17, y + 9, 48, 7); ctx.clip();
    write(ctx, text + text, x + 18 - at, y + 10, INK.gold);
    ctx.restore();
    box(ctx, "#1C2E3E", x + 30, y + 24, 20, 5); box(ctx, INK.gold, x + 33, y + 25, 2, 2); box(ctx, INK.gold, x + 38, y + 25, 2, 2); box(ctx, INK.gold, x + 43, y + 25, 2, 2);
    box(ctx, "#24384A", x + 74, y + 1, 9, 7); box(ctx, "#24384A", x + 74, y + 17, 9, 7);
    if (Math.floor(now / 800) % 2) box(ctx, INK.red, x + 82, y + 12, 1, 1);
  }

  function drawDrones(now, y) {
    for (let i = 0; i < 3; i++) {
      const go = now / 1000 * (9 + i * 3) + i * 190;
      const x = Math.round((i % 2 ? go : W * 3 - go % (W * 3)) % (W + 80)) - 20;
      const dy = Math.round(y - i * 17 + Math.sin(now / 600 + i * 2) * 3);
      if (screen === "title" && x < W * 0.52) continue;
      box(ctx, INK.black, x - 1, dy, 9, 3); box(ctx, INK.edge, x, dy + 1, 7, 1); box(ctx, INK.mist, x + 2, dy, 3, 3);
      const spin = Math.floor(now / 60) % 2;
      box(ctx, INK.pale, x - 2 + spin, dy - 1, 3, 1); box(ctx, INK.pale, x + 6 - spin, dy - 1, 3, 1);
      box(ctx, Math.floor(now / 350 + i) % 2 ? INK.green : INK.red, x + 3, dy + 3);
    }
  }

  // An elevated train that passes between the buildings
  function drawTrain(now, ground) {
    const rail = ground - 40;
    box(ctx, "#16303F", 0, rail, W, 1); box(ctx, "#0A1924", 0, rail + 1, W, 2);
    for (let x = 12; x < W; x += 34) box(ctx, "#0A1924", x, rail + 3, 3, 40);
    const long = 5 * 34;
    const x = (now / 1000 * 70) % (W + long + 700) - long;
    if (x > W) return;
    for (let i = 0; i < 5; i++) {
      const cx = Math.round(x + i * 34);
      box(ctx, INK.black, cx, rail - 12, 33, 12); box(ctx, "#24384A", cx + 1, rail - 11, 31, 10); box(ctx, "#47606F", cx + 1, rail - 11, 31, 1); box(ctx, INK.leaf, cx + 1, rail - 3, 31, 1);
      for (let k = 0; k < 5; k++) { box(ctx, INK.cream, cx + 3 + k * 6, rail - 9, 4, 4); if (hash(i, k) > 0.6) box(ctx, "#24384A", cx + 4 + k * 6, rail - 7, 2, 2); }
      box(ctx, INK.black, cx + 33, rail - 4, 1, 2);
    }
    box(ctx, INK.white, x + long - 2, rail - 5, 1, 2);
  }

  function drawNear(now, ground) {
    ctx.drawImage(near, 0, ground - 110);
    for (const l of lights) if ((now + l.off) % l.rate < l.rate * 0.6) box(ctx, l.color, l.x, ground - l.y, l.w, 1);
    for (const b of boards) screenPicture(ctx, b.x, ground - b.y, b.w, b.h, b.kind, now);
    for (const f of fans) {
      const cx = f.x, cy = ground - f.y;
      oval(ctx, INK.black, cx, cy, f.r, f.r); oval(ctx, "#0F2331", cx, cy, f.r - 1, f.r - 1);
      for (let k = 0; k < 5; k++) for (let w = 0; w < 3; w++) { const a = now / 520 + k * 1.257 + w * 0.14; line(ctx, w ? "#24465A" : INK.mist, cx - 0.5 + Math.cos(a) * 3, cy - 0.5 + Math.sin(a) * 3, cx - 0.5 + Math.cos(a + 0.25) * (f.r - 2), cy - 0.5 + Math.sin(a + 0.25) * (f.r - 2)); }
      oval(ctx, INK.leaf, cx, cy, 2.4, 2.4);
    }
    signs.forEach((s, i) => {
      const flicker = hash(Math.floor(now / 90), i) > (i === 1 ? 0.14 : 0.02);
      [...s.word].forEach((letter, k) => write(ctx, letter, s.x, ground - s.y + k * 6, flicker ? s.color : INK.edge));
    });
    for (const s of steam) for (let i = 0; i < 5; i++) {
      const up = (now / 130 + i * 5) % 25;
      if (dither(i, Math.floor(up)) > up / 25) box(ctx, "#3B5969", s.x + Math.sin(up * 0.4 + i) * 2 + up * 0.25, ground - s.y - up, up > 10 ? 2 : 1, 1);
    }
  }

  // ---------- Fireworks ----------
  function fireworks(colors, bursts) {
    if (reduceMotion() || document.hidden) return;
    const now = performance.now();
    for (let b = 0; b < bursts; b++) {
      // aim for the sky that shows beside the panel, or above it on a phone
      const margin = phone ? W : Math.max(30, W * 0.14);
      const x = Math.random() < 0.5 ? Math.random() * margin : W - Math.random() * margin;
      const y = phone ? 8 + Math.random() * 56 : H * (0.12 + Math.random() * 0.6);
      const count = 22;
      for (let i = 0; i < count; i++) {
        const angle = i / count * Math.PI * 2;
        const speed = i % 2 ? 36 : 22;
        sparks.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, at: now + b * 170, color: colors[(b + i) % colors.length] });
      }
    }
  }

  function drawSparks(now) {
    const LIFE = 1100;
    for (const s of sparks) {
      const t = (now - s.at) / 1000;
      if (t < 0) continue;
      if (t > 0.6 && Math.floor(t * 20) % 2) continue;      // flicker out
      const ease = 1 - Math.exp(-t * 3.2);
      box(ctx, s.color, s.x + s.vx * ease, s.y + s.vy * ease + t * t * 14, t < 0.35 ? 2 : 1, t < 0.35 ? 2 : 1);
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

// ---------- The rabbit that sits on the game window, hacking away ----------
const Rabbit = (() => {
  const canvas = document.getElementById("rabbit");
  const ctx = canvas.getContext("2d");
  let busyUntil = 0, typedAt = -9999, taps = 0;

  function pose(image) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0);
  }

  // act("type" | "hop" | "leap" | "flinch"): plays the matching move once
  function act(name) {
    if (reduceMotion()) return;
    const now = performance.now();
    if (name === "type") {
      typedAt = now;
      if (now > busyUntil) pose(RABBIT.type[taps++ % 2]);
      return;
    }
    const ms = { hop: 320, leap: 1300, flinch: 560 }[name];
    if (name === "hop" && now < busyUntil) return;
    busyUntil = now + ms;
    canvas.className = "rabbit";
    void canvas.offsetWidth;      // restart the animation
    canvas.classList.add(name);
    pose(name === "leap" ? RABBIT.leap : name === "flinch" ? RABBIT.flinch : RABBIT.sit[2]);
  }

  // When nothing is happening, a light sweeps along its visor
  pose(RABBIT.sit[2]);
  setInterval(() => {
    const now = performance.now();
    if (reduceMotion() || now < busyUntil || now - typedAt < 160) return;
    const beat = Math.floor(now / 150);
    const sweep = [0, 1, 2, 3, 4, 3, 2, 1][beat % 8];
    pose(beat % 27 === 0 ? RABBIT.blink : RABBIT.sit[sweep]);
  }, 75);

  return { act };
})();
