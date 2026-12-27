const SDK = "https://www.gstatic.com/firebasejs/13.5.1";
const ADMIN_EMAIL = "tahani.lassoued@gmail.com";

const $ = id => document.getElementById(id);

const panel = $("panel");
const form = $("form");
const code = $("code");
const submit = $("submit");
const toggle = $("toggle");
const statusEl = $("status");

let fb, auth, db, database, adminUid;

let players = {};
let mission = {};
let playersLoaded = false;
let missionLoaded = false;
let busy = false;
let connected = false;
let serverOffset = 0;
let unsubscribe = [];

const MAX_PLAYERS = 35;
const MAX_TEAM_SIZE = 5;
const DURATION = 180000;

const TASKS = [
  "radar",
  "engine",
  "navigation",
  "software",
  "communication",
  "energy"
];

const ACCESSORIES = {
  none: "Keine",
  crown: "Krone",
  bow: "Schleife",
  headphones: "Kopfhörer",
  antenna: "Antenne",
  star: "Stern",
  horns: "Teufelshörner",
  halo: "Heiligenschein",
  cat: "Katzenohren",
  cowboy: "Cowboyhut",
  flowers: "Blumenkranz",
  glasses: "Sonnenbrille"
};

// ==========================================
// ADMIN AUTHENTICATION
// ==========================================

function deny(message = "ZUGRIFF VERWEIGERT") {

  panel.classList.remove("denied");
  void panel.offsetWidth;
  panel.classList.add("denied");

  statusEl.textContent = message;
}

function grant() {

  panel.classList.remove("denied");
  panel.classList.add("granted");

  statusEl.textContent = "ZUGRIFF GEWÄHRT";

  code.value = "";

  $("loginView").hidden = true;
  $("successView").hidden = false;

  monitorDatabase();
}

function setLoading(on) {

  submit.disabled = on;
  toggle.disabled = on;
  code.disabled = on;

  submit.textContent = on
    ? "PRÜFE ZUGANG …"
    : "ZUGRIFF ANFORDERN";
}

toggle.addEventListener("click", () => {

  const show = code.type === "password";

  code.type = show ? "text" : "password";

  toggle.textContent = show
    ? "Verbergen"
    : "Anzeigen";

  toggle.setAttribute("aria-pressed", String(show));
});

form.addEventListener("submit", async event => {

  event.preventDefault();

  if (!code.value) {
    return deny("Bitte Zugangscode eingeben");
  }

  setLoading(true);

  statusEl.textContent = "";

  try {

    await fb.setPersistence(
      auth,
      fb.browserSessionPersistence
    );

    const { user } = await fb.signInWithEmailAndPassword(
      auth,
      ADMIN_EMAIL,
      code.value
    );

    if (user.uid === adminUid) {
      return grant();
    }

    await fb.signOut(auth);

    deny();

  } catch (error) {

    console.error(error);

    if (error.code === "auth/network-request-failed") {
      deny("Keine Verbindung");
    } else {
      deny();
    }

  } finally {

    setLoading(false);
  }
});

// ==========================================
// LIVE DATABASE MONITORING
// ==========================================

function monitorDatabase() {

  unsubscribe.forEach(stop => stop());

  unsubscribe = [];

  playersLoaded = false;
  missionLoaded = false;

  const { ref, onValue } = database;

  unsubscribe.push(

    onValue(ref(db, "players"), snapshot => {

      players = snapshot.val() || {};
      playersLoaded = true;

      renderDashboard();

    }, error => {

      playersLoaded = false;

      console.error(error);

      statusEl.textContent =
        "Spielerdaten konnten nicht geladen werden.";

      renderDashboard();
    }),

    onValue(ref(db, "mission"), snapshot => {

      mission = snapshot.val() || {};
      missionLoaded = true;

      renderDashboard();

    }, error => {

      missionLoaded = false;

      console.error(error);

      statusEl.textContent =
        "Missionsdaten konnten nicht geladen werden.";

      renderDashboard();
    }),

    onValue(ref(db, ".info/connected"), snapshot => {

      connected = snapshot.val() === true;
      renderDashboard();
    }),

    onValue(ref(db, ".info/serverTimeOffset"), snapshot => {

      serverOffset = snapshot.val() || 0;
    })
  );
}

// ==========================================
// TEAM HELPERS
// ==========================================

function shuffle(array) {

  const result = [...array];

  for (let i = result.length - 1; i > 0; i--) {

    const j = Math.floor(Math.random() * (i + 1));

    [result[i], result[j]] =
      [result[j], result[i]];
  }

  return result;
}

function createTasks(memberCount) {

  const taskCount = Math.min(memberCount + 1, 6);

  return Object.fromEntries(

    shuffle(TASKS)
      .slice(0, taskCount)
      .map(task => [

        task,
        { status: "available" }

      ])
  );
}

function assignedPlayers(teams = {}) {

  return new Set(

    Object.values(teams).flatMap(team =>

      Object.keys(team.members || {})

    )
  );
}

