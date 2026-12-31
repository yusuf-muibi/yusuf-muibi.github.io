import { makeAnswer, makeFacts } from "./facts.js";
import { race } from "./sim.js";

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const data = JSON.parse($("#data").textContent);
const facts = makeFacts(data), answer = makeAnswer(data, facts);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const pause = (ms) => new Promise((done) => setTimeout(done, calm ? 0 : ms));
const AMBER = "#ffc061", ICE = "#9fd3f5", CORAL = "#ff9a7a";

/** A canvas that fits its box. `draw(ctx, w, h, seconds)` runs only while it can be seen. */
function canvas(node, draw) {
  const ctx = node.getContext("2d");
  let w = 0, h = 0, seen = true, frame = 0;
  const loop = (time) => {
    frame = 0;
    if (!seen || document.hidden || !w || !h) return;
    ctx.setTransform(node.width / w, 0, 0, node.height / h, 0, 0);
    ctx.clearRect(0, 0, w, h);
    draw(ctx, w, h, time / 1000);
    if (!calm) wake();
  };
  const wake = () => { frame ||= requestAnimationFrame(loop); };
  new ResizeObserver(() => {
    w = node.clientWidth; h = node.clientHeight;
    const sharp = Math.min(2, devicePixelRatio || 1);
    node.width = w * sharp; node.height = h * sharp;
    wake();
  }).observe(node);
  new IntersectionObserver((entries) => { seen = entries.at(-1).isIntersecting; if (seen) wake(); }).observe(node);
  document.addEventListener("visibilitychange", wake);
  document.fonts?.ready.then(wake);
  return wake;
}
const dot = (g, x, y, r, colour) => { g.fillStyle = colour; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };

/* ---------- The map: every fact is a point, a light shows the names, an answer lights the facts it used ---------- */

