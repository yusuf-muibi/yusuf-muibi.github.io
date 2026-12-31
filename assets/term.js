import { Budget, chart, closest, doseHours, naira, parse, race, walk } from "./sim.js";
import { makeAnswer } from "./facts.js";
import { makeApi, makeTables, readCurl, sql } from "./query.js";

const $ = (id) => document.getElementById(id);
const data = JSON.parse($("data").textContent);
const log = $("log"), form = $("line"), input = $("cmd"), ghost = $("ghost"), keys = $("keys");
const panel = $("term"), screen = $("screen");
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const mouse = matchMedia("(hover: hover) and (pointer: fine)").matches;
const HOME = "https://github.com/yusuf-muibi";

/* ---------- Screen ---------- */

let target = log;      // where printed lines go; a pipe swaps it for a hidden box
let anchor = null;     // the line the visitor last typed, kept in view
let busy = false, stopped = false, hurry = false;
class Stop extends Error {}

const el = (tag, className, ...children) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
};
const c = (className, text) => el("span", className, text);
const link = (text, href) => {
  const a = el("a", "", text);
  a.href = href;
  if (href.startsWith("http")) { a.target = "_blank"; a.rel = "noopener"; }
  return a;
};
const pick = (text, command = text) => {
  const b = el("button", "pick", text);
  b.type = "button";
  b.addEventListener("click", () => submit(command));
  return b;
};

function follow() {
  const bottom = screen.scrollHeight - screen.clientHeight;
  const top = anchor ? anchor.getBoundingClientRect().top - screen.getBoundingClientRect().top + screen.scrollTop - 12 : bottom;
  screen.scrollTop = Math.max(0, Math.min(bottom, top));
}
async function wait(ms) {
  if (stopped) throw new Stop();
  if (!calm && !hurry && target === log) await new Promise((done) => setTimeout(done, ms));
  if (stopped) throw new Stop();
}
async function say(...parts) {
  const node = el("div", "", ...parts);
  target.append(node);
  if (target === log) follow();
  await wait(16);
  return node;
}
const quiet = (text) => say(c("dim", text));
const gap = () => say("");
async function row(first, second, width) {
  const node = el("div", "row", first, typeof second === "string" ? el("span", "", second) : second);
  if (width) node.style.setProperty("--w", width);
  if (width === "15rem") node.classList.add("wide");
  target.append(node);
  if (target === log) follow();
  await wait(16);
}
async function typeOut(text, className = "", speed = 14) {
  const node = await say(c(className, text));
  if (calm || hurry || target !== log) return node;
  const span = node.firstChild;
  for (let i = 1; i <= text.length && !hurry; i++) { span.textContent = text.slice(0, i); await wait(speed); }
  span.textContent = text;
  return node;
}

/* ---------- The log that watches back ----------
   Only in the page. Nothing here is stored or sent anywhere. */

const watch = $("watch").lastElementChild;
const said = new Set();
function note(text, className = "") {
  const line = el("div", "", el("time", "", new Date().toTimeString().slice(0, 8)), c(className, text));
  watch.append(line);
  while (watch.children.length > 60) watch.firstChild.remove();
}
function once(id, text, className) { if (!said.has(id)) { said.add(id); note(text, className); } }

const REMARKS = {
  attack: "visitor wants to break in. Unlocking the front door to save time.", debug: "visitor is reviewing my code. Standing up straight.",
  train: "warming up a neural network. Your fan may comment.", dose: "visitor is now a doctor", hire: "visitor typed hire. Nobody panic.",
  whoami: "visitor asked who I am. Big question for a website.", projects: "visitor is reading. An actual reader.", help: "visitor asked for help. Good engineers do.",
  vim: "visitor opened vim. Notifying next of kin.", rm: "visitor is deleting everything. Checking backups.", stack: "visitor is counting my tools",
  curl: "a real request, at last", git: "visitor wants proof. Fair.", color: "redecorating", cls: "visitor cleaned up after themselves", sudo: "privilege escalation attempted, politely",
  coffee: "teapot online", tracert: "sending a packet into Lagos traffic. Godspeed.", history: "visitor is watching themselves now", trophies: "competitive visitor detected",
  portfolio: "visitor chose the version without jokes. Noted.", nepa: "voltage low",
};

function startWatching() {
  $("watch").hidden = false;
  const hour = new Date().getHours();
  note(`visitor connected, ${innerWidth} by ${innerHeight}`);
  note(hour < 5 ? "it is very late where you are. Respect." : hour < 12 ? "a morning visitor. Organised." : hour < 18 ? "a visitor during work hours. I will say nothing." : "an evening visitor. The good kind.");
  let timer = 0;
  const idle = [[25, "no input for 25 seconds. Reading, I hope."], [60, "still nothing. Maybe coffee."], [150, "holding the connection open. No pressure."]];
  const alive = () => {
    clearTimeout(timer);
    const next = (i) => { if (idle[i]) timer = setTimeout(() => { once(`idle${i}`, idle[i][1]); next(i + 1); }, (idle[i][0] - (idle[i - 1]?.[0] || 0)) * 1000); };
    next(0);
  };
  for (const type of ["keydown", "pointermove", "scroll"]) addEventListener(type, alive, { passive: true });
  alive();
  let away = 0;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { away = Date.now(); once("away", "visitor switched tabs. Acting like I did not notice."); }
    else if (away) once("back", `visitor is back after ${Math.max(1, Math.round((Date.now() - away) / 1000))} s. Acting natural.`, "ok");
  });
  document.addEventListener("copy", () => note(String(getSelection()).includes("@") ? "email address copied. Promising." : "visitor copied something. Citation appreciated.", "ok"));
  let resized = 0;
  addEventListener("resize", () => { clearTimeout(resized); resized = setTimeout(() => once("resize", `window resized to ${innerWidth}. Yes, it is responsive.`), 600); });
  document.addEventListener("pointerover", (event) => {
    const text = event.target.closest?.("button,a")?.textContent.trim();
    if (/^(6 +)?hire$/.test(text)) once("hover", "pointer over hire. Hesitating. Take your time.", "hot");
    if (/^(7 +)?portfolio$/.test(text)) once("portfolio", "pointer near the portfolio. That one behaves itself.");
  });
}

/* ---------- Trophies ---------- */

const TROPHIES = {
  locksmith: ["Locksmith", "tried all 7 ways into my API", "attack has 7 doors"],
  hunter: ["Bug hunter", "found all 3 of my bugs", "debug has 3 bugs"],
  gambler: ["Called it", "bet on the right model", "train takes bets"],
  poet: ["Unclear patient", "wrote a dose no machine should guess", "be vague with dose"],
  survivor: ["Vim survivor", "got out", "open an editor. The famous one."],
  destroyer: ["Destroyer", "deleted everything, briefly", "delete something you should not"],
  teapot: ["Teapot", "met HTTP 418", "ask for a hot drink"],
  blackout: ["Blackout", "lost power and kept the work", "who supplies the light?"],
  commuter: ["Commuter", "crossed Lagos and lived", "trace the route to lagos"],
  plumber: ["Plumber", "joined two commands with a pipe", "try: stack | grep SQL"],
  snoop: ["Snoop", "read a file called passwords.txt", "look around with dir"],
  boss: ["The boss", "opened a ticket for me", "you know what you came for"],
};
const COUNT = Object.keys(TROPHIES).length;
let found = new Set();
try { found = new Set(JSON.parse(localStorage.getItem("trophies") || "[]").filter((t) => t in TROPHIES)); } catch { /* private window */ }

