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
let soundOn = load("sound", false);  // off until the player turns it on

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
let locking = false;     // true for the short moment between locking in and the reveal

// ---------- Motion helpers ----------
let sceneTimers = [];   // timeouts for the current screen's animation, cancelled when the screen changes

function reduceMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function later(fn, ms) {
  sceneTimers.push(setTimeout(fn, reduceMotion() ? 0 : ms));
}

function clearScene() {
  sceneTimers.forEach(clearTimeout);
  sceneTimers = [];
}

// Restart a CSS animation class on an element
function replay(el, className) {
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

function showScreen(name) {
  clearScene();
  const sheet = $("sheet");
  const fromHeight = sheet.getBoundingClientRect().height;
  sheet.getAnimations().forEach((a) => { if (a.id === "morph") a.cancel(); });
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $("screen-" + name).classList.add("active");
  sheet.dataset.screen = name;
  morphHeight(sheet, fromHeight);
}

// The card grows or shrinks to fit the new screen instead of jumping
function morphHeight(el, fromHeight) {
  if (reduceMotion() || !el.animate || fromHeight === 0) return;
  const toHeight = el.getBoundingClientRect().height;
  if (Math.abs(toHeight - fromHeight) < 4) return;
  const anim = el.animate(
    [{ height: fromHeight + "px" }, { height: toHeight + "px" }],
    { duration: 480, easing: "cubic-bezier(0.2, 0.75, 0.25, 1)" }
  );
  anim.id = "morph";
}

// Split a heading into words that can rise into view one at a time
function splitWords(heading, text) {
  heading.textContent = "";
  heading.setAttribute("aria-label", text);
  text.split(" ").forEach((word, i) => {
    const box = document.createElement("span");
    box.className = "w";
    box.setAttribute("aria-hidden", "true");
    const inner = document.createElement("span");
    inner.textContent = word;
    inner.style.setProperty("--w", i);
    box.appendChild(inner);
    heading.appendChild(box);
    heading.appendChild(document.createTextNode(" "));
  });
}

// Text that unscrambles from random symbols, left to right
const GLYPHS = "01<>/{}[]#*+=_?";

function decodeText(el, text) {
  const token = (el.decodeToken || 0) + 1;
  el.decodeToken = token;
  el.innerHTML = '<span class="visually-hidden"></span><span aria-hidden="true"></span>';
  el.firstChild.textContent = text;
  const shown = el.lastChild;
  const chars = [...text];
  if (reduceMotion() || chars.length > 40) {
    shown.textContent = text;
    return;
  }
  const start = performance.now();
  const LEAD = 160;     // ms of pure scramble before letters start settling
  const STEP = 38;      // ms between letters settling
  let lastSwap = -1000;
  let scrambled = "";
  function frame(now) {
    if (el.decodeToken !== token) return;
    const settled = Math.max(0, Math.min(chars.length, Math.floor((now - start - LEAD) / STEP)));
    const left = chars.length - settled;
    if (now - lastSwap > 50) {
      lastSwap = now;
      scrambled = chars.slice(settled).map((c) => c === " " ? " " : GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join("");
    } else {
      scrambled = scrambled.slice(scrambled.length - left);
    }
    shown.innerHTML = escapeHtml(chars.slice(0, settled).join(""))
      + (left > 0 ? `<span class="glyphs">${escapeHtml(scrambled)}</span>` : "");
    if (left > 0) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// A number whose digits roll into place like an odometer
function rollNumber(el, value) {
  const text = String(value);
  el.innerHTML = '<span class="visually-hidden"></span><span class="roll" aria-hidden="true"></span>';
  el.firstChild.textContent = text;
  const roll = el.lastChild;
  if (reduceMotion() || !roll.animate) {
    roll.textContent = text;
    return;
  }
  [...text].forEach((digit, i) => {
    const column = document.createElement("span");
    column.className = "roll-col";
    column.textContent = digit;                     // invisible copy that sets the size and baseline
    const strip = document.createElement("span");
    strip.className = "roll-strip";
    strip.textContent = "01234567890123456789";     // two turns of the wheel
    column.appendChild(strip);
    roll.appendChild(column);
    const stop = 10 + Number(digit);
    strip.animate(
      [{ transform: "translateY(0)" }, { transform: `translateY(-${stop * 5}%)` }],
      { duration: 900 + i * 260, delay: 150, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "both" }
    );
  });
}

// Small squares that burst out of an element, for rare and legendary picks
function burst(anchor, tierCss, count) {
  if (reduceMotion() || !anchor.animate) return;
  const host = $("sheet");
  const hostBox = host.getBoundingClientRect();
  const box = anchor.getBoundingClientRect();
  const x = box.left + box.width / 2 - hostBox.left;
  const y = box.top + box.height / 2 - hostBox.top;
  for (let i = 0; i < count; i++) {
    const bit = document.createElement("span");
    bit.className = "bit " + tierCss;
    bit.style.left = x + "px";
    bit.style.top = y + "px";
    host.appendChild(bit);
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.6;
    const distance = 46 + Math.random() * 54;
    const dx = Math.cos(angle) * distance;
    const dy = Math.sin(angle) * distance * 0.75;
    const spin = Math.round(Math.random() * 240 - 120);
    const anim = bit.animate([
      { transform: "translate(-50%, -50%) scale(1)", opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.3) rotate(${spin}deg)`, opacity: 0 },
    ], { duration: 650 + Math.random() * 350, easing: "cubic-bezier(0.15, 0.7, 0.3, 1)" });
    anim.onfinish = () => bit.remove();
  }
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
  $("btn-daily").textContent = playedToday ? "See today’s results" : "Play today’s round";
  const stats = load("stats", defaultStats());
  const streakAlive = stats.lastDate === dateKey() || stats.lastDate === dateKey(-1);
  $("title-status").textContent = playedToday
    ? `You scored ${today.total} today. New prompts at midnight.`
    : streakAlive && stats.streak > 0
      ? `You’re on a ${stats.streak}-day streak. Keep it going.`
      : `${prompts.length} prompts in the bank. Five new ones every day.`;
  stopTimer();
  const hero = $("title-heading");
  hero.dataset.text = hero.dataset.text || hero.textContent;
  splitWords(hero, hero.dataset.text);
  showScreen("title");
  playDemo();
}

// The home-screen example types itself out and scores itself.
function playDemo() {
  const script = [
    { name: "Python", points: 14, tier: "tier-common" },
    { name: "Haskell", points: 97, tier: "tier-legendary" },
  ];
  document.querySelectorAll(".demo-row").forEach((row, i) => {
    const s = script[i];
    const answer = row.querySelector(".demo-answer");
    const register = row.querySelector(".register");
    const points = row.querySelector(".demo-points");
    answer.classList.remove("typing");
    if (reduceMotion()) {
      answer.textContent = s.name;
      fillRegister(register, cellsFor(s.points), s.tier, false);
      points.textContent = "+" + s.points;
      return;
    }
    answer.textContent = "";
    points.textContent = "";
    fillRegister(register, 0, s.tier, false);

    const start = 650 + i * 1750;
    later(() => answer.classList.add("typing"), start);
    [...s.name].forEach((_, k) => {
      later(() => { answer.textContent = s.name.slice(0, k + 1); }, start + 250 + k * 80);
    });
    const typed = start + 250 + s.name.length * 80 + 120;
    later(() => {
      answer.classList.remove("typing");
      fillRegister(register, cellsFor(s.points), s.tier, true);
      countUp(points, s.points);
    }, typed);
    if (s.points >= 75) later(() => replay(register, "sheen"), typed + 620);
  });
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
      li.className = "done " + rarityTier(results[i].points).css + (i === results.length - 1 ? " just-done" : "");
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
  splitWords($("prompt-text"), prompt.text);
  locking = false;
  $("answer-form").classList.remove("locked", "expired");
  $("btn-lock").classList.remove("locked", "expired");
  $("lock-label").textContent = "Lock in";
  $("answer-input").readOnly = false;
  rejected = [];
  $("tried").innerHTML = "";
  $("answer-input").value = "";
  $("answer-input").classList.remove("shake");
  $("form-hint").textContent = `${prompt.answers.length} answers on the list. Typos are fine.`;
  $("form-hint").classList.remove("hint-wrong");
  showScreen("prompt");
  window.scrollTo(0, 0);
  $("answer-input").focus();
  startTimer();
}

// Called when the player presses Enter. Wrong answers bounce back so they can try again.
function trySubmit() {
  if (locking || !$("screen-prompt").classList.contains("active")) return;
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
  if (!rejected.includes(guess)) {
    rejected.push(guess);
    const chip = document.createElement("li");
    chip.textContent = guess;
    $("tried").appendChild(chip);
  }
  $("form-hint").textContent = `“${guess}” isn’t on the list. Try another answer.`;
  $("form-hint").classList.add("hint-wrong");
  input.classList.remove("shake");
  void input.offsetWidth; // restart the shake animation
  input.classList.add("shake");
  input.select();
  beep(150, 0, 0.12, 0.05);
  beep(110, 0.1, 0.16, 0.05);
}

// Called when time runs out: score whatever is typed, if it's a real answer.
function timeUp() {
  if (locking || !$("screen-prompt").classList.contains("active")) return;
  const guess = $("answer-input").value.trim();
  const result = guess === "" ? { points: 0, answer: null, corrected: false } : scoreAnswer(guess, round[current]);
  lockIn(result.answer ? guess : "", result);
}

function lockIn(guess, result) {
  if (locking) return;
  locking = true;
  stopTimer();
  const prompt = round[current];
  results.push({
    prompt, guess, points: result.points, answer: result.answer, corrected: result.corrected,
    rejected: rejected.slice(),
  });
  // A short beat that confirms the answer is in before the reveal
  const state = result.answer ? "locked" : "expired";
  $("answer-form").classList.add(state);
  $("btn-lock").classList.add(state);
  $("lock-label").textContent = result.answer ? "Locked in" : "Time’s up";
  $("answer-input").readOnly = true;
  beep(result.answer ? 660 : 220, 0, 0.06, 0.04);
  later(() => showReveal(results[results.length - 1]), 420);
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
  if (secondsLeft !== lastTickSecond) {
    $("timer-text").textContent = secondsLeft;
    if (lastTickSecond !== null) replay($("timer-text"), "tick");
  }
  $("sheet").classList.toggle("hurry", msLeft <= 5000);
  if (secondsLeft <= 5 && secondsLeft > 0 && secondsLeft !== lastTickSecond) {
    beep(880, 0, 0.04, 0.03);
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
  decodeText($("reveal-answer"), r.guess === "" ? "No answer" : r.guess);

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
  fillRegister($("reveal-register"), 0, tier.css, false);
  $("reveal-register").classList.remove("sheen");

  renderCrowd(r, tier);

  renderAnswerBars(r);
  const rarest = r.prompt.answers.reduce((a, b) => (b.pct < a.pct ? b : a));
  $("rarest-known").textContent = r.answer === rarest
    ? "That’s the rarest answer on our list."
    : `Rarest answer on our list: ${rarest.name}.`;

  $("btn-next").textContent = current + 1 < round.length ? "Next prompt" : "See results";
  showScreen("reveal");
  window.scrollTo(0, 0);
  $("btn-next").focus({ preventScroll: true });

  // 1) the score counts up while the meter fills  2) the tier lands  3) rare picks shine
  later(() => {
    fillRegister($("reveal-register"), cellsFor(r.points), tier.css, true);
    countUp($("reveal-points"), r.points);
  }, 180);
  later(() => {
    $("reveal-tier").classList.add("show");
    tierSound(r.points);
    if (r.points >= 75) {
      replay($("reveal-register"), "sheen");
      replay($("reveal-tier"), "sheen");
      burst($("reveal-tier"), tier.css, r.points >= 90 ? 16 : 10);
    }
    if (r.points >= 90) replay($("reveal-points"), "glow");
  }, 820);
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
      person.style.setProperty("--delay", reduce ? "0ms" : `${750 + order.indexOf(i) * (same > 30 ? 12 : 35)}ms`);
    }
    if (i === youIndex) person.classList.add("you");
    grid.appendChild(person);
  }

  if (same === 0) {
    const oneIn = Math.round(100 / r.answer.pct);
    caption.innerHTML = `Only about <strong>1 in ${oneIn.toLocaleString()}</strong> players say ${escapeHtml(r.answer.name)}.`;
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
  shown.forEach((answer, index) => {
    const li = document.createElement("li");
    li.style.setProperty("--i", index);
    if (answer === r.answer) li.className = "yours";
    li.innerHTML = '<span class="bar-name"></span><span class="bar-pct"></span><span class="bar"><span></span></span>';
    li.querySelector(".bar-name").textContent = answer === r.answer ? `${answer.name} (you)` : answer.name;
    li.querySelector(".bar-pct").textContent = formatPct(answer.pct);
    li.querySelector(".bar span").style.width = Math.max(1.5, (answer.pct / maxPct) * 100) + "%";
    list.appendChild(li);
  });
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
    tile.className = "tile " + tier.css + (r.points >= 90 ? " sheen" : "");
    tile.style.setProperty("--i", i);
    beep(r.points <= 0 ? 196 : 330 + r.points * 4, 0.15 + i * 0.16, 0.08, 0.04);
    tile.textContent = r.points;
    tile.setAttribute("aria-label", `${r.points} points, ${tier.name}`);
    tiles.appendChild(tile);

    const row = document.createElement("li");
    row.style.setProperty("--i", i);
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
  $("btn-share").classList.remove("copied");
  $("share-label").textContent = "Copy results";
  $("share-status").textContent = "";
  $("next-daily").textContent = mode === "daily" ? nextDailyText() : "";
  stopTimer();
  showScreen("results");
  window.scrollTo(0, 0);

  $("rank").textContent = roundSummary(total);
  rollNumber($("final-score"), total);
}

// One plain-language line about how the round went.
function roundSummary(total) {
  const share = round.length > 0 ? total / (round.length * 100) : 0;
  const rareOrBetter = results.filter((r) => r.points >= 75).length;
  const rating = share >= 0.8 ? "Exceptional round"
    : share >= 0.6 ? "Excellent round"
    : share >= 0.4 ? "Strong round"
    : share >= 0.2 ? "Solid round"
    : "Warm-up round";
  const detail = rareOrBetter === 1 ? "1 rare answer" : `${rareOrBetter} rare answers`;
  return `${rating}. ${detail} out of ${results.length}.`;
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
    .then(() => {
      replay($("btn-share"), "copied");
      $("share-label").textContent = "Copied";
      $("share-status").textContent = "Paste it anywhere to share your round.";
      later(() => {
        $("btn-share").classList.remove("copied");
        $("share-label").textContent = "Copy results";
      }, 2200);
    })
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
    div.querySelector("dd").textContent = "0";
    div.querySelector("dd").dataset.value = value;
    div.querySelector("dt").textContent = label;
    $("stat-grid").appendChild(div);
  }
  $("stats-rarest").textContent = s.rarest
    ? `Rarest answer you’ve given: ${s.rarest.name} for “${s.rarest.prompt}”.`
    : "Play a daily round to start your stats. Practice rounds don’t count.";
  $("dialog-stats").showModal();
  $("stat-grid").querySelectorAll("dd").forEach((dd) => countUp(dd, Number(dd.dataset.value), ""));
}

function setSound(on) {
  soundOn = on;
  save("sound", on);
  $("btn-sound").setAttribute("aria-pressed", String(on));
  $("btn-sound").setAttribute("aria-label", on ? "Sound on" : "Sound off");
  $("btn-sound").title = on ? "Sound on" : "Sound off";
}


// ====================================================================
// Dot grid in the blue band: a few bits light up, rarely a gold one,
// and the dots near the pointer glow
// ====================================================================

function startDotGrid() {
  const canvas = $("matrix");
  const ctx = canvas.getContext && canvas.getContext("2d");
  if (!ctx) return;
  const GAP = 18;
  const SIZE = 3;
  let width = 0, height = 0, cols = 0, rows = 0;
  let glow = new Float32Array(0);
  let gold = new Uint8Array(0);
  const pointer = { x: -9999, y: -9999 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cols = Math.ceil(width / GAP);
    rows = Math.ceil(height / GAP);
    glow = new Float32Array(cols * rows);
    gold = new Uint8Array(cols * rows);
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    for (let r = 0; r < rows; r++) {
      const y = r * GAP + GAP / 2;
      const fade = Math.max(0, 1 - y / height);
      for (let c = 0; c < cols; c++) {
        const i = r * cols + c;
        const x = c * GAP + GAP / 2;
        const near = Math.max(0, 1 - Math.hypot(x - pointer.x, y - pointer.y) / 140);
        const alpha = (0.09 + glow[i] * 0.55 + near * 0.4) * fade;
        if (alpha < 0.01) continue;
        ctx.globalAlpha = Math.min(1, alpha);
        ctx.fillStyle = gold[i] && glow[i] > 0.05 ? "#FFC21A" : "#FFFFFF";
        ctx.fillRect(x - SIZE / 2, y - SIZE / 2, SIZE, SIZE);
      }
    }
    ctx.globalAlpha = 1;
  }

  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || now - last < 33) return; // about 30 frames a second
    last = now;
    if (Math.random() < 0.5) {
      const i = Math.floor(Math.random() * glow.length);
      glow[i] = 1;
      gold[i] = Math.random() < 0.12 ? 1 : 0;
    }
    for (let i = 0; i < glow.length; i++) glow[i] *= 0.96;
    draw();
  }

  window.addEventListener("resize", () => { resize(); draw(); });
  window.addEventListener("pointermove", (event) => {
    const box = canvas.getBoundingClientRect();
    pointer.x = event.clientX - box.left;
    pointer.y = event.clientY - box.top;
  });
  document.addEventListener("pointerleave", () => { pointer.x = pointer.y = -9999; });

  resize();
  if (reduceMotion()) {
    draw();
  } else {
    requestAnimationFrame(frame);
  }
}


// ====================================================================
// Start-up
// ====================================================================


$("btn-daily").addEventListener("click", startDaily);
$("btn-practice").addEventListener("click", startPractice);
$("btn-again").addEventListener("click", startPractice);
$("btn-next").addEventListener("click", nextPrompt);
$("btn-share").addEventListener("click", copyResults);
$("btn-help").addEventListener("click", () => $("dialog-help").showModal());
$("btn-how-scoring").addEventListener("click", () => $("dialog-help").showModal());
$("btn-stats").addEventListener("click", openStats);
$("btn-sound").addEventListener("click", () => setSound(!soundOn));

$("answer-form").addEventListener("submit", (event) => {
  event.preventDefault();
  trySubmit();
});

// Close a dialog by clicking the dim area around it
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
});

setSound(soundOn);
startDotGrid();
showTitle();

// First visit: show how to play
if (!load("seen-help", false)) {
  save("seen-help", true);
  $("dialog-help").showModal();
}
