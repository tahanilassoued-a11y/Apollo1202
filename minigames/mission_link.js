//Shared mission connection for original APOLLO 1202 mini-games.
// HTML IDs: timer, gameArea, intro, startButton, leaveButton,
// result, resultTitle, resultMessage, returnButton.
export function connectMission({
  task, successTitle, successMessage,
  onStart = () => {}, onStop = () => {}
}) {
  const $ = id => document.getElementById(id);
  const live = new URLSearchParams(location.search).get("live") === "1";
  let ready = false, running = false, finished = false, busy = false;
  let endsAt = 0, offset = 0, phase = null, clockInterval;
  let api, auth, db, taskRef, uid;
  const lobbyURL = live ? "../lobby.html" : "../lobby.html?preview=1";

  function remainingTime() {
    return Math.max(0, endsAt - Date.now() - offset);
  }

  function showResult(ok, message, title) {
    $("gameArea").hidden = true;
    $("result").hidden = false;
    $("resultTitle").textContent = title ||
      (ok ? successTitle : "MISSION FEHLGESCHLAGEN");
    $("resultTitle").style.color = ok ? "#83f5af" : "#ff5151";
    $("resultMessage").textContent = message;
  }

  function stop() {
    running = false;
    clearInterval(clockInterval);
    onStop();
  }

  function updateClock() {
    const s = Math.ceil(remainingTime() / 1000);
    $("timer").textContent =
      String(Math.floor(s / 60)).padStart(2, "0") + ":" +
      String(s % 60).padStart(2, "0");
    $("timer").classList.toggle("danger", s <= 30);
    if (s === 0 && !finished && !busy) finish(false);
  }

  async function finish(ok) {
    if (finished || busy) return;
    if (ok && (!running || remainingTime() === 0)) ok = false;
    finished = true;
    stop();

    if (ok && live) {
      busy = true;
      $("leaveButton").disabled = true;
      $("returnButton").disabled = true;
      showResult(true, "Ergebnis wird gespeichert …", "MISSION CONTROL …");
      try {
        const result = await api.runTransaction(taskRef, current => {
          if (current?.status !== "in-progress" ||
              current.claimedBy !== uid ||
              phase !== "running" ||
              remainingTime() === 0) return;
          return {
            ...current,
            status: "completed",
            completedAt: api.serverTimestamp()
          };
        }, {applyLocally: false});
        if (!result.committed) {

          const now = result.snapshot.val();

          throw new Error("not committed: status=" + now?.status +

            ", mine=" + (now?.claimedBy === uid) +

            ", mission=" + phase + ", time=" + remainingTime());



          }

        } catch (error) {

          console.error(error);

          showResult(false, "Das Ergebnis konnte nicht gespeichert werden.");

          return;

        } finally {

          busy = false;

          $("leaveButton").disabled = false;

          $("returnButton").disabled = false;

        }

      }



      showResult(
        ok,

        ok

        ? (typeof successMessage === "function" ? successMessage() : successMessage)
        : "Die Missionszeit ist abgelaufen."

      );

    if (ok && live) setTimeout(() => location.replace(lobbyURL), 2000);

  }

  async function leave() {
    if (busy) return;
    busy = true;
    stop();
    if (live && taskRef && phase === "running" && remainingTime() > 0) {
      try {
        await api.runTransaction(taskRef, current => {
          if (current?.status === "in-progress" && current.claimedBy === uid)
            return {status: "available"};
        }, {applyLocally: false});
      } catch (error) {
        console.warn("Task release failed; lobby may still show it reserved.", error);
      }
    }
    location.replace(lobbyURL);
  }

  function start() {
    if (!ready || running || finished || busy) return;
    if (!live) endsAt = Date.now() + 180000;
    else if (phase !== "running" || remainingTime() === 0) {
      finish(false);
      return;
    }
    $("intro").hidden = true;
    running = true;
    updateClock();
    if (!running) return;
    clearInterval(clockInterval);
    clockInterval = setInterval(updateClock, 100);
    onStart();
  }

  async function init() {
    $("startButton").disabled = true;
    if (!live) {
      ready = true;
      $("startButton").disabled = false;
      return;
    }
    try {
      const [config, database] = await Promise.all([
        import("../js/firebase.js"),
        import("https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js")
      ]);
      ({db, auth} = config);
      api = database;
      await auth.authStateReady();
      const user = auth.currentUser;
      if (!user?.isAnonymous) {
        location.replace("../player.html");
        return;
      }
      uid = user.uid;
      const assignment = await api.get(api.ref(db, "mission/assignments/"+uid));
      const teamId = assignment.val();
      if (!teamId) {location.replace(lobbyURL);return;}
      taskRef = api.ref(db, "mission/teams/"+teamId+"/tasks/"+task);
      const [reservation, status, started, duration] = await Promise.all([
        api.get(taskRef),
        api.get(api.ref(db, "mission/status")),
        api.get(api.ref(db, "mission/startedAt")),
        api.get(api.ref(db, "mission/durationMs"))
      ]);
      phase = status.val();
      const startAt = started.val(), durationMs = duration.val();
      if (reservation.val()?.status !== "in-progress" ||
          reservation.val()?.claimedBy !== uid ||
          phase !== "running" ||
          !Number.isFinite(startAt) ||
          !Number.isFinite(durationMs) || durationMs <= 0) {
        location.replace(lobbyURL);
        return;
      }
      endsAt = startAt + durationMs;
      // Do not call get() on .info/serverTimeOffset.
      await new Promise((resolve, reject) => {
        api.onValue(api.ref(db, ".info/serverTimeOffset"), snap => {
          offset = snap.val() || 0;
          resolve();
        }, reject);
      });
      const invalid = () => {
        if (!finished && !busy) location.replace(lobbyURL);
      };
      api.onValue(taskRef, snap => {
        const current = snap.val();
        if (current?.status !== "in-progress" || current.claimedBy !== uid) invalid();
      }, invalid);
      api.onValue(api.ref(db, "mission/status"), snap => {
        phase = snap.val();
        if (phase !== "running" && !finished && !busy) finish(false);
      }, invalid);
      api.onValue(api.ref(db, "mission/assignments/"+uid), snap => {
        if (snap.val() !== teamId) invalid();
      }, invalid);
      ready = true;
      if (finished) return;
      updateClock();
      if (!finished) {
        $("startButton").disabled = false;
        clockInterval = setInterval(updateClock, 100);
      }
    } catch (error) {
      console.error(error);
      finished = true;
      stop();
      showResult(false, "Firebase-Verbindung fehlgeschlagen.");
    }
  }

  $("startButton").addEventListener("click", start);
  $("leaveButton").addEventListener("click", leave);
  $("returnButton").addEventListener("click", leave);
  init();

  return {
    win: () => finish(true),
    isActive: () => running && !finished && !busy && remainingTime() > 0
  };
}