let show = () => {};
function factMap(node, area) {
  const COLOUR = { project: "#ffffff", decision: ICE, experiment: "#c4b8ff", job: "#ffb3a1", study: "#a7e3c4", tool: "#7fa6c0", next: "#ffffff", contact: "#ffffff" };
  const kinds = [...new Set(facts.map((f) => f.kind))];
  let seed = 4217;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // the same map on every visit
  const points = facts.map((f) => {
    const group = (kinds.indexOf(f.kind) / kinds.length) * Math.PI * 2, turn = next() * Math.PI * 2, far = Math.sqrt(next()) * 0.19;
    return { f, x: 0.5 + Math.cos(group) * 0.29 + Math.cos(turn) * far, y: 0.5 + Math.sin(group) * 0.29 + Math.sin(turn) * far, sway: next() * 6, on: 0 };
  });
  for (let n = 0; n < 60; n++) for (const a of points) {
    for (const b of points) {
      const dx = a.x - b.x, dy = (a.y - b.y) * 0.8, gap = Math.hypot(dx, dy) || 0.01;
      if (a !== b && gap < 0.1) { a.x += (dx / gap) * 0.004; a.y += (dy / gap) * 0.004; }
    }
    a.x = Math.min(0.97, Math.max(0.03, a.x)); a.y = Math.min(0.96, Math.max(0.04, a.y));
  }
  let lit = new Set(), light = null, pointer = null;
  const wake = canvas(node, (g, w, h, t) => {
    const [ax, ay, aw, ah] = area(w, h);
    const goal = pointer || (calm ? [ax + aw * 0.6, ay + ah * 0.55] : [ax + aw * (0.5 + 0.34 * Math.sin(t * 0.31)), ay + ah * (0.5 + 0.34 * Math.cos(t * 0.23))]);
    light = light && !calm ? light.map((v, i) => v + (goal[i] - v) * 0.12) : goal;
    const reach = Math.min(230, Math.max(105, aw * 0.27));
    const glow = g.createRadialGradient(...light, 0, ...light, reach * 1.5);
    glow.addColorStop(0, "rgba(159,211,245,.17)"); glow.addColorStop(1, "rgba(159,211,245,0)");
    g.fillStyle = glow; g.fillRect(0, 0, w, h);

    const at = points.map((p) => [ax + p.x * aw + (calm ? 0 : Math.sin(t * 0.5 + p.sway) * 3), ay + p.y * ah + (calm ? 0 : Math.cos(t * 0.4 + p.sway) * 3)]);
    for (const p of points) p.on = calm ? Number(lit.has(p.f.id)) : p.on + (lit.has(p.f.id) - p.on) * 0.09;
    const used = points.map((_, i) => i).filter((i) => lit.has(points[i].f.id));
    if (used.length > 1) {
      g.strokeStyle = AMBER; g.lineWidth = 1.2; g.globalAlpha = 0.75 * points[used[0]].on;
      g.beginPath(); for (const i of used) g.lineTo(...at[i]); g.stroke();
    }
    g.font = '15px "Funnel Sans",sans-serif'; g.textBaseline = "middle";
    const distance = at.map(([x, y]) => Math.hypot(x - light[0], y - light[1]));
    const names = [];
    for (const i of points.map((_, k) => k).sort((a, b) => points[b].on - points[a].on || distance[a] - distance[b])) {
      const { f, on } = points[i], [x, y] = at[i], shown = Math.max(Math.max(0, 1 - distance[i] / reach) ** 0.7, on);
      const colour = on > 0.3 ? AMBER : COLOUR[f.kind];
      g.globalAlpha = 0.5 + 0.5 * shown;
      dot(g, x, y, (f.kind === "project" ? 3.4 : 2.1) + shown * 1.6 + on * 2.4, colour);
      if (shown < 0.12) continue;
      const wide = g.measureText(f.label).width, left = x + 11 + wide > w - 8 ? x - 11 - wide : x + 11;
      if (left < 4 || names.some((n) => Math.abs(n.y - y) < 18 && left < n.left + n.wide + 8 && n.left < left + wide + 8)) continue; // never print names on top of each other
      names.push({ label: f.label, left, y, wide, shown, colour });
    }
    g.strokeStyle = "#000"; g.lineWidth = 6; g.lineJoin = "round";
    for (const n of names) {
      g.globalAlpha = Math.min(1, n.shown * 1.6); g.strokeText(n.label, n.left, n.y);
      g.globalAlpha = n.shown; g.fillStyle = n.colour; g.fillText(n.label, n.left, n.y);
    }
    g.globalAlpha = 1;
  });
  const move = (event) => { const box = node.getBoundingClientRect(); pointer = [event.clientX - box.left, event.clientY - box.top]; wake(); };
  for (const type of ["pointermove", "pointerdown"]) node.parentElement.addEventListener(type, move);
  node.parentElement.addEventListener("pointerleave", () => { pointer = null; });
  show = (ids) => { lit = new Set(ids); wake(); };
}

/* ---------- Ask ---------- */

for (const box of $$(".ask")) {
  const input = $("input", box), text = $(".ask-text", box);
  let turn = 0;
  const ask = async (question) => {
    if (!question.trim()) return input.focus();
    const mine = ++turn, reply = answer(question), words = reply.text.split(" ");
    input.value = question;
    box.dataset.asked = "";
    show(reply.ids);
    if (calm) { text.textContent = reply.text; return; }
    // The whole answer is announced once. The words that follow are only for the eyes.
    const spoken = document.createElement("span"), seen = document.createElement("span");
    spoken.className = "skip"; spoken.textContent = reply.text; seen.ariaHidden = "true";
    text.replaceChildren(spoken, seen);
    for (let i = 1; i <= words.length; i++) {
      if (mine !== turn) return;
      seen.textContent = words.slice(0, i).join(" ");
      await pause(26);
    }
  };
  $("form", box).addEventListener("submit", (event) => { event.preventDefault(); ask(input.value); });
  for (const b of $$(".ask-picks button", box)) b.addEventListener("click", () => ask(b.textContent));
  box.hidden = false;
}

/* ---------- One request through one project ---------- */

