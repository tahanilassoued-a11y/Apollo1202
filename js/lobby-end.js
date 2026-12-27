// Player end screen with team ranking (lobby.html only)
import { db, auth } from "./firebase.js";
import { ref, onValue, set } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";

let teamId, team, startedAt, status, duration = 180000, offset = 0, results = {}, stopTeam, shown = "", closedRound = 0, suit = "#f4f6fa";

const style = document.createElement("style");
style.textContent = `
#endScreen{--c:#7dff9a;position:fixed;inset:0;z-index:99999;overflow:auto;display:flex;flex-direction:column;align-items:center;gap:20px;padding:3vh 16px;text-align:center;color:#fff;font-family:"Exo 2",sans-serif;background:linear-gradient(#02060f33,#02060f88),url("assets/images/victory-background.png") center/cover,#050b18}
#endScreen.lost{--c:#ff5f57;justify-content:flex-end;overflow-x:hidden;padding-bottom:8vh;background:url("assets/images/lost-background.jpg") center/cover,#02030a}
@media(orientation:portrait){#endScreen.lost{background-image:url("assets/images/lost-background-phone.jpg")}}
#endScreen .drift{width:min(40vw,190px);margin-bottom:auto;margin-top:6vh;flex:none;animation:fly 11s linear infinite}
#endScreen .tear{opacity:0;animation:tear 2s ease-in infinite}
@keyframes fly{from{transform:translateX(55vw) rotate(20deg)}to{transform:translateX(-55vw) rotate(-25deg)}}
@keyframes tear{15%{opacity:1}100%{opacity:0;transform:translateY(75px)}}
#endScreen .drift svg{width:100%}
#endScreen .taunt{max-width:640px;font-size:clamp(1.3rem,4vw,2.1rem);line-height:1.4}
#endScreen.lost h2{font-size:clamp(1.8rem,6vw,3.5rem)}
#endScreen.lost button{align-self:center}
#endScreen .banner,#endScreen .card{box-sizing:border-box;border:2px solid #35e0ff;background:#06182be6;box-shadow:0 0 24px #35e0ff77,inset 0 0 24px #35e0ff33;clip-path:polygon(22px 0,calc(100% - 22px) 0,100% 22px,100% calc(100% - 22px),calc(100% - 22px) 100%,22px 100%,0 calc(100% - 22px),0 22px)}
#endScreen .banner{width:min(100%,760px);padding:14px 20px;animation:pop .7s ease both}
#endScreen small{display:block;font-size:clamp(1rem,2.5vw,1.7rem);font-weight:700;font-style:italic;color:#bff4ff}
#endScreen h2{margin:0;font-size:clamp(2.2rem,8vw,6rem);font-style:italic;font-weight:800;color:var(--c);text-shadow:0 0 24px var(--c)}
#endScreen .card{width:min(100%,380px);margin:auto 6vw auto auto;padding:22px;animation:pop .7s .4s ease both}
#endScreen .team{font-size:1.4rem}
#endScreen .rank{margin:10px 0;padding-bottom:12px;font-size:2.2rem;font-weight:800;color:#ffd75e;border-bottom:1px solid #35e0ff88}
#endScreen .bar{height:16px;margin-top:8px;border-radius:9px;background:#ffffff22;overflow:hidden}
#endScreen .bar div{height:100%;background:var(--c);box-shadow:0 0 14px var(--c)}
#endScreen .cheer{width:min(100%,700px);padding:14px;letter-spacing:.3em;background:linear-gradient(90deg,transparent,#06182bdd,transparent)}
#endScreen button{align-self:flex-end;padding:14px 26px;font:700 1rem "Exo 2",sans-serif;color:#fff;background:#06283ce6;border:2px solid #35e0ff;border-radius:10px;box-shadow:0 0 18px #35e0ff88;cursor:pointer}
#endScreen i{position:fixed;top:-14px;width:8px;height:15px;background:#ffd75e;animation:fall linear infinite;pointer-events:none}
#endScreen .hero{position:fixed;left:3vw;bottom:0;height:62vh;aspect-ratio:3/4;pointer-events:none;filter:drop-shadow(0 0 16px #35e0ff88);animation:pop .8s .2s ease both}
#endScreen .hero svg{width:100%;height:100%}
@media(max-width:700px){#endScreen .hero{position:static;height:28vh;flex:none}#endScreen .card{margin:auto}#endScreen button{align-self:stretch}}
@keyframes pop{from{opacity:0;transform:scale(.7)}}
@keyframes fall{to{transform:translateY(105vh) rotate(720deg)}}
@media(prefers-reduced-motion:reduce){#endScreen *{animation:none!important}#endScreen i{display:none}}`;
document.head.append(style);

