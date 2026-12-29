import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const Endings = createRequire(import.meta.url)("../core/endings.js");

for (const [name, scene] of Object.entries(Endings)) {
  test(`${name}: começa acesa, está cinza quando o número muda e termina parada`, () => {
    const start = scene.pose(0), turn = scene.pose(scene.turn), end = scene.pose(scene.length);
    assert.equal(start.fire, 1);
    assert.equal(turn.fire, 0);
    // No fim ela precisa casar com a chama cinza que fica depois, sem dar um salto.
    for (const [key, value] of Object.entries({ tall: 1, wide: 1, lean: 0, fire: 0, sway: 0 })) {
      assert.ok(Math.abs(end[key] - value) < 0.02, `${key} terminou em ${end[key]}`);
    }
    assert.ok(Math.abs(scene.zoom(0) - 1) < 0.01 && Math.abs(scene.zoom(scene.length) - 1) < 0.01);
  });

  test(`${name}: nenhum instante sai do normal nem dá um salto`, () => {
    let before = scene.pose(0);
    for (let t = 0; t <= scene.length; t += 1 / 60) {
      const now = scene.pose(t);
      for (const value of Object.values(now)) assert.ok(Number.isFinite(value));
      assert.ok(now.tall > 0.3 && now.tall < 1.4);
      assert.ok(Math.abs(now.tall - before.tall) < 0.12 && Math.abs(now.lean - before.lean) < 2.6, `salto em ${t.toFixed(2)} s`);
      before = now;
    }
  });
}