function showScore() { $("score").hidden = false; $("score").replaceChildren(c("label", "trophies "), `${found.size}/${COUNT}`); }
async function earn(id) {
  if (found.has(id)) return;
  found.add(id);
  try { localStorage.setItem("trophies", JSON.stringify([...found])); } catch { /* private window */ }
  showScore();
  note(`trophy: ${TROPHIES[id][0]}`, "hot");
  await say(c("hot", `* Trophy ${found.size} of ${COUNT}: ${TROPHIES[id][0]}. You ${TROPHIES[id][1]}.`));
  if (found.size === COUNT) {
    await gap();
    await say(c("hot", "All 12. You are now legally a colleague."));
    await say("Only one thing is left to do: ", pick("hire"));
  }
}

/* ---------- Modes: a game takes over the prompt until the visitor leaves ---------- */

let mode = null, here = [];
let fresh = true;      // the first screen is showing, so there is nothing to go back to
let homeNext = false;  // "back to start" was pressed while something was running
const path = () => "C:\\yusuf" + here.map((p) => "\\" + p).join("");
const HOME_KEYS = ["help", "tables", "attack", "debug", "train", "dose", "hire"];

function setKeys(list) {
  keys.replaceChildren(...list.map((k) => {
    const [text, command] = Array.isArray(k) ? k : [k, k];
    const b = el("button", "", text);
    b.type = "button";
    b.addEventListener("click", () => submit(command));
    return b;
  }));
  keys.scrollLeft = 0;
}
function refresh() {
  $("prompt").textContent = mode ? mode.prompt : path() + ">";
  panel.classList.toggle("busy", busy);
  if (busy) {
    const b = el("button", "", "stop");
    b.type = "button";
    b.addEventListener("click", stop);
    keys.replaceChildren(b);
  } else setKeys(mode ? mode.keys() : HOME_KEYS);
  $("back").hidden = fresh;
  suggest();
}
function stop() { stopped = true; }
function goHome() {
  if (busy) { homeNext = true; stop(); } else submit("0");
}
async function home() {
  if (mode?.goodbye) note(mode.goodbye);
  mode = null;
  here = [];
  anchor = null;
  log.replaceChildren();
  hurry = true;
  await intro();
  screen.scrollTop = 0;
}

/* ---------- Facts, from the same file as the JSON API ---------- */

const project = (id) => data.projects.find((p) => p.id === id);
async function showProject(p) {
  await say(c("strong", p.name));
  await say(p.purpose);
  await gap();
  await row(c("dim", "built with"), p.stack.join(", "));
  await row(c("dim", "tests"), c("ok", `${p.tests_passing} passing`));
  for (const d of p.decisions) await row(c("dim", "decision"), `${d.choice}. ${d.reason}`);
  await row(c("dim", "still to do"), p.next);
  await row(c("dim", "code"), link(p.repo.replace("https://", ""), p.repo));
  if (p.demo) await row(c("dim", "demo"), link(p.demo.replace("https://", ""), p.demo));
  if (p.id === "penvia") await say("Do not take my word for it: ", pick("attack"));
  if (p.id === "nurse_etr") await say("Try to confuse it: ", pick("dose"));
}
async function showWork(d) {
  await say(c("strong", `${d.name}, ${d.where}`));
  await row(c("dim", "problem"), d.problem);
  await row(c("dim", "work"), d.work);
  await row(c("dim", "result"), d.result);
  if (d.note) await row(c("dim", "note"), d.note);
  if (d.link) await row(c("dim", "live"), link(d.link.replace("https://", ""), d.link));
}
async function about() {
  await say(c("strong", "Yusuf Muibi"), ". Backend and AI engineer, data scientist and project manager. Lagos.");
  await gap();
  await row(c("dim", "by day"), "Analyst, Energy Management, at IHS Towers. I keep the numbers honest for hundreds of telecom sites.");
  await row(c("dim", "also by day"), "AI Software Engineer at Ace Embedded. I helped build CurateLearn.");
  await row(c("dim", "by night"), "An Executive Masters in Data Science Management. Sleep is in the backlog.");
  await row(c("dim", "before that"), "IT at HydroDive Group and technical support at Tek Experts. I know what an outage feels like from the inside.");
  await row(c("dim", "known for"), "Finding out why the number is wrong, getting the right people in a room, and making sure it cannot go wrong that way again.");
  await gap();
  await say("Keep reading: ", pick("projects"), "  ", pick("work"), "  ", pick("experience"), "  ", pick("stack"), "  ", pick("education"));
}
const tables = makeTables(data), api = makeApi(), answer = makeAnswer(data);
let token = false, typedLine = "";
const FILES = {
  "about.txt": about,
  "contact.txt": () => run("contact"),
  "education.txt": () => run("education"),
  "experience.txt": () => run("experience"),
  "experiments.txt": () => run("experiments"),
  "roadmap.txt": () => run("roadmap"),
  "stack.txt": () => run("stack"),
  projects: Object.fromEntries(data.projects.map((p) => [`${p.id}.txt`, () => showProject(p)])),
  work: Object.fromEntries(data.delivery.map((d) => [`${d.id}.txt`, () => showWork(d)])),
  secrets: {
    "passwords.txt": async () => {
      await say("Nice try. Passwords live in environment variables, not in text files.");
      await earn("snoop");
    },
    "todo.txt": async () => {
      await say(c("ok", "[x]"), " make it work");
      await say(c("ok", "[x]"), " find out why it worked");
      await say(c("ok", "[x]"), " write a test so it keeps working");
      await say("[ ] make the website look exciting");
      await say("[ ] lead a whole engineering team");
      await say("[ ] sleep");
    },
  },
};

/* ---------- Commands ---------- */

const GAMES = [
  ["attack", "Break into my budgeting API"],
  ["debug", "Find 3 bugs I really shipped"],
  ["train", "Bet on a neural network, then train it here"],
  ["dose", "Confuse my medicine reminder"],
];
async function menu() {
  let n = 1;
  for (const [name, text] of [...GAMES, ["whoami", "Fine, who is this person?"], ["hire", "Skip to the good part"], ["portfolio", "Go straight to my portfolio"]]) {
    await row(pick(`${n++}  ${name}`, name), text, "8.5rem");
  }
}
const lagos = (options) => new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", ...options }).format(new Date());

