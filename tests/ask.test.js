import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { makeAnswer, makeFacts } from "../assets/facts.js";

const data = JSON.parse(readFileSync(new URL("../src/content.json", import.meta.url), "utf8"));
const facts = makeFacts(data), answer = makeAnswer(data, facts);
const ids = new Set(facts.map((f) => f.id));

test("every fact has its own id", () => assert.equal(ids.size, facts.length));

test("the suggested questions are answered from facts that exist", () => {
  const pages = ["index", "portfolio"].map((n) => readFileSync(new URL(`../src/${n}.html`, import.meta.url), "utf8")).join("");
  const asked = [...pages.matchAll(/parts\.ask\("[^"]+", \[(.+?)\]\)/g)].flatMap((m) => JSON.parse(`[${m[1]}]`));
  assert.ok(asked.length >= 7);
  for (const q of [...asked, "Who are you?", "What have you built?", "How many tests?", "What is next?", "How do you handle money?"]) {
    const reply = answer(q);
    assert.ok(reply.found, q);
    for (const id of reply.ids) assert.ok(ids.has(id), `${q}: ${id}`);
  }
});

test("a tool or project asked for by name is found", () => {
  assert.match(answer("do you know docker?").text, /Docker/);
  assert.match(answer("tell me about penvia").text, /budgeting/);
  assert.match(answer("left the group").text, /Telegram/);
  assert.match(answer("node.js?").text, /Node\.js/);
});

test("it never claims a skill the site does not list", () => {
  for (const q of ["do you know Java", "can you use Rust", "React?", "what is your salary", "are you married", "", "???", "constructor"]) assert.equal(answer(q).found, false, q);
});

test("the test count is added up, not typed in", () => {
  const total = data.projects.reduce((n, p) => n + p.tests_passing, 0);
  assert.match(answer("how good is your testing").text, new RegExp(`^${total} `));
});
