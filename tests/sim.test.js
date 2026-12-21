import assert from "node:assert/strict";
import { test } from "node:test";
import { Budget, chart, closest, doseHours, fitLine, parse, parseAmount, race, walk } from "../assets/sim.js";

test("amounts follow the real API", () => {
  for (const [text, cents] of [["5000", 500000], ["0.01", 1], ["1.10", 110], ["1.100", 110], ["999999999999.99", 99999999999999]]) assert.equal(parseAmount(text), cents, text);
  for (const text of ["0", "-5", "0.001", "1.005", "abc", "", "1e3", "NaN", "1000000000000", "5000,00"]) assert.equal(parseAmount(text), null, text);
});

test("the seven attacks are refused or harmless", () => {
  const api = new Budget();
  assert.equal(api.spend({ amount: "5", category: "wants" })[0], 400); // no income yet
  api.setIncome("250000");
  assert.equal(api.limit("wants"), 6000000);
  assert.equal(api.limit("essentials"), 10000000);
  assert.equal(api.spend({ amount: "5000", category: "wants", token: false })[0], 401);
  for (const amount of ["-5000", "0.001", "250000"]) assert.equal(api.spend({ amount, category: "wants" })[0], 400);
  for (const category of ["yachts", "constructor", "__proto__", ""]) assert.equal(api.spend({ amount: "5", category })[0], 400);
  for (let i = 0; i < 16; i++) api.setIncome("250000");
  assert.equal(api.savings, 5000000);
  assert.deepEqual(api.spent, { essentials: 0, wants: 0 });
});

test("a limit can be reached exactly, passed only with confirm", () => {
  const api = new Budget();
  api.setIncome("250000");
  assert.equal(api.spend({ amount: "60000", category: "wants" })[0], 200);
  assert.equal(api.spend({ amount: "0.01", category: "wants" })[0], 400);
  assert.equal(api.spend({ amount: "0.01", category: "wants", confirm: true })[0], 200);
});

test("a corrected income moves savings to the new amount", () => {
  const api = new Budget();
  api.setIncome("250000");
  api.setIncome("100000");
  assert.equal(api.savings, 2000000);
});

test("doses are read or refused, never guessed", () => {
  const cases = { "three times daily": 8, "Twice a day": 12, "every 6 hours": 6, "q8h": 8, "every six hours": 6, "b.d.": 12, tds: 8, daily: 24, "5 times a day": 4.8, "every 36 hours": 36,
    once: null, "0 times a day": null, "every 0 hours": null, "every 200 hours": null, "as needed": null, "once a week": null, "every other day": null, "whenever I remember": null, "": null, constructor: null };
  for (const [text, hours] of Object.entries(cases)) assert.equal(doseHours(text), hours, text);
});

test("least squares finds an exact line", () => {
  const rows = [[0, 0], [1, 0], [0, 1], [2, 3], [5, 1]].map((x) => ({ x, y: 4 + 2 * x[0] - 3 * x[1] }));
  assert.ok(Math.abs(fitLine(rows)([10, 10]) - -6) < 1e-9);
});

test("the network really learns, and the old mistake really hurts", () => {
  let beatsGuessing = 0, lineWins = 0, rawLosesToGuess = 0;
  for (let seed = 0; seed < 40; seed++) {
    const good = race(seed, true), raw = race(seed, false);
    for (let i = 0; i < 64 * 7; i++) { good.network.step(); raw.network.step(); }
    beatsGuessing += good.error() < good.guess;
    lineWins += good.line < good.error();
    rawLosesToGuess += raw.error() > raw.guess;
  }
  console.log({ beatsGuessing, lineWins, rawLosesToGuess });
  assert.equal(beatsGuessing, 40);
  assert.ok(lineWins >= 24);
  assert.equal(rawLosesToGuess, 40);
});

test("the chart always fits its box", () => {
  for (const errors of [[], [0], [5, 4, 3], [1, 900], Array(99).fill(2)]) {
    const rows = chart(errors, 4, 30, 8);
    assert.equal(rows.length, 8);
    assert.ok(rows.every((r) => r.length === 30));
  }
});

test("command lines split into words and pipes", () => {
  assert.deepEqual(parse('stack | grep "machine learning"'), [["stack"], ["grep", "machine learning"]]);
  assert.deepEqual(parse("  "), [[]]);
});

test("typos find the nearest command", () => {
  assert.equal(closest("atack", ["stack", "attack", "debug"]), "attack");
  assert.equal(closest("xyzzy", ["attack", "debug"]), null);
});

test("paths move around and never escape", () => {
  const files = { a: { "b.txt": () => 1 }, "c.txt": () => 2 };
  assert.deepEqual(walk(files, [], "A").path, ["a"]);
  assert.deepEqual(walk(files, ["a"], "..\\c.txt").path, ["c.txt"]);
  assert.deepEqual(walk(files, ["a"], "../../..").path, []);
  assert.deepEqual(walk(files, ["a"], "\\a\\b.txt").path, ["a", "b.txt"]);
  for (const path of ["nope", "c.txt/x", "constructor", "a/__proto__"]) assert.equal(walk(files, [], path), null, path);
});
