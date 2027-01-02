import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.Stats = require("../core/stats.js");
const { order, champion, lastMonth } = require("../pc/ui/ranking-order.js");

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

const dated = (id, counts) => ({
  id, login: id, name: id, avatarUrl: "",
  contributionsCollection: { contributionCalendar: { weeks: [{ contributionDays: Object.entries(counts).map(([date, contributionCount]) => ({ date, contributionCount })) }] } },
});
const ana = dated("ana", { "2026-12-30": 20, "2026-12-31": 1, "2027-01-01": 2, "2027-02-01": 3 });
const bia = dated("bia", { "2026-12-30": 5, "2026-12-31": 5, "2027-01-01": 9, "2027-02-01": 1 });
const scores = (period) => order({ me: "", people: [ana, bia] }, "commits", period).map((p) => [p.login, p.total, p.best]);

test("commits do mês contam só os dias do mês", () => assert.deepEqual(scores("2027-02"), [["ana", 3, 3], ["bia", 1, 1]]));
test("commits do ano deixam o ano anterior de fora", () => assert.deepEqual(scores("2027"), [["bia", 10, 9], ["ana", 5, 3]]));
test("o mês anterior diz quem venceu", () => assert.deepEqual(scores("2026-12")[0], ["ana", 21, 20]));
test("mês sem ninguém fica zerado, sem quebrar", () => assert.deepEqual(scores("2027-03"), [["ana", 0, 0], ["bia", 0, 0]]));
test("janeiro vem depois de dezembro do ano anterior", () => {
  assert.equal(lastMonth("2027-01-02"), "2026-12");
  assert.equal(lastMonth("2027-11-30"), "2027-10");
});
test("campeão do ano é quem somou mais", () => {
  const year = (id, totalContributions) => ({ id, login: id, name: id, avatarUrl: "", contributionsCollection: { contributionCalendar: { totalContributions } } });
  assert.equal(champion({ me: "b", people: [year("a", 10), year("b", 30)] }).me, true);
  assert.equal(champion({ me: "", people: [] }), undefined);
});
