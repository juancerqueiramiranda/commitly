import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { payload } from "./payload.mjs";
const { parse, streaks, months } = createRequire(import.meta.url)("../core/stats.js");

const s = (...c) => streaks(c.map((count) => ({ count })));

test("sequência atual e recorde", () => assert.deepEqual(s(1, 1, 1, 0, 2, 3), { current: 2, longest: 3 }));
test("hoje zerado ainda não quebra a sequência", () => assert.deepEqual(s(0, 1, 1, 0), { current: 2, longest: 2 }));
test("ontem e hoje zerados quebram", () => assert.deepEqual(s(1, 1, 0, 0), { current: 0, longest: 2 }));
test("conta vazia", () => { assert.deepEqual(s(0, 0), { current: 0, longest: 0 }); assert.deepEqual(s(), { current: 0, longest: 0 }); });
test("parse", () => {
  const r = parse(payload([0, 1, 9, 0, 0, 0, 0, 2]));
  assert.equal(r.login, "ana"); assert.equal(r.total, 12); assert.equal(r.current, 1); assert.equal(r.longest, 2);
  assert.equal(r.weeks.length, 2);
  assert.deepEqual(r.weeks[0][2], { date: "2025-12-30", weekday: 2, count: 9, level: 4 });
});
test("sem nome usa o login", () => { const p = payload([1]); p.data.viewer.name = null; assert.equal(parse(p).name, "ana"); });
test("erro do GitHub vira exceção", () => assert.throws(() => parse({ errors: [{ message: "ruim" }] }), /ruim/));
test("meses: um rótulo por mês, sem encavalar", () => {
  const m = months(parse(payload(Array(371).fill(0))).weeks);
  assert.deepEqual(m.slice(0, 2), [{ week: 1, label: "Jan" }, { week: 5, label: "Fev" }]);
  for (let i = 1; i < m.length; i++) assert.ok(m[i].week - m[i - 1].week >= 3);
});
