import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.Stats = require("../core/stats.js");
const { order } = require("../pc/ui/ranking-order.js");

const person = (id, counts, name = id) => ({
  id, login: id, name, avatarUrl: "",
  contributionsCollection: { contributionCalendar: { weeks: [{ contributionDays: counts.map((contributionCount) => ({ contributionCount })) }] } },
});
const names = (...people) => order({ me: "eu", people }).map((p) => p.login);

test("maior sequência atual vem primeiro, mesmo com recorde menor", () =>
  assert.deepEqual(names(person("a", [1, 1, 1, 1, 0, 0, 1]), person("b", [0, 0, 0, 0, 1, 1, 1])), ["b", "a"]));
test("empate usa o recorde e depois o nome", () =>
  assert.deepEqual(names(person("z", [0, 0, 0, 1]), person("c", [0, 0, 0, 1]), person("m", [1, 1, 0, 1])), ["m", "c", "z"]));
test("marca a própria pessoa e a posição", () => {
  const [first, second] = order({ me: "eu", people: [person("eu", [0, 1]), person("a", [1, 1])] });
  assert.equal(first.me, false); assert.equal(second.me, true); assert.equal(second.place, 2);
});
test("um ano sem falhar pode ser mais do que o GitHub mostra", () => {
  assert.equal(order({ me: "", people: [person("a", [1, 1, 1])] })[0].more, true);
  assert.equal(order({ me: "", people: [person("a", [0, 0, 1, 1])] })[0].more, false);
  assert.equal(order({ me: "", people: [person("a", [0])] })[0].more, false);
});
test("sem nome usa o login", () => assert.equal(order({ me: "", people: [person("a", [1], null)] })[0].name, "a"));
