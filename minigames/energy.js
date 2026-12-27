import { connectMission } from "./mission_link.js";

const $ = (id) => document.getElementById(id);
const stations = [...document.querySelectorAll("#stations button")];
const GOAL = 8, SECONDS = 30, JUMP_MS = 1100;
let score = 0, end = 0, active = -1, clock, jumper;

// Move the signal to a different station
function jump() {
  clearTimeout(jumper);
  active = active < 0 ? Math.floor(Math.random() * 3)
    : (active + 1 + Math.floor(Math.random() * 2)) % 3;
  stations.forEach((b, i) => {
    b.className = i === active ? "on" : "";
    b.setAttribute("aria-label", "Station " + "ABC"[i] + (i === active ? ", Signal" : ""));
  });
  jumper = setTimeout(jump, JUMP_MS);
}

function show() {
  $("score").textContent = `${score} / ${GOAL}`;
  $("bar").value = score;
}

function stopRound() {
  clearInterval(clock);
  clearTimeout(jumper);
  active = -1;
  stations.forEach((b) => (b.className = ""));
}

// One 30-second attempt; the shared mission timer keeps running
function startRound() {
  stopRound();
  score = 0;
  end = Date.now() + SECONDS * 1000;
  show();
  $("play").hidden = false;
  $("retry").hidden = true;
  $("note").textContent = "";
  $("time").textContent = SECONDS + " s";
  clock = setInterval(() => {
    const left = Math.max(0, Math.ceil((end - Date.now()) / 1000));
    $("time").textContent = left + " s";
    if (left) return;
    stopRound();
    $("note").textContent = "Zeit abgelaufen!";
    $("retry").hidden = false;
  }, 200);
  jump();
}

const mission = connectMission({
  task: "energy", // must match the task key in your lobby
  successTitle: "POWER RESTORED!",
  successMessage: "",
  onStart: startRound,
  onStop: stopRound
});

$("retry").addEventListener("click", () => mission.isActive() && startRound());

stations.forEach((button, i) => button.addEventListener("click", () => {
  if (!mission.isActive() || active < 0) return;
  if (i !== active) return button.classList.add("wrong");
  score++;
  show();
  if (score >= GOAL) mission.win();
  else jump();
}));
