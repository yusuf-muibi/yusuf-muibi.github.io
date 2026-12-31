import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { makeApi, makeTables, readCurl, sql } from "../assets/query.js";
import { parse } from "../assets/sim.js";

const data = JSON.parse(readFileSync(new URL("../src/content.json", import.meta.url), "utf8"));
const tables = makeTables(data);

test("select, where, order, limit and count", () => {
  assert.deepEqual(sql(tables, "select name from projects where tests > 60").rows, [["Nurse ETR Agent"]]);
  const sorted = sql(tables, "SELECT tests FROM projects ORDER BY tests DESC;").rows.flat();
  assert.deepEqual(sorted, [...sorted].sort((a, b) => b - a));
  assert.equal(sql(tables, "select * from tools limit 3").rows.length, 3);
  assert.deepEqual(sql(tables, "select count(*) from projects").rows, [[data.projects.length]]);
  assert.deepEqual(sql(tables, "select tool from tools where tool like 'post%'").rows, [["PostgreSQL"]]);
  assert.ok(sql(tables, "select step from steps where fail = null").rows.length > 0);
});

test("bad queries say what is wrong, and nothing can be written", () => {
  assert.match(sql(tables, "select * from users").error, /No table called users/);
  assert.match(sql(tables, "select * from constructor").error, /No table/);
  assert.match(sql(tables, "select salary from jobs").error, /No column called salary/);
  for (const q of ["drop table projects", "select", "select * from projects; drop table projects", "delete from projects"]) assert.ok(sql(tables, q).error, q);
});

test("sorting does not reorder the table itself", () => {
  const before = JSON.stringify(tables.projects);
  sql(tables, "select * from projects order by tests");
  assert.equal(JSON.stringify(tables.projects), before);
});

const send = (api, line) => api(readCurl(parse(line)[0].slice(1)));
test("the api follows the budget rules, through real curl lines", () => {
  const api = makeApi(), auth = '-H "Authorization: Bearer demo"';
  assert.equal(send(api, `curl -X POST /api/v1/income -d '{"income": 100000}'`)[0], 401);
  assert.equal(send(api, `curl ${auth} -X POST /api/v1/income -d '{"income": 100000}'`)[0], 200);
  assert.equal(send(api, `curl ${auth} /api/v1/spending -d '{"category": "wants", "spending": 24000}'`)[0], 200);
  for (const body of ['{"category": "wants", "spending": 1}', '{"category": "yachts", "spending": 1}', '{"category": "wants", "spending": -1}', '{"category": "wants"}', "null", "[]", "{broken"]) assert.equal(send(api, `curl ${auth} -X POST /api/v1/spending -d '${body}'`)[0], 400, body);
  assert.equal(send(api, `curl ${auth} -X POST /api/v1/spending -d '{"category": "wants", "spending": 1, "confirm": true}'`)[0], 200);
  assert.equal(send(api, "curl -X GET /api/v1/income")[0], 405);
  assert.equal(send(api, `curl ${auth} -X DELETE /api/v1/users`)[0], 404);
});
