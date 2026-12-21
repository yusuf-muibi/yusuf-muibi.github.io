// The pauses are staged so the page can be read as it prints. The numbers are measured.
window.siteReady = true;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const root = document.documentElement;
const motion = root.classList.contains("motion");
const FRAMES = "|/-\\";
const ROUTES = $$("[data-route]").map((a) => a.dataset.route);

let skipping = !motion;
let waiting = 0; // parts on screen that have not finished printing
// When the reader scrolls ahead of the typing, stop typing and show the text.
const hurry = () => skipping || waiting > 2;
const pause = (ms) => (hurry() ? Promise.resolve() : new Promise((done) => setTimeout(done, ms)));
const bar = { job: $("#job"), where: $("#where"), up: $("#up") };

async function getFile(name) {
  const started = performance.now();
  const reply = await fetch(`api/${name}.json`, { cache: "no-store" });
  const text = await reply.text();
  if (!reply.ok) throw new Error(`HTTP ${reply.status}`);
  return { text, status: reply.status, bytes: new Blob([text]).size, ms: Math.max(1, Math.round(performance.now() - started)) };
}

async function type(element, speed = 28) {
  const text = element.textContent;
  if (hurry()) return element.classList.remove("unprinted");
  // Keep the full text in place, so the layout never jumps and screen readers get all of it.
  const shown = document.createElement("span");
  const rest = document.createElement("span");
  shown.className = "typing";
  rest.className = "untyped";
  rest.textContent = text;
  element.replaceChildren(shown, rest);
  element.classList.remove("unprinted");
  for (let i = 1; i <= text.length && !hurry(); i++) {
    shown.textContent = text.slice(0, i);
    rest.textContent = text.slice(i);
    await pause(speed);
  }
  element.textContent = text;
}

/* Start up: really request every file, and report what came back. */
async function boot() {
  const screen = $("#boot pre");
  const skip = () => { skipping = true; };
  addEventListener("keydown", skip, { once: true });
  addEventListener("pointerdown", skip, { once: true });
  const began = performance.now();
  let log = "";
  const line = (text) => { log += text + "\n"; screen.textContent = log; };

  const narrow = innerWidth < 600;
  line("yusuf_muibi: starting");
  await pause(350);
  let bytes = 0, failed = 0;
  for (const name of ROUTES) {
    const label = (narrow ? `${name} `.padEnd(13, ".") : `GET /api/${name}.json `.padEnd(28, ".")) + " ";
    const request = getFile(name).catch((error) => ({ error }));
    for (let i = 0; i < 5 && !skipping; i++) {
      screen.textContent = log + label + FRAMES[i % 4];
      await pause(60);
    }
    // Skipping must never leave a visitor waiting on a slow connection.
    const file = await Promise.race([request, new Promise((done) => setTimeout(() => done({ error: true }), skipping ? 0 : 3000))]);
    if (file.error) { failed++; line(label + "no reply"); continue; }
    bytes += file.bytes;
    line(`${label}${file.status}  ${String(file.bytes).padStart(5)} bytes  ${file.ms} ms`);
  }
  await pause(150);
  line(failed ? `${failed} files did not load, using the printed copy` : `${ROUTES.length} files, ${bytes} bytes, all parsed`);
  await pause(250);
  line(`ready in ${Math.round(performance.now() - began)} ms`);
  await pause(550);
  removeEventListener("keydown", skip);
  removeEventListener("pointerdown", skip);
  root.classList.remove("booting");
}

/* Print each part of the page when it is first reached. */
const parts = [];
function prepare() {
  const groups = $$("main > header, main > section > h2, main > section > p, main > section > article, #roadmap tr, #experiments tr, #experiments .facts, #background .case, #contact .links");
  for (const group of groups) {
    let blocks = [group];
    if (group.matches("header, article")) blocks = $$(":scope > *:not(.split):not(.case), :scope > .split > .trace, :scope > .split > .notes > *, :scope > .case > *", group);
    else if (group.matches(".case")) blocks = [...group.children];
    blocks.forEach((b) => b.classList.add("unprinted"));
    parts.push({ group, blocks });
  }
}

