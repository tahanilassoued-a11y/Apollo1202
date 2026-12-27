const $ = id => document.getElementById(id);

const REQUIRED_TARGETS = 8;
const DURATION = 180000;

const LIVE = new URLSearchParams(location.search)
    .get("live") === "1";

let score = 0;
let running = false;
let ready = false;
let finished = false;
let busy = false;

let blockedUntil = 0;
let endsAt = 0;
let offset = 0;

let spawnInterval;
let timerInterval;
let warningTimeout;

let auth;
let db;
let firebase;
let taskRef;
let missionStatus;

// ==============================
// FIREBASE CONNECTION
// ==============================

async function initialize() {

    $("startButton").disabled = true;

    if (!LIVE) {

        ready = true;
        $("startButton").disabled = false;
        return;

    }

    try {

        const config = await import("../js/firebase.js");

        firebase = await import(
            "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js"
        );

        auth = config.auth;
        db = config.db;

        await auth.authStateReady();

        const user = auth.currentUser;

        if (!user || !user.isAnonymous) {

            location.replace("../player.html");
            return;

        }

        const assignment = await firebase.get(
            firebase.ref(
                db,
                "mission/assignments/" + user.uid
            )
        );

        const teamId = assignment.val();

        if (!teamId) {

            location.replace("../lobby.html");
            return;

        }

        taskRef = firebase.ref(
            db,
            "mission/teams/" +
            teamId +
            "/tasks/navigation"
        );

        const [task, status, start, duration] =
            await Promise.all([

                firebase.get(taskRef),

                firebase.get(
                    firebase.ref(db, "mission/status")
                ),

                firebase.get(
                    firebase.ref(db, "mission/startedAt")
                ),

                firebase.get(
                    firebase.ref(db, "mission/durationMs")
                )

            ]);

        missionStatus = status.val();

        if (
            task.val()?.status !== "in-progress" ||
            task.val()?.claimedBy !== user.uid ||
            missionStatus !== "running" ||
            !Number.isFinite(start.val())
        ) {

            location.replace("../lobby.html");
            return;

        }

        endsAt = start.val() +
            (duration.val() || DURATION);

        firebase.onValue(
            firebase.ref(db, ".info/serverTimeOffset"),
            snapshot => {
                offset = snapshot.val() || 0;
            }
        );

        firebase.onValue(
            firebase.ref(db, "mission/status"),
            snapshot => {

                missionStatus = snapshot.val();

                if (
                    missionStatus !== "running" &&
                    !finished &&
                    !busy
                ) {

                    finishGame(false);

                }

            }
        );

        firebase.onValue(taskRef, snapshot => {

            const task = snapshot.val();

            if (
                !finished &&
                !busy &&
                (
                    task?.status !== "in-progress" ||
                    task?.claimedBy !== user.uid
                )
            ) {
                location.replace("../lobby.html");
            }

        }, () => {

            if (!finished && !busy) {
                location.replace("../lobby.html");
            }

        });

        ready = true;

        if (finished) return;

        updateTimer();

        if (!finished) {

            $("startButton").disabled = false;

            timerInterval = setInterval(
                updateTimer,
                100
            );

        }

    } catch (error) {

        console.error(error);

        showResult(
            false,
            "Firebase-Verbindung fehlgeschlagen."
        );

    }

}

// ==============================
// SHARED TIMER
// ==============================

function remainingTime() {

    return Math.max(
        0,
        endsAt - (Date.now() + offset)
    );

}

function updateTimer() {

    const remaining = remainingTime();

    const seconds = Math.ceil(remaining / 1000);

    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;

    $("timer").textContent =
        String(minutes).padStart(2, "0") + ":" +
        String(rest).padStart(2, "0");

    $("timer").classList.toggle(
        "danger",
        seconds <= 30
    );

    if (remaining === 0 && !finished && !busy) {

        finishGame(false);

    }

}

// ==============================
// RANDOM POSITIONS
// ==============================

function randomPosition() {

    const side = Math.floor(Math.random() * 4);

    const position = 10 + Math.random() * 80;

    return [

        [5, position],
        [95, position],
        [position, 6],
        [position, 94]

    ][side];

}

// ==============================
// MOVING TARGETS
// ==============================

function spawnTarget(friendly = false) {

    if (!running) return;

    const target = document.createElement("button");

    target.className =
        "target " + (friendly ? "friendly" : "enemy");

    target.type = "button";

    target.textContent = friendly ? "▲" : "◆";

    target.setAttribute(
        "aria-label",
        friendly ? "Verbündetes Raumschiff" : "Hindernis"
    );

    const [x, y] = randomPosition();

    const duration = 5500 + Math.random() * 2500;

    target.style.setProperty("--start-x", x + "%");
    target.style.setProperty("--start-y", y + "%");

    target.style.setProperty(
        "--end-x",
        friendly ? (100 - x) + "%" : "50%"
    );

    target.style.setProperty(
        "--end-y",
        friendly ? (100 - y) + "%" : "50%"
    );

    target.style.setProperty(
        "--duration",
        duration + "ms"
    );

    target.addEventListener("click", () => {

        if (
            !running ||
            Date.now() < blockedUntil
        ) {
            return;
        }

        if (remainingTime() === 0) {

            finishGame(false);
            return;

        }

        target.remove();

        if (friendly) {

            applyPenalty();
            return;

        }

        score++;

        $("score").textContent =
            score + " / " + REQUIRED_TARGETS;

        if (score >= REQUIRED_TARGETS) {

            finishGame(true);

        }

    });

    $("targets").appendChild(target);

    setTimeout(() => {

        target.remove();

    }, duration);

}