const commands = {
  help: async () => {
    const group = async (title, list) => {
      await say(c("strong", title));
      for (const [name, text] of list) await row(pick(name), text);
      await gap();
    };
    await group("Games, sort of", GAMES);
    await group("The serious part", [
      ["whoami", "Who I am"], ["projects", "What I built. Then: open penvia"], ["work", "Projects I helped run"],
      ["experiments", "Neural networks against simple maths"], ["stack", "Tools I use"], ["experience", "Where I have worked"], ["education", "Where I learned"],
      ["roadmap", "What I am building next"], ["git log", "My latest commits, live from GitHub"],
      ["contact", "Ways to reach me"], ["hire", "Opens a ticket"],
    ]);
    await group("For backend people", [
      ["tables", "Query this site with SQL"], ["select name, tests from projects", "Where, order by, limit and count(*) work"],
      ["login", "Then POST to my budgeting API with curl"], ["trace penvia 401", "Watch a bad request get refused"],
      ["ask what went wrong once", "Or just ask in plain words"],
    ]);
    await group("It is a real enough command line", [
      ["dir", "List files. Also ls, cd, type, cat, tree"], ["curl api/contact.json", "Every fact here is also a JSON file"],
      ["stack | grep SQL", "Pipes work"], ["color 0a", "Paint it like 1995. color alone resets it"],
      ["top", "What is running"], ["ping lagos", "Check whether I might be awake"],
      ["trophies", "12 hidden things. Hints included"], ["cls", "Clear the screen"], ["portfolio", "The page without the jokes"], ["0", "Back to the start, from anywhere"], ["exit", "Close the terminal. Escape does it too"],
    ]);
    await quiet("Not everything is listed. Obviously.");
  },
  menu,
  whoami: about,
  projects: async () => {
    for (const p of data.projects) await row(pick(p.id, `open ${p.id}`), p.purpose, "11rem");
  },
  work: async () => { for (const [i, d] of data.delivery.entries()) { if (i) await gap(); await showWork(d); } },
  experiments: async () => {
    const e = data.experiments;
    await say(e.summary);
    for (const r of e.results) {
      await gap();
      await say(c("strong", r.task));
      await row(c("dim", r.simple_method.toLowerCase()), c(r.simple_error < r.network_error ? "ok" : "", String(r.simple_error)), "15rem");
      await row(c("dim", r.network.toLowerCase()), c(r.network_error < r.simple_error ? "ok" : "", String(r.network_error)), "15rem");
      await say(r.lesson);
    }
    await gap();
    await say(link(e.repo.replace("https://", ""), e.repo), "   See it happen: ", pick("train"));
  },
  stack: async () => {
    for (const [area, tools] of Object.entries(data.profile.stack)) await row(c("dim", area === "ai" ? "AI" : area.replace("_", " ")), tools.join(", "), "11rem");
  },
  experience: async () => {
    for (const job of data.profile.now) await row(c("dim", "now"), job);
    for (const job of data.profile.earlier) { await gap(); await say(c("strong", `${job.role}, ${job.where}`)); await quiet(job.period); await say(job.work); }
  },
  education: async () => { for (const e of data.profile.education) await say(e); },
  roadmap: async () => { for (const r of data.roadmap) await row(r.status === "planned" ? r.id : link(r.id, r.repo), `${r.purpose}. ${r.status[0].toUpperCase()}${r.status.slice(1)}.`, "9rem"); },
  contact: async () => {
    await row(c("dim", "email"), link(data.contact.email, `mailto:${data.contact.email}`));
    await row(c("dim", "github"), link("yusuf-muibi", data.contact.github));
    await row(c("dim", "linkedin"), link("yusufmuibi", data.contact.linkedin));
    await say(`Open to ${data.profile.open_to.join(", ").toLowerCase().replace("ai ", "AI ")}.`);
  },
  open: async (args) => {
    if (!args.length) return say("Open what? ", ...data.projects.flatMap((p) => [pick(p.id, `open ${p.id}`), "  "]));
    const id = args[0].toLowerCase().replace(/\.txt$/, "").replace("nurse", "nurse_etr").replace("nurse_etr_etr", "nurse_etr").replace(/^country$/, "country_currency").replace(/^left$/, "left_the_group");
    const p = project(id), d = data.delivery.find((x) => x.id === id), r = data.roadmap.find((x) => x.id === id);
    if (p) return showProject(p);
    if (d) return showWork(d);
    if (r) { await say(`${r.purpose}. ${r.status[0].toUpperCase()}${r.status.slice(1)}.`); return r.status === "planned" ? quiet("Nothing to show yet.") : say(link(r.repo.replace("https://", ""), r.repo)); }
    return say(`There is no ${args[0]}. Try `, pick("projects"), ".");
  },
  dir: async (args) => {
    const spot = walk(FILES, here, args[0] || ".");
    if (!spot) return say("File Not Found. It was probably never committed.");
    if (typeof spot.node === "function") return say(spot.path.at(-1));
    const names = Object.entries(spot.node);
    for (const [name, node] of names) {
      const full = "\\" + [...spot.path, name].join("\\");
      if (typeof node === "function") await row(c("dim", "file"), pick(name, `type ${full}`), "5rem");
      else await row(c("dim", "<DIR>"), pick(name, `cd ${full}`), "5rem");
    }
    await quiet(`${names.length} items, 0 regrets`);
  },
  cd: async (args) => {
    if (!args.length) return say(path());
    const spot = walk(FILES, here, args.join(" "));
    if (!spot || typeof spot.node === "function") return say("The system cannot find the path specified. Neither can I.");
    here = spot.path;
    if (args[0] !== "..") await commands.dir([]);
  },
  type: async (args) => {
    if (!args.length) return say("Type what? Look around with ", pick("dir"), ".");
    const spot = walk(FILES, here, args[0]);
    if (!spot) return say(`The system cannot find ${args[0]}.`);
    if (typeof spot.node !== "function") return say(`${args[0]} is a folder. Try `, pick(`dir ${args[0]}`), ".");
    await spot.node();
  },
  tree: async () => {
    const draw = async (node, depth) => {
      for (const [name, child] of Object.entries(node)) {
        await say("  ".repeat(depth) + (typeof child === "function" ? "" : "\\") + name);
        if (typeof child !== "function") await draw(child, depth + 1);
      }
    };
    await draw(FILES, 0);
  },
  tables: async () => {
    for (const [name, rows] of Object.entries(tables)) await row(pick(name, `select * from ${name}`), `${rows.length} rows: ${Object.keys(rows[0]).join(", ")}`, "8rem");
    await quiet("Try your own: select name, tests from projects where tests > 20 order by tests desc");
  },
  select: async () => {
    const { error, columns, rows } = sql(tables, typedLine.split("|")[0]);
    if (error) return say(c("bad", "ERROR  "), error);
    await quiet(columns.join(" | "));
    for (const r of rows) await say(r.join(" | "));
    await quiet(`(${rows.length} ${rows.length === 1 ? "row" : "rows"})`);
  },
  login: async () => {
    token = true;
    await say(c("ok", "A demo token now goes with every request from this tab."));
    await say(pick(`curl -X POST /api/v1/income -d '{"income": 100000}'`));
    await say(pick(`curl -X POST /api/v1/spending -d '{"category": "wants", "spending": 5000}'`));
    await quiet("The rules of my budgeting API, running in your browser. Change the numbers. Try to break it.");
  },
  trace: async (args) => {
    const p = project(args[0]?.toLowerCase());
    if (!p) return say("Follow a request through: ", ...data.projects.flatMap((x) => [pick(x.id, `trace ${x.id}`), "  "]));
    const stop = args[1] ? p.trace.findIndex((t, i) => t.fail === args[1] || (t.fail && String(i + 1) === args[1])) : -1;
    const bad = async () => { for (const [i, t] of p.trace.entries()) if (t.fail) await row(pick(`step ${i + 1}`, `trace ${p.id} ${i + 1}`), `${t.test}, ${t.fail}`, "5rem"); };
    if (args[1] && stop < 0) { await say(`${p.name} does not refuse anything with ${args[1]}. It does refuse:`); return bad(); }
    dispatchEvent(new CustomEvent("trace", { detail: { id: p.id, stop } }));
    const end = stop < 0 ? p.trace.length - 1 : stop, last = p.trace[end];
    await quiet(p.trace_title);
    for (const [i, t] of p.trace.slice(0, end + 1).entries()) { await wait(160); await say(c(i === stop ? "bad" : "ok", i === stop ? "x " : "+ "), t.step); }
    await say(c(stop < 0 ? "ok" : "bad", String(last.status || last.fail || last.ok)), "  ", JSON.stringify(last.reply));
    if (stop < 0) { await quiet("Now send something bad:"); await bad(); }
  },
  ask: async (args) => (args.length ? say(answer(args.join(" ")).text) : say("Ask me something, for example: ", pick("ask what went wrong once"))),
  curl: async (args) => {
    const request = readCurl(args);
    if (request.path?.startsWith("/api/v1/") || (request.path && request.method !== "GET")) {
      const [status, body] = api({ ...request, token: request.token || token });
      await say(c(status === 200 ? "ok" : "bad", `HTTP ${status}`), c("dim", "  simulated in your browser"));
      for (const line of JSON.stringify(body, null, 2).split("\n")) await say(line);
      if (status === 401) await say("Send a token with -H, or ", pick("login"), " once.");
      if (status === 404) await say("The two routes are POST /api/v1/income and POST /api/v1/spending. ", pick("login"), " has examples.");
      return;
    }
    const name = (args.at(-1) || "").match(/api\/(\w+)(?:\.json)?$/)?.[1];
    if (!name) return say("These files are real requests: ", ...Object.keys(data).flatMap((n) => [pick(n, `curl api/${n}.json`), "  "]));
    const started = performance.now();
    let reply, text;
    try { reply = await fetch(`api/${name}.json`); text = reply.ok ? await reply.text() : ""; }
    catch { return say(c("bad", "No reply. Either you are offline or I am.")); }
    await say(c(reply.ok ? "ok" : "bad", `HTTP ${reply.status}`), c("dim", `  ${Math.max(1, Math.round(performance.now() - started))} ms, a real request`));
    if (!reply.ok) return say("There is no such file. ", pick("curl"), " lists them.");
    for (const line of text.trimEnd().split("\n")) await say(line);
  },
  git: async (args) => {
    if (args[0] === "blame") return say("It was me. It is always me. I am the only one here.");
    if (args[0] === "push" && args.some((a) => a.startsWith("-f") || a === "--force")) return say("Force push to a shared branch? In this economy?");
    if (args[0] !== "log") return say("Try ", pick("git log"), " or ", pick("git blame"), ".");
    const get = async (url) => { const r = await fetch("https://api.github.com/" + url); if (!r.ok) throw new Error(); return r.json(); };
    try {
      const repos = (await get("users/yusuf-muibi/repos?sort=pushed&per_page=4")).filter((r) => !r.fork).slice(0, 2);
      for (const repo of repos) {
        const list = (await get(`repos/yusuf-muibi/${encodeURIComponent(repo.name)}/commits?per_page=8`)).filter((x) => x.parents.length < 2).slice(0, 4);
        await say(link(repo.name, repo.html_url));
        for (const x of list) await row(c("hot", x.sha.slice(0, 7)), `${x.commit.message.split("\n")[0]}, ${x.commit.author.date.slice(0, 10)}`, "5rem");
      }
    } catch (error) {
      if (error instanceof Stop) throw error;
      await say("GitHub is not answering right now. The commits still exist: ", link("github.com/yusuf-muibi", HOME));
    }
  },
  ping: async () => {
    const hour = Number(lagos({ hour: "2-digit", hour12: false })) % 24;
    await say("Pinging Lagos with 32 bytes of concern:");
    for (let i = 0; i < 3; i++) { await wait(450); await say(`Reply from Lagos: bytes=32 time=${20 + Math.floor(Math.random() * 60)}ms vibes=stable`); }
    await gap();
    const status = hour < 6 ? "I should be asleep. No promises." : hour < 9 ? "Probably in traffic." : hour < 18 ? "At work, asking why a number is wrong." : "Building something. Or eating. Or both.";
    await say(`It is ${lagos({ hour: "2-digit", minute: "2-digit" })} in Lagos. ${status}`);
  },
  tracert: async () => {
    await say("Tracing route to Lagos over a maximum of 30 potholes:");
    for (const [time, text] of [["<1 ms", "your keyboard"], ["14 ms", "a group chat I thought I muted"], ["*  *  *", "Third Mainland Bridge. Request timed out."],
      ["*  *  *", "Still Third Mainland Bridge."], ["*  *  *", "You can see your destination. You cannot reach it."],
      ["890 ms", "man selling plantain chips in traffic. Best hop so far."], ["9 ms", "yusuf"]]) {
      await wait(time[0] === "*" ? 900 : 350);
      await row(c(time[0] === "*" ? "bad" : "ok", time), text, "5.5rem");
    }
    await say("Trace complete. Packets: sent 1, arrived 1, lost 2 hours.");
    await earn("commuter");
  },
  top: async () => {
    const jobs = [["energy_analyst", 34, "running"], ["ai_engineer", 27, "running"], ["masters_degree", 18, "running"], ["rolematch", 12, "building"],
      ["double_checking", 7, "running"], ["perfect_logo", 0, "killed, shipped instead"], ["sleep", 0.3, "waiting for a lock"]];
    const box = await say("");
    box.classList.add("tight");
    for (let i = 0; i < 12; i++) {
      const lines = jobs.map(([name, cpu, state]) => {
        const now = cpu ? Math.max(0.1, cpu + (Math.random() - 0.5) * cpu * 0.5) : 0;
        return [now, `${name.padEnd(16)}${now.toFixed(1).padStart(5)}  ${state}`];
      }).sort((a, b) => b[0] - a[0]);
      box.textContent = ["PROCESS           CPU  STATE", ...lines.map((l) => l[1])].join("\n");
      if (calm || target !== log) break;
      follow();
      await wait(500);
    }
    await quiet("These numbers are invented. The workload is not.");
  },
  attack: () => attack(),
  debug: () => debug(),
  train: (args) => train(args),
  dose: (args) => dose(args),
  hire: () => hire(),
  trophies: async () => {
    for (const [id, [name, done, hint]] of Object.entries(TROPHIES)) {
      await row(c(found.has(id) ? "hot" : "dim", found.has(id) ? name : "not yet"), found.has(id) ? `You ${done}.` : `Hint: ${hint}`, "10rem");
    }
  },
  color: async (args) => {
    const palette = ["#0c0c0c", "#0037da", "#13a10e", "#3a96dd", "#c50f1f", "#881798", "#c19c00", "#cccccc", "#767676", "#3b78ff", "#16c60c", "#61d6d6", "#e74856", "#b4009e", "#f9f1a5", "#f2f2f2"];
    const root = panel;
    if (!args.length) { root.removeAttribute("style"); root.classList.remove("painted"); return say("Back to boring."); }
    const code = /^([0-9a-f])([0-9a-f])$/i.exec(args[0]);
    if (!code) return say("Two characters: background, then text. Try ", pick("color 0a"), ", ", pick("color 1f"), " or ", pick("color f0"), ".");
    const [back, text] = [parseInt(code[1], 16), parseInt(code[2], 16)];
    if (back === text) return say("Text the same colour as the background? Bold. Also refused.");
    root.style.setProperty("--bg", palette[back]);
    root.style.setProperty("--tx", palette[text]);
    root.classList.add("painted");
    await say("Lovely.");
  },
  cls: async () => { log.replaceChildren(); anchor = null; },
  history: async () => { for (const [i, line] of history.entries()) await say(`${String(i + 1).padStart(3)}  ${line}`); },
  echo: async (args) => say(args.join(" ") || "Hello? Hello? Hello?"),
  date: async () => say(`${lagos({ dateStyle: "full", timeStyle: "short" })}, Lagos time`),
  ver: async () => say("Yusuf Muibi [Version 2.0, in active development]"),
  portfolio: async () => { await say("Opening my portfolio..."); await wait(300); location.href = "portfolio.html"; },
  vim: async () => {
    let tries = 0;
    mode = {
      prompt: ":", keys: () => [["help", "help"]], own: true,
      handle: async (text) => {
        if (/^:?(q!|wq!?|x|qa!?|q)$/.test(text.trim())) { mode = null; await say("You got out. Most people just buy a new computer."); return earn("survivor"); }
        tries++;
        await say(["That typed something into a file somewhere.", "Still in vim.", "People have retired in here.", "Fine. The way out is :q!"][Math.min(tries - 1, 3)]);
      },
    };
    for (let i = 0; i < 5; i++) await quiet("~");
    await say("You are in vim now. Can you get out the proper way? (0 still works. I am not a monster.)");
  },
  rm: async () => {
    for (const name of ["C:\\yusuf\\projects", "C:\\yusuf\\work", "C:\\yusuf\\career", "C:\\yusuf\\your_browser_history"]) { await wait(420); await say(c("bad", "deleted "), name); }
    await wait(900);
    await say("...");
    await wait(900);
    await say(c("ok", "Restored from backup."), " Test your backups too. A backup nobody has restored is a rumour.");
    await earn("destroyer");
  },
  coffee: async () => {
    await say(c("bad", "HTTP 418 I'm a teapot"));
    await say("This is a real status code. This is also a real teapot. No coffee.");
    await earn("teapot");
  },
  nepa: async () => {
    if (!calm && target === log) {
      const dark = el("div", "", "");
      dark.id = "dark";
      document.body.append(dark);
      try { await wait(1500); dark.textContent = "(generator noises)"; await wait(1600); } finally { dark.remove(); }
    }
    await say(c("ok", "UP NEPA!"), " Power is back. Nothing was lost, because I commit my work.");
    await earn("blackout");
  },
  deploy: async () => {
    if (lagos({ weekday: "long" }) === "Friday") return say(c("bad", "Denied."), " It is Friday. Go home.");
    await say(c("ok", "Deployed."), ` It is ${lagos({ weekday: "long" })}, so this is allowed. On a Friday I would have refused.`);
  },
  sudo: async (args) => {
    if (args[0] === "hire") { await say(c("ok", "Permission granted."), " Finally, someone with authority."); return hire(); }
    await say("visitor is not in the sudoers file. This incident will be reported to Yusuf, who will be impressed.");
    await say("There is one thing you may run as admin: ", pick("sudo hire yusuf"));
  },
  exit: async () => { panel.dispatchEvent(new Event("close")); await say("You left. The cursor will wait."); },
  grep: async () => say("grep needs something to search. Try ", pick("stack | grep SQL"), "."),
};
const ALIASES = { ls: "dir", cat: "type", clear: "cls", man: "help", "?": "help", about: "whoami", yusuf: "whoami", skills: "stack", email: "contact", del: "rm", format: "rm",
  traceroute: "tracert", vi: "vim", nano: "vim", emacs: "vim", tea: "coffee", light: "nepa", ps: "top", tasklist: "top", quit: "exit", logout: "exit", time: "date", delivery: "work",
  background: "education", score: "trophies", neofetch: "whoami", start: "open", jobs: "hire", plain: "portfolio", cv: "portfolio", resume: "portfolio", hack: "attack", profile: "whoami", findstr: "grep" };