let queue = Promise.resolve();
async function print({ group, blocks }) {
  const name = group.closest("article, section, header").id;
  let count = 0;
  for (const block of blocks) {
    bar.job.textContent = `${FRAMES[count % 4]} printing ${name || "case"} ${++count}/${blocks.length}`;
    if (block.matches("h1, h2, h3")) await type(block, block.matches("h1") ? 55 : 22);
    else { block.classList.remove("unprinted"); await pause(75); }
    if (block.matches(".trace") && !runs.has(block)) run(block);
  }
  bar.job.textContent = "idle";
}

/* Run one request through its steps. `stop` is the step that refuses it. */
const runs = new WeakMap();
async function run(trace, stop = null) {
  const id = (runs.get(trace) || 0) + 1;
  runs.set(trace, id);
  const current = () => runs.get(trace) === id;
  const steps = $$("li", trace);
  const out = $(".out", trace);
  const verdict = $(".verdict", trace);
  steps.forEach((s) => (s.className = "wait"));
  out.className = "out busy";
  out.textContent = "";
  verdict.textContent = stop ? `Testing ${stop.dataset.test}` : "Running a valid request";
  const wait = (ms) => new Promise((done) => setTimeout(done, motion ? ms : 0));
  await wait(250);
  for (const step of steps) {
    for (let i = 0; i < 5; i++) {
      if (!current()) return;
      step.className = "busy";
      step.dataset.spin = FRAMES[i % 4];
      await wait(65);
    }
    if (!current()) return;
    const last = step === steps[steps.length - 1];
    step.className = step === stop ? "refused" : "done";
    if (step === stop || last) {
      // Some refusals still end in a normal reply: only the steps in between are skipped.
      if (step === stop && "stillReplies" in step.dataset) steps[steps.length - 1].className = "done";
      out.className = step === stop ? "out bad" : "out";
      out.textContent = `${step.dataset.status} ${step.dataset.reply}`;
      verdict.textContent = step === stop ? `Refused on purpose. You tested ${step.dataset.test}.` : "Request succeeded";
      return;
    }
  }
}

/* Console */
const body = $("#body");
const statusLine = $("#status");
const links = $$("[data-route]");
let latest = 0;

const escape = (t) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const paint = (t) => escape(t)
  .replace(/^(\s*)("[^"\n]+")(?=:)/gm, '$1<span class="k">$2</span>')
  .replace(/: ([\d.]+)(?=,?$)/gm, ': <span class="n">$1</span>');

function say(status, text, tone = "") {
  latest++;
  statusLine.className = tone;
  statusLine.textContent = status;
  body.textContent = text;
  body.parentElement.scrollTop = 0;
}

async function get(name) {
  const ticket = ++latest;
  const wait = (ms) => new Promise((done) => setTimeout(done, motion ? ms : 0));
  links.forEach((l) => (l.dataset.route === name ? l.setAttribute("aria-current", "true") : l.removeAttribute("aria-current")));
  statusLine.className = "";
  body.textContent = "";
  statusLine.textContent = `requesting /api/${name}.json`;
  try {
    const [file] = await Promise.all([getFile(name), wait(300)]);
    if (ticket !== latest) return;
    statusLine.className = "good";
    statusLine.textContent = `${file.status} OK, ${file.bytes} bytes in ${file.ms} ms`;
    const lines = file.text.split("\n");
    for (let i = 1; i <= Math.min(lines.length, 16) && motion; i++) {
      if (ticket !== latest) return;
      body.innerHTML = paint(lines.slice(0, i).join("\n"));
      await wait(28);
    }
    if (ticket !== latest) return;
    body.innerHTML = paint(file.text);
  } catch (error) {
    if (ticket !== latest) return;
    statusLine.className = "bad";
    statusLine.textContent = `Request failed (${error.message}). Check your connection and try again.`;
  }
}

const HELP = `get <file>            ${ROUTES.join(", ")}
run <project>         send a request through a project
run <project> <code>  test a bad request, for example: run penvia 401
open <section>        jump to a section
clear                 empty this screen`;

function execute(line) {
  const [verb, noun, code] = line.trim().toLowerCase().split(/\s+/);
  const traces = $$("[data-trace]");
  if (!verb) return;
  if (verb === "help") return say("help", HELP);
  if (verb === "clear") return say("ready", "");
  if (verb === "whoami") return get("profile");
  if (verb === "get" && noun) {
    const name = noun.replace(/^\/?(api\/)?/, "").replace(/\.json$/, "");
    return ROUTES.includes(name) ? get(name) : say("404", `No file called ${name}. Try: ${ROUTES.join(", ")}`, "bad");
  }
  if (verb === "run") {
    const trace = traces.find((t) => t.dataset.trace === noun);
    if (!trace) return say("Project not found", `Try: ${traces.map((t) => `run ${t.dataset.trace}`).join(", ")}`, "bad");
    const stop = code ? $$("li", trace).find((s) => s.dataset.code === code && $("button", s)) : null;
    if (code && !stop && code !== "200") return say("Code not found", `${noun} does not refuse this request with ${code}.`, "bad");
    say(`running ${noun}`, "The result is in the project below.");
    jump(trace);
    return run(trace, stop);
  }
  if (verb === "open" && noun) {
    const target = document.getElementById(noun);
    return target && target.closest("main") ? jump(target) : say("Section not found", "Try: projects, experiments, delivery, roadmap, background, contact", "bad");
  }
  say("Command not found", `${verb} is not a command here. Type help to see what is.`, "bad");
}

function jump(target) {
  target.scrollIntoView({ behavior: motion ? "smooth" : "auto", block: target.matches(".trace") ? "center" : "start" });
}

function wire() {
  body.innerHTML = paint(body.textContent);
  links.forEach((link) => link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    get(link.dataset.route);
  }));
  const history = [];
  let position = 0;
  const input = $("#command");
  $("#prompt").hidden = false;
  $("#prompt").addEventListener("submit", (event) => {
    event.preventDefault();
    if (input.value.trim()) history.push(input.value);
    position = history.length;
    execute(input.value);
    input.value = "";
  });
  input.addEventListener("keydown", (event) => {
    const move = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (!move) return;
    event.preventDefault();
    position = Math.max(0, Math.min(history.length, position + move));
    input.value = history[position] || "";
  });
  $$("[data-trace]").forEach((trace) => {
    const button = $(".run", trace);
    button.hidden = false;
    const ask = (stop) => { $(".verdict", trace).setAttribute("role", "status"); run(trace, stop); };
    button.addEventListener("click", () => ask(null));
    $$("button.fail", trace).forEach((b) => b.addEventListener("click", () => ask(b.closest("li"))));
  });
}

