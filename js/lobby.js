// APOLLO 1202 – team lobby. Existing Firebase config remains unchanged.
const $ = id => document.getElementById(id);
const preview = new URLSearchParams(location.search).get("preview") === "1";
const tasks = {
  navigation: { name: "Navigation", icon: '<circle cx="30" cy="33" r="20"/><ellipse cx="30" cy="33" rx="8" ry="20"/><path d="M10 33h40M15 22h30M15 44h30M6 57L75 12l-8 22-4-10-12-2M6 57l16-3" stroke-dasharray="3 2"/>' },
  radar: { name: "Radar", icon: '<circle cx="40" cy="34" r="29"/><circle cx="40" cy="34" r="20"/><circle cx="40" cy="34" r="10"/><path d="M11 34h58M40 5v58M40 34L62 13"/><path d="M40 34L69 31A29 29 0 0 0 62 13Z" fill="currentColor" opacity=".27"/><circle cx="24" cy="23" r="2" fill="currentColor"/>' },
  software: { name: "Software", icon: '<rect x="14" y="7" width="52" height="39" rx="2"/><path d="M14 46L4 57h72L66 46M32 20l-7 6 7 6m16-12 7 6-7 6m-5-15-6 18M31 51h18"/>' },
  energy: { name: "Energie", icon: '<rect x="6" y="15" width="63" height="38" rx="3"/><path d="M69 26h6v15h-6M41 19L27 36h12l-2 15 15-21H40Z"/><path d="M12 20v28" opacity=".5"/>' },
  communication: { name: "Kommunikation", icon: '<path d="M10 16Q13 59 59 52Q43 30 10 16ZM10 16l49 36M34 40l12-20m-10 2 16-8M38 52l-7 13h24l-12-13M53 7q16 4 22 21M52 16q10 3 14 12"/>' },
  engine: { name: "Triebwerk", icon: '<path d="M16 8h48v10H49l-4 9 15 26H20l15-26-4-9H16ZM25 53l-6 9h42l-6-9M34 31h12M30 40h20M10 13h6m48 0h6M34 63l-3 5m9-5v7m6-7 3 5"/>' }
};
  const accessories = {
    none:["Keine",'<path d="M75 41l50 50m0-50L75 91" stroke="#92bbcf" stroke-width="5" stroke-linecap="round"/>'],
    crown:["Krone",'<path d="M63 31L58-6l23 18 19-28 19 28 23-18-5 37Z" fill="#ffd740" stroke="#b48121" stroke-width="2"/><circle cx="100" cy="12" r="5" fill="#fff1ba"/>'],
    bow:["Schleife",'<path d="M137 35l-28-18v36ZM137 35l28-18v36Z" fill="#ff5c9d" stroke="#9d335f" stroke-width="2"/><circle cx="137" cy="35" r="8" fill="#d81b60"/>'],
    headphones:["Kopfhörer",'<path d="M28 90C28-12 172-12 172 90" fill="none" stroke="#a9bacc" stroke-width="10"/><g fill="#e55459" stroke="#532f41" stroke-width="2"><rect x="17" y="72" width="25" height="43" rx="10"/><rect x="158" y="72" width="25" height="43" rx="10"/></g>'],
    antenna:["Antenne",'<path d="M100 22V-6" stroke="#b8c2cc" stroke-width="6"/><circle cx="100" cy="-9" r="9" fill="#ff5b50"/>'],
    star:["Stern",'<path d="M145 8l8 18 20 2-15 13 4 20-17-10-17 10 4-20-15-13 20-2Z" fill="#ffe14a" stroke="#b69021" stroke-width="2"/>'],
    horns:["Teufelshörner",'<path d="M55 42Q30 15 45-10Q52 18 80 26ZM145 42q25-27 10-52-7 28-35 36Z" fill="#e53935" stroke="#792928" stroke-width="2"/>'],
    halo:["Heiligenschein",'<ellipse cx="100" cy="4" rx="42" ry="11" fill="none" stroke="#ffe27a" stroke-width="7"/>'],
    cat:["Katzenohren",'<path d="M42 55L45-5l43 30ZM158 55l-3-60-43 30Z" fill="#a2afbf" stroke="#495665" stroke-width="3"/><path d="M52 35V13l20 14ZM148 35V13l-20 14Z" fill="#ff97bf"/>'],
    cowboy:["Cowboyhut",'<path d="M68 33L72-10q28 14 56 0l4 43Z" fill="#ad7950" stroke="#573a2b" stroke-width="2"/><ellipse cx="100" cy="34" rx="78" ry="11" fill="#815032"/>'],
    flowers:["Blumenkranz",[[45,50],[62,32],[87,23],[113,23],[138,32],[155,50]].map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="12" fill="'+(i%2?"#ff7eb6":"#c792ff")+'"/><circle cx="'+x+'" cy="'+y+'" r="4" fill="#ffe14a"/>').join("")],
    glasses:["Sonnenbrille",'<g fill="#050505" stroke="#ffd740" stroke-width="3"><rect x="48" y="77" width="47" height="24" rx="9"/><rect x="105" y="77" width="47" height="24" rx="9"/><path d="M95 85h10"/></g>']
  };
const allowedColors = new Set(["#f4f6fa","#b8c2cc","#23262d","#e53935","#fb8c00","#fdd835","#a4e32b","#2e9d4b","#1fbfa5","#22d3ee","#2979ff","#1a2f80","#8e44c9","#ec3f8c","#ffb3d1","#8d5a3b"]);
let uid = "", teamId = "", team = null, status = null, startedAt = null, duration = 180000, offset = 0;
let connected = false, pending = false, db, api;
let offTeam = () => {}, rosterOff = new Map(), profiles = new Map();
let readGeneration = 0;
const feedback = message => { $("feedback").textContent = message || ""; };
const el = (tag, cls, content) => {const e=document.createElement(tag); if(cls)e.className=cls; if(content!==undefined)e.textContent=content; return e;};
const label = id => tasks[id]?.name || id;
const ownTask = () => Object.entries(team?.tasks || {}).find(([,t]) => t?.status === "in-progress" && t.claimedBy === uid);
const timeLeft = () => status === "finished" ? 0 : status === "running" && Number.isFinite(startedAt) ? Math.min(duration,Math.max(0,startedAt+duration-Date.now()-offset)) : duration;
const isRunning = () => status === "running" && Number.isFinite(startedAt) && timeLeft() > 0;
function updateClock(){
  const remaining=timeLeft(), s=Math.ceil(remaining/1000);
  $("missionTimer").textContent=String(Math.floor(s/60)).padStart(2,"0")+":"+String(s%60).padStart(2,"0");
  const expired=status==="finished" || remaining===0, danger=isRunning()&&s<=30;
  $("clockStatus").textContent=expired?"MISSION BEENDET":danger?"KRITISCHE PHASE":isRunning()?"MISSION LÄUFT":"Warte auf Missionsstart …";
  $("clock").classList.toggle("danger",danger);
  $("clock").classList.toggle("expired",expired);
  document.body.classList.toggle("emergency",danger||expired);
  return expired;
}
let lastExpired=false;
setInterval(()=>{const expired=updateClock();if(expired!==lastExpired){lastExpired=expired;renderCrew();renderTasks();}},100);

function avatar(profile,index,prefix="av") {
  // Same suit palette and accessory shapes as the creator, redrawn in the lobby.
  const key=prefix+index, color=allowedColors.has(profile?.suitColor)?profile.suitColor:"#f4f6fa";
  const accessory=profile?.accessory;
  const extra=accessory!=="none" && Object.hasOwn(accessories,accessory)?accessories[accessory][1]:"";
  return `<svg class="avatar" viewBox="0 -22 200 292" aria-hidden="true">
  <defs>
    <linearGradient id="${key}steel" x2="100%" y2="100%"><stop stop-color="#f2f5f8"/><stop offset=".5" stop-color="#909fac"/><stop offset="1" stop-color="#273747"/></linearGradient>
    <radialGradient id="${key}shade" cx="28%" cy="20%" r="85%"><stop stop-color="#fff" stop-opacity=".66"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#07111b" stop-opacity=".68"/></radialGradient>
    <radialGradient id="${key}visor" cx="30%" cy="18%" r="90%"><stop stop-color="#8ba8bd"/><stop offset=".35" stop-color="#293b52"/><stop offset="1" stop-color="#020910"/></radialGradient>
    <g id="${key}suit"><rect x="37" y="150" width="30" height="62" rx="15" transform="rotate(20 52 165)"/><rect x="133" y="150" width="30" height="62" rx="15" transform="rotate(-20 148 165)"/><rect x="66" y="198" width="31" height="48" rx="13"/><rect x="103" y="198" width="31" height="48" rx="13"/><rect x="60" y="143" width="80" height="76" rx="28"/><circle cx="100" cy="90" r="68"/></g>
  </defs>
  <rect x="44" y="130" width="112" height="82" rx="22" fill="url(#${key}steel)"/>
  <use href="#${key}suit" fill="${color}" stroke="#111e2a" stroke-width="2"/><use href="#${key}suit" fill="url(#${key}shade)"/>
  <g fill="url(#${key}steel)" stroke="#203041" stroke-width="2"><ellipse cx="38" cy="207" rx="17" ry="18"/><ellipse cx="162" cy="207" rx="17" ry="18"/><path d="M62 236h36v20q0 6-8 6H62q-12-3-7-14ZM102 236h36l7 12q5 11-7 14h-28q-8 0-8-6Z"/><rect x="76" y="166" width="48" height="30" rx="7"/><rect x="66" y="142" width="68" height="14" rx="7"/><circle cx="35" cy="96" r="13"/><circle cx="165" cy="96" r="13"/></g>
  <path d="M70 201h60M68 232h27M105 232h27" stroke="#0006" stroke-width="3"/><circle cx="87" cy="181" r="5" fill="#ff655d"/><circle cx="101" cy="181" r="5" fill="#ffd740"/><circle cx="115" cy="181" r="5" fill="#35e0ff"/>
  <ellipse cx="100" cy="94" rx="54" ry="45" fill="url(#${key}visor)" stroke="url(#${key}steel)" stroke-width="6"/><path d="M58 84Q70 56 108 57" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity=".48"/><g fill="#8fefff"><ellipse cx="82" cy="94" rx="6" ry="9"/><ellipse cx="118" cy="94" rx="6" ry="9"/></g><path d="M89 112q11 9 22 0" fill="none" stroke="#8fefff" stroke-width="3" stroke-linecap="round"/>${extra}</svg>`;
}
function renderCrew(){
  const crew=$("crew");crew.replaceChildren();
  const ids=Object.keys(team?.members||{}).filter(id=>team.members[id]===true);
  $("memberCount").textContent=ids.length+"/5 Astronauten";
  ids.forEach((id,index)=>{
    const profile=profiles.get(id) || {};
    const item=el("div","astronaut"+(id===uid?" me":""));
    item.innerHTML=avatar(profile,index);
    const current=Object.entries(team.tasks||{}).find(([,t])=>t?.status==="in-progress" && t.claimedBy===id);
    if(current && isRunning()){
      item.classList.add("working");
      const bubble=el("div","thought",label(current[0]));
      bubble.setAttribute("aria-label","Arbeitet an "+label(current[0]));
      const dots=el("div","thinking-dots"); dots.setAttribute("aria-hidden","true"); dots.innerHTML="<i></i><i></i><i></i>";
      bubble.append(dots); item.prepend(bubble);
    }
    const name=el("div","nameplate",profile.nickname||"Astronaut");
    name.title=profile.nickname||"Astronaut";item.append(name);crew.append(item);
  });
}
function renderTasks(){
  const grid=$("taskGrid");
  const entries=Object.entries(team?.tasks||{});
  const done=entries.filter(([,t])=>t?.status==="completed").length;
  $("progress").textContent=done+"/"+entries.length;
  $("progressBar").style.width=(entries.length?done/entries.length*100:0)+"%";
  const active=ownTask();grid.replaceChildren();
  for(const [id,t] of entries){
    const working=t?.status==="in-progress", completed=t?.status==="completed";
    const b=el("button","task"+(working?" busy":completed?" done":""));b.type="button";
    b.disabled=!connected||pending||!isRunning()||t?.status!=="available"||Boolean(active);
    const icon=el("span");icon.innerHTML='<svg viewBox="0 0 80 72" aria-hidden="true">'+(tasks[id]?.icon||tasks.software.icon)+'</svg>';
    const title=el("span","task-title",label(id));
    const state=el("span","task-state",completed?"Abgeschlossen":working?(profiles.get(t.claimedBy)?.nickname||"In Arbeit"):isRunning()?"Bereit":"Gesperrt");
    if(completed||working||!isRunning()) b.append(el("span","lock",completed?"✓":working?"●":"▣"));
    b.append(icon,title,state);b.addEventListener("click",()=>claim(id));grid.append(b);
  }
  $("activeTask").hidden=!active||!isRunning();
  if(active) $("activeTitle").textContent=label(active[0])+" · In Arbeit";
  $("releaseTask").disabled=!connected||pending||!isRunning();
}
// ==========================================
// FINAL MISSION RESULT
// ==========================================

function renderMissionEnd() {

  const entries = Object.entries(team?.tasks || {});

  const completed = entries.filter(
    ([, task]) => task?.status === "completed"
  ).length;

  const total = entries.length;

  // A team wins only when every assigned task is completed.
  const victory = total > 0 && completed === total;

  const screen = $("missionEnd");

  screen.classList.toggle("victory", victory);
  screen.classList.toggle("failed", !victory);

  $("endingSymbol").textContent = victory ? "★" : "×";

  $("endingEyebrow").textContent = victory
    ? "MISSION ACCOMPLISHED"
    : "FINAL TRANSMISSION";

  $("endingTitle").textContent = victory
    ? "VICTORY"
    : "MISSION FAILED";

  $("endingMessage").textContent = victory
    ? "Dein Team hat alle Aufgaben erfolgreich abgeschlossen."
    : "Nicht alle Aufgaben wurden vor Missionsende abgeschlossen.";

  $("endingTeam").textContent = team.name || "DEIN TEAM";

  $("endingTasks").textContent =
    `${completed} / ${total}`;

  $("endingProgressBar").style.width =
    (total ? completed / total * 100 : 0) + "%";

  // Display the actual team astronauts.
  const crew = $("endingCrew");
  crew.replaceChildren();

  const ids = Object.keys(team?.members || {})
    .filter(id => team.members[id] === true);

  ids.forEach((id, index) => {

    const profile = profiles.get(id) || {};

    const astronaut = el(
      "div",
      "ending-astronaut" + (id === uid ? " me" : "")
    );

    astronaut.innerHTML = avatar(profile, index, "endav");

    const name = el(
      "span",
      "ending-name",
      profile.nickname || "Astronaut"
    );

    astronaut.append(name);
    crew.append(astronaut);

  });
}
function render(){

  updateClock();

  const ended = status === "finished" && Boolean(team);

  $("missionEnd").hidden = !ended;
  $("clock").hidden = ended;
  $("waiting").hidden = ended || Boolean(team);
  $("lobby").hidden = ended || !team;
  $("feedback").hidden = ended;

  if(!team){
    $("activeTask").hidden = true;
    return;
  }

  // Show the final result instead of the normal lobby.
  if(ended){
    $("activeTask").hidden = true;
    renderMissionEnd();
    return;
  }

  if(document.activeElement !== $("teamName")) {
    $("teamName").value = team.name || "";
  }

  $("teamName").disabled = status !== "lobby" || !connected;
  $("saveName").disabled = $("teamName").disabled;

  renderCrew();
  renderTasks();
}
function setConnection(on){connected=on;$("connection").classList.toggle("online",on);$("connectionText").textContent=preview?"VORSCHAU":on?"ONLINE":"OFFLINE";render();}
function updateProfiles(){
  const ids=new Set(Object.keys(team?.members||{}).filter(id=>team.members[id]===true));
  for(const [id,off] of rosterOff) if(!ids.has(id)){off();rosterOff.delete(id);profiles.delete(id);}
  for(const id of ids) if(!rosterOff.has(id)){
    rosterOff.set(id,api.onValue(api.ref(db,"players/"+id),snap=>{profiles.set(id,snap.val()||{});render();},error=>{console.warn(error);feedback("Ein Teamprofil konnte nicht geladen werden.");}));
  }
}
function selectTeam(id){
  if(id===teamId)return;
  readGeneration++;const generation=readGeneration;
  offTeam();for(const off of rosterOff.values())off();rosterOff.clear();profiles.clear();
  teamId=id||"";team=null;render();
  if(!teamId)return;
  offTeam=api.onValue(api.ref(db,"mission/teams/"+teamId),snap=>{
    if(generation!==readGeneration)return;
    team=snap.val();updateProfiles();render();
  },error=>{console.error(error);feedback("Team konnte nicht geladen werden. Prüfe die Firebase-Regeln.");});
}
async function claim(id){
  if(pending||!connected||!isRunning()||ownTask()||team?.tasks?.[id]?.status!=="available")return;
  pending=true;renderTasks();feedback("");
  try{
    if(preview){team.tasks[id]={status:"in-progress",claimedBy:uid};}
    else{
      const r=await api.runTransaction(api.ref(db,"mission/teams/"+teamId+"/tasks/"+id),current=>{
        if(current?.status!=="available"||!isRunning())return;
        return {status:"in-progress",claimedBy:uid};
      },{applyLocally:false});
      if (!r.committed) {
        feedback("Diese Aufgabe wurde bereits ausgewählt.");
    } else if (["navigation", "radar", "energy", "engine", "software", "communication"].includes(id)) {
        window.location.href =
        "minigames/" + id + ".html?live=1";
    }
    }
  }catch(error){console.error(error);feedback("Aufgabe konnte nicht reserviert werden. Prüfe Verbindung und Regeln.");}
  finally{pending=false;render();}
}
async function release(){
  const active=ownTask();if(!active||pending||!connected||!isRunning())return;
  pending=true;renderTasks();feedback("");
  try{
    if(preview){team.tasks[active[0]]={status:"available"};}
    else{
      const r=await api.runTransaction(api.ref(db,"mission/teams/"+teamId+"/tasks/"+active[0]),current=>{
        if(current?.status!=="in-progress"||current.claimedBy!==uid)return;
        return {status:"available"};
      },{applyLocally:false});
      if(!r.committed)feedback("Aufgabe ist nicht mehr reserviert.");
    }
  }catch(error){console.error(error);feedback("Aufgabe konnte nicht freigegeben werden.");}
  finally{pending=false;render();}
}
$("releaseTask").addEventListener("click",release);
$("nameForm").addEventListener("submit",async e=>{
  e.preventDefault();const name=$("teamName").value.trim();
  if(!team||!connected||status!=="lobby"||!name||name.length>24)return;
  try{if(preview){team.name=name;}else await api.set(api.ref(db,"mission/teams/"+teamId+"/name"),name);$("teamName").blur();render();}
  catch(error){console.error(error);feedback("Teamname konnte nicht gespeichert werden.");}
});
async function start(){
  if(preview){
    uid="tim";teamId="preview";status="running";startedAt=Date.now()-19000;
    profiles=new Map([
      ["tim",{nickname:"Tim",suitColor:"#22d3ee",accessory:"crown"}],
      ["luna",{nickname:"Luna",suitColor:"#e53935",accessory:"antenna"}],
      ["alex",{nickname:"Alex",suitColor:"#f4f6fa",accessory:"headphones"}],
      ["sam",{nickname:"Sam",suitColor:"#fdd835",accessory:"star"}],
      ["max",{nickname:"Max",suitColor:"#8e44c9",accessory:"cat"}]
    ]);
    team={name:"Team Orion",members:Object.fromEntries([...profiles.keys()].map(id=>[id,true])),tasks:Object.fromEntries(Object.keys(tasks).map(id=>[id,{status:"available"}]))};
    team.tasks.navigation={status:"in-progress",claimedBy:"luna"};
    team.tasks.radar={status:"in-progress",claimedBy:"sam"};
    setConnection(true);return;
  }
  try{
    const [config,database]=await Promise.all([import("./firebase.js"),import("https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js")]);
    db=config.db;api=database;const auth=config.auth;
    await auth.authStateReady();
    if(!auth.currentUser?.isAnonymous){location.replace("player.html");return;}
    uid=auth.currentUser.uid;
    const profile=await api.get(api.ref(db,"players/"+uid));
    if(!profile.exists()){location.replace("player.html");return;}
    const fail=error=>{console.error(error);feedback("Firebase-Zugriff fehlgeschlagen. Prüfe die Regeln.");};
    api.onValue(api.ref(db,"players/"+uid),snap=>{if(!snap.exists())location.replace("player.html");},fail);
    api.onValue(api.ref(db,".info/connected"),snap=>setConnection(snap.val()===true),fail);
    api.onValue(api.ref(db,".info/serverTimeOffset"),snap=>{offset=snap.val()||0;render();},fail);
    api.onValue(api.ref(db,"mission/status"),snap=>{status=snap.val();render();},fail);
    api.onValue(api.ref(db,"mission/startedAt"),snap=>{startedAt=snap.val();render();},fail);
    api.onValue(api.ref(db,"mission/durationMs"),snap=>{duration=snap.val()||180000;render();},fail);
    api.onValue(api.ref(db,"mission/assignments/"+uid),snap=>selectTeam(snap.val()),fail);
  }catch(error){console.error(error);feedback("Lobby konnte nicht geladen werden. Prüfe firebase.js und deine Internetverbindung.");}
}
start();
