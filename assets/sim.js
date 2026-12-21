// The rules behind the games. No page code in here, so every rule can be tested.

/* ---------- PenVia: a port of app/money.py and app/budget.py ---------- */

const MAX_CENTS = 99999999999999;

/** A typed amount in kobo, or null when the real API would refuse it. */
export function parseAmount(text) {
  const match = /^(\d{1,12})(?:\.(\d+))?$/.exec(String(text).trim());
  if (!match) return null;
  const decimals = (match[2] || "").replace(/0+$/, "");
  if (decimals.length > 2) return null;
  const cents = Number(match[1]) * 100 + Number(decimals.padEnd(2, "0"));
  return cents > 0 && cents <= MAX_CENTS ? cents : null;
}

const percent = (cents, share) => Math.floor((cents * share + 50) / 100);
export const naira = (cents) => (cents / 100).toLocaleString("en-NG", { minimumFractionDigits: cents % 100 ? 2 : 0 });

export class Budget {
  constructor() {
    this.income = 0;
    this.savings = 0;
    this.saved = 0; // what this month's income put into savings
    this.spent = { essentials: 0, wants: 0 };
  }

  limit(category) {
    return percent(this.income, category === "wants" ? 24 : 40);
  }

  setIncome(text) {
    const income = parseAmount(text);
    if (income === null) return [400, { error: "Valid income is required" }];
    const savings = percent(income, 20);
    this.savings += savings - this.saved; // replaces the month, never adds to it
    this.saved = savings;
    this.income = income;
    return [200, { message: "Income set successfully", monthly_income: income / 100, current_savings: this.savings / 100 }];
  }

  spend({ amount, category, confirm = false, token = true }) {
    if (!token) return [401, { error: "Authentication required." }];
    if (!category || amount === undefined || amount === "") return [400, { error: "Category and spending amount are required" }];
    if (!Object.hasOwn(this.spent, category)) return [400, { error: "Invalid category. Use 'essentials' or 'wants'." }];
    const cents = parseAmount(amount);
    if (cents === null) return [400, { error: "Spending must be a positive number with at most two decimal places" }];
    if (!this.income) return [400, { error: "Set your monthly income first using /api/v1/income" }];
    if (this.spent[category] + cents > this.limit(category) && !confirm) {
      return [400, {
        message: "Warning: this would exceed your budget limit. Send confirm=true to proceed.",
        budget_limit: this.limit(category) / 100, spent_so_far: this.spent[category] / 100,
      }];
    }
    this.spent[category] += cents;
    return [200, { message: `Spending tracked for ${category}.` }];
  }
}

/* ---------- Nurse ETR: a port of app/services/dosing.py ---------- */

const NUMBERS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, eight: 8, ten: 10, twelve: 12 };
const NUMBER = `(\\d+|${Object.keys(NUMBERS).join("|")})`;
const TIMES = { once: 1, twice: 2, thrice: 3, od: 1, bd: 2, bid: 2, tds: 3, tid: 3, qds: 4, qid: 4 };
const DAILY = "(?:daily|(?:a|per|each|every)\\s+day)";
const EVERY = new RegExp(`\\b(?:every|each|q)\\s*${NUMBER}\\s*(?:h|hrs?|hours?|hourly)\\b`);
const TIMES_DAILY = new RegExp(`\\b${NUMBER}\\s*(?:times|x)\\s*${DAILY}`);
const WORD_DAILY = new RegExp(`\\b(once|twice|thrice)\\s*${DAILY}`);
const number = (text) => (/^\d+$/.test(text) ? Number(text) : NUMBERS[text]);

/** Hours between doses, or null when the text is not clear. Never a guess. */
export function doseHours(frequency) {
  const text = String(frequency || "").toLowerCase().replaceAll(".", "").trim();
  let hours = null, match;
  if (/\b(needed|prn|week|weekly|month|monthly|alternate|other)\b/.test(text)) return null;
  if ((match = EVERY.exec(text))) hours = number(match[1]);
  else if ((match = TIMES_DAILY.exec(text))) hours = number(match[1]) ? 24 / number(match[1]) : null;
  else if ((match = WORD_DAILY.exec(text))) hours = 24 / TIMES[match[1]];
  else if (Object.hasOwn(TIMES, text) && text !== "once") hours = 24 / TIMES[text];
  else if (/^(daily|every day|each day|every morning|every night|nightly)$/.test(text)) hours = 24;
  return hours && hours >= 1 && hours <= 168 ? hours : null;
}

/* ---------- A real, small neural network ---------- */

export function random(seed) { // mulberry32: the same seed gives the same race
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const rmse = (guess, truth) => Math.sqrt(mean(guess.map((g, i) => (g - truth[i]) ** 2)));

/** Invented wages: mostly a straight line in years and skill, plus noise. */
export function wages(seed, rows = 40) {
  const next = random(seed);
  const noise = () => (next() + next() + next() + next() - 2) * 7;
  return Array.from({ length: rows }, () => {
    const years = next() * 20, skill = next() * 10;
    return { x: [years / 10 - 1, skill / 5 - 1], y: 15 + 2.2 * years + 3 * skill + noise() };
  });
}

/** Ordinary least squares with an intercept, solved by elimination. */
export function fitLine(rows) {
  const a = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
  for (const { x, y } of rows) {
    const v = [1, ...x];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 3; j++) a[i][j] += v[i] * v[j];
      a[i][3] += v[i] * y;
    }
  }
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 3; k++) {
      if (k === i) continue;
      const f = a[k][i] / a[i][i];
      for (let j = i; j < 4; j++) a[k][j] -= f * a[i][j];
    }
  }
  const w = a.map((row, i) => row[3] / row[i]);
  return (x) => w[0] + w[1] * x[0] + w[2] * x[1];
}