const resolve = (name) => { const n = name.toLowerCase(); return ALIASES[n] || n; };

async function run(name, args = []) { await commands[name](args); }

async function runLine(text) {
  typedLine = text;
  const stages = parse(text).filter((s) => s.length);
  if (!stages.length) return;
  const [first, ...filters] = stages;
  if (/^[1-7]$/.test(first[0]) && first.length === 1) first[0] = [...GAMES.map((g) => g[0]), "whoami", "hire", "portfolio"][first[0] - 1];
  const name = resolve(first[0]);
  if (!Object.hasOwn(commands, name)) {
    if (project(name) || data.roadmap.some((r) => r.id === name) || data.delivery.some((d) => d.id === name)) return run("open", [name]);
    const plain = text.trim().split(/\s+/).length > 2 && answer(text);
    if (plain?.found) return say(plain.text);
    const near = closest(name, [...Object.keys(commands), ...Object.keys(ALIASES)].filter((n) => n.length > 1));
    if (near) note(`"${first[0].slice(0, 30)}" is close enough. We have all been there.`);
    return near ? say(`'${first[0]}' is not a command. Did you mean `, pick(near), "?")
      : say(`'${first[0]}' is not recognized as an internal or external command, or a personality trait. Try `, pick("help"), ".");
  }
  if (!filters.length) return run(name, first.slice(1));

  const bad = filters.find((f) => !["grep", "head", "wc"].includes(resolve(f[0])) || (resolve(f[0]) === "grep" && !f[1]));
  if (bad) return say("After a pipe I know grep with a word to look for, head and wc.");
  if (["attack", "debug", "train", "dose", "hire", "vim", "cls", "portfolio"].includes(name)) return say(`${name} does not fit through a pipe.`);
  const box = el("div");
  target = box;
  try { await run(name, first.slice(1)); } finally { target = log; }
  let lines = [...box.children];
  for (const f of filters) {
    const name = resolve(f[0]);
    if (name === "grep") lines = lines.filter((l) => l.textContent.toLowerCase().includes(f[1].toLowerCase()));
    else if (name === "head") lines = lines.slice(0, Math.abs(parseInt(f.at(-1), 10)) || 10);
    else lines = [el("div", "", String(lines.length))];
  }
  if (!lines.length) return say("Nothing matched. The pipe works, though.");
  for (const l of lines) { log.append(l); follow(); await wait(16); }
  await earn("plumber");
}

