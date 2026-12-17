/*
  rarebit: game.js

  Acknowledgment: the screen, timer, streak and results code in this file
  was generated with AI (Claude) as a starter. The two sections marked
  "TODO (mine)" are where I write my own code: the prompts list and
  the scoreAnswer() procedure.
*/

// ---------- Settings ----------
const ROUND_LENGTH = 5;          // prompts per round
const SECONDS_PER_PROMPT = 20;   // time limit for each prompt


// ---------- TODO (mine): the prompts list ----------
// Each prompt has its question text and a list of answers.
// pct = what percent of people gave that answer (poll your class!).
// These numbers are placeholders.
const prompts = [
  {
    text: "Name a programming language",
    answers: [
      { name: "python",     aliases: ["py"],  pct: 34 },
      { name: "javascript", aliases: ["js"],  pct: 22 },
      { name: "java",       aliases: [],      pct: 15 },
      { name: "c++",        aliases: ["cpp"], pct: 8 },
      { name: "scratch",    aliases: [],      pct: 6 },
      { name: "rust",       aliases: [],      pct: 3 },
      { name: "haskell",    aliases: [],      pct: 1 },
    ],
  },
  // add more prompts here
];


// ---------- TODO (mine): scoreAnswer ----------
// My Create task procedure. Plan:
//   1. clean up the guess (lowercase it, trim the spaces)
//   2. loop through prompt.answers
//   3. if the guess matches an answer's name or one of its aliases,
//      give more points the lower its pct is
//   4. if nothing matched, the guess is worth 0
//   5. return the points (0 to 100)
function scoreAnswer(guess, prompt) {
  return 0;
}


// ====================================================================
// Everything below runs the screens. You shouldn't need to change it
// to get started.
// ====================================================================

let roundPrompts = [];   // the prompts picked for this round
let current = 0;         // which prompt we're on
let results = [];        // { prompt, guess, points } for each prompt answered
let timerId = null;
let deadline = 0;

function $(id) {
  return document.getElementById(id);
}

function showScreen(name) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.remove("active"));
  $("screen-" + name).classList.add("active");
}

