/*
  rarebit: game.js

  Acknowledgment: this file and prompts.js were written with AI (Claude).
  If you use this for the AP CSP Create task, cite that, and make sure you
  can explain scoreAnswer() line by line (or write your own version).
*/

// ---------- Settings ----------
const ROUND_LENGTH = 5;
const SECONDS_PER_PROMPT = 20;
const REGISTER_CELLS = 20;           // the bit meter: 1 cell = 5 points
const STORAGE_PREFIX = "rarebit-";


// ====================================================================
// Matching and scoring
// ====================================================================

// Turn any answer into a simple key: lowercase, no accents, no punctuation,
// no spaces, and without "the" or the prompt's ignore words.
// "The Bubble-Sort!" -> "bubble" (when "sort" is ignored)
function normalize(text, ignoreWords) {
  let s = text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  s = s.replace(/&/g, " and ").replace(/['’]/g, "");
  s = s.replace(/[^a-z0-9+#*]+/g, " ").trim();

  let words = s.split(" ").filter((w) => w !== "" && w !== "the");
  const kept = words.filter((w) => !(ignoreWords || []).includes(w));
  if (kept.length > 0) {
    words = kept;
  }
  if (words.length > 1 && (words[0] === "a" || words[0] === "an")) {
    words = words.slice(1);
  }
  return words.join("");
}

// How many single-letter mistakes (swap, add, remove, change) turn a into b.
function editDistance(a, b) {
  const rows = a.length + 1;
  const cols = b.length + 1;
  const d = [];
  for (let i = 0; i < rows; i++) {
    d.push(new Array(cols).fill(0));
    d[i][0] = i;
  }
  for (let j = 0; j < cols; j++) {
    d[0][j] = j;
  }
  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < cols; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
      }
    }
  }
  return d[a.length][b.length];
}

// Short words must be exact; longer words can have a few typos.
// (Typo fixing also needs the first letter right, so "lava" isn't read as "java".)
function typoAllowance(length) {
  if (length <= 3) return 0;
  if (length <= 5) return 1;
  if (length <= 9) return 2;
  return 3;
}

// Fewer people said it -> more points. 28% -> 14 points, 0.5% -> 97 points.
function pointsFor(pct) {
  return Math.max(5, Math.round(100 * Math.pow(1 - pct / 100, 6)));
}

// The main procedure: score one guess for one prompt.
// Returns how many points it earned, which answer it matched,
// and whether a typo had to be fixed to match it.
function scoreAnswer(guess, prompt) {
  const cleaned = normalize(guess, prompt.ignore);
  if (cleaned === "") {
    return { points: 0, answer: null, corrected: false };
  }

  let closest = null;
  let closestDistance = Infinity;

  for (const answer of prompt.answers) {
    for (const key of answer.keys) {
      if (key === cleaned) {
        return { points: pointsFor(answer.pct), answer: answer, corrected: false };
      }
      if (!prompt.exact && cleaned[0] === key[0]) {
        const distance = editDistance(cleaned, key);
        const allowed = typoAllowance(Math.min(cleaned.length, key.length));
        if (distance <= allowed && distance < closestDistance) {
          closest = answer;
          closestDistance = distance;
        }
      }
    }
  }

  if (closest !== null) {
    return { points: pointsFor(closest.pct), answer: closest, corrected: true };
  }
  return { points: 0, answer: null, corrected: false };
}

function rarityTier(points) {
  if (points <= 0)  return { name: "Not on the list", css: "tier-none",      emoji: "⬛" };
  if (points < 40)  return { name: "Common",          css: "tier-common",    emoji: "⬜" };
  if (points < 75)  return { name: "Uncommon",        css: "tier-uncommon",  emoji: "🟩" };
  if (points < 90)  return { name: "Rare",            css: "tier-rare",      emoji: "🟪" };
  return                   { name: "Legendary",       css: "tier-legendary", emoji: "🟨" };
}

// Turn the raw PROMPTS data into objects with ready-made match keys.
function buildPrompts(raw) {
  return raw.map((p, index) => ({
    id: index,
    text: p.text,
    ignore: p.ignore || [],
    exact: p.exact === true,
    answers: p.answers.map(([name, pct, aliases]) => {
      const spellings = [name].concat(aliases ? aliases.split(",") : []);
      const keys = spellings.map((s) => normalize(s, p.ignore)).filter((k) => k !== "");
      return { name, pct, keys: [...new Set(keys)] };
    }),
  }));
}

const prompts = buildPrompts(PROMPTS);


// ====================================================================
// Saved data (this browser only)
// ====================================================================

function load(key, fallback) {
  try {
    const value = localStorage.getItem(STORAGE_PREFIX + key);
    return value === null ? fallback : JSON.parse(value);
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
  } catch {
    // storage is blocked (private mode): the game still works, it just won't remember
  }
}

function defaultStats() {
  return { played: 0, total: 0, best: 0, streak: 0, maxStreak: 0, lastDate: null, legendary: 0, rarest: null };
}


// ====================================================================
// Dates and the daily pick
// ====================================================================

function dateKey(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function dayNumber() {
  const now = new Date();
  return Math.round((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(2026, 0, 1)) / 86400000);
}

// Small seeded random number generator, so every player gets the same daily prompts.
function seededRandom(seed) {
  let t = seed >>> 0;
  return function () {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function pickPrompts(random) {
  const pool = prompts.slice();
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, Math.min(ROUND_LENGTH, pool.length));
}


// ====================================================================
// Sound (tiny beeps made in the browser, no files)
// ====================================================================

let audio = null;
let soundOn = load("sound", true);

function beep(frequency, startDelay = 0, length = 0.09, volume = 0.06) {
  if (!soundOn) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    const start = audio.currentTime + startDelay;
    osc.type = "square";
    osc.frequency.value = frequency;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(audio.destination);
    osc.start(start);
    osc.stop(start + length);
  } catch {
    // no audio support: stay quiet
  }
}

function tierSound(points) {
  const notes = points <= 0 ? [196, 147]
    : points < 40 ? [392]
    : points < 75 ? [392, 523]
    : points < 90 ? [392, 523, 659]
    : [392, 523, 659, 784, 1047];
  notes.forEach((f, i) => beep(f, i * 0.08));
}


// ====================================================================
// Bit, the mascot
// ====================================================================

const MOODS = {
  idle:      { eyes: "normal", mouth: "smile" },
  nervous:   { eyes: "wide",   mouth: "wavy",  sweat: true },
  wrong:     { eyes: "wide",   mouth: "o" },
  dizzy:     { eyes: "x",      mouth: "wavy" },
  sad:       { eyes: "normal", mouth: "frown" },
  meh:       { eyes: "normal", mouth: "flat" },
  happy:     { eyes: "happy",  mouth: "smile", cheeks: true },
  excited:   { eyes: "happy",  mouth: "grin",  cheeks: true },
  legendary: { eyes: "star",   mouth: "grin",  cheeks: true },
};

const LINES = {
  hello:     ["Hi, I’m Bit! Rare answers make me happy.", "Back for more? Let’s get weird.", "Everyone says Python. Don’t be everyone."],
  start:     ["Skip the obvious one.", "Go niche.", "Think weird.", "What would nobody say?"],
  hurry:     ["Hurry!!", "5 seconds!", "Type something!!"],
  wrong:     ["Nope, not on the list.", "Never heard of it. Try another!", "Hmm, that’s not one of ours."],
  none:      ["Time’s up! Shake it off.", "Oof. Next one!", "Too slow… I believe in you though."],
  common:    ["You and everyone else.", "Classic. Safe. A little boring.", "The crowd agrees with you."],
  uncommon:  ["Ooh, off the beaten path.", "Nice, not bad at all.", "A respectable pick."],
  rare:      ["Now that’s a rare one!", "Big brain energy.", "Fancy! Very fancy."],
  legendary: ["Who even knows that?!", "Legendary. I’m framing this.", "Nobody saw that coming!", "Certified deep cut!"],
  poke:      ["Hey! That tickles.", "Tip: typos are fine, I’ll figure it out.", "Tip: short answers like “ip” must be exact.", "Tip: if it bounces, try another answer.", "Beep boop. I’m a bit."],
};

let bubbleTimer = null;

function pick(list) {
  return list[Math.floor(Math.random() * list.length)];
}

function setMood(name, motion) {
  const mascot = $("mascot");
  const mood = MOODS[name] || MOODS.idle;
  mascot.dataset.eyes = mood.eyes;
  mascot.dataset.mouth = mood.mouth;
  mascot.classList.toggle("cheeky", Boolean(mood.cheeks));
  mascot.classList.toggle("sweaty", Boolean(mood.sweat));
  mascot.classList.remove("pop", "jump", "shake", "droop");
  if (motion) {
    void mascot.offsetWidth; // restart the animation
    mascot.classList.add(motion);
  }
}

// Show a speech bubble. stayMs = 0 keeps it up until the next line.
function say(text, stayMs = 2600) {
  const bubble = $("bubble");
  clearTimeout(bubbleTimer);
  bubble.classList.remove("show");
  void bubble.offsetWidth;
  bubble.textContent = text;
  bubble.classList.add("show");
  if (stayMs > 0) {
    bubbleTimer = setTimeout(() => bubble.classList.remove("show"), stayMs);
  }
}

function lookAt(x, y) {
  $("mascot").style.setProperty("--lx", `${x}px`);
  $("mascot").style.setProperty("--ly", `${y}px`);
}

const TIER_MOODS = {
  "tier-none":      { mood: "dizzy",     motion: "droop", lines: "none" },
  "tier-common":    { mood: "meh",       motion: "pop",   lines: "common" },
  "tier-uncommon":  { mood: "happy",     motion: "pop",   lines: "uncommon" },
  "tier-rare":      { mood: "excited",   motion: "jump",  lines: "rare" },
  "tier-legendary": { mood: "legendary", motion: "jump",  lines: "legendary" },
};

function rankFor(total, max) {
  const share = max > 0 ? total / max : 0;
  if (share >= 0.8) return { title: "Rarity legend", mood: "legendary", motion: "jump", line: "That was incredible. Are you even human?" };
  if (share >= 0.6) return { title: "Deep-cut collector", mood: "excited", motion: "jump", line: "So many rare picks! I’m impressed." };
  if (share >= 0.4) return { title: "Off the beaten path", mood: "happy", motion: "pop", line: "Nice round! A few real gems in there." };
  if (share >= 0.2) return { title: "Getting curious", mood: "meh", motion: "pop", line: "Not bad! Go weirder next time." };
  return { title: "One of the crowd", mood: "sad", motion: "droop", line: "Everyone said that too… try going niche!" };
}

function makeBackgroundBits() {
  const layer = $("bg-bits");
  for (let i = 0; i < 18; i++) {
    const bit = document.createElement("span");
    const size = 8 + Math.random() * 26;
    bit.style.width = `${size}px`;
    bit.style.height = `${size}px`;
    bit.style.left = `${Math.random() * 100}%`;
    bit.style.setProperty("--dur", `${22 + Math.random() * 26}s`);
    bit.style.setProperty("--delay", `${-Math.random() * 40}s`);
    bit.style.setProperty("--o", (0.06 + Math.random() * 0.12).toFixed(2));
    bit.style.setProperty("--turn", `${Math.random() * 360 - 180}deg`);
    if (i % 5 === 0) bit.classList.add("gold");
    layer.appendChild(bit);
  }
}


// ====================================================================
// Screens
// ====================================================================

const $ = (id) => document.getElementById(id);

let mode = "daily";      // "daily" or "practice"
let round = [];          // prompts in this round
let current = 0;
let results = [];        // { prompt, guess, points, answer, corrected, rejected }
let rejected = [];       // wrong guesses on the current prompt
let timerId = null;
let deadline = 0;
let lastTickSecond = null;

function showScreen(name) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $("screen-" + name).classList.add("active");
  $("sheet").dataset.screen = name;
}

function fillRegister(el, cellsLit, tierCss, animate) {
  el.className = el.className.replace(/\btier-\S+/g, "").trim() + " " + tierCss;
  if (el.children.length !== REGISTER_CELLS) {
    el.innerHTML = "";
    for (let i = 0; i < REGISTER_CELLS; i++) {
      el.appendChild(document.createElement("span"));
    }
  }
  [...el.children].forEach((cell, i) => {
    cell.classList.remove("on");
    cell.style.transitionDelay = animate ? `${i * 28}ms` : "0ms";
  });
  // force the browser to notice the reset before lighting cells, so the animation replays
  void el.offsetWidth;
  [...el.children].forEach((cell, i) => {
    if (i < cellsLit) cell.classList.add("on");
  });
}

function cellsFor(points) {
  return points <= 0 ? 0 : Math.max(1, Math.round(points / (100 / REGISTER_CELLS)));
}

// ---------- Title ----------
function showTitle() {
  const today = load("daily", null);
  const playedToday = today && today.date === dateKey();
  $("btn-daily").textContent = playedToday ? "See today’s results" : "Play today’s 5";
  const stats = load("stats", defaultStats());
  const streakAlive = stats.lastDate === dateKey() || stats.lastDate === dateKey(-1);
  $("title-status").textContent = playedToday
    ? `You scored ${today.total} today. New prompts at midnight.`
    : streakAlive && stats.streak > 0
      ? `You’re on a ${stats.streak}-day streak. Keep it going.`
      : `${prompts.length} prompts in the bank. Five new ones every day.`;
  stopTimer();
  showScreen("title");
  setMood("idle", "pop");
  lookAt(0, 0);
  say(pick(LINES.hello), 0);
}

// ---------- Round flow ----------
function startDaily() {
  const today = load("daily", null);
  if (today && today.date === dateKey()) {
    mode = "daily";
    results = today.results.map((r) => {
      const prompt = prompts[r.promptId];
      const answer = r.answerName ? prompt.answers.find((a) => a.name === r.answerName) || null : null;
      return { prompt, guess: r.guess, points: r.points, answer, corrected: r.corrected, rejected: [] };
    });
    round = results.map((r) => r.prompt);
    showResults();
    return;
  }
  mode = "daily";
  round = pickPrompts(seededRandom(dayNumber() * 2654435761));
  beginRound();
}

function startPractice() {
  mode = "practice";
  round = pickPrompts(Math.random);
  beginRound();
}

function beginRound() {
  current = 0;
  results = [];
  showPrompt();
}

function renderRoundTrack() {
  const track = $("round-track");
  track.innerHTML = "";
  round.forEach((_, i) => {
    const li = document.createElement("li");
    if (i < results.length) {
      li.className = "done " + rarityTier(results[i].points).css;
    } else if (i === current) {
      li.className = "now";
      li.setAttribute("aria-current", "step");
    }
    li.innerHTML = `<span class="visually-hidden">Prompt ${i + 1}</span>`;
    track.appendChild(li);
  });
}

function showPrompt() {
  const prompt = round[current];
  renderRoundTrack();
  $("prompt-text").textContent = prompt.text;
  rejected = [];
  $("answer-input").value = "";
  $("answer-input").classList.remove("shake");
  $("form-hint").textContent = "Typos are fine. We’ll figure out what you meant.";
  $("form-hint").classList.remove("hint-wrong");
  showScreen("prompt");
  window.scrollTo(0, 0);
  $("answer-input").focus();
  setMood("idle", "pop");
  lookAt(0, 0);
  say(pick(LINES.start), 1800);
  startTimer();
}

// Called when the player presses Enter. Wrong answers bounce back so they can try again.
function trySubmit() {
  if (!$("screen-prompt").classList.contains("active")) return;
  const input = $("answer-input");
  const guess = input.value.trim();
  if (guess === "") {
    $("form-hint").textContent = "Type an answer first.";
    return;
  }
  const result = scoreAnswer(guess, round[current]);
  if (result.answer === null) {
    rejectGuess(guess);
    return;
  }
  lockIn(guess, result);
}

function rejectGuess(guess) {
  const input = $("answer-input");
  if (!rejected.includes(guess)) rejected.push(guess);
  $("form-hint").textContent = `“${guess}” isn’t on the list. Try another answer.`;
  $("form-hint").classList.add("hint-wrong");
  input.classList.remove("shake");
  void input.offsetWidth; // restart the shake animation
  input.classList.add("shake");
  input.select();
  beep(150, 0, 0.12, 0.05);
  beep(110, 0.1, 0.16, 0.05);
  setMood("wrong", "shake");
  say(pick(LINES.wrong), 1800);
  setTimeout(() => {
    if ($("screen-prompt").classList.contains("active")) {
      setMood($("sheet").classList.contains("hurry") ? "nervous" : "idle");
    }
  }, 1100);
}

// Called when time runs out: score whatever is typed, if it's a real answer.
function timeUp() {
  if (!$("screen-prompt").classList.contains("active")) return;
  const guess = $("answer-input").value.trim();
  const result = guess === "" ? { points: 0, answer: null, corrected: false } : scoreAnswer(guess, round[current]);
  lockIn(result.answer ? guess : "", result);
}

function lockIn(guess, result) {
  stopTimer();
  const prompt = round[current];
  results.push({
    prompt, guess, points: result.points, answer: result.answer, corrected: result.corrected,
    rejected: rejected.slice(),
  });
  showReveal(results[results.length - 1]);
}

function nextPrompt() {
  current++;
  if (current < round.length) {
    showPrompt();
  } else {
    finishRound();
  }
}

// ---------- Timer ----------
function startTimer() {
  stopTimer();
  deadline = Date.now() + SECONDS_PER_PROMPT * 1000;
  lastTickSecond = null;
  $("sheet").classList.add("timing");
  tick();
  timerId = setInterval(tick, 100);
}

function stopTimer() {
  clearInterval(timerId);
  timerId = null;
  $("sheet").classList.remove("timing", "hurry");
}

function tick() {
  const msLeft = Math.max(0, deadline - Date.now());
  const secondsLeft = Math.ceil(msLeft / 1000);
  $("timer-bar").style.transform = `scaleX(${msLeft / (SECONDS_PER_PROMPT * 1000)})`;
  $("timer-text").textContent = secondsLeft;
  $("sheet").classList.toggle("hurry", msLeft <= 5000);
  if (secondsLeft <= 5 && secondsLeft > 0 && secondsLeft !== lastTickSecond) {
    beep(880, 0, 0.04, 0.03);
    if (secondsLeft === 5) {
      setMood("nervous", "pop");
      say(pick(LINES.hurry), 1500);
    }
  }
  lastTickSecond = secondsLeft;
  if (msLeft === 0) {
    timeUp();
  }
}

// ---------- Reveal ----------
function showReveal(r) {
  const tier = rarityTier(r.points);
  $("reveal-q").textContent = r.prompt.text;
  $("reveal-answer").textContent = r.guess === "" ? "No answer" : r.guess;

  const tries = r.rejected.length;
  const triesNote = tries === 0 ? "" : ` Got it after ${tries} wrong ${tries === 1 ? "try" : "tries"}.`;
  if (r.answer && r.corrected) {
    $("reveal-note").textContent = `Counted as ${r.answer.name}.` + triesNote;
  } else if (r.answer && normalize(r.guess, []) !== normalize(r.answer.name, [])) {
    $("reveal-note").textContent = `Same as ${r.answer.name}.` + triesNote;
  } else if (r.answer) {
    $("reveal-note").textContent = triesNote.trim();
  } else if (tries > 0) {
    $("reveal-note").textContent = `Time ran out. Not on the list: ${r.rejected.join(", ")}.`;
  } else {
    $("reveal-note").textContent = "Time ran out.";
  }

  $("reveal-points").textContent = "+0";
  $("reveal-points").className = "big-points " + tier.css;
  $("reveal-tier").textContent = tier.name;
  $("reveal-tier").className = "tier-name " + tier.css;
  fillRegister($("reveal-register"), cellsFor(r.points), tier.css, true);
  countUp($("reveal-points"), r.points);

  renderCrowd(r, tier);

  renderAnswerBars(r);
  const rarest = r.prompt.answers.reduce((a, b) => (b.pct < a.pct ? b : a));
  $("rarest-known").textContent = r.answer === rarest
    ? "That’s the rarest answer on our list."
    : `Rarest answer on our list: ${rarest.name}.`;

  $("btn-next").textContent = current + 1 < round.length ? "Next prompt" : "See results";
  showScreen("reveal");
  tierSound(r.points);
  window.scrollTo(0, 0);
  $("btn-next").focus({ preventScroll: true });
  if (r.points >= 75) burst(tier);
  const reaction = TIER_MOODS[tier.css];
  setMood(reaction.mood, reaction.motion);
  lookAt(0, 0);
  say(pick(LINES[reaction.lines]), 3200);
}

// ---------- Crowd: 100 players, lit up if they said the same thing as you ----------
const CROWD_SIZE = 100;

function renderCrowd(r, tier) {
  const grid = $("crowd-grid");
  const caption = $("crowd-caption");
  $("crowd").hidden = !r.answer;
  if (!r.answer) return;

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const same = r.answer.pct >= 1 ? Math.round(r.answer.pct) : 0;

  // Scatter the matching players around the crowd, the same way each time for this answer
  const random = seededRandom(r.answer.name.length * 9973 + Math.round(r.answer.pct * 100));
  const order = [...Array(CROWD_SIZE).keys()];
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const youIndex = order[0];
  const matching = new Set(order.slice(0, Math.max(1, same)));

  grid.className = "crowd-grid " + tier.css + (same === 0 ? " alone" : "");
  grid.innerHTML = "";
  for (let i = 0; i < CROWD_SIZE; i++) {
    const person = document.createElement("span");
    person.className = "person";
    if (matching.has(i)) {
      person.classList.add("same");
      person.style.setProperty("--delay", reduce ? "0ms" : `${200 + order.indexOf(i) * (same > 30 ? 12 : 35)}ms`);
    }
    if (i === youIndex) person.classList.add("you");
    grid.appendChild(person);
  }

  if (same === 0) {
    const oneIn = Math.round(100 / r.answer.pct);
    caption.innerHTML = `Only about <strong>1 in ${oneIn.toLocaleString()}</strong> players say ${escapeHtml(r.answer.name)}. In a crowd of 100, it’s just you.`;
  } else if (same === 1) {
    caption.innerHTML = `About <strong>1 in 100</strong> players say ${escapeHtml(r.answer.name)}.`;
  } else {
    caption.innerHTML = `About <strong>${same} in 100</strong> players say ${escapeHtml(r.answer.name)}.`;
  }
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

// ---------- Burst of bits for rare and legendary answers ----------
function burst(tier) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const sheet = $("sheet");
  const from = $("reveal-points").getBoundingClientRect();
  const box = sheet.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.className = "burst " + tier.css;
  layer.style.left = `${from.left - box.left + from.width / 2}px`;
  layer.style.top = `${from.top - box.top + from.height / 2}px`;
  const count = tier.css === "tier-legendary" ? 36 : 20;
  for (let i = 0; i < count; i++) {
    const bit = document.createElement("span");
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const distance = 70 + Math.random() * 120;
    bit.style.setProperty("--dx", `${Math.cos(angle) * distance}px`);
    bit.style.setProperty("--dy", `${Math.sin(angle) * distance}px`);
    bit.style.setProperty("--spin", `${Math.random() * 540 - 270}deg`);
    bit.style.setProperty("--size", `${6 + Math.random() * 8}px`);
    bit.style.animationDelay = `${Math.random() * 80}ms`;
    layer.appendChild(bit);
  }
  sheet.appendChild(layer);
  setTimeout(() => layer.remove(), 1400);
}

function countUp(el, target, prefix = "+") {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce || target === 0) {
    el.textContent = prefix + target;
    return;
  }
  const start = performance.now();
  const duration = prefix === "" ? 900 : 600;
  function step(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = prefix + Math.round(target * eased);
    if (t < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function formatPct(pct) {
  return pct >= 1 ? `${Math.round(pct)}%` : pct >= 0.1 ? `${pct}%` : "less than 0.1%";
}

function renderAnswerBars(r) {
  const list = $("top-answers");
  list.innerHTML = "";
  const sorted = [...r.prompt.answers].sort((a, b) => b.pct - a.pct);
  const shown = sorted.slice(0, 4);
  if (r.answer && !shown.includes(r.answer)) {
    shown.push(r.answer);
  }
  const maxPct = sorted[0].pct;
  for (const answer of shown) {
    const li = document.createElement("li");
    if (answer === r.answer) li.className = "yours";
    li.innerHTML = '<span class="bar-name"></span><span class="bar-pct"></span><span class="bar"><span></span></span>';
    li.querySelector(".bar-name").textContent = answer === r.answer ? `${answer.name} (you)` : answer.name;
    li.querySelector(".bar-pct").textContent = formatPct(answer.pct);
    li.querySelector(".bar span").style.width = Math.max(1.5, (answer.pct / maxPct) * 100) + "%";
    list.appendChild(li);
  }
}

// ---------- Results ----------
function totalScore() {
  return results.reduce((sum, r) => sum + r.points, 0);
}

function finishRound() {
  if (mode === "daily") {
    const total = totalScore();
    save("daily", {
      date: dateKey(),
      total,
      results: results.map((r) => ({
        promptId: r.prompt.id, guess: r.guess, points: r.points,
        answerName: r.answer ? r.answer.name : null, corrected: r.corrected,
      })),
    });
    updateStats(total);
  }
  showResults();
}

function updateStats(total) {
  const stats = load("stats", defaultStats());
  if (stats.lastDate === dateKey()) return;
  stats.streak = stats.lastDate === dateKey(-1) ? stats.streak + 1 : 1;
  stats.maxStreak = Math.max(stats.maxStreak, stats.streak);
  stats.lastDate = dateKey();
  stats.played += 1;
  stats.total += total;
  stats.best = Math.max(stats.best, total);
  for (const r of results) {
    if (r.points >= 90) stats.legendary += 1;
    if (r.answer && (!stats.rarest || r.answer.pct < stats.rarest.pct)) {
      stats.rarest = { name: r.answer.name, pct: r.answer.pct, prompt: r.prompt.text };
    }
  }
  save("stats", stats);
}

function showResults() {
  const total = totalScore();
  $("results-heading").textContent = mode === "daily" ? "Today’s round" : "Practice round";
  $("final-score").textContent = total;
  $("final-max").textContent = `/ ${round.length * 100}`;

  const tiles = $("result-tiles");
  tiles.innerHTML = "";
  const rows = $("result-rows");
  rows.innerHTML = "";
  results.forEach((r, i) => {
    const tier = rarityTier(r.points);
    const tile = document.createElement("li");
    tile.className = "tile " + tier.css;
    tile.style.setProperty("--i", i);
    beep(r.points <= 0 ? 196 : 330 + r.points * 4, 0.15 + i * 0.16, 0.08, 0.04);
    tile.textContent = r.points;
    tile.setAttribute("aria-label", `${r.points} points, ${tier.name}`);
    tiles.appendChild(tile);

    const row = document.createElement("li");
    row.innerHTML = '<span class="row-q"></span><span class="row-a"></span><span class="row-p"></span>';
    row.querySelector(".row-q").textContent = r.prompt.text;
    row.querySelector(".row-a").textContent = r.answer ? r.answer.name : (r.guess || "No answer");
    row.querySelector(".row-p").textContent = "+" + r.points;
    row.querySelector(".row-p").classList.add(tier.css);
    rows.appendChild(row);
  });

  const best = results.filter((r) => r.answer).sort((a, b) => a.answer.pct - b.answer.pct)[0];
  $("best-pick").textContent = best
    ? `Your rarest pick: ${best.answer.name}, said by about ${formatPct(best.answer.pct)} of players.`
    : "No answers on the list this time. Try thinking of a niche one you’re sure about.";

  $("btn-share").hidden = false;
  $("share-status").textContent = "";
  $("next-daily").textContent = mode === "daily" ? nextDailyText() : "";
  stopTimer();
  showScreen("results");
  window.scrollTo(0, 0);

  const rank = rankFor(total, round.length * 100);
  $("rank").textContent = rank.title;
  countUp($("final-score"), total, "");
  setTimeout(() => {
    setMood(rank.mood, rank.motion);
    say(rank.line, 0);
  }, 150 + results.length * 160);
}

function nextDailyText() {
  const now = new Date();
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const minutes = Math.max(1, Math.round((midnight - now) / 60000));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `New prompts in ${h > 0 ? `${h} h ` : ""}${m} min.`;
}

function shareText() {
  const squares = results.map((r) => rarityTier(r.points).emoji).join("");
  const label = mode === "daily" ? `rarebit ${dateKey()}` : "rarebit practice";
  return `${label}\n${squares} ${totalScore()}/${round.length * 100}\n${location.origin}${location.pathname}`;
}

function copyResults() {
  const text = shareText();
  navigator.clipboard.writeText(text)
    .then(() => { $("share-status").textContent = "Copied. Paste it anywhere."; })
    .catch(() => { $("share-status").textContent = text; });
}

// ---------- Dialogs ----------
function openStats() {
  const s = load("stats", defaultStats());
  const average = s.played > 0 ? Math.round(s.total / s.played) : 0;
  const streakAlive = s.lastDate === dateKey() || s.lastDate === dateKey(-1);
  const items = [
    ["Rounds played", s.played], ["Average score", average], ["Best score", s.best],
    ["Current streak", streakAlive ? s.streak : 0], ["Longest streak", s.maxStreak], ["Legendary picks", s.legendary],
  ];
  $("stat-grid").innerHTML = "";
  for (const [label, value] of items) {
    const div = document.createElement("div");
    div.innerHTML = "<dd></dd><dt></dt>";
    div.querySelector("dd").textContent = value;
    div.querySelector("dt").textContent = label;
    $("stat-grid").appendChild(div);
  }
  $("stats-rarest").textContent = s.rarest
    ? `Rarest answer you’ve given: ${s.rarest.name} for “${s.rarest.prompt}”.`
    : "Play a daily round to start your stats. Practice rounds don’t count.";
  $("dialog-stats").showModal();
}

function setSound(on) {
  soundOn = on;
  save("sound", on);
  $("btn-sound").setAttribute("aria-pressed", String(on));
  $("btn-sound").setAttribute("aria-label", on ? "Sound on" : "Sound off");
  $("btn-sound").title = on ? "Sound on" : "Sound off";
}


// ====================================================================
// Start-up
// ====================================================================

document.querySelectorAll(".demo .register").forEach((el) => {
  fillRegister(el, Number(el.dataset.fill), [...el.classList].find((c) => c.startsWith("tier-")), false);
});

$("btn-daily").addEventListener("click", startDaily);
$("btn-practice").addEventListener("click", startPractice);
$("btn-again").addEventListener("click", startPractice);
$("btn-next").addEventListener("click", nextPrompt);
$("btn-share").addEventListener("click", copyResults);
$("btn-help").addEventListener("click", () => $("dialog-help").showModal());
$("btn-stats").addEventListener("click", openStats);
$("btn-sound").addEventListener("click", () => setSound(!soundOn));

$("answer-form").addEventListener("submit", (event) => {
  event.preventDefault();
  trySubmit();
});

// Bit watches you type, then looks back up
let lookTimer = null;
$("answer-input").addEventListener("input", () => {
  if ($("sheet").classList.contains("hurry")) return;
  lookAt(-2.5, 3);
  clearTimeout(lookTimer);
  lookTimer = setTimeout(() => lookAt(0, 0), 900);
});

// Poke Bit for a tip
$("mascot").addEventListener("click", () => {
  const happyBefore = $("mascot").dataset.eyes;
  setMood("happy", "pop");
  say(pick(LINES.poke), 2600);
  beep(660, 0, 0.06, 0.04);
  beep(990, 0.07, 0.06, 0.04);
  setTimeout(() => {
    if (happyBefore === "normal") setMood($("sheet").classList.contains("hurry") ? "nervous" : "idle");
  }, 1200);
});

// Close a dialog by clicking the dim area around it
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
});

setSound(soundOn);
makeBackgroundBits();
showTitle();

// First visit: show how to play
if (!load("seen-help", false)) {
  save("seen-help", true);
  $("dialog-help").showModal();
}