const traces = {};
for (const box of $$("[data-trace]")) {
  const p = data.projects.find((x) => x.id === box.dataset.trace), items = $$("li", box);
  const title = $(".trace-title", box), out = $(".trace-out", box);
  let turn = 0;
  const run = async (stop = -1) => {
    const mine = ++turn, end = stop < 0 ? items.length - 1 : stop, step = p.trace[end];
    for (const li of items) li.dataset.state = "wait";
    out.textContent = ""; title.textContent = "Sending";
    for (let i = 0; i <= end; i++) {
      items[i].dataset.state = "busy";
      await pause(230);
      if (mine !== turn) return;
      items[i].dataset.state = i === stop ? "bad" : "done";
    }
    if (stop >= 0 && step.still_replies) items.at(-1).dataset.state = "done";
    title.textContent = stop < 0 ? p.trace_title : `Refused: ${step.test}`;
    out.dataset.tone = stop < 0 ? "good" : "bad";
    out.textContent = `${step.status || step.fail || step.ok} ${JSON.stringify(step.reply)}`;
  };
  traces[p.id] = run;
  for (const b of $$("button", box)) b.hidden = false;
  $(".run", box).addEventListener("click", () => run());
  for (const b of $$(".fail", box)) b.addEventListener("click", () => run(items.indexOf(b.closest("li"))));
}
addEventListener("trace", ({ detail }) => { // sent by the terminal
  const box = document.getElementById(detail.id);
  if (!traces[detail.id] || !box) return;
  box.open = true;
  box.scrollIntoView({ block: "start" });
  traces[detail.id](detail.stop);
});

/* ---------- Requests moving through three systems ---------- */

function flow(node) {
  const links = $$(".lane"), projects = data.projects.slice(0, links.length);
  const place = (p, i) => (i + 0.75) / (p.trace.length + 0.5);
  const foot = $(".flow-foot"), text = $("p", foot);
  let packets = Array.from({ length: calm ? 9 : 11 }, (_, i) => ({ lane: i % 3, x: 0.05 + i * 0.085, fall: 0, die: -1 }));
  let last = 0, due = 0, turn = 0;
  const send = (lane, bad, loud = false) => {
    const fails = projects[lane].trace.flatMap((t, i) => (t.fail ? [i] : []));
    const packet = { lane, x: -0.02, fall: 0, loud, die: bad ? fails[Math.floor(Math.random() * fails.length)] : -1 };
    packets.push(packet);
    return packet;
  };
  const wake = canvas(node, (g, w, h, t) => {
    const passed = Math.min(0.05, t - last || 0), small = w < 800;
    last = t;
    if (!calm && t > due) { due = t + 0.8; send(Math.floor(Math.random() * 3), Math.random() < 0.18); }
    const top = node.getBoundingClientRect().top;
    const lines = links.map((l) => { const box = l.getBoundingClientRect(); return box.top - top + box.height * (small ? 0.7 : 0.52); });
    g.font = '500 17px "Funnel Display",sans-serif'; g.textBaseline = "middle";
    lines.forEach((y, i) => {
      g.fillStyle = "#33434f"; g.fillRect(0, y - 0.75, w, 1.5);
      projects[i].trace.forEach((_, k) => { const x = place(projects[i], k) * w; dot(g, x, y, 7, "#000"); g.strokeStyle = ICE; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 6, 0, 7); g.stroke(); });
    });
    packets = packets.filter((k) => k.x < 1.05 && k.fall < 1);
    for (const k of packets) {
      const p = projects[k.lane], y = lines[k.lane], end = k.die < 0 ? 9 : place(p, k.die);
      if (!calm && k.x < end) k.x = Math.min(end, k.x + passed * (k.loud ? 0.42 : small ? 0.25 : 0.17));
      else if (!calm) k.fall += passed * 0.75;
      const refused = k.x >= end, x = k.x * w, colour = refused ? CORAL : k.loud ? AMBER : "#eaf2f8", r = k.loud ? 7 : 4;
      const drop = y + k.fall ** 2 * 46;
      g.globalAlpha = (1 - k.fall) * 0.22; dot(g, x, drop, r * 2.6, colour);
      g.globalAlpha = 1 - k.fall; dot(g, x, drop, r, colour);
      if (refused) { const code = p.trace[k.die].fail; g.fillText(code === "unknown" ? "what?" : code, x + 14, y - 16); }
      g.globalAlpha = 1;
    }
  });
  $("button", foot).addEventListener("click", () => {
    if (calm) packets = packets.filter((k) => k.die < 0);
    const lane = turn++ % links.length, packet = send(lane, true, true), step = projects[lane].trace[packet.die];
    if (calm) packet.x = place(projects[lane], packet.die);
    text.textContent = `${projects[lane].name}: ${step.test}. ${step.fail === "unknown" ? "It asks again instead of guessing." : `Refused with ${step.fail}.`}`;
    wake();
  });
  foot.hidden = false;
}