// ==========================================
// DISPLAY PLAYERS AND TEAMS
// ==========================================

function renderPlayer(uid) {

  const player = players[uid] || {};

  const row = document.createElement("li");

  row.style.listStyle = "none";
  row.style.display = "flex";
  row.style.alignItems = "center";
  row.style.gap = "10px";
  row.style.padding = "7px";

  const avatar = document.createElement("span");

  avatar.textContent = "🧑‍🚀";
  avatar.style.fontSize = "24px";
  avatar.style.color = "#ffffff";

  avatar.style.border =
    "2px solid " +
    (/^#[0-9a-f]{6}$/i.test(player.suitColor || "")
      ? player.suitColor
      : "#ffffff");

  avatar.style.borderRadius = "50%";
  avatar.style.padding = "5px";

  const label = document.createElement("span");

  label.textContent =
    (player.nickname || "Astronaut") +
    " · " +
    (ACCESSORIES[player.accessory] || "Keine");

  row.append(avatar, label);

  return row;
}

function renderDashboard() {

  const ids = Object.keys(players);

  const teams = mission.teams || {};

  const assigned = assignedPlayers(teams);

  const waiting = ids.filter(uid => !assigned.has(uid));

  const phase = mission.status || "registration";

  $("count").textContent =
    ids.length + "/35 Spieler · " +
    Object.keys(teams).length + " Teams · " +
    (connected ? "ONLINE" : "OFFLINE");

  const list = $("teams");

  list.replaceChildren();

  Object.entries(teams).forEach(([teamId, team]) => {

    const item = document.createElement("li");

    item.style.listStyle = "none";
    item.style.padding = "15px";
    item.style.margin = "12px 0";
    item.style.border = "1px solid #35e0ff66";
    item.style.background = "#07172acc";
    item.style.borderRadius = "8px";

    const members = Object.keys(team.members || {});

    const title = document.createElement("h3");

    title.textContent =
      team.name + " · " + members.length + "/5";

    const taskInfo = document.createElement("p");

    taskInfo.textContent =
      Object.keys(team.tasks || {}).length + " Aufgaben";

    const memberList = document.createElement("ul");

    memberList.style.padding = "0";

    members.forEach(uid => {
      memberList.append(renderPlayer(uid));
    });

    item.append(title, taskInfo, memberList);

    list.append(item);
  });

  if (waiting.length) {

    const group = document.createElement("li");

    const title = document.createElement("h3");

    title.textContent =
      "Noch nicht zugeteilt: " + waiting.length;

    const members = document.createElement("ul");

    members.style.padding = "0";

    waiting.forEach(uid => {
      members.append(renderPlayer(uid));
    });

    group.append(title, members);

    list.append(group);
  }

  if (!ids.length) {

    const empty = document.createElement("li");

    empty.textContent = "Warte auf Astronauten …";

    list.append(empty);
  }

  const ready =
    playersLoaded &&
    missionLoaded &&
    connected &&
    !busy;

  $("make").disabled =
    !ready ||
    !ids.length ||
    ids.length > MAX_PLAYERS ||
    phase === "running";

  $("late").disabled =
    !ready ||
    !Object.keys(teams).length ||
    !waiting.length ||
    ids.length > MAX_PLAYERS ||
    phase !== "lobby";

  $("start").disabled =
    !ready ||
    phase !== "lobby" ||
    !Object.keys(teams).length ||
    waiting.length > 0;

  $("reset").disabled = !ready;

  updateTimer();
}

// ==========================================
// RANDOM BALANCED TEAM ASSIGNMENT
// ==========================================

$("make").addEventListener("click", async () => {

  if (Object.keys(mission.teams || {}).length) {

    if (!confirm("Bestehende Teams neu zuteilen?")) {
      return;
    }
  }

  const ids = shuffle(Object.keys(players));

  if (!ids.length || ids.length > MAX_PLAYERS) {

    statusEl.textContent =
      "Es werden 1 bis 35 Spieler benötigt.";

    return;
  }
  const teamCount = Math.min(7, ids.length);

  const groups = Array.from(
    { length: teamCount },
    () => []
  );

  ids.forEach((uid, index) => {

    groups[index % teamCount].push(uid);
  });

  const teams = {};

  groups.forEach((members, index) => {

    const teamId = "team" + (index + 1);

    teams[teamId] = {

      name: "Team " + (index + 1),

      members: Object.fromEntries(
        members.map(uid => [uid, true])
      ),

      tasks: createTasks(members.length)
    };
  });

  await changeMission(current => {

    if (current?.status === "running") return;

    return {
      status: "lobby",
      durationMs: DURATION,
      teams
    };

  }, teamCount + " Teams wurden erstellt.");
});

// ==========================================
// LATE PLAYERS
// ==========================================

