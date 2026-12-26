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

// The five AP CSP Big Ideas, in course order. A daily round takes one prompt from each.
const TOPICS = [
  { key: "create", name: "Creative Development" },
  { key: "data", name: "Data" },
  { key: "algorithms", name: "Algorithms and Programming" },
  { key: "systems", name: "Computer Systems and Networks" },
  { key: "impact", name: "Impact of Computing" },
];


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
    topic: p.topic,
    note: p.note,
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

function shuffle(list, random) {
  const copy = list.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function deckFor(topicKey) {
  return prompts.filter((p) => p.topic === topicKey);
}

// The daily round deals one prompt from each Big Idea. Each Big Idea is a shuffled
// deck dealt one card a day, so a prompt only comes back after its whole deck has.
// The decks are different sizes, so the same five almost never line up again.
function dailyPrompts(day) {
  return TOPICS.map((topic, t) => {
    const deck = shuffle(deckFor(topic.key), seededRandom(2654435761 + t * 7919));
    return deck[day % deck.length];
  });
}

// Practice rounds pick the prompts you've gone longest without seeing. Today's daily
// prompts are held back until you've played them, so practice can't spoil the round.
function practicePrompts(topicKey) {
  const seen = load("seen", {});
  const heldBack = dailyDone() ? [] : dailyPrompts(dayNumber());
  const leastRecent = (deck) => shuffle(deck.filter((p) => !heldBack.includes(p)), Math.random)
    .sort((a, b) => (seen[a.id] || 0) - (seen[b.id] || 0));
  return topicKey
    ? leastRecent(deckFor(topicKey)).slice(0, ROUND_LENGTH)
    : TOPICS.map((topic) => leastRecent(deckFor(topic.key))[0]);
}

function dailyDone() {
  const saved = load("daily", null);
  return saved !== null && saved.date === dateKey();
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

let mode = "daily";      // "daily", "practice" or "challenge"
let practiceTopic = null; // a Big Idea's key, or null for a mix of all five
let challenge = null;    // { ids, beat } when the page was opened from a friend's link
let round = [];          // prompts in this round
let current = 0;
let results = [];        // { prompt, guess, points, answer, corrected, rejected, skipped }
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
  const playedToday = dailyDone();
  const underway = savedProgress().length;
  $("btn-daily").textContent = playedToday ? "See today’s results"
    : underway > 0 ? "Finish today’s round"
    : "Play today’s round";
  const stats = load("stats", defaultStats());
  const streakAlive = stats.lastDate === dateKey() || stats.lastDate === dateKey(-1);
  $("title-status").textContent = playedToday
    ? `You scored ${today.total} today. New prompts at midnight.`
    : underway > 0
      ? `You’re ${underway} of ${ROUND_LENGTH} prompts in.`
      : streakAlive && stats.streak > 0
        ? `You’re on a ${stats.streak}-day streak. Keep it going.`
        : "One prompt from each AP CSP Big Idea, new every day.";

  $("btn-challenge").hidden = challenge === null;
  $("btn-daily").classList.toggle("btn-primary", challenge === null);
  $("btn-daily").classList.toggle("btn-secondary", challenge !== null);
  $("lede").textContent = challenge === null
    ? "Every right answer scores. The fewer people who say it, the more it’s worth."
    : challenge.beat === null
      ? "A friend sent you their five prompts. The rarer your answers, the more you score."
      : `A friend scored ${challenge.beat} on five prompts. Play the same five and beat it.`;

  renderTopics();
  stopTimer();
  const hero = $("title-heading");
  hero.dataset.text = hero.dataset.text || hero.textContent;
  splitWords(hero, hero.dataset.text);
  showScreen("title");
  playDemo();
}

// One row per Big Idea: tap to practice it, and see your average so far.
function renderTopics() {
  const averages = load("topics", {});
  const list = $("topic-list");
  list.innerHTML = "";
  TOPICS.forEach((topic, i) => {
    const record = averages[topic.key];
    const average = record ? Math.round(record.sum / record.n) : null;
    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "topic";
    button.innerHTML = '<span class="topic-number"></span><span class="topic-name"></span>'
      + '<span class="register register-sm"></span><span class="topic-average"></span>';
    button.querySelector(".topic-number").textContent = i + 1;
    button.querySelector(".topic-name").textContent = topic.name;
    button.querySelector(".topic-average").textContent = average === null ? "New" : average;
    button.querySelector(".topic-average").classList.toggle("none", average === null);
    button.setAttribute("aria-label", `Practice Big Idea ${i + 1}, ${topic.name}. `
      + (average === null ? "Not played yet." : `You average ${average} points.`));
    fillRegister(button.querySelector(".register"), average === null ? 0 : cellsFor(average), rarityTier(average || 0).css, false);
    button.addEventListener("click", () => startPractice(topic.key));
    li.appendChild(button);
    list.appendChild(li);
  });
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
  mode = "daily";
  if (dailyDone()) {
    results = load("daily", null).results.map(unpackResult);
    round = results.map((r) => r.prompt);
    showResults();
    return;
  }
  round = dailyPrompts(dayNumber());
  beginRound(savedProgress());
}

function startPractice(topicKey) {
  mode = "practice";
  practiceTopic = topicKey;
  round = practicePrompts(topicKey);
  beginRound([]);
}

function startChallenge() {
  mode = "challenge";
  round = challenge.ids.map((id) => prompts[id]);
  beginRound([]);
}

// Starts a round, or picks it up after the prompts that are already answered.
function beginRound(answered) {
  results = answered;
  current = answered.length;
  if (mode !== "challenge") challenge = null;
  if (location.search !== "") history.replaceState(null, "", location.pathname);
  if (current < round.length) {
    showPrompt();
  } else {
    finishRound();
  }
}

// Results are saved with the prompt's position and the answer's name.
function packResult(r) {
  return {
    promptId: r.prompt.id, guess: r.guess, points: r.points,
    answerName: r.answer ? r.answer.name : null, corrected: r.corrected, skipped: r.skipped,
  };
}

function unpackResult(saved) {
  const prompt = prompts[saved.promptId];
  const answer = prompt.answers.find((a) => a.name === saved.answerName) || null;
  return {
    prompt, answer, guess: saved.guess, points: saved.points,
    corrected: saved.corrected, rejected: [], skipped: saved.skipped === true,
  };
}

// Today's answers so far, so closing or refreshing the page doesn't restart the round.
function savedProgress() {
  const progress = load("progress", null);
  if (progress === null || progress.date !== dateKey()) return [];
  const today = dailyPrompts(dayNumber());
  const matches = progress.results.every((r, i) => today[i] && today[i].id === r.promptId);
  return matches ? progress.results.map(unpackResult) : [];
}

// A friend's link looks like ?play=0.12.33.40.51&beat=312
function readChallenge() {
  const params = new URLSearchParams(location.search);
  if (!params.has("play")) return null;
  const ids = params.get("play").split(".").map(Number);
  const valid = ids.length === ROUND_LENGTH && new Set(ids).size === ids.length
    && ids.every((id) => Number.isInteger(id) && id >= 0 && id < prompts.length);
  if (!valid) return null;
  const beat = params.has("beat") ? Number(params.get("beat")) : NaN;
  return { ids, beat: Number.isInteger(beat) && beat >= 0 && beat <= ROUND_LENGTH * 100 ? beat : null };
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
  const topicIndex = TOPICS.findIndex((t) => t.key === prompt.topic);
  $("prompt-topic").textContent = `Big Idea ${topicIndex + 1}: ${TOPICS[topicIndex].name}`;
  const seen = load("seen", {});
  seen[prompt.id] = Date.now();
  save("seen", seen);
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

function skipPrompt() {
  if (locking || !$("screen-prompt").classList.contains("active")) return;
  lockIn("", { points: 0, answer: null, corrected: false }, true);
}

function lockIn(guess, result, skipped = false) {
  if (locking) return;
  locking = true;
  stopTimer();
  const prompt = round[current];
  results.push({
    prompt, guess, points: result.points, answer: result.answer, corrected: result.corrected,
    rejected: rejected.slice(), skipped,
  });
  recordTopic(prompt.topic, result.points);
  if (mode === "daily") {
    save("progress", { date: dateKey(), results: results.map(packResult) });
  }
  // A short beat that confirms the answer is in before the reveal
  if (!skipped) {
    const state = result.answer ? "locked" : "expired";
    $("answer-form").classList.add(state);
    $("btn-lock").classList.add(state);
  }
  $("lock-label").textContent = result.answer ? "Locked in" : skipped ? "Skipped" : "Time’s up";
  $("answer-input").readOnly = true;
  beep(result.answer ? 660 : 220, 0, 0.06, 0.04);
  later(() => showReveal(results[results.length - 1]), 420);
}

// Keep a running average for each Big Idea
function recordTopic(topicKey, points) {
  const averages = load("topics", {});
  const record = averages[topicKey] || { sum: 0, n: 0 };
  averages[topicKey] = { sum: record.sum + points, n: record.n + 1 };
  save("topics", averages);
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
  } else {
    $("reveal-note").textContent = (r.skipped ? "You skipped this one." : "Time ran out.")
      + (tries > 0 ? ` Not on the list: ${r.rejected.join(", ")}.` : "");
  }

  $("reveal-points").textContent = "+0";
  $("reveal-points").className = "big-points " + tier.css;
  $("reveal-tier").textContent = r.answer ? tier.name : "No points";
  $("reveal-tier").className = "tier-name " + tier.css;
  fillRegister($("reveal-register"), 0, tier.css, false);
  $("reveal-register").classList.remove("sheen");

  renderCrowd(r, tier);

  renderAnswerBars(r);
  const rarest = r.prompt.answers.reduce((a, b) => (b.pct < a.pct ? b : a));
  $("rarest-known").textContent = r.answer === rarest
    ? "That’s the rarest answer on our list."
    : `Rarest answer on our list: ${rarest.name}.`;

  $("study-note").textContent = r.prompt.note;
  $("all-answers").open = false;
  $("all-answers-label").textContent = `See all ${r.prompt.answers.length} answers`;
  renderAnswerGroups($("answer-groups"), r.prompt, r.answer);
  $("announce").textContent = r.answer
    ? `${r.answer.name}. ${r.points} points, ${tier.name}.`
    : "No points.";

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
    caption.innerHTML = `We estimate only <strong>1 in ${oneIn.toLocaleString()}</strong> players would say ${escapeHtml(r.answer.name)}.`;
  } else if (same === 1) {
    caption.innerHTML = `We estimate <strong>1 in 100</strong> players would say ${escapeHtml(r.answer.name)}.`;
  } else {
    caption.innerHTML = `We estimate <strong>${same} in 100</strong> players would say ${escapeHtml(r.answer.name)}.`;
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

// Every answer on a prompt's list, grouped by rarity with the rarest first
function renderAnswerGroups(box, prompt, yours) {
  box.innerHTML = "";
  const groups = new Map();
  for (const answer of [...prompt.answers].sort((a, b) => a.pct - b.pct)) {
    const tier = rarityTier(pointsFor(answer.pct));
    if (!groups.has(tier.name)) groups.set(tier.name, { tier, answers: [] });
    groups.get(tier.name).answers.push(answer);
  }
  for (const { tier, answers } of groups.values()) {
    const group = document.createElement("div");
    group.className = "answer-group";
    group.innerHTML = '<p class="group-name"><span class="swatch"></span><span></span></p><p class="group-answers"></p>';
    group.querySelector(".swatch").classList.add(tier.css);
    group.querySelector(".group-name").lastChild.textContent = tier.name;
    const names = group.querySelector(".group-answers");
    answers.forEach((answer, i) => {
      const name = document.createElement(answer === yours ? "strong" : "span");
      name.textContent = answer === yours ? `${answer.name} (you)` : answer.name;
      names.append(i > 0 ? ", " : "", name);
    });
    box.appendChild(group);
  }
}

// ---------- Results ----------
function totalScore() {
  return results.reduce((sum, r) => sum + r.points, 0);
}

function finishRound() {
  if (mode === "daily") {
    const total = totalScore();
    save("daily", { date: dateKey(), total, results: results.map(packResult) });
    save("progress", null);
    save("history", scoreHistory());
    updateStats(total);
  }
  showResults();
}

// Daily scores, oldest first, including today's once it's been played.
function scoreHistory() {
  const history = load("history", []);
  const today = load("daily", null);
  if (today !== null && !history.some((day) => day.date === today.date)) {
    history.push({ date: today.date, total: today.total });
  }
  return history.slice(-60);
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
  const topic = TOPICS.find((t) => t.key === practiceTopic);
  $("results-heading").textContent = mode === "daily" ? "Today’s round"
    : mode === "challenge" ? "Your friend’s challenge"
    : topic ? `${topic.name} practice`
    : "Mixed practice";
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
    row.innerHTML = '<details><summary><span class="row-q"></span><span class="row-a"></span><span class="row-p"></span></summary>'
      + '<p class="study-note"></p><div class="answer-groups"></div></details>';
    row.querySelector(".study-note").textContent = r.prompt.note;
    renderAnswerGroups(row.querySelector(".answer-groups"), r.prompt, r.answer);
    row.querySelector(".row-q").textContent = r.prompt.text;
    row.querySelector(".row-a").textContent = r.answer ? r.answer.name : (r.skipped ? "Skipped" : "No answer");
    row.querySelector(".row-p").textContent = "+" + r.points;
    row.querySelector(".row-p").classList.add(tier.css);
    rows.appendChild(row);
  });

  const best = results.filter((r) => r.answer).sort((a, b) => a.answer.pct - b.answer.pct)[0];
  $("best-pick").textContent = best
    ? `Your rarest pick: ${best.answer.name}. We estimate ${formatPct(best.answer.pct)} of players would say it.`
    : "No answers on the list this time. Try thinking of a niche one you’re sure about.";

  $("btn-share").hidden = false;
  $("btn-share").classList.remove("copied");
  $("share-label").textContent = shareLabel();
  $("share-status").textContent = "";
  $("btn-again").textContent = mode === "practice" ? "Play another" : "Mixed practice";
  $("next-daily").textContent = mode === "daily" ? nextDailyText() : "";
  stopTimer();
  showScreen("results");
  window.scrollTo(0, 0);

  $("rank").textContent = challengeOutcome(total) + roundSummary(total);
  rollNumber($("final-score"), total);
}