/* ---------- A real neural network ---------- */

function brain(box) {
  const node = $("canvas", box), text = $("p", box), button = $("button", box), STEPS = 500;
  let game, steps, told, began, sums = new Float64Array(16);
  let x = [0.2, -0.1], aim = [0.2, -0.1], touched = false;
  const begin = (seed) => { game = race(seed, true); steps = 0; told = false; began = null; };
  begin(20261231);
  while (steps < STEPS) { game.network.step(); steps++; }
  told = true; // the first one arrives trained; the button starts from nothing

  const verdict = () => {
    const mine = game.error(), line = game.line;
    text.textContent = mine < line
      ? `Trained. The network wins this time: error ${mine.toFixed(1)} against ${line.toFixed(1)} for a straight line. Train it again before you believe it.`
      : `Trained. A straight line still wins: error ${line.toFixed(1)} against ${mine.toFixed(1)} for the network. That is why I check it first.`;
    told = true;
  };
  const wake = canvas(node, (g, w, h, t) => {
    const nn = game.network, { hidden, w: weights } = nn;
    if (steps < STEPS) {
      // By the clock, so a slow phone finishes at the same time. Slow at first, where the learning is easy to see.
      began ??= t;
      const passed = t - began, goal = Math.min(STEPS, Math.ceil(passed < 2 ? passed * 60 : 120 + (passed - 2) * 180));
      while (steps < goal) { nn.step(); steps++; }
      $("i", text).textContent = `step ${steps} of ${STEPS}, error ${game.error().toFixed(1)}`;
    } else if (!told) verdict();
    if (!touched && !calm) aim = [Math.sin(t * 0.35) * 0.8, Math.cos(t * 0.27) * 0.8];
    x = x.map((v, i) => (calm ? aim[i] : v + (aim[i] - v) * 0.07));
    const pay = nn.raw(x, sums) * nn.scale + nn.shift, peak = Math.max(...sums, 0.01);
    const small = w < 700, top = 26, tall = h - 52;
    const inX = w * (small ? 0.09 : 0.12), midX = w * 0.52, outX = w * (small ? 0.86 : 0.87), outY = top + tall / 2;
    const ins = [top + tall * 0.28, top + tall * 0.72], midY = (k) => top + (tall * k) / (hidden - 1);
    const wire = (x1, y1, x2, y2, weight, on) => {
      const m = (x1 + x2) / 2;
      g.beginPath(); g.moveTo(x1, y1); g.bezierCurveTo(m, y1, m, y2, x2, y2);
      g.strokeStyle = weight < 0 ? CORAL : ICE; g.globalAlpha = 0.12 + 0.78 * on;
      g.lineWidth = Math.min(4.5, 0.5 + Math.abs(weight) * 1.5); g.stroke();
    };
    const spark = (x1, y1, x2, y2, p) => {
      const q = 1 - p, m = (x1 + x2) / 2;
      g.globalAlpha = 1;
      dot(g, q ** 3 * x1 + 3 * q * p * m + p ** 3 * x2, (q ** 3 + 3 * q * q * p) * y1 + (3 * q * p * p + p ** 3) * y2, 2.3, "#fff");
    };
    // The wires run in from one side and out of the other.
    ins.forEach((y, i) => { g.globalAlpha = 1; g.strokeStyle = ICE; g.lineWidth = 1.2 + Math.abs(x[i]) * 3; g.beginPath(); g.moveTo(0, y); g.lineTo(inX, y); g.stroke(); });
    for (let k = 0; k < hidden; k++) {
      const on = sums[k] / peak;
      ins.forEach((y, i) => {
        wire(inX, y, midX, midY(k), weights[k * 4 + i], on * Math.min(1, 0.35 + Math.abs(x[i])));
        if (!calm && on > 0.35) spark(inX, y, midX, midY(k), (t * 0.45 + k * 0.137 + i * 0.4) % 1);
      });
      wire(midX, midY(k), outX, outY, weights[k * 4 + 3], on);
    }
    g.globalAlpha = 1;
    for (let k = 0; k < hidden; k++) {
      const r = 3 + (5 * sums[k]) / peak;
      dot(g, midX, midY(k), r, sums[k] > 0 ? "#eaf2f8" : "#000"); g.strokeStyle = "#8fa3b1"; g.lineWidth = 1.2; g.stroke();
    }
    g.strokeStyle = AMBER; g.lineWidth = Math.max(1, Math.min(9, pay / 9)); g.beginPath(); g.moveTo(outX, outY); g.lineTo(w, outY); g.stroke();
    ins.forEach((y) => dot(g, inX, y, 7, ICE));
    g.globalAlpha = 0.25; dot(g, outX, outY, 22, AMBER); g.globalAlpha = 1; dot(g, outX, outY, 11, AMBER);
    g.fillStyle = "#eaf2f8"; g.font = `${small ? 14 : 16}px "Funnel Sans",sans-serif`; g.textBaseline = "alphabetic";
    const left = small ? 4 : inX - 44;
    g.fillText(`${Math.round((x[0] + 1) * 10)} years`, left, ins[0] - 16);
    g.fillText(`skill ${Math.round((x[1] + 1) * 5)} of 10`, left, ins[1] - 16);
    g.textAlign = "right"; g.fillStyle = AMBER; g.font = `400 ${small ? 20 : 30}px "Funnel Display",sans-serif`;
    g.fillText(`pay ${Math.max(0, Math.round(pay))}`, w - (small ? 4 : 28), outY - 30);
    g.textAlign = "left";
  });
  const move = (event) => {
    const area = node.getBoundingClientRect(); touched = true;
    aim = [((event.clientX - area.left) / area.width) * 2 - 1, 1 - ((event.clientY - area.top) / area.height) * 2]; wake();
  };
  node.addEventListener("pointermove", move); node.addEventListener("pointerdown", move);
  button.addEventListener("click", () => {
    begin(Math.floor(Math.random() * 1e9));
    if (calm) { while (steps < STEPS) { game.network.step(); steps++; } verdict(); return wake(); }
    // Only the verdict is announced, not every step.
    const live = document.createElement("i"); live.ariaHidden = "true";
    text.replaceChildren("Learning from 25 made-up people: ", live);
    wake();
  });
  box.hidden = false;
}