const clock = ms => {
  const s = Math.round(ms / 1000);
  return String(Math.floor(s / 60)).padStart(2, "0") + ":" + String(s % 60).padStart(2, "0");
};

function add(parent, tag, text) {
  const e = document.createElement(tag);
  e.textContent = text;
  parent.append(e);
  return e;
}

const TAUNTS = [
  "So viel Talent, und trotzdem nichts erreicht.",
  "Kopf hoch, nächstes Mal klappt’s!",
  "Trotzdem gut gespielt, Leute!",
  "Nicht schlimm, wir versuchen es wieder!",
  "Verlieren gehört dazu. Hauptsache, wir hatten Spaß!",
  "Heute war vielleicht nicht unser Tag 😂",
  "GG! Beim nächsten Mal holen wir uns den Sieg!",
  "Wir nennen das einfach Training für den nächsten Sieg.",
  "Der Wille war da, der Sieg leider nicht 😂",
  "Egal, Hauptsache Teamgeist!",
  "Keine Sorge, Gewinnen ist schließlich nicht für jeden."
];
let taunt = "", tauntRound = 0;

// Astronaut floating away with a loose tether
const drifter = color => `<svg viewBox="0 0 260 240" aria-hidden="true">
<path d="M100 150C60 230 30 160 0 225" fill="none" stroke="#8fa3b8" stroke-width="4" stroke-dasharray="10 5"/>
<g fill="${/^#[0-9a-f]{6}$/i.test(color) ? color : "#f4f6fa"}" stroke="#1b2a3f" stroke-width="4">
<rect x="68" y="105" width="28" height="72" rx="14" transform="rotate(55 82 118)"/><rect x="164" y="80" width="28" height="72" rx="14" transform="rotate(-125 178 112)"/>
<rect x="100" y="165" width="27" height="60" rx="13" transform="rotate(25 113 175)"/><rect x="138" y="165" width="27" height="60" rx="13" transform="rotate(-40 151 175)"/>
<rect x="97" y="108" width="70" height="78" rx="26"/><circle cx="132" cy="66" r="55"/></g>
<ellipse cx="132" cy="70" rx="40" ry="33" fill="#07101d"/><path d="M106 63q8-18 30-18" stroke="#8fe6ff" stroke-width="6" fill="none"/>
<path d="M118 66l9 9m0-9l-9 9M141 66l9 9m0-9l-9 9M121 90q12-9 24 0" stroke="#8fefff" stroke-width="3" fill="none"/></svg>`;

const sad = svg => svg
  .replace("M89 112q11 9 22 0", "M89 120q11-11 22 0")
  .replace("</svg>", `<path d="M70 83l20-8M130 83l-20-8" stroke="#8fefff" stroke-width="4" stroke-linecap="round" fill="none"/>` +
    [[80, 0], [120, .5], [84, 1], [116, 1.5]].map(([x, delay]) =>
      `<path class="tear" style="animation-delay:${delay}s" d="M${x} 103q-8 12 0 15q8-3 0-15Z" fill="#59c8ff"/>`).join("") + "</svg>");

