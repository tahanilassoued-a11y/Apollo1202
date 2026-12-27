import { connectMission } from "./mission_link.js";

const STAGES = [
  {
    label: "SYSTEMCHECK 01 / 03",
    title: "PROTECT THE LANDING",
    icon: "⌖",
    load: "126%",
    loadWidth: "100%",
    caption: "ZU VIELE AUFGABEN",
    brief: "Der Computer verarbeitet mehrere Aufgaben: Bilder, Funksignale, Daten und weitere Prozesse. In deiner Präsentation sind zwei Aufgaben ausdrücklich als Priorität markiert.",
    instruction: "Wähle genau die ZWEI priorisierten Aufgaben.",
    type: "multi",
    limit: 2,
    correct: ["navigation", "landing"],
    hint: "Tipp: Schau auf den Abschnitt „Priorität“ in deinem Missionsbriefing.",
    success: "Richtig. Navigation und Landungssteuerung sind die beiden Prioritäten aus deiner Präsentation.",
    cards: [
      { id: "images", icon: "▧", name: "Bilder verarbeiten", meta: "BILDVERARBEITUNG" },
      { id: "radio", icon: "⌁", name: "Funksignale analysieren", meta: "SIGNALANALYSE" },
      { id: "data", icon: "▤", name: "Daten berechnen", meta: "DATENVERARBEITUNG" },
      { id: "other", icon: "＋", name: "Weitere Aufgaben", meta: "ZUSÄTZLICHE PROZESSE" },
      { id: "navigation", icon: "⌖", name: "Navigation", meta: "PRIORITÄT" },
      { id: "landing", icon: "△", name: "Landung steuern", meta: "PRIORITÄT" }
    ]
  },
  {
    label: "SYSTEMCHECK 02 / 03",
    title: "PREVENT THE ERROR",
    icon: "◇",
    load: "96%",
    loadWidth: "76%",
    caption: "SYSTEM WIRD STABILISIERT",
    brief: "Ein wichtiger Gedanke aus Margaret Hamiltons Arbeit war Fehlerprävention. Deine Präsentation fasst ihn so zusammen: „Fehler vermeiden statt korrigieren“.",
    instruction: "Welche Vorgehensweise passt zu diesem Prinzip?",
    type: "single",
    correct: ["prevent"],
    hint: "Tipp: Achte auf den Unterschied zwischen „vermeiden“ und „korrigieren“.",
    success: "Genau. Fehlerprävention bedeutet, Fehler möglichst zu verhindern, bevor sie auftreten.",
    cards: [
      { id: "repair", icon: "↺", name: "Erst reagieren, wenn ein Fehler auftritt", meta: "FEHLER DANACH KORRIGIEREN" },
      { id: "prevent", icon: "✓", name: "Fehler möglichst vorher verhindern", meta: "FEHLERPRÄVENTION" }
    ]
  },
  {
    label: "SYSTEMCHECK 03 / 03",
    title: "BUILD RELIABLE SOFTWARE",
    icon: "▣",
    load: "72%",
    loadWidth: "48%",
    caption: "SYSTEM STABIL",
    brief: "Deine Präsentation stellt Software Engineering als neue Disziplin vor. Dazu nennt sie Fehlertoleranz, zuverlässige Software und Universal Systems Language.",
    instruction: "Wähle alle DREI Begriffe aus deinem Präsentationsabschnitt.",
    type: "multi",
    limit: 3,
    correct: ["fault", "reliable", "language"],
    hint: "Tipp: Die drei gesuchten Begriffe stehen direkt im Missionsbriefing.",
    success: "Richtig. Du hast die drei Konzepte aus deiner Präsentation erkannt.",
    cards: [
      { id: "fault", icon: "◈", name: "Fehlertoleranz", meta: "FAULT TOLERANCE" },
      { id: "reliable", icon: "✓", name: "Zuverlässige Software", meta: "RELIABLE SOFTWARE" },
      { id: "language", icon: "⌘", name: "Universal Systems Language", meta: "SYSTEMSPRACHE" },
      { id: "graphics", icon: "▧", name: "Mehr Bildschirmfarben", meta: "NICHT IM DOSSIER" },
      { id: "speed", icon: "»", name: "Höhere Raketen-Geschwindigkeit", meta: "NICHT IM DOSSIER" }
    ]
  }
];