/* ---------- The terminal: a light prompt that brings in the rest when it is first used ---------- */

const term = $("#term"), line = $("#line"), cmd = $("#cmd"), toggle = $("#toggle");
let engine = null;
function mirror() {
  const at = cmd.selectionStart ?? cmd.value.length, [before, after] = $$("#mirror b");
  before.textContent = cmd.value.slice(0, at);
  $("#mirror i").textContent = cmd.value[at] || " ";
  after.textContent = cmd.value.slice(at + 1);
}
async function openTerm(command) {
  term.dataset.open = "true";
  toggle.textContent = "Close"; toggle.setAttribute("aria-expanded", "true");
  engine ||= import("./term.js");
  try {
    const terminal = await engine;
    await terminal.start(command !== undefined);
    if (command) await terminal.submit(command);
  } catch (error) {
    console.error(error);
    engine = null;
    $("#log").textContent = "The terminal did not load. Check your connection, then try again.";
  }
}
function closeTerm() {
  term.dataset.open = "false";
  toggle.textContent = "Open terminal"; toggle.setAttribute("aria-expanded", "false");
}
for (const type of ["input", "keyup", "click", "select", "mirror"]) cmd.addEventListener(type, mirror);
line.addEventListener("submit", (event) => { event.preventDefault(); openTerm(cmd.value); });
line.addEventListener("click", () => cmd.focus({ preventScroll: true }));
cmd.addEventListener("focus", () => { if (innerWidth <= 800 && term.dataset.open !== "true") openTerm(); });
toggle.addEventListener("click", () => {
  if (term.dataset.open === "true") return closeTerm();
  openTerm();
  if (innerWidth > 800) cmd.focus({ preventScroll: true });
});
term.addEventListener("close", () => { closeTerm(); toggle.offsetParent ? toggle.focus({ preventScroll: true }) : cmd.blur(); });
addEventListener("keydown", (event) => {
  if (event.key !== "/" || event.ctrlKey || event.metaKey || event.target.closest("input,textarea")) return;
  event.preventDefault();
  cmd.focus({ preventScroll: true });
});
term.hidden = false;
mirror();