/* Status bar and side menu */
function watch() {
  const opened = Date.now();
  $("#bar").hidden = false;
  setInterval(() => {
    const s = Math.floor((Date.now() - opened) / 1000);
    bar.up.textContent = `up ${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }, 1000);
  const menu = $$('nav li a[href^="#"]');
  const targets = menu.map((a) => $(a.hash));
  const mark = () => {
    let now = -1;
    targets.forEach((t, i) => { if (t.getBoundingClientRect().top < innerHeight * 0.35) now = i; });
    if (innerHeight + scrollY >= root.scrollHeight - 2) now = targets.length - 1;
    menu.forEach((a, i) => a.classList.toggle("here", i === now));
    bar.where.textContent = now < 0 ? "top" : targets[now].id;
  };
  addEventListener("scroll", mark, { passive: true });
  mark();
}

/* Last push of each planned service, from the public GitHub API. The table stands without it. */
async function pushes() {
  for (const cell of $$("[data-repo]")) {
    try {
      const reply = await fetch(`https://api.github.com/repos/${cell.dataset.repo}`);
      if (!reply.ok) return;
      const date = new Date((await reply.json()).pushed_at);
      cell.append(`, pushed ${date.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`);
    } catch { return; }
  }
}

async function start() {
  wire();
  if (motion) prepare();
  if (motion) await boot();
  skipping = !motion;
  watch();
  if (motion) {
    const seen = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        seen.unobserve(entry.target);
        const part = parts.find((p) => p.group === entry.target);
        // Parts already scrolled past are shown at once, so nobody waits for them.
        if (entry.boundingClientRect.bottom < 0) part.blocks.forEach((b) => b.classList.remove("unprinted"));
        else { waiting++; queue = queue.then(() => print(part)).finally(() => waiting--); }
      }
    }, { rootMargin: "100000px 0px -12% 0px" });
    parts.forEach((p) => seen.observe(p.group));
    addEventListener("beforeprint", () => $$(".unprinted").forEach((b) => b.classList.remove("unprinted")));
  }
  const table = new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting)) { table.disconnect(); pushes(); }
  }, { rootMargin: "300px" });
  table.observe($("#roadmap"));
}
start();