function challengeOutcome(total) {
  if (mode !== "challenge" || challenge.beat === null) return "";
  const gap = total - challenge.beat;
  if (gap === 0) return `You tied your friend at ${total}. `;
  return gap > 0 ? `You beat your friend by ${gap}. ` : `${-gap} short of your friend’s ${challenge.beat}. `;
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

function shareLabel() {
  return mode === "daily" ? "Copy results" : "Copy challenge link";
}

// Daily results are just a score, because everyone already has the same prompts.
// Other rounds carry a link that gives a friend the same five.
function shareText() {
  const squares = results.map((r) => rarityTier(r.points).emoji).join("");
  const total = totalScore();
  const home = location.origin + location.pathname;
  if (mode === "daily") {
    return `rarebit ${dateKey()}\n${squares} ${total}/${round.length * 100}\n${home}`;
  }
  const link = `${home}?play=${round.map((p) => p.id).join(".")}&beat=${total}`;
  return `I scored ${total}/${round.length * 100} on rarebit. Same five prompts, can you beat it?\n${squares}\n${link}`;
}

function copyResults() {
  const text = shareText();
  navigator.clipboard.writeText(text)
    .then(() => {
      replay($("btn-share"), "copied");
      $("share-label").textContent = "Copied";
      $("share-status").textContent = mode === "daily"
        ? "Paste it anywhere to share your round."
        : "Send it to a friend. They’ll get the same five prompts.";
      later(() => {
        $("btn-share").classList.remove("copied");
        $("share-label").textContent = shareLabel();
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
    : "Play a daily round to start your stats. Practice only counts toward your Big Idea averages.";
  renderHistory();
  $("dialog-stats").showModal();
  $("stat-grid").querySelectorAll("dd").forEach((dd) => countUp(dd, Number(dd.dataset.value), ""));
}

// Bar chart of the last 14 days. Days you didn't play stay empty.
const HISTORY_DAYS = 14;

function shortDate(key) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function renderHistory() {
  const history = scoreHistory();
  const max = ROUND_LENGTH * 100;
  const days = [];
  for (let offset = 1 - HISTORY_DAYS; offset <= 0; offset++) {
    const date = dateKey(offset);
    const played = history.find((day) => day.date === date);
    days.push({ date, total: played ? played.total : null });
  }
  const playedDays = days.filter((day) => day.total !== null);
  $("history").hidden = playedDays.length === 0;
  if (playedDays.length === 0) return;

  const latest = playedDays[playedDays.length - 1];
  const describe = (day) => `${shortDate(day.date)}: ${day.total === null ? "not played" : `${day.total} points`}`;
  const readout = $("history-readout");
  const plot = $("history-bars");
  readout.textContent = describe(latest);
  plot.innerHTML = "";
  for (const day of days) {
    const column = document.createElement("div");
    column.className = "history-day" + (day.total === null ? " empty" : "");
    const bar = document.createElement("span");
    bar.style.height = day.total === null ? "0" : `${Math.max(1, (day.total / max) * 100)}%`;
    column.appendChild(bar);
    column.addEventListener("pointerenter", () => { readout.textContent = describe(day); });
    column.addEventListener("pointerdown", () => { readout.textContent = describe(day); });
    plot.appendChild(column);
  }
  plot.onpointerleave = () => { readout.textContent = describe(latest); };
  $("history-first").textContent = shortDate(days[0].date);

  const table = $("history-table");
  table.innerHTML = "<caption>Daily scores, last 14 days</caption><tr><th>Day</th><th>Score</th></tr>";
  for (const day of playedDays) {
    const tr = table.insertRow();
    tr.insertCell().textContent = shortDate(day.date);
    tr.insertCell().textContent = day.total;
  }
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

$("btn-challenge").addEventListener("click", startChallenge);
$("btn-daily").addEventListener("click", startDaily);
$("btn-practice").addEventListener("click", () => startPractice(null));
$("btn-again").addEventListener("click", () => startPractice(mode === "practice" ? practiceTopic : null));
$("btn-home").addEventListener("click", () => { if (mode === "challenge") challenge = null; showTitle(); window.scrollTo(0, 0); });
$("btn-skip").addEventListener("click", skipPrompt);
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
challenge = readChallenge();
showTitle();

// First visit: show how to play
if (!load("seen-help", false)) {
  save("seen-help", true);
  $("dialog-help").showModal();
}
