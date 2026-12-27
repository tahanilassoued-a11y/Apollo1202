(() => {
  const intro = document.getElementById("intro");
  const menu = document.getElementById("menu");
  const canvas = document.getElementById("rain");
  const ctx = canvas.getContext("2d");
  const KEY = "apollo-intro-seen";

  let seen = false;
  try { seen = sessionStorage.getItem(KEY) === "1"; } catch (e) {}
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (seen || reduced) return; 

  const SIZE = 16;
  const timers = [];
  let drops = [], frame, start, last = 0, done = false;

  intro.hidden = false;
  menu.classList.add("waiting");
  menu.inert = true; 

  function resize() {
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    drops = Array.from({ length: Math.ceil(innerWidth / SIZE) }, () => ({
      y: Math.random() * -innerHeight,
      speed: 8 + Math.random() * 18,
      threshold: Math.random() 
    }));
  }
  function draw(now) {
    frame = requestAnimationFrame(draw);
    start ??= now;
    const t = now - start;
    if (t < 1000 || now - last < 40) return;
    last = now;

    const density = Math.min(1, 0.2 + (t - 1000) / 2000);
    ctx.fillStyle = "rgba(0,0,0,0.18)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = SIZE + "px monospace";
    ctx.fillStyle = "#39ff6a";

    drops.forEach((d, i) => {
      if (d.threshold > density) return;
      ctx.fillText(Math.random() < 0.5 ? "0" : "1", i * SIZE, d.y);
      d.y += d.speed;
      if (d.y > canvas.height) d.y = Math.random() * -200;
    });
  }

  function finish() {
    if (done) return;
    done = true;
    timers.forEach(clearTimeout);
    try { sessionStorage.setItem(KEY, "1"); } catch (e) {}

    menu.classList.remove("waiting");
    menu.classList.add("revealing");
    menu.inert = false;
    intro.classList.add("out");

    setTimeout(() => {
      cancelAnimationFrame(frame);
      removeEventListener("resize", resize);
      intro.remove();
    }, 1000);
  }

  resize();
  addEventListener("resize", resize);
  document.getElementById("skip").addEventListener("click", finish);
  frame = requestAnimationFrame(draw);
  timers.push(setTimeout(() => intro.classList.add("critical"), 3000));
  timers.push(setTimeout(finish, 4000));
})();