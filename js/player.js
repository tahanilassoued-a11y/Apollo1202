(() => {
  "use strict";

  const $ = id => document.getElementById(id);
  const KEY = "apollo-astronaut";

  const astronaut = {
    nickname: "",
    suitColor: "#f4f6fa",
    accessory: "none"
  };

  const colors = [
    ["Weiß", "#f4f6fa"],
    ["Silber", "#b8c2cc"],
    ["Schwarz", "#23262d"],
    ["Rot", "#e53935"],
    ["Orange", "#fb8c00"],
    ["Gelb", "#fdd835"],
    ["Limettengrün", "#a4e32b"],
    ["Grün", "#2e9d4b"],
    ["Türkis", "#1fbfa5"],
    ["Cyan", "#22d3ee"],
    ["Blau", "#2979ff"],
    ["Dunkelblau", "#1a2f80"],
    ["Lila", "#8e44c9"],
    ["Pink", "#ec3f8c"],
    ["Hellrosa", "#ffb3d1"],
    ["Braun", "#8d5a3b"]
  ];

  const accessories = {
    none: ["Keine", ""],

    crown: ["Krone",
      '<path d="M63 31L58-6l23 18 19-28 19 28 23-18-5 37Z" fill="#ffd740" stroke="#b48121" stroke-width="2"/><circle cx="100" cy="12" r="5" fill="#fff1ba"/>'
    ],

    bow: ["Schleife",
      '<path d="M137 35l-28-18v36ZM137 35l28-18v36Z" fill="#ff5c9d"/><circle cx="137" cy="35" r="8" fill="#d81b60"/>'
    ],

    headphones: ["Kopfhörer",
      '<path d="M28 90C28-12 172-12 172 90" fill="none" stroke="#a9bacc" stroke-width="10"/><g fill="#e55459"><rect x="17" y="72" width="25" height="43" rx="10"/><rect x="158" y="72" width="25" height="43" rx="10"/></g>'
    ],

    antenna: ["Antenne",
      '<path d="M100 22V-6" stroke="#b8c2cc" stroke-width="6"/><circle cx="100" cy="-9" r="9" fill="#ff5b50"/>'
    ],

    star: ["Stern",
      '<path d="M145 8l8 18 20 2-15 13 4 20-17-10-17 10 4-20-15-13 20-2Z" fill="#ffe14a"/>'
    ],

    horns: ["Teufelshörner",
      '<path d="M55 42Q30 15 45-10Q52 18 80 26ZM145 42q25-27 10-52-7 28-35 36Z" fill="#e53935"/>'
    ],

    halo: ["Heiligenschein",
      '<ellipse cx="100" cy="4" rx="42" ry="11" fill="none" stroke="#ffe27a" stroke-width="7"/>'
    ],

    cat: ["Katzenohren",
      '<path d="M42 55L45-5l43 30ZM158 55l-3-60-43 30Z" fill="#a2afbf" stroke="#495665" stroke-width="3"/><path d="M52 35V13l20 14ZM148 35V13l-20 14Z" fill="#ff97bf"/>'
    ],

    cowboy: ["Cowboyhut",
      '<path d="M68 33L72-10q28 14 56 0l4 43Z" fill="#ad7950"/><ellipse cx="100" cy="34" rx="78" ry="11" fill="#815032"/>'
    ],

    flowers: ["Blumenkranz",
      [[45,50],[62,32],[87,23],[113,23],[138,32],[155,50]]
        .map(([x,y],i) =>
          `<circle cx="${x}" cy="${y}" r="12" fill="${i%2 ? "#ff7eb6" : "#c792ff"}"/>
           <circle cx="${x}" cy="${y}" r="4" fill="#ffe14a"/>`
        ).join("")
    ],

    glasses: ["Sonnenbrille",
      '<g fill="#050505" stroke="#ffd740" stroke-width="3"><rect x="48" y="77" width="47" height="24" rx="9"/><rect x="105" y="77" width="47" height="24" rx="9"/><path d="M95 85h10"/></g>'
    ]
  };

  const reduced = () =>
    matchMedia("(prefers-reduced-motion: reduce)").matches;

  const wait = ms =>
    new Promise(resolve => setTimeout(resolve, reduced() ? 0 : ms));

  let busy = false;

  // ==========================================
  // FIREBASE PLAYER REGISTRATION
  // ==========================================

  async function registerPlayer(profile) {

    if (!navigator.onLine) {
      throw new Error("offline");
    }

    const { auth, db } = await import("./firebase.js");

    const { signInAnonymously } = await import(
      "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js"
    );

    const { ref, set, serverTimestamp } = await import(
      "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js"
    );

    await auth.authStateReady();

    let user = auth.currentUser;

    if (user && !user.isAnonymous) {
      throw new Error("admin-session");
    }

    if (!user) {
      const result = await signInAnonymously(auth);
      user = result.user;
    }

    await set(ref(db, "players/" + user.uid), {
      nickname: profile.nickname,
      suitColor: profile.suitColor,
      accessory: profile.accessory,
      updatedAt: serverTimestamp()
    });

    console.log("Player registered:", user.uid);

    return user.uid;
  }

  function registrationError(error) {

    if (error.message === "admin-session") {
      return "Bitte öffne die Spielerseite in einem privaten Browserfenster.";
    }

    if (
      error.message === "offline" ||
      error.code === "auth/network-request-failed"
    ) {
      return "Keine Internetverbindung.";
    }

    if (error.code === "auth/operation-not-allowed") {
      return "Anonyme Anmeldung ist nicht aktiviert.";
    }

    if (String(error.code || error.message)
        .toLowerCase().includes("permission")) {
      return "Registrierung verweigert. Prüfe die Firebase-Regeln.";
    }

    return "Registrierung fehlgeschlagen. Bitte erneut versuchen.";
  }

  // ==========================================
  // AVATAR CUSTOMISATION
  // ==========================================

  function apply() {

    document.documentElement.style.setProperty(
      "--suit", astronaut.suitColor
    );

    $("layer").innerHTML =
      accessories[astronaut.accessory][1];

    $("tag").textContent = astronaut.nickname;
    $("tag").hidden = !astronaut.nickname;

    $("charcount").textContent =
      $("name").value.length + "/16";

    $("color-label").textContent =
      colors.find(([,hex]) =>
        hex === astronaut.suitColor
      )?.[0] || "";

    document.querySelectorAll("[data-key]").forEach(b => {
      b.setAttribute(
        "aria-pressed",
        String(astronaut[b.dataset.key] === b.dataset.value)
      );
    });
  }

  function option(parent, key, value, label) {

    const b = document.createElement("button");

    b.type = "button";
    b.dataset.key = key;
    b.dataset.value = value;
    b.setAttribute("aria-label", label);
    b.title = label;

    b.addEventListener("click", () => {
      if (!busy) {
        astronaut[key] = value;
        apply();
      }
    });

    $(parent).append(b);

    return b;
  }

  colors.forEach(([label, hex]) => {
    option("colors", "suitColor", hex, label)
      .style.backgroundColor = hex;
  });

  Object.entries(accessories).forEach(([id, [label, svg]]) => {

    const b = option("accessories", "accessory", id, label);

    const helmet =
      '<circle cx="100" cy="90" r="55" fill="#1e3749" stroke="#6b879b" stroke-width="2"/>' +
      '<ellipse cx="100" cy="94" rx="40" ry="33" fill="#09121f" stroke="#466479" stroke-width="2"/>';

    b.innerHTML =
      `<svg viewBox="10 -24 180 174" aria-hidden="true">
        ${helmet}${svg}
       </svg><span>${label}</span>`;
  });

  // Restore previous avatar

  try {
    const saved = JSON.parse(localStorage.getItem(KEY));

    if (typeof saved?.nickname === "string") {
      astronaut.nickname = saved.nickname.slice(0,16);
    }

    if (colors.some(([,hex]) => hex === saved?.suitColor)) {
      astronaut.suitColor = saved.suitColor;
    }

    if (Object.hasOwn(accessories, saved?.accessory)) {
      astronaut.accessory = saved.accessory;
    }
  } catch {}

  $("name").value = astronaut.nickname;

  $("name").addEventListener("input", () => {
    astronaut.nickname = $("name").value.trim();
    $("error").textContent = "";
    $("name").removeAttribute("aria-invalid");
    apply();
  });

  apply();

  // ==========================================
  // IMAGE VERIFICATION
  // ==========================================

  const missing = new Set();

  function report(src) {
    missing.add(src);
    $("missing").hidden = false;
    $("missing").textContent =
      "Fehlende Bilder: " + [...missing].join(", ");
  }

  [$("open"), $("upper")].forEach(img => {

    const fail = () => {
      img.hidden = true;
      report(img.getAttribute("src"));
    };

    img.addEventListener("error", fail, { once:true });

    if (img.complete && !img.naturalWidth) {
      fail();
    }
  });

  const bg = new Image();

  bg.onerror = () =>
    report("assets/images/player-background.png");

  bg.src = "assets/images/player-background.png";

  // Opening animation

  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      $("stage").classList.add("ready");
    });
  });

  // ==========================================
  // CONFIRM ASTRONAUT
  // ==========================================

  $("controls").addEventListener("submit", async e => {

    e.preventDefault();

    if (busy) return;

    astronaut.nickname = $("name").value.trim();

    if (!astronaut.nickname) {
      $("error").textContent = "Bitte gib einen Namen ein.";
      $("name").setAttribute("aria-invalid", "true");
      $("name").focus();
      return;
    }

    busy = true;
    apply();

    const confirmButton = $("confirm");
    const originalLabel = confirmButton.innerHTML;

    confirmButton.textContent = "Verbindung wird hergestellt …";
    $("controls").inert = true;

    // Register the player BEFORE starting the animation.

    try {
      await registerPlayer({ ...astronaut });
    } catch (error) {

      console.error("Firebase registration:", error);

      $("controls").inert = false;
      busy = false;

      confirmButton.innerHTML = originalLabel;

      $("error").textContent = registrationError(error);

      $("error").scrollIntoView({
        block: "center",
        behavior: reduced() ? "instant" : "smooth"
      });

      return;
    }

    confirmButton.innerHTML = originalLabel;

    try {
      localStorage.setItem(KEY, JSON.stringify(astronaut));
    } catch {}

    // ========================================
    // TWO-HAND CLOSING ANIMATION
    // ========================================

    const scene = $("scene");

    if (
      scene.getBoundingClientRect().top < 0 ||
      scene.getBoundingClientRect().bottom > innerHeight
    ) {

      scene.scrollIntoView({
        behavior: reduced() ? "instant" : "smooth",
        block: "center"
      });

      await wait(450);
    }

    const box = scene.getBoundingClientRect();

    const w = box.width;
    const h = box.height;
    const x = box.left;
    const y = Math.max(0, Math.min(box.top, innerHeight - h));

    scene.style.setProperty("--w", w + "px");
    scene.style.setProperty("--h", h + "px");
    scene.style.setProperty("--x", x + "px");
    scene.style.setProperty("--y", y + "px");

    scene.style.setProperty(
      "--dx", (innerWidth / 2 - x - w / 2) + "px"
    );

    scene.style.setProperty(
      "--dy", (innerHeight / 2 - y - h / 2) + "px"
    );

    $("stage").style.minHeight = h + "px";

    $("creator").classList.add("launching");

    scene.classList.add("flying", "closing");

    await wait(2650);
    // Redirect to team lobby
    window.location.replace("lobby.html");


  });

  // Return to customisation

  $("edit").addEventListener("click", () => {

    $("loading").hidden = true;
    $("creator").hidden = false;

    $("creator").classList.remove("launching");

    $("scene").classList.remove("flying", "closing");
    $("scene").removeAttribute("style");

    $("stage").style.minHeight = "";
    $("controls").inert = false;

    busy = false;

    scrollTo(0,0);

    $("name").focus({ preventScroll:true });
  });

})();