import { connectMission } from "./mission_link.js";

const $ = (id) => document.getElementById(id);
const GOAL = 3, SECONDS = 30;
const STAGES = [
  { name: "Stufe 1: Startschub", width: 40, period: 3200 },
  { name: "Stufe 2: Kurskorrektur", width: 34, period: 2900 },
  { name: "Stufe 3: Landeschub", width: 28, period: 2600 }
];
let playing = false, score = 0, end = 0, began = 0, frame, pausedUntil = 0;

const stage = () => STAGES[Math.min(score, 2)];

// Needle swings evenly from 0 to 100 and back
function position(now) {
  const p = ((now - began) % stage().period) / stage().period;
  return (p < 0.5 ? p * 2 : 2 - p * 2) * 100;
}

function setup() {
  $("score").textContent = `${score} / ${GOAL}`;
  $("stage").textContent = stage().name;
  $("zone").style.width = stage().width + "%";
  $("zone").style.left = 50 - stage().width / 2 + "%";
}

function stopRound() {
  playing = false;
  cancelAnimationFrame(frame);
  $("lock").disabled = true;
}

function tick() {
  if (!playing) return;
  const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
  $("time").textContent = left + " s";
  $("needle").style.left = position(performance.now()) + "%";
  if (!left) {
    stopRound();
    $("note").textContent = "Zeit abgelaufen!";
    $("retry").hidden = false;
    return;
  }
  frame = requestAnimationFrame(tick);
}

function startRound() {
  stopRound();
  playing = true;
  score = pausedUntil = 0;
  end = Date.now() + SECONDS * 1000;
  began = performance.now();
  $("play").hidden = false;
  $("retry").hidden = true;
  $("lock").disabled = false;
  $("note").textContent = "";
  setup();
  tick();
}

const mission = connectMission({
  task: "engine", // must match the task key in your lobby
  successTitle: "ENGINE STABLE",
  successMessage: "",
  onStart: startRound,
  onStop: stopRound
});

function lock() {
  const now = performance.now();
  if (!playing || !mission.isActive() || now < pausedUntil) return;
  pausedUntil = now + 350; // stops button mashing
  const off = position(now) - 50;
  if (Math.abs(off) > stage().width / 2) {
    $("note").textContent = off < 0 ? "Zu wenig Schub!" : "Zu viel Schub!";
    return;
  }
  score++;
  $("note").textContent = "Treffer!";
  setup();
  if (score >= GOAL) mission.win();
}

$("lock").addEventListener("pointerdown", lock);
$("retry").addEventListener("click", () => mission.isActive() && startRound());
for (const type of ["keydown", "keyup"]) {
  document.addEventListener(type, (e) => {
    const onLock = e.key === "Enter" && e.target === $("lock");
    if (!playing || (e.code !== "Space" && !onLock)) return;
    e.preventDefault();
    if (type === "keydown" && !e.repeat) lock();
  });
}