$("late").addEventListener("click", async () => {

  const ids = shuffle(Object.keys(players));

  if (ids.length > MAX_PLAYERS) return;

  await changeMission(current => {

    if (current?.status !== "lobby") return;

    const teams = current.teams || {};

    const assigned = assignedPlayers(teams);

    const waiting = ids.filter(uid => !assigned.has(uid));

        for (const uid of waiting) {
      let teamId;

      if (Object.keys(teams).length < 7) {
        // Fewer than 7 teams: the latecomer gets a new one
        let index = 1;
        while (teams["team" + index]) index++;
        teamId = "team" + index;
        teams[teamId] = { name: "Team " + index, members: {} };
      } else {
        // Otherwise join the smallest team with a free place
        const smallest = Object.entries(teams)
          .map(([id, team]) => [id, Object.keys(team.members || {}).length])
          .filter(([, size]) => size < MAX_TEAM_SIZE)
          .sort((a, b) => a[1] - b[1])[0];
        if (!smallest) return;
        teamId = smallest[0];
      }

      const team = teams[teamId];
      team.members ||= {};
      team.members[uid] = true;
      team.tasks = createTasks(Object.keys(team.members).length);
    }

    return { ...current, teams };

  }, "Nachzügler wurden zugeteilt.");
});

// ==========================================
// MISSION START
// ==========================================

$("start").addEventListener("click", async () => {

  if (!confirm("Mission jetzt starten?")) return;

  await changeMission(current => {

    if (current?.status !== "lobby") return;

    const assigned = assignedPlayers(current.teams);

    if (Object.keys(players).some(uid => !assigned.has(uid))) {
      return;
    }

    return {

      ...current,

      status: "running",

      startedAt: database.serverTimestamp(),

      durationMs: DURATION
    };

  }, "ERROR 1202 – MISSION GESTARTET");
});

// ==========================================
// ADMIN COUNTDOWN
// ==========================================

function updateTimer() {

  if (mission.status !== "running") {

    $("start").textContent = "START";

    return;
  }

  if (typeof mission.startedAt !== "number") {

    $("start").textContent = "03:00";

    return;
  }

  const now = Date.now() + serverOffset;

  const seconds = Math.max(
    0,
    Math.ceil(
      (mission.startedAt +
        mission.durationMs - now) / 1000
    )
  );

  const minutes = Math.floor(seconds / 60);

  const remaining = seconds % 60;

  $("start").textContent =
    String(minutes).padStart(2, "0") + ":" +
    String(remaining).padStart(2, "0");

  if (seconds === 0 && !busy && connected) {

    changeMission(current => {

      if (
        current?.status !== "running" ||
        current.startedAt + current.durationMs >
          Date.now() + serverOffset
      ) {
        return;
      }

      return {
        ...current,
        status: "finished"
      };

    }, "MISSION BEENDET");
  }
}

setInterval(updateTimer, 500);

// ==========================================
// RESET
// ==========================================

// ==========================================
// COMPLETE RESET - REMOVE ALL PLAYERS
// ==========================================

$("reset").addEventListener("click", async () => {

  if (busy || !connected) return;

  if (!confirm(
    "Alle Spieler und Teams entfernen und eine neue Mission vorbereiten?"
  )) return;

  busy = true;
  renderDashboard();

  try {

    await database.update(database.ref(db), {

      players: null,

      mission: {
        status: "registration",
        durationMs: DURATION
      }

    });

    statusEl.textContent = "SYSTEM ZURÜCKGESETZT";

  } catch (error) {

    console.error(error);

    statusEl.textContent = "Fehler beim Zurücksetzen";

  } finally {

    busy = false;
    renderDashboard();

  }
});
// ==========================================
// SAFE DATABASE CHANGES
// ==========================================

async function changeMission(transform, message) {

  if (busy || !connected) return;

  busy = true;

  renderDashboard();

  try {

   const result = await database.runTransaction(
    database.ref(db, "mission"),

    current => {
        const next = transform(current);

        if (next === undefined) return;

        const assignments = {};

        Object.entries(next.teams || {}).forEach(([teamId, team]) => {
            Object.keys(team.members || {}).forEach(uid => {
                if (team.members[uid] === true) {
                    assignments[uid] = teamId;
                }
            });
        });

        return { ...next, assignments };
    },

    { applyLocally: false }
);

    statusEl.textContent = result.committed

      ? message

      : "Aktion nicht möglich. Prüfe den Missionsstatus.";

  } catch (error) {

    console.error(error);

    statusEl.textContent =
      "Firebase-Fehler: " + error.message;

  } finally {

    busy = false;

    renderDashboard();
  }
}

// ==========================================
// FIREBASE INITIALISATION
// ==========================================

try {

  const [config, authModule, dbModule] =
    await Promise.all([

      import("./firebase.js"),

      import(SDK + "/firebase-auth.js"),

      import(SDK + "/firebase-database.js")

    ]);

  auth = config.auth;
  db = config.db;
  adminUid = config.ADMIN_UID;

  fb = authModule;
  database = dbModule;

  if (!auth || !db || !adminUid) {

    throw new Error("Missing Firebase configuration");
  }

  submit.disabled = false;

} catch (error) {

  console.error(error);

  statusEl.textContent =
    "Firebase konnte nicht geladen werden";
}