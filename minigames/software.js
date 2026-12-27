import { connectMission } from "./mission_link.js";

export const ROUNDS = [
  {
    question: "Wann und wo wurde Margaret Hamilton geboren?",
    code: "DOSSIER: MARGARET HAMILTON\nDATENFELD: GEBURT",
    choices: [
      "17. August 1936 in Paoli, Indiana",
      "17. August 1938 in Boston",
      "17. August 1936 in New York",
      "17. August 1958 in Paoli, Indiana"
    ],
    correct: 0,
    explanation: "Margaret Hamilton wurde am 17. August 1936 in Paoli, Indiana, geboren."
  },
  {
    question: "Was studierte Margaret Hamilton am Earlham College?",
    code: "EARLHAM COLLEGE\nABSCHLUSSJAHR: 1958",
    choices: [
      "Physik und Informatik",
      "Mathematik und Philosophie",
      "Ingenieurwesen und Physik",
      "Mathematik und Medizin"
    ],
    correct: 1,
    explanation: "1958 schloss sie ihr Studium in Mathematik und Philosophie ab."
  },
  {
    question: "Welche wichtige Aufgabe übernahm sie im Apollo-Programm?",
    code: "APOLLO-PROGRAMM\nAPOLLO 11 · 20. JULI 1969",
    choices: [
      "Sie entwickelte die Rakete.",
      "Sie leitete die Apollo-Softwareentwicklung.",
      "Sie war für die Funkverbindungen zuständig.",
      "Sie trainierte die Astronauten."
    ],
    correct: 1,
    explanation: "Sie leitete die Entwicklung der Software für die Apollo-Missionen."
  },
  {
    question: "Was war die entscheidende Lösung beim 1202-Alarm?",
    code: "ALARMCODE: 1202\nSTATUS: COMPUTERÜBERLASTUNG",
    choices: [
      "Alle Programme wurden gleichzeitig ausgeführt.",
      "Der Computer wurde ausgeschaltet.",
      "Wichtige Aufgaben wurden priorisiert und kritische Berechnungen fortgesetzt.",
      "Die Mondlandung wurde sofort abgebrochen."
    ],
    correct: 2,
    explanation: "Die Software priorisierte wichtige Aufgaben, darunter Navigation und Landungssteuerung. Das zeigte die Bedeutung fehlertoleranter, zuverlässiger Software."
  }
];

export function randomizedChoices(round, random = Math.random) {
  const values = round.choices.map((text, index) => ({
    text,
    correct: index === round.correct
  }));

  for (let i = values.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [values[i], values[j]] = [values[j], values[i]];
  }

  return values;
}

function mount() {
  const $ = id => document.getElementById(id);

  let index = 0;
  let score = 0;
  let locked = true;
  let pendingTimer;
  let answerButtons = [];
  let mission;

  function setProgress() {
    const progress = Math.round(index / ROUNDS.length * 100);

    $("counter").textContent =
      `${index} / ${ROUNDS.length} BEANTWORTET · ${score} PUNKTE`;

    $("loadValue").textContent = progress + " %";
    $("loadBar").style.width = progress + "%";
    $("loadBar").style.background = "#75f4a8";

    $("systemState").textContent =
      index === ROUNDS.length ? "QUIZ ABGESCHLOSSEN" : "QUIZ AKTIV";

    $("gameArea").classList.toggle(
      "recovered",
      index === ROUNDS.length
    );
  }

  function lock(value) {
    locked = value;
    answerButtons.forEach(button => {
      button.disabled = value;
    });
  }

  function showRound() {
    if (index >= ROUNDS.length) return;

    const round = ROUNDS[index];

    $("prompt").textContent = round.question;
    $("code").textContent = round.code;

    $("feedback").textContent = "";
    $("feedback").classList.remove("correct");

    $("choices").replaceChildren();

    answerButtons = randomizedChoices(round).map((answer, i) => {
      const button = document.createElement("button");

      button.type = "button";
      button.className = "choice";
      button.disabled = locked;
      button.dataset.correct = String(answer.correct);

      const key = document.createElement("span");
      key.className = "key";
      key.textContent = String.fromCharCode(65 + i);

      const code = document.createElement("code");
      code.textContent = answer.text;

      button.append(key, code);

      button.addEventListener("click", () => choose(button, answer));

      $("choices").append(button);

      return button;
    });

    setProgress();
  }

  function choose(button, answer) {
    if (locked || !mission.isActive()) return;

    lock(true);

    const feedback = $("feedback");
    const explanation = ROUNDS[index].explanation;

    if (answer.correct) {
      score++;
      button.classList.add("correct");
      feedback.classList.add("correct");
      feedback.textContent = "✓ RICHTIG · " + explanation;
    } else {
      button.classList.add("wrong");

      const correctButton = answerButtons.find(
        item => item.dataset.correct === "true"
      );

      if (correctButton) correctButton.classList.add("correct");

      feedback.classList.remove("correct");
      feedback.textContent = "✕ FALSCH · " + explanation;
    }

    index++;
    setProgress();

    pendingTimer = setTimeout(() => {
      if (!mission.isActive()) return;

      if (index >= ROUNDS.length) {
        mission.win();
        return;
      }

      showRound();
      lock(false);
    }, 1400);
  }

  showRound();

  mission = connectMission({
    task: "software",

    successTitle: "QUIZ ABGESCHLOSSEN",

    successMessage: () =>
      `Du hast ${score} von ${ROUNDS.length} Fragen richtig beantwortet. Die Mission wurde gespeichert.`,

    onStart() {
      lock(false);
    },

    onStop() {
      clearTimeout(pendingTimer);
      lock(true);
    }
  });
}

if (typeof document !== "undefined") mount();