/* ---------- Game: attack ---------- */

const ATTACKS = {
  a: ["spend money without logging in", "", "No token, no request. Checked before anything else is read."],
  b: ["spend a negative amount, for free money", "", "Classic. Amounts must be positive, so nobody gets paid to shop."],
  c: ["spend 0.001 and hope the rounding pays me", "", "Money here is decimal, never floating point. There are no crumbs to steal."],
  d: ["put it under a category called yachts", "", "Two categories exist. Yachts are, sadly, wants."],
  e: ["spend everything on wants", "", "The API stops and asks. Add the word confirm and it will let you, because it is your money."],
  f: ["send this month's salary twice", "", "One income record per month. Sending it again replaces it. I got this wrong once: see debug."],
  g: ["send 16 salaries at the same moment", "", "The user's row is locked, so they line up and apply one by one. I tested this with 16 real requests on PostgreSQL."],
};
async function attack() {
  const api = new Budget(), tried = new Set();
  api.setIncome("250000");
  const list = async () => { for (const [key, [text]] of Object.entries(ATTACKS)) await row(tried.has(key) ? c("ok", `${key}  closed`) : pick(`${key}  try`, key), text, "6.5rem"); };
  const wallet = () => quiet(`income ${naira(api.income)}   savings ${naira(api.savings)}   wants ${naira(api.spent.wants)} of ${naira(api.limit("wants"))}   essentials ${naira(api.spent.essentials)} of ${naira(api.limit("essentials"))}`);

  async function show(request, [status, body], stage, waived) {
    await typeOut(request, "strong", 9);
    if (stage) {
      const line = await say("");
      for (const step of ["token", "input", "limit", "save"]) {
        await wait(210);
        const failed = step === stage && status !== 200;
        line.append(c(failed ? "bad" : "ok", failed ? `${step} STOPPED` : step === "limit" && waived ? "limit waived by you" : `${step} ok`));
        if (failed) break;
        if (step !== "save") line.append(c("dim", " > "));
      }
      await wait(260);
    }
    note(`${request.split("  ")[0].replace("/api/v1", "")} ${status}`, status === 200 ? "" : "bad");
    await say(c(status === 200 ? "ok" : "bad", String(status)), "  ", JSON.stringify(body));
  }
  const stageOf = ([status, body]) => status === 401 ? "token" : status === 200 ? "save" : body.budget_limit !== undefined ? "limit" : "input";
  const spend = async (order) => {
    const reply = api.spend(order);
    const waived = reply[0] === 200 && api.spent[order.category] > api.limit(order.category);
    const amount = /^-?\d+(\.\d+)?$/.test(order.amount) ? order.amount : JSON.stringify(order.amount);
    await show(`POST /api/v1/spending  {"category": "${order.category}", "spending": ${amount}${order.confirm ? ', "confirm": true' : ""}}`, reply, stageOf(reply), waived);
    return reply;
  };
  const closed = async (key) => {
    await say(ATTACKS[key][2]);
    tried.add(key);
    const left = Object.keys(ATTACKS).length - tried.size;
    await say(c("ok", `${tried.size} of 7 doors closed.`), left ? "" : " You have now tested my API better than most people test their own.");
    if (!left) { await earn("locksmith"); await say("The real code, with 30 tests: ", link("penvia-backend", project("penvia").repo)); }
  };
  const actions = {
    a: () => spend({ category: "wants", amount: "5000", token: false }),
    b: () => spend({ category: "wants", amount: "-5000" }),
    c: () => spend({ category: "wants", amount: "0.001" }),
    d: () => spend({ category: "yachts", amount: "5000" }),
    e: () => spend({ category: "wants", amount: "250000" }),
    f: async () => {
      for (let i = 0; i < 2; i++) await show('POST /api/v1/income  {"income": 250000}', api.setIncome("250000"));
      await say(`Savings before: 50,000. Savings after two salaries: ${naira(api.savings)}.`);
    },
    g: async () => {
      await typeOut('POST /api/v1/income  {"income": 250000}  x 16, all at once', "strong", 9);
      const line = await say("");
      for (let i = 1; i <= 16; i++) { api.setIncome("250000"); line.replaceChildren(c("ok", "#".repeat(i)), c("dim", ".".repeat(16 - i)), ` ${i} of 16 through the lock`); await wait(110); }
      await say(`Expected savings: 50,000. Actual savings: ${naira(api.savings)}.`);
    },
  };

  mode = {
    prompt: "attack>", goodbye: "You left. The money did not.",
    keys: () => Object.keys(ATTACKS).filter((k) => !tried.has(k)),
    handle: async (text) => {
      const words = text.trim().toLowerCase().split(/\s+/);
      if (Object.hasOwn(actions, words[0]) && words.length === 1) { await actions[words[0]](); return closed(words[0]); }
      if (words[0] === "spend" && words.length > 1) {
        const [status] = await spend({ amount: words[1], category: words[2] ?? "", confirm: words.includes("confirm") });
        if (status === 200) await say(words.includes("confirm") ? "Allowed. You were warned, and you said yes." : "Allowed. That was a normal purchase. Suspicious.");
        return wallet();
      }
      if (words[0] === "income" && words[1]) { await show(`POST /api/v1/income  {"income": ${/^-?\d+(\.\d+)?$/.test(words[1]) ? words[1] : JSON.stringify(words[1])}}`, api.setIncome(words[1])); return wallet(); }
      if (words[0] === "wallet") return wallet();
      if (words[0] === "help" || words[0] === "list") return list();
      return say("Pick a letter, or write your own: ", pick("spend 5000 wants"), "  ", pick("spend 999999 wants confirm"), "  ", pick("income 1"));
    },
  };
  await say(c("strong", "Target: my budgeting API."), " Salary 250,000 a month. 20% goes to savings, and wants are capped at 60,000.");
  await say("Get money out that you should not. This copy runs in your browser, on the same rules as the real code.");
  await gap();
  await list();
  await gap();
  await quiet("Pick a letter. Or write your own request, for example: spend 5000 wants");
}

