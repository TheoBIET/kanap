// The site's few behaviours. No framework, no build.
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

// Header glass once the page scrolls.
const header = document.querySelector("header");
const onScroll = () => header.classList.toggle("scrolled", scrollY > 24);
addEventListener("scroll", onScroll, { passive: true });
onScroll();

// Sections rise in as they enter the screen.
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("in");
        observer.unobserve(entry.target);
      }
    }
  },
  { rootMargin: "0px 0px -10% 0px" },
);
document.querySelectorAll(".reveal").forEach((el, i) => {
  el.style.transitionDelay = `${(i % 3) * 90}ms`;
  observer.observe(el);
});

// Dust in the projector beam.
const dust = document.querySelector(".dust");
if (dust && !reduced) {
  for (let i = 0; i < 28; i++) {
    const speck = document.createElement("i");
    speck.style.left = `${35 + Math.random() * 30}%`;
    speck.style.top = `${20 + Math.random() * 60}%`;
    speck.style.animationDelay = `${-Math.random() * 14}s`;
    speck.style.animationDuration = `${10 + Math.random() * 10}s`;
    dust.append(speck);
  }
}

// The TV on the hero is "driven by a remote": the focus hops across tiles,
// and the D-pad further down lights the key being pressed.
const rows = [...document.querySelectorAll("[data-row]")].map((row) => [...row.children]);
const pad = Object.fromEntries(
  [...document.querySelectorAll("[data-key]")].map((el) => [el.dataset.key, el]),
);
const script = ["right", "right", "right", "down", "left", "ok", "up", "left", "left"];
let pos = { row: 0, col: 0 };
let step = 0;

function show() {
  rows.flat().forEach((tile) => tile.classList.remove("focus"));
  rows[pos.row]?.[pos.col]?.classList.add("focus");
}

function press(key) {
  const el = pad[key];
  if (el) {
    el.classList.add("lit");
    setTimeout(() => el.classList.remove("lit"), 320);
  }
  if (key === "right") pos.col = Math.min(pos.col + 1, rows[pos.row].length - 1);
  if (key === "left") pos.col = Math.max(pos.col - 1, 0);
  if (key === "down") pos.row = Math.min(pos.row + 1, rows.length - 1);
  if (key === "up") pos.row = Math.max(pos.row - 1, 0);
  show();
}

if (rows.length) {
  show();
  if (!reduced) {
    setInterval(() => {
      press(script[step % script.length]);
      step += 1;
    }, 1100);
  }
}

// Show the latest version when GitHub answers; the page works without it.
fetch("https://api.github.com/repos/TheoBIET/kanap/releases/latest")
  .then((response) => (response.ok ? response.json() : null))
  .then((release) => {
    const label = document.querySelector("[data-version]");
    if (release?.tag_name && label) label.textContent = `Free · ${release.tag_name}`;
  })
  .catch(() => {});