function render() {
  const tasks = Object.values(team?.tasks || {});
  const won = !!startedAt && tasks.length > 0 &&
    tasks.every(t => t.status === "completed");
  const over = !!startedAt && (status === "finished" || Date.now() + offset >= startedAt + duration);

  // Save this team's time once per round
  if (won && results[teamId]?.round !== startedAt) {
    const finishedAt = Math.max(0, ...tasks.map(t => t.completedAt || 0));
    if (finishedAt >= startedAt) set(ref(db, "mission/results/" + teamId), { name: team.name || teamId, round: startedAt, finishedAt })
      .catch(console.warn);
  }

  const ranking = Object.entries(results)
    .filter(([, r]) => r.round === startedAt)
    .sort((a, b) => a[1].finishedAt - b[1].finishedAt);
  const show = team && (won || over) && closedRound !== startedAt;
  const place = ranking.findIndex(([id]) => id === teamId) + 1;
  const done = tasks.filter(t => t.status === "completed").length;
  const me = (document.querySelector("#crew .astronaut.me svg.avatar")?.outerHTML || "")
    .replace(/av(\d+)(steel|shade|visor|suit)/g, "end$1$2");
  const next = show ? JSON.stringify([won, place, done, team.name, startedAt, suit, me]) : "";
  if (next === shown) return;
  shown = next;
  document.getElementById("endScreen")?.remove();
  if (!next) return;

  const screen = add(document.body, "div", "");
  screen.id = "endScreen";
  screen.className = won ? "won" : "lost";
  if (!won) {
    if (tauntRound !== startedAt) {
      tauntRound = startedAt;
      taunt = TAUNTS[Math.floor(Math.random() * TAUNTS.length)];
    }
    const drift = add(screen, "div", "");
    drift.className = "drift";
    drift.innerHTML = me ? sad(me) : drifter(suit);
    add(screen, "h2", "LOST IN SPACE");
    add(screen, "div", taunt).className = "taunt";
    add(screen, "button", "ZURÜCK ZUR LOBBY »").onclick = () => { closedRound = startedAt; render(); };
    return;
  }

  if (won) {
    const figure = add(screen, "div", "");
    figure.className = "hero";
    figure.innerHTML = me;
  }

  const card = add(screen, "div", "");
  card.className = "card";
  add(card, "div", team.name || "Euer Team").className = "team";
  add(card, "div", !won ? "💥 Nicht im Ziel" : place ? `⭐ ${place}. Platz` : "⭐ …").className = "rank";
  if (won && place) add(card, "div", "Zeit: " + clock(ranking[place - 1][1].finishedAt - startedAt));
  add(card, "div", `${done} / ${tasks.length} AUFGABEN ERLEDIGT`);
  const bar = add(card, "div", "");
  bar.className = "bar";
  add(bar, "div", "").style.width = (tasks.length ? done / tasks.length * 100 : 0) + "%";

  add(screen, "div", won ? "GUTE ARBEIT, ASTRONAUT!" : "NÄCHSTES MAL, ASTRONAUT!").className = "cheer";
  const back = add(screen, "button", "ZURÜCK ZUR LOBBY »");
  back.onclick = () => { closedRound = startedAt; render(); };
  if (won) for (let n = 0; n < 40; n++) {
    add(screen, "i", "").style.cssText = `left:${Math.random() * 100}%;animation-duration:${3 + Math.random() * 4}s;animation-delay:${Math.random() * 4}s`;
  }
}

const watch = (path, use) => onValue(ref(db, path), s => { use(s.val()); render(); }, console.warn);

await auth.authStateReady();
watch(".info/serverTimeOffset", v => offset = v || 0);
watch("mission/startedAt", v => startedAt = v);
watch("mission/status", v => status = v);
watch("mission/durationMs", v => duration = v || 180000);
watch("mission/results", v => results = v || {});
watch("players/" + auth.currentUser.uid + "/suitColor", v => suit = v || "#f4f6fa");
watch("mission/assignments/" + auth.currentUser.uid, id => {
  stopTeam?.();
  teamId = id;
  team = null;
  if (id) stopTeam = watch("mission/teams/" + id, v => team = v);
});
setInterval(render, 500);
