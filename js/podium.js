// Winners' podium for admin.html and lobby.html.
// The admin page works out the ranking and shares it in mission/board.
import { db, auth, ADMIN_UID } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { ref, onValue, set } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";

let mission = {}, players = {}, offset = 0, shown = "", closedRound = 0, stops = [];
let isAdmin = false, myTeam = "", published = "";

const style = document.createElement("style");
style.textContent = `
#podium{position:fixed;inset:0;z-index:9999;overflow:auto;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:24px;padding:24px;color:#fff;font-family:"Exo 2",sans-serif;text-align:center;background:linear-gradient(#02060f66,#02060f99),url("assets/images/results-background.png") center/cover,#050b18}
#podium[hidden],#openPodium[hidden]{display:none}
#podium header{padding:12px 48px;border:2px solid #6fc3ff;border-radius:16px;background:#07162cdd;box-shadow:0 0 30px #6fc3ff88}
#podium h2{margin:0;font-size:clamp(1.8rem,5vw,3.6rem)}
#podium .stands{display:flex;align-items:flex-end;justify-content:center;width:min(100%,1000px)}
#podium .place{flex:1;min-width:0;--c:#6fc3ff;animation:rise .8s ease both}
#podium .p1{--c:#ffc53d;animation-delay:1.2s}#podium .p2{animation-delay:.6s}#podium .p3{--c:#ff8a50}
#podium .crew{display:flex;justify-content:center;filter:drop-shadow(0 0 14px var(--c))}
#podium .crew svg{width:36%;max-width:150px;min-width:0}
#podium .name{margin:6px;padding:8px;border:2px solid var(--c);border-radius:10px;background:#050b18ee;font-size:clamp(.8rem,2vw,1.3rem);overflow-wrap:anywhere}
#podium .block{display:grid;place-items:center;height:110px;font-size:4rem;font-weight:800;color:var(--c);border-top:5px solid var(--c);background:linear-gradient(#1b2740,#070b14);box-shadow:0 -8px 30px -8px var(--c)}
#podium .p1 .block{height:180px}#podium .p2 .block{height:140px}
#podium i{position:fixed;top:-12px;width:8px;height:14px;background:#ffc53d;animation:fall linear infinite;pointer-events:none}
#podium button,#openPodium{padding:10px 18px;font:inherit;color:#fff;background:#0d4a62;border:1px solid #6fc3ff;border-radius:8px;cursor:pointer}
#openPodium{position:fixed;right:16px;bottom:16px;z-index:9998}
@keyframes rise{from{opacity:0;transform:translateY(120px)}}
@keyframes fall{to{transform:translateY(105vh) rotate(720deg)}}
@media(prefers-reduced-motion:reduce){#podium *{animation:none!important}#podium i{display:none}}
/* Your background already has the title and podium */
#podium header,#podium .block{display:none}
#podium{justify-content:flex-end}
#podium .stands{position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);width:max(100vw,177.8vh);aspect-ratio:16/9;display:block;pointer-events:none}
#podium .place{position:absolute;width:17%;translate:-50%}
#podium .p1{left:50%;bottom:42%}#podium .p2{left:30%;bottom:36%}#podium .p3{left:70%;bottom:33%}
#podium button,#podium h3{position:relative;margin:0}`;
document.head.append(style);

function add(parent, tag, cls = "", text = "") {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  parent.append(e);
  return e;
}

const screen = add(document.body, "div");
screen.id = "podium";
screen.hidden = true;
const opener = add(document.body, "button", "", "🏆 Ergebnisse");
opener.id = "openPodium";
opener.hidden = true;
opener.onclick = () => { closedRound = 0; render(); };

