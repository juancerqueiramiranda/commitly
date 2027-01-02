import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { build, years, recent, half } = require("../core/calendar.js");
const { months } = require("../core/stats.js");

const day = (date, count) => ({ date, weekday: new Date(date + "T00:00:00Z").getUTCDay(), count, level: Math.min(count, 4) });

test("no primeiro dia do ano o quadro já é o do ano novo", () => {
  const board = build([day("2026-12-31", 5), day("2027-01-01", 2)], 2027, "2027-01-01");
  const cells = board.weeks.flat();
  assert.equal(board.total, 2);
  assert.equal(cells.length, 365);
  assert.deepEqual(cells[0], day("2027-01-01", 2));
  assert.equal(cells.filter((d) => d.future).length, 364);
  assert.equal(board.weeks[0].length, 2);
});
test("ano antigo não tem dia por chegar e ignora os vizinhos", () => {
  const board = build([day("2025-12-31", 9), day("2026-01-01", 1), day("2026-12-31", 3), day("2027-01-01", 9)], 2026, "2027-01-01");
  assert.equal(board.total, 4);
  assert.ok(board.weeks.flat().every((d) => !d.future));
});
test("ano bissexto que começa no sábado ocupa 54 semanas", () => {
  const board = build([], 2028, "2028-01-01");
  assert.equal(board.weeks.flat().length, 366);
  assert.equal(board.weeks.length, 54);
});
test("todos os meses aparecem em qualquer ano", () => {
  for (let year = 2008; year < 2040; year++) assert.equal(months(build([], year, "2040-01-01").weeks).length, 12, String(year));
});
test("lista de anos em ordem, com o atual mesmo sem atividade", () => {
  assert.deepEqual(years([2026, 2024], "2027-01-01"), [2024, 2026, 2027]);
  assert.deepEqual(years([2027, 2026], "2027-01-01"), [2026, 2027]);
});
test("recorte do widget: começo do ano, meio e fim", () => {
  const edges = (today) => { const w = recent(build([], 2027, today).weeks, 23); return [w.length, w[0][0].date, w.at(-1)[0].date]; };
  assert.deepEqual(edges("2027-01-01"), [23, "2027-01-01", "2027-05-30"]);
  assert.deepEqual(edges("2027-12-31"), [23, "2027-07-25", "2027-12-26"]);
});
test("as duas metades somam o ano e cabem no widget", () => {
  for (let year = 2008; year < 2040; year++) {
    const { weeks } = build([], year, "2040-01-01"), [first, second] = [half(weeks, 1), half(weeks, 2)];
    assert.equal(first.flat().length + second.flat().length, weeks.flat().length);
    assert.equal(first.flat().at(-1).date, `${year}-06-30`); assert.equal(second[0][0].date, `${year}-07-01`);
    for (const part of [first, second]) assert.ok(part.length <= 28);
  }
});
