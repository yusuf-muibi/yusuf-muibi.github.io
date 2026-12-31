// Every fact on the site as a point, and the ask box that answers from them. No page code in here.

const STOP = new Set("a an the and or of to in on at is are was i me my you your he his it its do does did have has had can could what which who how when where why with for from that this be been so not no any about tell show know use used work like get give want need yes would should please yusuf muibi".split(" "));

function tokens(text) {
  const words = (text.toLowerCase().match(/[a-z0-9.+#]+/g) || []).map((w) => w.replace(/\.$/, "").replace(/ies$/, "y").replace(/([^s])s$/, "$1"));
  return new Set(words.filter((w) => w && !STOP.has(w)));
}

export function makeFacts(data) {
  const facts = [];
  const add = (kind, id, label, say, extra = "") => facts.push({ kind, id, label, say, words: tokens(`${label} ${say} ${extra}`) });
  for (const p of data.projects) {
    add("project", p.id, p.name, `${p.name}. ${p.purpose}`, p.stack.join(" "));
    p.decisions.forEach((d, i) => add("decision", `${p.id}-${i}`, d.choice, `${d.choice}. ${d.reason} That is a decision in ${p.name}.`));
  }
  for (const d of data.delivery) add("project", d.id, d.name, `${d.name} at ${d.where}. ${d.work} ${d.result}`, d.problem);
  data.experiments.results.forEach((r, i) => add("experiment", `experiment-${i}`, r.task, `${r.task}: ${r.simple_method.toLowerCase()} had an error of ${r.simple_error}, the network ${r.network_error}. ${r.lesson}`));
  data.profile.now.forEach((n, i) => add("job", `now-${i}`, n.split(", ").pop(), `I work as ${n}.`));
  data.profile.earlier.forEach((j, i) => add("job", `job-${i}`, j.where.split(",")[0], `${j.role} at ${j.where}, ${j.period}. ${j.work}`));
  data.profile.education.forEach((e, i) => add("study", `study-${i}`, e.split(",")[0], `${e}.`));
  for (const [area, tools] of Object.entries(data.profile.stack)) for (const t of tools) {
    const used = data.projects.filter((p) => p.stack.includes(t)).map((p) => p.name);
    add("tool", `tool-${t}`, t.replace(/ \(coursework\)/, ""), used.length ? `Yes, I use ${t}. See ${used.join(" and ")}.` : `Yes, ${t} is in my toolkit.`, area.replace("_", " "));
  }
  for (const r of data.roadmap.filter((r) => r.status === "in progress")) add("next", r.id, r.id, `I am building ${r.id} now. It ${r.purpose[0].toLowerCase()}${r.purpose.slice(1)}.`);
  add("contact", "contact", "Contact", `Write to ${data.contact.email}.`);
  return facts;
}

const list = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

/** Gives { text, ids, found }. The ids are the facts behind the answer. */
export function makeAnswer(data, facts = makeFacts(data)) {
  const { projects, profile, contact } = data;
  const byId = (kind) => facts.filter((f) => f.kind === kind).map((f) => f.id);
  const tests = projects.reduce((n, p) => n + p.tests_passing, 0);
  const intents = [
    [/\b(ai|llm|gemini|openai|agents?|artificial|machine learning|ml|models?)\b/g, ["nurse_etr", "nurse_etr-0", "curatelearn", "tool-Gemini API"], "The Nurse ETR Agent turns a nurse's plain message into structured patient records. The model only reads. Ordinary Python decides what is saved. I also helped build CurateLearn, an AI learning platform that is live."],
    [/\b(manage[rd]?|management|lead|leader|leadership|team|deliver(y|ed)?|projects? manag\w+)\b/g, ["operations_dashboard", "curatelearn", "now-0", "study-0"], "At IHS Towers I started an operations dashboard, picked a team, and we built it in Power BI. I also support the business strategy of CurateLearn, which I helped build."],
    [/\b(tools?|stack|languages?|tech\w*|skills?|frameworks?)\b/g, ["tool-Python", "tool-SQL", "tool-FastAPI", "tool-Flask", "tool-PostgreSQL", "tool-Gemini API", "tool-TensorFlow"], "Python, SQL and JavaScript. FastAPI and Flask for APIs, PostgreSQL for data, the Gemini and OpenAI APIs for AI features, and TensorFlow for neural networks."],
    [/\b(hire|hiring|available|availability|open to|roles?|contact|reach|email|recruit\w*)\b/g, ["contact"], `I am open to backend, AI engineering, data science and project management roles. Write to ${contact.email}.`],
    [/\b(job|work(ing)? now|currently|current|day job|employer|company)\b/g, byId("job").filter((id) => id.startsWith("now")), "I am an Analyst in Energy Management at IHS Towers, and an AI Software Engineer at Ace Embedded."],
    [/\b(experience|before|earlier|previous\w*|career|history)\b/g, byId("job"), "IHS Towers and Ace Embedded now. Before that, IT administration at HydroDive Group and technical support for enterprise Microsoft customers at Tek Experts."],
    [/\b(study|studied|education|degree|university|school|qualif\w+|masters?)\b/g, byId("study"), "A First Class BSc in Computer Science from Ladoke Akintola University of Technology. I am now doing an Executive Masters in Data Science Management at Rome Business School Nigeria."],
    [/\b(back ?end|apis?|payments?|money|budget|finance|fintech)\b/g, ["penvia", "penvia-0", "penvia-1", "penvia-2"], "PenVia is my budgeting backend. It splits an income into savings and limits, and stops a purchase that would break one. Totals are summed from records, so they cannot drift."],
    [/\b(mistakes?|fail\w*|wrong|weakness\w*|learn(ed|t)?|worst)\b/g, byId("experiment"), "My first wage network scored 76.65, worse than guessing, because I had not scaled the target. I fixed it, and plain linear regression still beat it. Now I check the simple answer first."],
    [/\b(tests?|tested|testing|quality|reliable|reliability)\b/g, [...projects.map((p) => p.id), "tool-pytest"], `${tests} tests pass across these projects: ${list(projects.map((p) => `${p.tests_passing} in ${p.name}`))}.`],
    [/(who (are|is) (you|yusuf|this|he)|about (you|yourself|yusuf)|introduce)/g, ["now-0", "now-1", "nurse_etr"], `I am ${profile.name}, a backend and AI engineer, data scientist and project manager in Lagos. ${profile.summary}`],
    [/\b(buil[dt]|made|projects|portfolio)\b/g, [...projects.map((p) => p.id), ...data.delivery.map((d) => d.id)], `My own projects: ${list(projects.map((p) => p.name))}. With teams, I helped build CurateLearn and an operations dashboard at IHS Towers.`],
    [/\b(where|based|live|location|country|city|lagos|nigeria)\b/g, ["now-0"], `I am based in ${profile.location}.`],
    [/\b(next|building|roadmap|future|planned)\b/g, byId("next"), facts.filter((f) => f.kind === "next").map((f) => f.say).join(" ")],
    [/\b(best|proud\w*|favou?rite|strongest)\b/g, ["nurse_etr", "nurse_etr-1"], "Start with the Nurse ETR Agent. It never guesses a dose interval. If a frequency is unclear, no reminder is set and the nurse is told."],
  ];
  const named = facts.filter((f) => ["tool", "project", "next"].includes(f.kind) && f.label.length > 2)
    .map((f) => [f, new RegExp(`(^|[^a-z])${f.label.toLowerCase().replace(/ (api|agent)$/, "").replace(/[^a-z0-9 ]/g, ".")}([^a-z]|$)`)]);
  const shared = (word) => facts.filter((f) => f.words.has(word)).length;

  return (question) => {
    const q = question.toLowerCase();
    // A tool or project asked for by name beats a general question.
    const hits = named.filter(([, re]) => re.test(q)).map(([f]) => f);
    if (hits.length) return { text: hits.slice(0, 2).map((f) => f.say).join(" "), ids: hits.slice(0, 2).map((f) => f.id), found: true };
    const best = intents.map(([re, ids, text]) => ({ n: (q.match(re) || []).length, ids, text })).sort((a, b) => b.n - a.n)[0];
    if (best.n && best.text) return { text: best.text, ids: best.ids, found: true };
    const asked = [...tokens(q)];
    const near = facts.map((f) => ({ f, n: asked.filter((w) => f.words.has(w)).reduce((n, w) => n + 1 / shared(w), 0) })).filter((x) => x.n > 0.12).sort((a, b) => b.n - a.n);
    if (near.length) return { text: near[0].f.say, ids: near.slice(0, 3).map((x) => x.f.id), found: true };
    return { text: `That is not on this site. Ask me at ${contact.email}.`, ids: ["contact"], found: false };
  };
}