/** One hidden layer, ReLU, full batch Adam. Trained here, not replayed. */
export class Network {
  constructor(rows, { scaled, seed, hidden = 16, rate = 0.02 }) {
    this.rows = rows;
    this.hidden = hidden;
    this.rate = scaled ? rate : 0.001;
    const ys = rows.map((r) => r.y);
    this.shift = scaled ? mean(ys) : 0;
    this.scale = scaled ? rmse(ys.map(() => this.shift), ys) : 1;
    const next = random(seed);
    const size = hidden * 4 + 1; // two inputs and a bias in, one weight out, one output bias
    this.w = Float64Array.from({ length: size }, () => (next() - 0.5) * 1.2);
    this.m = new Float64Array(size);
    this.v = new Float64Array(size);
    this.t = 0;
  }

  raw(x, keep) {
    const { w, hidden } = this;
    let out = w[hidden * 4];
    for (let h = 0; h < hidden; h++) {
      const z = Math.max(0, w[h * 4] * x[0] + w[h * 4 + 1] * x[1] + w[h * 4 + 2]);
      if (keep) keep[h] = z;
      out += z * w[h * 4 + 3];
    }
    return out;
  }

  predict(x) { return this.raw(x) * this.scale + this.shift; }

  step() {
    const { w, hidden, rows } = this;
    const g = new Float64Array(w.length), z = new Float64Array(hidden);
    for (const { x, y } of rows) {
      const slope = (2 * (this.raw(x, z) - (y - this.shift) / this.scale)) / rows.length;
      g[hidden * 4] += slope;
      for (let h = 0; h < hidden; h++) {
        g[h * 4 + 3] += slope * z[h];
        if (z[h] > 0) {
          const back = slope * w[h * 4 + 3];
          g[h * 4] += back * x[0];
          g[h * 4 + 1] += back * x[1];
          g[h * 4 + 2] += back;
        }
      }
    }
    this.t++;
    for (let i = 0; i < w.length; i++) {
      this.m[i] = 0.9 * this.m[i] + 0.1 * g[i];
      this.v[i] = 0.999 * this.v[i] + 0.001 * g[i] * g[i];
      w[i] -= (this.rate * this.m[i] / (1 - 0.9 ** this.t)) / (Math.sqrt(this.v[i] / (1 - 0.999 ** this.t)) + 1e-8);
    }
  }
}

export function race(seed, scaled) {
  const rows = wages(seed, 80);
  const train = rows.slice(0, 25), test = rows.slice(25); // 25 rows, like my class exercise
  const truth = test.map((r) => r.y);
  const score = (f) => rmse(test.map((r) => f(r.x)), truth);
  const line = fitLine(train), middle = mean(train.map((r) => r.y));
  const network = new Network(train, { scaled, seed: seed + 1 });
  return { network, line: score(line), guess: score(() => middle), error: () => score((x) => network.predict(x)) };
}

/** Rows of text for a falling error curve, with the straight line's score marked. */
export function chart(errors, target, columns, height) {
  const top = Math.max(errors[0] ?? 1, target * 1.5);
  const at = (value) => Math.min(height - 1, Math.max(0, Math.round((1 - value / top) * (height - 1))));
  const grid = Array.from({ length: height }, () => Array(columns).fill(" "));
  grid[at(target)].fill("-");
  errors.slice(0, columns).forEach((e, i) => { grid[at(e)][i] = "o"; });
  return grid.map((row) => row.join(""));
}

/* ---------- Command line parsing ---------- */

export function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    }
    row = next;
  }
  return row[b.length];
}

export function closest(word, names) {
  const best = names.map((n) => [distance(word, n), n]).sort((a, b) => a[0] - b[0] || (b[1][0] === word[0]) - (a[1][0] === word[0]))[0];
  return best && best[0] <= Math.max(1, Math.floor(word.length / 3)) ? best[1] : null;
}

/** "cat a | grep b" gives [["cat","a"],["grep","b"]]. Quotes keep words together. */
export function parse(text) {
  const stages = [[]];
  for (const [, double, single, pipe, word] of text.matchAll(/"([^"]*)"|'([^']*)'|(\|)|([^\s|"']+)/g)) {
    if (pipe) stages.push([]);
    else stages.at(-1).push(double ?? single ?? word);
  }
  return stages;
}

/** Follow a path such as ..\projects through nested objects. Null when it is not there. */
export function walk(root, here, path) {
  const parts = path.replaceAll("\\", "/").split("/").filter((p) => p && p !== ".");
  let at = /^([a-z]:)?[\\/]/i.test(path) ? [] : [...here];
  if (/^[a-z]:$/i.test(parts[0] || "")) parts.shift();
  for (const part of parts) {
    if (part === "..") { at.pop(); continue; }
    if (part === "~") { at = []; continue; }
    const node = at.reduce((n, p) => n[p], root);
    if (typeof node !== "object") return null;
    const name = Object.keys(node).find((k) => k.toLowerCase() === part.toLowerCase());
    if (!name) return null;
    at.push(name);
  }
  return { path: at, node: at.reduce((n, p) => n[p], root) };
}