// ---------- Dates (so everyone gets the same prompts each day) ----------
function dateKey(offsetDays = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

function dayNumber() {
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((today - Date.UTC(2026, 0, 1)) / 86400000);
}

function pickTodaysPrompts() {
  const count = Math.min(ROUND_LENGTH, prompts.length);
  const start = Math.abs(dayNumber() * count) % prompts.length;
  const picked = [];
  for (let i = 0; i < count; i++) {
    picked.push(prompts[(start + i) % prompts.length]);
  }
  return picked;
}

// ---------- Round flow ----------
function startRound() {
  roundPrompts = pickTodaysPrompts();
  current = 0;
  results = [];
  showPrompt();
}

function showPrompt() {
  const prompt = roundPrompts[current];
  $("progress-text").textContent = `Prompt ${current + 1} / ${roundPrompts.length}`;
  $("prompt-text").textContent = prompt.text;
  $("answer-input").value = "";
  $("form-hint").textContent = "Press Enter to lock in.";
  showScreen("prompt");
  $("answer-input").focus();
  startTimer();
}

function lockIn() {
  if (!$("screen-prompt").classList.contains("active")) return;
  stopTimer();
  const prompt = roundPrompts[current];
  const guess = $("answer-input").value;
  const points = scoreAnswer(guess, prompt);
  results.push({ prompt, guess, points });
  showReveal(guess, points, prompt);
}

function nextPrompt() {
  current++;
  if (current < roundPrompts.length) {
    showPrompt();
  } else {
    showResults();
  }
}

// ---------- Timer ----------
function startTimer() {
  stopTimer();
  deadline = Date.now() + SECONDS_PER_PROMPT * 1000;
  tick();
  timerId = setInterval(tick, 100);
}

function stopTimer() {
  clearInterval(timerId);
  timerId = null;
}

function tick() {
  const msLeft = Math.max(0, deadline - Date.now());
  $("timer-bar").style.width = (msLeft / (SECONDS_PER_PROMPT * 1000)) * 100 + "%";
  $("timer-bar").classList.toggle("low", msLeft <= 5000);
  $("timer-text").textContent = Math.ceil(msLeft / 1000);
  if (msLeft === 0) {
    lockIn(); // time's up: lock in whatever is typed (even nothing)
  }
}

// ---------- Reveal ----------
function rarityTier(points) {
  if (points <= 0)  return { label: "Not on the list", css: "tier-none",      emoji: "⬛" };
  if (points <= 30) return { label: "Common",          css: "tier-common",    emoji: "⬜" };
  if (points <= 70) return { label: "Uncommon",        css: "tier-uncommon",  emoji: "🟩" };
  if (points <= 90) return { label: "Rare",            css: "tier-rare",      emoji: "🟪" };
  return                   { label: "Legendary",       css: "tier-legendary", emoji: "🟨" };
}

function showReveal(guess, points, prompt) {
  const tier = rarityTier(points);
  $("reveal-answer").textContent = guess.trim() === "" ? "(nothing)" : guess.trim();
  $("reveal-points").textContent = "+" + points;
  $("reveal-points").className = "reveal-points mono " + tier.css;
  $("reveal-tier").textContent = tier.label;
  $("reveal-tier").className = "tier " + tier.css;
  renderTopAnswers(prompt);
  $("btn-next").textContent = current + 1 < roundPrompts.length ? "Next" : "See results";
  showScreen("reveal");
  $("btn-next").focus();
}

function renderTopAnswers(prompt) {
  const list = $("top-answers");
  list.innerHTML = "";
  const top = [...prompt.answers].sort((a, b) => b.pct - a.pct).slice(0, 5);
  const maxPct = top.length > 0 ? top[0].pct : 1;
  for (const answer of top) {
    const li = document.createElement("li");
    li.innerHTML = '<span></span><span></span><div class="bar"><span></span></div>';
    li.children[0].textContent = answer.name;
    li.children[1].textContent = answer.pct + "%";
    li.querySelector(".bar span").style.width = (answer.pct / maxPct) * 100 + "%";
    list.appendChild(li);
  }
}

// ---------- Results ----------
function totalScore() {
  return results.reduce((sum, r) => sum + r.points, 0);
}

function showResults() {
  $("final-score").textContent = totalScore();
  const rows = $("result-rows");
  rows.innerHTML = "";
  for (const r of results) {
    const li = document.createElement("li");
    li.innerHTML = '<span class="q"></span><span class="a"></span>';
    li.children[0].textContent = r.prompt.text;
    li.children[1].textContent = (r.guess.trim() || "(nothing)") + "  +" + r.points;
    rows.appendChild(li);
  }
  $("share-status").textContent = "";
  updateStreak();
  showScreen("results");
}

function shareText() {
  const squares = results.map((r) => rarityTier(r.points).emoji).join("");
  return `rarebit ${dateKey()}\n${squares}  ${totalScore()} pts\n${location.href}`;
}

function copyResults() {
  const text = shareText();
  navigator.clipboard.writeText(text)
    .then(() => { $("share-status").textContent = "Copied! Paste it anywhere."; })
    .catch(() => { $("share-status").textContent = text; });
}

// ---------- Streak (saved in this browser only) ----------
function readStorage(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}

function writeStorage(key, value) {
  try { localStorage.setItem(key, value); } catch { /* storage blocked: skip */ }
}

function updateStreak() {
  const last = readStorage("rarebit-last-played");
  let streak = Number(readStorage("rarebit-streak")) || 0;
  if (last === dateKey()) {
    return; // already counted today
  } else if (last === dateKey(-1)) {
    streak++;
  } else {
    streak = 1;
  }
  writeStorage("rarebit-last-played", dateKey());
  writeStorage("rarebit-streak", String(streak));
}

function showStreak() {
  const last = readStorage("rarebit-last-played");
  const streak = Number(readStorage("rarebit-streak")) || 0;
  const alive = last === dateKey() || last === dateKey(-1);
  $("streak-text").textContent = alive && streak > 0 ? `🔥 ${streak}-day streak` : "";
}

// ---------- Start-up ----------
function setUpTitleScreen() {
  const count = Math.min(ROUND_LENGTH, prompts.length);
  $("rule-count").textContent = `${count} prompt${count === 1 ? "" : "s"}`;
  $("rule-seconds").textContent = `${SECONDS_PER_PROMPT} seconds`;
  if (count === 0) {
    $("btn-start").disabled = true;
    $("btn-start").textContent = "Add some prompts first";
  }
  showStreak();
}

$("btn-start").addEventListener("click", startRound);
$("btn-next").addEventListener("click", nextPrompt);
$("btn-share").addEventListener("click", copyResults);
$("btn-again").addEventListener("click", () => {
  showStreak();
  showScreen("title");
});

$("answer-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if ($("answer-input").value.trim() === "") {
    $("form-hint").textContent = "Type something first, or let the timer run out.";
    return;
  }
  lockIn();
});

setUpTitleScreen();