const ACC = {
  crown: '<path d="M63 31L58-6l23 18 19-28 19 28 23-18-5 37Z" fill="#ffd740" stroke="#b48121" stroke-width="2"/>',
  bow: '<path d="M137 35l-28-18v36ZM137 35l28-18v36Z" fill="#ff5c9d"/><circle cx="137" cy="35" r="8" fill="#d81b60"/>',
  headphones: '<path d="M28 90C28-12 172-12 172 90" fill="none" stroke="#a9bacc" stroke-width="10"/><g fill="#e55459"><rect x="17" y="72" width="25" height="43" rx="10"/><rect x="158" y="72" width="25" height="43" rx="10"/></g>',
  antenna: '<path d="M100 22V-6" stroke="#b8c2cc" stroke-width="6"/><circle cx="100" cy="-9" r="9" fill="#ff5b50"/>',
  star: '<path d="M145 8l8 18 20 2-15 13 4 20-17-10-17 10 4-20-15-13 20-2Z" fill="#ffe14a"/>',
  horns: '<path d="M55 42Q30 15 45-10Q52 18 80 26ZM145 42q25-27 10-52-7 28-35 36Z" fill="#e53935"/>',
  halo: '<ellipse cx="100" cy="4" rx="42" ry="11" fill="none" stroke="#ffe27a" stroke-width="7"/>',
  cat: '<path d="M42 55L45-5l43 30ZM158 55l-3-60-43 30Z" fill="#a2afbf"/><path d="M52 35V13l20 14ZM148 35V13l-20 14Z" fill="#ff97bf"/>',
  cowboy: '<path d="M68 33L72-10q28 14 56 0l4 43Z" fill="#ad7950"/><ellipse cx="100" cy="34" rx="78" ry="11" fill="#815032"/>',
  flowers: [[45,50],[62,32],[87,23],[113,23],[138,32],[155,50]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="12" fill="${i % 2 ? "#ff7eb6" : "#c792ff"}"/><circle cx="${x}" cy="${y}" r="4" fill="#ffe14a"/>`).join(""),
  glasses: '<g fill="#050505" stroke="#ffd740" stroke-width="4"><rect x="48" y="77" width="47" height="24" rx="9"/><rect x="105" y="77" width="47" height="24" rx="9"/><path d="M95 85h10"/></g>'
};

const astronaut = (color, accessory) => `<svg viewBox="0 -16 60 106" aria-hidden="true"><g fill="${/^#[0-9a-f]{6}$/i.test(color) ? color : "#f4f6fa"}" stroke="#26384c" stroke-width="2"><rect x="17" y="40" width="26" height="30" rx="9"/><rect x="18" y="66" width="10" height="20" rx="4"/><rect x="32" y="66" width="10" height="20" rx="4"/><rect x="6" y="42" width="10" height="24" rx="5"/><rect x="44" y="42" width="10" height="24" rx="5"/><circle cx="30" cy="24" r="21"/></g><ellipse cx="30" cy="25" rx="15" ry="12" fill="#07101d"/><path d="M20 21q4-7 13-6" stroke="#8fe6ff" stroke-width="3" fill="none"/><g transform="translate(-0.9 -3.8) scale(0.309)">${ACC[accessory] || ""}</g></svg>`;

// Minutes:seconds.hundredths
const clock = ms => `${String(Math.floor(ms / 60000)).padStart(2, "0")}:${((ms % 60000) / 1000).toFixed(2).padStart(5, "0")}`;

// A team is finished when every task is completed; its time is the last completion
function ranking() {
  return Object.entries(mission.teams || {}).flatMap(([id, team]) => {
    const tasks = Object.values(team.tasks || {});
    if (!tasks.length || !tasks.every(t => t.status === "completed")) return [];
    return [{ id, name: team.name || "Team", time: Math.max(0, Math.max(0, ...tasks.map(t => t.completedAt || 0)) - mission.startedAt),
      colors: Object.keys(team.members || {}).map(uid => players[uid]?.suitColor || "#f4f6fa"),
      gear: Object.keys(team.members || {}).map(uid => players[uid]?.accessory || "none") }];
  }).sort((a, b) => (a.time || Infinity) - (b.time || Infinity));
}

function render() {
  const start = mission.startedAt;
  const board = mission.board?.round === start ? mission.board : null;
  let ranked, ready;
  if (isAdmin) {
    ranked = start ? ranking() : [];
    const total = Object.keys(mission.teams || {}).length;
    const over = !!start && (mission.status === "finished" || Date.now() + offset >= start + (mission.durationMs || 180000));
    ready = !!start && (over || (total > 0 && ranked.length === total));
    // Share the results with the players
    const next = ready ? JSON.stringify({ round: start, top: ranked }) : "";
    if (next && next !== published) {
      published = next;
      set(ref(db, "mission/board"), JSON.parse(next)).catch(error => { published = ""; console.warn(error); });
    }
  } else {
    ranked = Object.values(board?.top || []);
    ready = !!start && !!board;
  }
  const visible = ready && closedRound !== start;
  opener.hidden = !ready || visible;
  screen.hidden = !visible;

  const key = visible ? JSON.stringify(ranked) + start + myTeam : "";
  if (key === shown) return;
  shown = key;
  screen.replaceChildren();
  if (!visible) return;

  const header = add(screen, "header");
  add(header, "h2", "", "MISSION ERGEBNISSE");
  add(header, "div", "", ranked.length ? "Glückwunsch an die besten Teams!" : "Kein Team hat es rechtzeitig geschafft.");
  const stands = add(screen, "div", "stands");
  for (const place of [2, 1, 3]) {
    const entry = ranked[place - 1];
    if (!entry) continue;
    const column = add(stands, "div", "place p" + place);
    const crew = add(column, "div", "crew");
    crew.innerHTML = Object.values(entry.colors || {}).map((color, i) => astronaut(color, entry.gear?.[i])).join("");
    const card = add(column, "div", "name", entry.name);
    add(card, "div", "", entry.time ? clock(entry.time) : "Fertig");
    add(column, "div", "block", String(place));
  }
  const mine = ranked.findIndex(entry => entry.id === myTeam);
  if (!isAdmin && myTeam) add(screen, "h3", "", mine < 0 ? "Euer Team: nicht rechtzeitig fertig" : `Euer Team: Platz ${mine + 1} · ${clock(ranked[mine].time)}`);
  if (!ranked.length) add(screen, "h3", "", "Kein Team hat alle Aufgaben rechtzeitig geschafft.");
  const close = add(screen, "button", "", "Schließen");
  close.onclick = () => { closedRound = start; render(); };
  if (ranked.length) for (let n = 0; n < 50; n++) {
    const bit = add(screen, "i");
    bit.style.cssText = `left:${Math.random() * 100}%;animation-duration:${3 + Math.random() * 4}s;animation-delay:${Math.random() * 4}s`;
  }
}

const watch = (path, use) => stops.push(onValue(ref(db, path), s => { use(s.val()); render(); }, console.warn));

onAuthStateChanged(auth, user => {
  stops.forEach(stop => stop());
  stops = [];
  mission = {};
  players = {};
  myTeam = published = "";
  isAdmin = user?.uid === ADMIN_UID;
  if (isAdmin) {
    watch("mission", v => mission = v || {});
    watch("players", v => players = v || {});
    watch(".info/serverTimeOffset", v => offset = v || 0);
  } else if (user) {
    watch("mission/startedAt", v => mission.startedAt = v);
    watch("mission/board", v => mission.board = v);
    watch("mission/assignments/" + user.uid, v => myTeam = v || "");
  }
  render();
});
setInterval(render, 500);