function mount() {
  const $ = id => document.getElementById(id);
  const selected = new Set();
  let stageIndex = 0;
  let score = 0;
  let locked = true;
  let transitionTimer;
  let cardButtons = [];
  let mission;

  function updateCounter() {
    $("counter").textContent = `${Math.min(stageIndex, STAGES.length)} / ${STAGES.length} SYSTEMCHECKS`;
  }

  function setLocked(value) {
    locked = value;
    cardButtons.forEach(button => { button.disabled = value; });
    $("confirmButton").disabled = value || selected.size === 0;
  }

  function updateSelectionCount(stage) {
    const count = selected.size;
    const required = stage.type === "multi" ? stage.limit : 1;
    $("selectionCount").textContent = `${count} ausgewählt · ${required} ${stage.type === "multi" ? "benötigt" : "Antwort"}`;
    $("confirmButton").disabled = locked || count === 0;
  }

  function renderStage() {
    const stage = STAGES[stageIndex];
    selected.clear();
    cardButtons = [];

    $("stageLabel").textContent = stage.label;
    $("stageTitle").textContent = stage.title;
    $("stageIcon").textContent = stage.icon;
    $("stageBrief").textContent = stage.brief;
    $("stageInstruction").textContent = stage.instruction;
    $("systemLoad").textContent = stage.load;
    $("loadCaption").textContent = stage.caption;
    $("loadBar").style.width = stage.loadWidth;
    $("loadBar").style.background = stageIndex === 0
      ? "linear-gradient(90deg, #e99b58, #ff6268)"
      : "linear-gradient(90deg, #3cbf83, #72f0aa)";
    $("systemState").textContent = stageIndex === 0 ? "ÜBERLASTUNG ERKANNT" : "SYSTEMPRÜFUNG AKTIV";
    $("gameArea").classList.toggle("is-alert", stageIndex === 0);
    $("feedback").textContent = "";
    $("feedback").className = "feedback";
    $("taskGrid").replaceChildren();
    $("confirmButton").textContent = "ENTSCHEIDUNG BESTÄTIGEN  →";

    stage.cards.forEach(card => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "task-card";
      button.setAttribute("aria-pressed", "false");
      button.dataset.id = card.id;

      const icon = document.createElement("span");
      icon.className = "task-icon";
      icon.textContent = card.icon;
      const name = document.createElement("span");
      name.className = "task-name";
      name.textContent = card.name;
      const meta = document.createElement("span");
      meta.className = "task-meta";
      meta.textContent = card.meta;
      button.append(icon, name, meta);

      button.addEventListener("click", () => toggleCard(button, card.id, stage));
      $("taskGrid").append(button);
      cardButtons.push(button);
    });

    setLocked(false);
    updateSelectionCount(stage);
    updateCounter();
  }

  function toggleCard(button, id, stage) {
    if (locked || !mission?.isActive()) return;

    if (selected.has(id)) {
      selected.delete(id);
      button.setAttribute("aria-pressed", "false");
    } else {
      const max = stage.type === "multi" ? stage.limit : 1;
      if (selected.size >= max) {
        $("feedback").textContent = `Du kannst maximal ${max} auswählen.`;
        $("feedback").className = "feedback";
        return;
      }
      selected.add(id);
      button.setAttribute("aria-pressed", "true");
    }

    $("feedback").textContent = "";
    $("feedback").className = "feedback";
    updateSelectionCount(stage);
  }

  function isCorrect(stage) {
    if (selected.size !== stage.correct.length) return false;
    return stage.correct.every(id => selected.has(id));
  }

  function confirmDecision() {
    if (locked || !mission?.isActive()) return;
    const stage = STAGES[stageIndex];

    if (!isCorrect(stage)) {
      $("feedback").textContent = stage.hint;
      $("feedback").className = "feedback bad";
      return;
    }

    score++;
    setLocked(true);
    $("feedback").textContent = `✓ ${stage.success}`;
    $("feedback").className = "feedback good";
    cardButtons.forEach(button => {
      if (stage.correct.includes(button.dataset.id)) button.classList.add("is-correct");
    });
    stageIndex++;
    updateCounter();

    transitionTimer = setTimeout(() => {
      if (!mission?.isActive()) return;
      if (stageIndex >= STAGES.length) {
        mission.win();
        return;
      }
      renderStage();
    }, 1250);
  }

  $("confirmButton").addEventListener("click", confirmDecision);

  mission = connectMission({
    task: "communication",
    successTitle: "MISSION CONTROL RESTORED",
    successMessage: () => `Alle ${STAGES.length} Systemchecks abgeschlossen. ${score} von ${STAGES.length} Entscheidungen waren richtig. Du hast die Prioritäten und Grundideen aus der Präsentation erkannt.`,
    onStart() {
      $("gamePanel").hidden = false;
      renderStage();
    },
    onStop() {
      clearTimeout(transitionTimer);
      setLocked(true);
    }
  });
}

if (typeof document !== "undefined") mount();