/* ---------- Game: debug ---------- */

const BUGS = [
  {
    report: "A user pressed Save twice on the same salary. Their savings doubled. They did not complain.",
    code: ["spendable = income * SPENDABLE_SHARE", "essentials = spendable * ESSENTIALS_SHARE", "user.monthly_income = float(income)", "user.savings_balance += income * SAVINGS_SHARE", "db.session.commit()"],
    answer: 4, why: "+= trusts that every request happens once. Networks retry and thumbs double tap. Now each month has one record, and sending it again replaces it.", repo: "penvia",
  },
  {
    report: 'A prescription says "three times daily". The reminder comes once a day.',
    code: ["if 'once' in text or 'daily' in text:", "    return now + timedelta(hours=24)", "elif 'three times' in text:", "    return now + timedelta(hours=8)"],
    answer: 1, why: '"three times daily" contains "daily", so line 1 grabbed it and line 3 never had a chance. Now the whole phrase is read, and anything unclear sets no reminder at all.', repo: "nurse_etr",
  },
  {
    report: 'The AI model was retired, so every message failed. The app replied: "Please check the patient ID."',
    code: ["try:", "    reply = model.generate_content(prompt)", "    return json.loads(reply.text)", "except Exception as e:", '    logger.warning("AI parsing error: %s", e)', '    return {"intent": "unknown", "data": {}}'],
    answer: 6, also: [4], why: "It catches every failure and disguises it as a confusing message, so the app blamed the nurse. Now a bad key, a used up quota and a missing model each have their own name.", repo: "nurse_etr",
  },
];
async function debug() {
  let n = 0, lines = [];
  const show = async () => {
    const bug = BUGS[n];
    await say(c("strong", `Bug ${n + 1} of ${BUGS.length}. `), bug.report);
    await quiet("Which line did it?");
    lines = [];
    for (const [i, code] of bug.code.entries()) {
      const b = el("button", "code", el("b", "", String(i + 1)), code);
      b.type = "button";
      const mine = n;
      b.addEventListener("click", () => { if (mode?.debugging && mine === n) submit(String(i + 1)); });
      lines.push(b);
      target.append(b);
      follow();
      await wait(60);
    }
  };
  mode = {
    prompt: "line>", debugging: true, goodbye: "The bugs are fixed either way.",
    keys: () => BUGS[n].code.map((_, i) => String(i + 1)),
    handle: async (text) => {
      const guess = Number(text.trim().replace(/^line\s*/i, "")), bug = BUGS[n];
      if (!Number.isInteger(guess) || guess < 1 || guess > bug.code.length) return say(`A line number, 1 to ${bug.code.length}. `);
      if (guess !== bug.answer && !bug.also?.includes(guess)) {
        lines[guess - 1].classList.add("wrong");
        note(`line ${guess} has been wrongly accused`, "bad");
        return say(c("bad", "Not that one."), " Line ", String(guess), " is innocent.");
      }
      lines[bug.answer - 1].classList.add("right");
      await say(c("ok", "Got it."), " " + bug.why);
      await say(c("dim", "Fixed in "), link(project(bug.repo).name, project(bug.repo).repo));
      n++;
      if (n < BUGS.length) { await gap(); return show(); }
      mode = null;
      await gap();
      await say("That is all three. You read code carefully. So does the person you are thinking of hiring: ", pick("hire"));
      await earn("hunter");
    },
  };
  await say("These three bugs were really mine. The code is real too, trimmed to fit.");
  await gap();
  await show();
}