/* ---------- Start ---------- */

const map = $(".map");
if ($(".hero")) {
  const words = $(".words");
  factMap(map, (w, h) => (w <= 800 ? [0, 56, w, Math.max(150, words.offsetTop - 66)] : [w * 0.42, 60, w * 0.57, h - 190]));
  flow($(".lanes canvas"));
} else {
  factMap(map, (w, h) => (w <= 800 ? [0, 44, w, h - 62] : [0, 60, w - 20, h - 80]));
  const known = (ids) => facts.filter((f) => ids.includes(f.id.replaceAll(" ", "_"))).map((f) => f.id);
  const about = (id) => { const p = data.projects.find((x) => x.id === id); return facts.filter((f) => f.id === id || (f.kind === "decision" && f.id.startsWith(`${id}-`)) || p.stack.some((t) => f.id === `tool-${t}`)).map((f) => f.id); };
  const sections = $$(".answers > section");
  const ids = new Map(sections.map((s) => [s, s.id === "work" ? data.projects.map((p) => p.id) : known(s.dataset.facts.split(" "))]));
  const seen = new IntersectionObserver((entries) => { for (const e of entries) if (e.isIntersecting) show(ids.get(e.target)); }, { rootMargin: "-45% 0px -50% 0px" });
  for (const s of sections) seen.observe(s);
  for (const d of $$("details.p")) {
    d.addEventListener("toggle", () => { if (d.open) show(about(d.id)); });
    d.addEventListener("pointerenter", () => show(about(d.id)));
  }
}
$$(".net").forEach(brain);

if (!calm && matchMedia("(hover: hover) and (pointer: fine)").matches) for (const b of $$(".pull")) {
  b.addEventListener("pointermove", (event) => { const r = b.getBoundingClientRect(); b.style.translate = `${(event.clientX - r.left - r.width / 2) * 0.18}px ${(event.clientY - r.top - r.height / 2) * 0.3}px`; });
  b.addEventListener("pointerleave", () => { b.style.translate = ""; });
}

// A link to a project opens it. Links to the old command line, such as #attack, open the terminal.
function follow() {
  const name = decodeURIComponent(location.hash.slice(1));
  if (!name) return;
  const target = document.getElementById(name);
  if (!target) { if (/^[a-z_ ]{2,30}$/.test(name)) openTerm(name); return; }
  const fold = target.matches("details") ? target : $(":scope > details:only-of-type", target);
  if (fold && (target.matches("details") || name === "privacy")) fold.open = true;
  target.scrollIntoView();
}
addEventListener("hashchange", follow);
follow();