// ==============================
// PENALTY
// ==============================

function applyPenalty() {

    blockedUntil = Date.now() + 2000;

    $("map").classList.add("penalty");

    $("warning").textContent =
        "FALSCHES ZIEL – SYSTEM GESPERRT";

    $("warning").hidden = false;

    clearTimeout(warningTimeout);

    warningTimeout = setTimeout(() => {

        $("map").classList.remove("penalty");

        $("warning").hidden = true;

    }, 2000);

}

// ==============================
// START GAME
// ==============================

function startGame() {

    if (!ready || running || finished) return;

    if (!LIVE) {

        endsAt = Date.now() + DURATION;

    } else if (
        missionStatus !== "running" ||
        remainingTime() === 0
    ) {

        finishGame(false);
        return;

    }

    running = true;
    score = 0;

    $("score").textContent = "0 / 8";

    $("intro").hidden = true;

    updateTimer();

    if (!running) return;

    clearInterval(timerInterval);

    timerInterval = setInterval(
        updateTimer,
        100
    );

    spawnTarget(false);
    spawnTarget(true);

    spawnInterval = setInterval(() => {

        spawnTarget(false);

        if (Math.random() < 0.65) {

            spawnTarget(true);

        }

    }, 1600);

}

// ==============================
// STOP GAMEPLAY
// ==============================

function stopGame() {

    running = false;

    clearInterval(spawnInterval);
    clearInterval(timerInterval);
    clearTimeout(warningTimeout);

    $("targets").replaceChildren();

}

// ==============================
// SAVE COMPLETION TO FIREBASE
// ==============================

async function finishGame(success) {

    if (finished || busy) return;

    finished = true;

    stopGame();

    if (success && LIVE) {

        busy = true;

        $("leaveButton").disabled = true;

        showResult(
            true,
            "Ergebnis wird gespeichert …"
        );

        $("resultTitle").textContent =
            "MISSION CONTROL …";

        $("returnButton").disabled = true;

        try {

            const result = await firebase.runTransaction(

                taskRef,

                current => {

                    if (
                        current?.status !== "in-progress" ||
                        current.claimedBy !==
                            auth.currentUser?.uid ||
                        missionStatus !== "running" ||
                        remainingTime() === 0
                    ) {
                        return;
                    }

                    return {

                        ...current,
                        status: "completed"

                    };

                },

                { applyLocally: false }

            );

            if (!result.committed) {

                throw new Error(
                    "Aufgabe konnte nicht abgeschlossen werden."
                );

            }

        } catch (error) {

            console.error(error);

            showResult(
                false,
                "Das Ergebnis konnte nicht gespeichert werden."
            );

            return;

        } finally {

            busy = false;

            $("leaveButton").disabled = false;
            $("returnButton").disabled = false;

        }

    }

    showResult(

        success,

        success
            ? "Alle acht Hindernisse wurden entfernt."
            : "Die Missionszeit ist abgelaufen."

    );

    if (success && LIVE) {

        setTimeout(() => {

            location.replace("../lobby.html");

        }, 2000);

    }

}

// ==============================
// RESULT SCREEN
// ==============================

function showResult(success, message) {

    $("map").hidden = true;

    $("result").hidden = false;

    $("resultTitle").textContent = success
        ? "NAVIGATION WIEDERHERGESTELLT"
        : "MISSION FEHLGESCHLAGEN";

    $("resultTitle").style.color = success
        ? "#75eaff"
        : "#ff414b";

    $("resultMessage").textContent = message;

}

// ==============================
// RETURN TO LOBBY
// ==============================

async function returnToLobby() {

    if (busy) return;

    busy = true;

    stopGame();

    if (
        LIVE &&
        taskRef &&
        missionStatus === "running" &&
        remainingTime() > 0
    ) {

        try {

            await firebase.runTransaction(

                taskRef,

                current => {

                    if (
                        current?.status === "in-progress" &&
                        current.claimedBy === auth.currentUser?.uid
                    ) {

                        return {
                            status: "available"
                        };

                    }

                    return;

                },

                { applyLocally: false }

            );

        } catch (error) {

            console.error(error);

        }

    }

    location.replace(

        LIVE
            ? "../lobby.html"
            : "../lobby.html?preview=1"

    );

}

// ==============================
// BUTTONS
// ==============================

$("startButton").addEventListener(
    "click",
    startGame
);

$("leaveButton").addEventListener(
    "click",
    returnToLobby
);

$("returnButton").addEventListener(
    "click",
    returnToLobby
);

initialize();