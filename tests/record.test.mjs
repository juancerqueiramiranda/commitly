import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const { create } = createRequire(import.meta.url)("../core/record.js");

for (const days of [1, 2, 13, 120, 366]) {
  const plan = create(days);

  test(`recorde de ${days}: a contagem só sobe e fecha com o dia de hoje`, () => {
    let before = 0;
    for (let t = 0; t <= plan.length; t += 1 / 60) {
      const now = plan.count(t);
      assert.ok(now >= before, `voltou em ${t.toFixed(2)} s`);
      assert.ok(t >= plan.turn || now < days, "chegou ao recorde antes da hora");
      before = now;
    }
    assert.equal(before, days);
    assert.equal(plan.count(plan.last.from), days - 1);
    assert.ok(plan.length < 8);
  });

  test(`recorde de ${days}: a chama sai do quadro, volta e não dá saltos; a coroa entra depois dela`, () => {
    for (const t of [0, plan.length]) {
      assert.ok(plan.away(t) < 0.001 && plan.crown(t).at < 0.001 && Math.abs(plan.crown(t).lift) < 0.1);
      assert.ok(Math.abs(plan.pose(t).tall - 1) < 0.02);
    }
    assert.ok(plan.away(plan.turn) === 1 && plan.crown(plan.turn).at === 0);
    assert.ok(plan.away(plan.land) === 0 && plan.crown(plan.land).at === 1);
    for (let t = 1 / 60; t <= plan.length; t += 1 / 60) {
      assert.ok(Math.abs(plan.away(t) - plan.away(t - 1 / 60)) < 0.06, `salto em ${t.toFixed(2)} s`);
      assert.ok(Math.abs(plan.pose(t).tall - plan.pose(t - 1 / 60).tall) < 0.14, `pulo em ${t.toFixed(2)} s`);
      const now = plan.crown(t), before = plan.crown(t - 1 / 60);
      assert.ok(Math.abs(now.at - before.at) < 0.06 && Math.abs(now.lift - before.lift) < 8, `coroa em ${t.toFixed(2)} s`);
    }
  });
}
