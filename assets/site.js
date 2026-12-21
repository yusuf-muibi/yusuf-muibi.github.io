// Sends real requests to the JSON files in /api and shows the real reply.
const body = document.getElementById("body");
const statusLine = document.getElementById("status");
const routes = [...document.querySelectorAll("[data-route]")];
let latest = 0;

function escape(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function paint(text) {
  body.innerHTML = escape(text)
    .replace(/^(\s*)("[^"\n]+")(?=:)/gm, '$1<span class="k">$2</span>')
    .replace(/: (\d+)(?=,?$)/gm, ': <span class="n">$1</span>');
}

async function request(link) {
  const ticket = ++latest;
  routes.forEach((r) => r.toggleAttribute("aria-current", false));
  link.setAttribute("aria-current", "true");
  const started = performance.now();
  try {
    const reply = await fetch(link.href, { cache: "no-store" });
    const text = await reply.text();
    if (ticket !== latest) return;
    if (!reply.ok) throw new Error(`HTTP ${reply.status}`);
    const ms = Math.round(performance.now() - started);
    statusLine.className = "good";
    statusLine.textContent = `${reply.status} OK, ${new Blob([text]).size} bytes in ${ms} ms`;
    paint(text);
    body.parentElement.scrollTop = 0;
  } catch (error) {
    if (ticket !== latest) return;
    statusLine.className = "bad";
    statusLine.textContent = `Request failed (${error.message}). Check your connection and pick the route again.`;
  }
}

routes.forEach((link) =>
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    request(link);
  })
);
paint(body.textContent);

// Mark the section being read in the side menu.
const menu = [...document.querySelectorAll('nav li a[href^="#"]')];
const targets = menu.map((a) => document.querySelector(a.hash));
function mark() {
  let current = -1;
  targets.forEach((t, i) => { if (t.getBoundingClientRect().top < innerHeight * 0.35) current = i; });
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 2) current = targets.length - 1;
  menu.forEach((a, i) => a.classList.toggle("here", i === current));
}
addEventListener("scroll", mark, { passive: true });
mark();
