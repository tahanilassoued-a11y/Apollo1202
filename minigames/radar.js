const $ = id => document.getElementById(id);

const TASK = "radar";

const LIVE = new URLSearchParams(location.search)
    .get("live") === "1";

const REQUIRED = 6;

let score = 0;
let ready = false;
let running = false;
let finished = false;
let busy = false;

let endsAt = 0;
let offset = 0;
let blockedUntil = 0;

let auth, db, firebase, taskRef;

let missionStatus;

let frame;
let timerInterval;
let warningTimeout;

let signals = [];

// =================================
// FIREBASE
// =================================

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
            "/tasks/" +
            TASK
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
            (duration.val() || 180000);

        // Use onValue, not get(), for serverTimeOffset.

        await new Promise((resolve, reject) => {

            firebase.onValue(

                firebase.ref(
                    db,
                    ".info/serverTimeOffset"
                ),

                snapshot => {

                    offset = snapshot.val() || 0;
                    resolve();

                },

                reject

            );

        });

        firebase.onValue(
            firebase.ref(db, "mission/status"),
            snapshot => {

                missionStatus = snapshot.val();

                if (
                    missionStatus !== "running" &&
                    !finished &&
                    !busy
                ) {

                    finish(false);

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

            if (!busy && !finished) {
                location.replace("../lobby.html");
            }

        });

        ready = true;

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

        finished = true;

        showResult(
            false,
            "Firebase-Verbindung fehlgeschlagen."
        );

    }

}

// =================================
// SHARED COUNTDOWN
// =================================

function remainingTime() {

    return Math.max(
        0,
        endsAt - Date.now() - offset
    );

}

function updateTimer() {

    const seconds = Math.ceil(
        remainingTime() / 1000
    );

    $("timer").textContent =

        String(Math.floor(seconds / 60))
            .padStart(2, "0")

        + ":" +

        String(seconds % 60)
            .padStart(2, "0");

    $("timer").classList.toggle(
        "danger",
        seconds <= 30
    );

    if (
        seconds === 0 &&
        !finished &&
        !busy
    ) {

        finish(false);

    }

}

// =================================
// CREATE RADAR SIGNALS
// =================================

function createSignal(friendly) {

    const element = document.createElement("button");

    element.type = "button";

    element.className = "signal " +
        (friendly ? "friendly" : "enemy");

    element.textContent = "●";
    element.disabled = true;

    element.setAttribute(
        "aria-label",
        friendly ? "Grünes Signal" : "Rotes Signal"
    );

    const signal = {

        element,
        friendly,

        angle: Math.random() * Math.PI * 2,

        radius: 16 + Math.random() * 25,

        speed: (Math.random() - 0.5) * 0.25,

        visibleUntil: 0,

        expiresAt:
            performance.now() + 12000 +
            Math.random() * 6000

    };

    element.addEventListener("click", () => {

        if (
            !running ||
            element.disabled ||
            Date.now() < blockedUntil
        ) {
            return;
        }

        if (remainingTime() === 0) {

            finish(false);
            return;

        }

        removeSignal(signal);

        if (friendly) {

            penalty();

            createSignal(true);

        } else {

            score++;

            $("score").textContent =
                score + " / " + REQUIRED;

            if (score >= REQUIRED) {

                finish(true);

            } else {

                createSignal(false);

            }

        }

    });

    signals.push(signal);

    $("signals").appendChild(element);

}

function removeSignal(signal) {

    signal.element.remove();

    signals = signals.filter(
        item => item !== signal
    );

}

// =================================
// ROTATING RADAR BEAM
// =================================

let previousFrame = 0;

function animate(time) {

    if (!running) return;

    const delta = previousFrame
        ? Math.min((time - previousFrame) / 1000, 0.05)
        : 0;

    previousFrame = time;

    const beam = (time / 4000) %
        1 * Math.PI * 2;

    $("sweep").style.transform =
        "rotate(" + beam + "rad)";

    for (const signal of [...signals]) {

        if (time > signal.expiresAt) {

            removeSignal(signal);
            createSignal(signal.friendly);
            continue;

        }

        signal.angle += signal.speed * delta;

        const x = 50 +
            Math.sin(signal.angle) * signal.radius;

        const y = 50 -
            Math.cos(signal.angle) * signal.radius;

        signal.element.style.left = x + "%";
        signal.element.style.top = y + "%";

        const distance = Math.atan2(

            Math.sin(signal.angle - beam),
            Math.cos(signal.angle - beam)

        );

        if (Math.abs(distance) < 0.16) {

            signal.visibleUntil = time + 900;

        }

        const visible = time < signal.visibleUntil;

        signal.element.classList.toggle(
            "visible",
            visible
        );

        signal.element.disabled =
            !visible ||
            Date.now() < blockedUntil;

    }

    frame = requestAnimationFrame(animate);

}

// =================================
// WRONG SIGNAL
// =================================

function penalty() {

    blockedUntil = Date.now() + 2000;

    $("radar").classList.add("penalty");

    $("warning").textContent =
        "FALSCHES SIGNAL – 2 SEKUNDEN";

    $("warning").hidden = false;

    clearTimeout(warningTimeout);

    warningTimeout = setTimeout(() => {

        $("warning").hidden = true;

        $("radar").classList.remove("penalty");

    }, 2000);

}

// =================================
// START
// =================================

function start() {

    if (!ready || running || finished) return;

    if (!LIVE) {

        endsAt = Date.now() + 180000;

        timerInterval = setInterval(
            updateTimer,
            100
        );

    } else if (
        remainingTime() === 0 ||
        missionStatus !== "running"
    ) {

        finish(false);
        return;

    }

    running = true;

    $("intro").hidden = true;

    updateTimer();

    if (!running) return;

    for (let i = 0; i < 4; i++) {
        createSignal(false);
    }

    for (let i = 0; i < 3; i++) {
        createSignal(true);
    }

    frame = requestAnimationFrame(animate);

}

function stop() {

    running = false;

    cancelAnimationFrame(frame);

    clearInterval(timerInterval);
    clearTimeout(warningTimeout);

    $("signals").replaceChildren();

    signals = [];

}

// =================================
// COMPLETE MISSION
// =================================

async function finish(success) {

    if (finished || busy) return;

    finished = true;

    stop();

    if (success && LIVE) {

        busy = true;

        $("returnButton").disabled = true;
        $("leaveButton").disabled = true;

        showResult(
            true,
            "Ergebnis wird gespeichert …"
        );

        $("resultTitle").textContent =
            "MISSION CONTROL …";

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
                    "Speichern fehlgeschlagen."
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

            $("returnButton").disabled = false;
            $("leaveButton").disabled = false;

        }

    }

    showResult(

        success,

        success
            ? "Alle sechs Signale wurden erfasst."
            : "Die Missionszeit ist abgelaufen."

    );

    if (success && LIVE) {

        setTimeout(() => {

            location.replace("../lobby.html");

        }, 2000);

    }

}

// =================================
// RESULT
// =================================

function showResult(success, message) {

    $("radar").hidden = true;

    $("result").hidden = false;

    $("resultTitle").textContent = success
        ? "RADARSYSTEM WIEDERHERGESTELLT"
        : "MISSION FEHLGESCHLAGEN";

    $("resultTitle").style.color = success
        ? "#66ff9e"
        : "#ff5151";

    $("resultMessage").textContent = message;

}

// =================================
// RETURN TO CREW
// =================================

async function leave() {

    if (busy) return;

    busy = true;

    stop();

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

$("startButton").addEventListener("click", start);

$("leaveButton").addEventListener("click", leave);

$("returnButton").addEventListener("click", leave);

initialize();