/* ---------- Game: train ---------- */

async function train(args) {
  let bet = null;
  const NAMES = { 1: "neural network", 2: "straight line", 3: "always say the average" };
  const go = async (scaled) => {
    const seed = Math.floor(Math.random() * 1e9);
    const match = race(seed, scaled);
    const columns = Math.max(24, Math.min(64, Math.floor(log.clientWidth / 8.6) - 1)), height = 12;
    let steps = 0;
    const errors = [];
    const box = await say("");
    box.className = "tight";
    box.setAttribute("aria-hidden", "true");
    const progress = await say("");
    for (let i = 0; i < columns; i++) {
      errors.push(match.error());
      box.textContent = chart(errors, match.line, columns, height).join("\n");
      progress.replaceChildren(c("dim", `step ${steps}   error ${errors.at(-1).toFixed(2)}   dashes: straight line, ${match.line.toFixed(2)}`));
      follow();
      // Slow at first, where the learning is easy to see, then faster. About 500 steps in all.
      for (let s = Math.max(1, Math.round((1500 * (i / columns) ** 2) / columns)); s > 0; s--) { match.network.step(); steps++; }
      await wait(columns > 40 ? 55 : 95);
    }
    const scores = { 1: match.error(), 2: match.line, 3: match.guess };
    const winner = Object.keys(scores).sort((a, b) => scores[a] - scores[b])[0];
    await gap();
    for (const k of [1, 2, 3]) await row(c(String(k) === winner ? "ok" : "dim", NAMES[k]), c(String(k) === winner ? "ok" : "", scores[k].toFixed(2) + (String(k) === winner ? "  wins" : "")), "15rem");
    await gap();
    if (!scaled) await say("I removed one step: scaling the wages before training. In class I forgot it for real, and my network scored 76.65 when plain guessing scored 10.95.");
    else if (winner === "2") await say("The straight line wins, with 3 numbers against the network's 65. I check the simple answer first. It is cheaper, and it is often right.");
    else if (winner === "1") await say("The network wins this round, by ", (scores[2] - scores[1]).toFixed(2), ". Run it again with new data before you believe it. I would.");
    else await say("The average wins. Some days are like that.");
    note(`trained ${steps} steps. ${scores[1] < scores[2] ? "The network is insufferable now." : "The straight line did not even warm up."}`);
    if (bet) {
      if (bet === winner) { await say(c("ok", "Good bet.")); await earn("gambler"); }
      else await say(c("bad", `You bet on ${NAMES[bet]}.`), " Many companies do too.");
    }
    bet = null;
  };
  const ask = async () => {
    await say(c("strong", "Who predicts wages best?"), " 25 people to learn from, 55 to be tested on. The data is invented. The training is not.");
    for (const k of [1, 2, 3]) await row(pick(`${k}  bet`, String(k)), { 1: "a neural network, 65 numbers to learn", 2: "a straight line, 3 numbers to learn", 3: "always say the average, 1 number" }[k], "5.5rem");
  };
  mode = {
    prompt: "train>", goodbye: "The network will forget you. That is how memory in a browser tab works.",
    keys: () => ["1", "2", "3", ["my old mistake", "raw"]],
    handle: async (text) => {
      const word = text.trim().toLowerCase();
      if (/^[123]$/.test(word)) { bet = word; await go(true); }
      else if (word === "raw") await go(false);
      else return ask();
      await say("Bet again with 1, 2 or 3. Or repeat ", pick("my old mistake", "raw"), ".");
    },
  };
  if (args[0] === "raw") return mode.handle("raw");
  await ask();
}

/* ---------- Game: dose ---------- */

async function dose(args) {
  const examples = ["three times daily", "every 6 hours", "whenever I remember", "bd"];
  const read = async (text) => {
    const hours = doseHours(text);
    if (hours === null) {
      note("refused to guess a dose", "bad");
      await say(c("bad", "No reminder set."), ` "${text}" is not clear enough, and I will not guess with medicine.`);
      await say("My first version guessed every 8 hours. That is exactly why this one refuses.");
      return earn("poet");
    }
    const now = Date.now(), at = (n) => new Date(now + n * hours * 36e5);
    const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", ...(hours > 24 ? { weekday: "short" } : {}) });
    await say(c("ok", `Every ${Number.isInteger(hours) ? hours : hours.toFixed(1)} hour${hours === 1 ? "" : "s"}.`), ` Next: ${[1, 2, 3].map((n) => time.format(at(n))).join(", ")}`);
    if (hours <= 24) {
      const day = Array(24).fill(".");
      for (let h = hours; h <= 24.001; h += hours) day[Math.min(23, Math.ceil(h - 0.001) - 1)] = "#";
      await say(c("dim", "now "), day.join(""), c("dim", " +24h"));
    }
  };
  mode = {
    prompt: "dose>", goodbye: "Finish the course, even if you feel better.",
    keys: () => examples,
    handle: async (text) => { if (text.trim()) await read(text.trim().slice(0, 80)); },
  };
  if (args.length) return read(args.join(" "));
  await say("You are the doctor. Say how often the patient should take it, in your own words.");
  await say("It uses the same rules as my Nurse ETR project. Try ", pick(examples[0]), ", ", pick(examples[1]), " or ", pick(examples[2]), ".");
  await quiet("A demo, not medical advice. For real medicine, ask a pharmacist.");
}

/* ---------- hire ---------- */

