// The backend side of the terminal: SQL over the site's content and a simulated budgeting API. No page code in here.
import { Budget } from "./sim.js";

export function makeTables(data) {
  return {
    projects: data.projects.map((p) => ({ id: p.id, name: p.name, tests: p.tests_passing, stack: p.stack.join(", "), purpose: p.purpose, repo: p.repo, next: p.next })),
    decisions: data.projects.flatMap((p) => p.decisions.map((d) => ({ project: p.id, choice: d.choice, reason: d.reason }))),
    steps: data.projects.flatMap((p) => p.trace.map((t, i) => ({ project: p.id, n: i + 1, step: t.step, fail: t.fail ?? null, detail: t.detail }))),
    tools: Object.entries(data.profile.stack).flatMap(([area, tools]) => tools.map((tool) => ({ area, tool }))),
    jobs: [...data.profile.now.map((role) => ({ role, period: "now", work: null })), ...data.profile.earlier.map((j) => ({ role: `${j.role}, ${j.where}`, period: j.period, work: j.work }))],
    education: data.profile.education.map((name) => ({ name })),
    delivery: data.delivery.map((d) => ({ id: d.id, company: d.where, work: d.work, result: d.result })),
    experiments: data.experiments.results.map((r) => ({ task: r.task, simple: r.simple_error, network: r.network_error, lesson: r.lesson })),
    roadmap: data.roadmap.map((r) => ({ id: r.id, status: r.status, purpose: r.purpose })),
  };
}

const SHAPE = /^select\s+(.+?)\s+from\s+(\w+)(?:\s+where\s+(\w+)\s*(=|!=|>|<|like\b)\s*(.+?))?(?:\s+order\s+by\s+(\w+)(?:\s+(asc|desc))?)?(?:\s+limit\s+(\d+))?\s*;?$/i;

/** Read only by design: select, one where, order by, limit and count(*). Gives { columns, rows } or { error }. */
export function sql(tables, text) {
  const match = SHAPE.exec(text.trim());
  if (!match) return { error: "I read select statements, for example: select name, tests from projects where tests > 20 order by tests desc" };
  const [, cols, name, col, op, raw, by, way, limit] = match;
  const table = name.toLowerCase(), where = col?.toLowerCase(), order = by?.toLowerCase();
  if (!Object.hasOwn(tables, table)) return { error: `No table called ${name}. Tables: ${Object.keys(tables).join(", ")}` };
  let rows = tables[table];
  const known = Object.keys(rows[0]), count = /^count\(\s*\*\s*\)$/i.test(cols);
  const columns = count ? ["count"] : cols.trim() === "*" ? known : cols.split(",").map((s) => s.trim().toLowerCase());
  const wrong = [...(count ? [] : columns), where, order].find((n) => n !== undefined && !known.includes(n));
  if (wrong !== undefined) return { error: `No column called ${wrong || "nothing"}. ${table} has: ${known.join(", ")}` };
  if (where) {
    const value = raw.trim().replace(/^(['"])(.*)\1$/, "$2").toLowerCase();
    const pattern = new RegExp(`^${value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replaceAll("%", ".*")}$`, "s");
    const test = { "=": (x) => x === value, "!=": (x) => x !== value, ">": (x) => Number(x) > Number(value), "<": (x) => Number(x) < Number(value), like: (x) => pattern.test(x) }[op.toLowerCase()];
    rows = rows.filter((r) => test(String(r[where] ?? "null").toLowerCase()));
  }
  if (order) rows = [...rows].sort((a, b) => (a[order] > b[order] ? 1 : a[order] < b[order] ? -1 : 0) * (way?.toLowerCase() === "desc" ? -1 : 1));
  if (count) return { columns, rows: [[rows.length]] };
  if (limit) rows = rows.slice(0, Number(limit));
  return { columns, rows: rows.map((r) => columns.map((k) => r[k] ?? "null")) };
}

/** Reads curl's own arguments. */
export function readCurl(args) {
  const request = { method: null, path: null, body: null, token: false };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "-X") request.method = (args[++i] || "").toUpperCase();
    else if (args[i] === "-d") request.body = args[++i] ?? "";
    else if (args[i] === "-H") request.token ||= /^authorization:\s*bearer\s+\S+/i.test(args[++i] || "");
    else if (!args[i].startsWith("-")) request.path = "/" + args[i].replace(/^https?:\/\/[^/]+/, "").replace(/^\/+/, "");
  }
  request.method ||= request.body === null ? "GET" : "POST";
  return request;
}

/** The two routes of my budgeting API, on the same rules as the real code. Gives [status, body]. */
export function makeApi() {
  const budget = new Budget();
  return ({ method, path, body, token }) => {
    if (!["/api/v1/income", "/api/v1/spending"].includes(path)) return [404, { error: "Not found" }];
    if (method !== "POST") return [405, { error: "Method not allowed" }];
    if (!token) return [401, { error: "Authentication required." }];
    let sent;
    try { sent = JSON.parse(body || "{}"); } catch { return [400, { error: "The body is not valid JSON" }]; }
    if (!sent || typeof sent !== "object") sent = {};
    if (path.endsWith("income")) return budget.setIncome(String(sent.income ?? ""));
    return budget.spend({ amount: sent.spending === undefined ? undefined : String(sent.spending), category: sent.category, confirm: sent.confirm === true });
  };
}