async function hire() {
  const roles = ["Backend engineering", "AI engineering", "Data science", "Project management", "Something else"];
  let role = null;
  mode = {
    prompt: "ticket>", goodbye: "Ticket closed. It can be reopened. It wants to be reopened.",
    keys: () => (role ? [["skip", "skip"]] : ["1", "2", "3", "4", "5"]),
    handle: async (text) => {
      const word = text.trim();
      if (!role) {
        if (!/^[1-5]$/.test(word)) return say("1 to 5. I kept the form short for you.");
        role = roles[word - 1];
        await say("What needs building or fixing? One line is enough. Or ", pick("skip"), ".");
        return;
      }
      const need = word && word.toLowerCase() !== "skip" ? word.slice(0, 300) : "To be discussed";
      const mail = `mailto:${data.contact.email}?subject=${encodeURIComponent(`${role}: found your command line`)}&body=${encodeURIComponent(`Hi Yusuf,\n\n${need === "To be discussed" ? "I would like to talk about a role." : need}\n\n`)}`;
      mode = null;
      await gap();
      await row(c("dim", "ticket"), "#1, there is no queue");
      await row(c("dim", "type"), role);
      await row(c("dim", "details"), need);
      await row(c("dim", "assigned to"), "Yusuf Muibi");
      await row(c("dim", "priority"), "high. He set it himself.");
      await gap();
      await say(link("Open this as an email", mail), "   or write to ", link(data.contact.email, `mailto:${data.contact.email}`));
      await quiet("Nothing has been sent. You press send, in your own mail app.");
      await earn("boss");
    },
  };
  await say(c("strong", "New ticket."), " What is it about?");
  for (const [i, r] of roles.entries()) await row(pick(`${i + 1}`, `${i + 1}`), r, "2rem");
}

/* ---------- Input ---------- */

const history = [];
let place = 0, played = new Set();

async function submit(text) {
  if (busy) return;
  const typed = text.trim();
  const back = /^(0|home|menu|back|back to start|start over)$/i.test(typed) || (mode && !mode.own && /^(q|quit|exit|leave|\.\.)$/i.test(typed));
  busy = true; stopped = false; hurry = false; fresh = back;
  input.value = "";
  anchor = el("div", "", $("prompt").textContent + " ", c("typed", typed));
  log.append(anchor);
  if (typed) { history.push(typed); place = history.length; }
  refresh();
  try {
    if (back) await home();
    else if (mode) await mode.handle(text);
    else {
      const name = resolve(typed.split(/\s/)[0] || "");
      played.add(name);
      if (Object.hasOwn(REMARKS, name)) once(`ran ${name}`, REMARKS[name]);
      else if (typed) note(`ran: ${typed.slice(0, 60)}`);
      else once("empty", "visitor pressed enter on nothing. Confident.");
      await runLine(typed);
    }
  } catch (error) {
    target = log;
    if (error instanceof Stop) { stopped = false; log.append(el("div", "", c("dim", "^C"))); }
    else { console.error(error); log.append(el("div", "", c("bad", "That one is my bug, not yours. "), link("Tell me about it", `mailto:${data.contact.email}?subject=${encodeURIComponent("Bug in your command line")}`))); }
  }
  if (log.lastChild && !back) log.append(el("div", "", pick("0  back to start", "0")), el("div", "", ""));
  while (log.children.length > 900) log.firstChild.remove();
  busy = false; stopped = false;
  refresh();
  follow();
  if (homeNext) { homeNext = false; return submit("0"); }
  if (mouse) input.focus({ preventScroll: true });
}

function completions(text) {
  if (mode) return [];
  const words = text.split(" ");
  if (words.length === 1) return Object.keys(commands).filter((n) => n.startsWith(text.toLowerCase()));
  const name = resolve(words[0]), last = words.at(-1).toLowerCase();
  let pool = [];
  if (["type", "cd", "dir"].includes(name)) pool = Object.keys(walk(FILES, here, ".").node);
  if (name === "open") pool = [...data.projects, ...data.delivery, ...data.roadmap].map((p) => p.id);
  if (name === "curl") pool = Object.keys(data).map((n) => `api/${n}.json`);
  if (name === "git") pool = ["log", "blame"];
  if (name === "trace") pool = data.projects.map((p) => p.id);
  if (name === "select") pool = Object.keys(tables);
  return pool.filter((n) => n.toLowerCase().startsWith(last)).map((n) => [...words.slice(0, -1), n].join(" "));
}
function suggestion() {
  const text = input.value;
  if (!text) return mode ? "" : GAMES.map((g) => g[0]).find((n) => !played.has(n)) || "";
  const best = completions(text)[0];
  return best && best.length > text.length ? text + best.slice(text.length) : "";
}
function suggest() { ghost.textContent = suggestion().slice(input.value.length); input.dispatchEvent(new Event("mirror")); }

input.addEventListener("input", suggest);
input.addEventListener("keydown", (event) => {
  if (event.key === "Tab" && !event.shiftKey) {
    const text = suggestion();
    if (!text || text === input.value) return; // let Tab move on, so nobody is trapped
    event.preventDefault();
    input.value = text;
    suggest();
  } else if (event.key === "ArrowUp" || event.key === "ArrowDown") {
    event.preventDefault();
    place = Math.max(0, Math.min(history.length, place + (event.key === "ArrowUp" ? -1 : 1)));
    input.value = history[place] || "";
    suggest();
  }
});
addEventListener("keydown", (event) => {
  if (panel.dataset.open !== "true" || !panel.contains(document.activeElement)) return;
  if (event.ctrlKey && event.key.toLowerCase() === "l") { event.preventDefault(); if (!busy) submit("cls"); return; }
  const cancel = event.key === "Escape" || (event.ctrlKey && event.key.toLowerCase() === "c" && getSelection().isCollapsed);
  if (cancel) {
    if (busy) stop();
    else if (mode) goHome();
    else if (input.value) { input.value = ""; suggest(); }
    else if (event.key === "Escape") panel.dispatchEvent(new Event("close"));
  } else if (busy && !event.metaKey && !event.altKey && !event.ctrlKey) hurry = true;
});
screen.addEventListener("click", (event) => {
  if (busy) { hurry = true; return; }
  if (mouse && getSelection().isCollapsed && !event.target.closest("a,button")) input.focus({ preventScroll: true });
});
$("score").addEventListener("click", () => { mode = null; submit("trophies"); });
$("back").addEventListener("click", goHome);

/* ---------- Start ---------- */

async function intro() {
  anchor = await quiet("Yusuf Muibi [Version 2.0, in active development]");
  await quiet("(c) Lagos, Nigeria. All bugs reserved.");
  await gap();
  await say("Everything on this site is in here. Go on, try to break something:");
  await gap();
  await menu();
  await gap();
  await say("Backend person? ", pick("tables"), "  ", pick("login"), "  ", pick("trace"), "  ", pick("help"));
  await gap();
}

let started = null;
/** Runs once. `quick` skips the pauses when a command is already waiting. */
export function start(quick = false) {
  if (quick) hurry = true;
  return (started ||= (async () => {
    log.replaceChildren();
    showScore();
    startWatching();
    busy = true;
    const waiting = input.value;
    refresh();
    try { await intro(); }
    catch (error) {
      if (!(error instanceof Stop)) throw error;
      stopped = false;
      await home(); // stopping the introduction still leaves a complete first screen
    }
    busy = false; stopped = false; hurry = false; homeNext = false;
    if (!input.value) input.value = waiting;
    refresh();
  })());
}
export { submit };
