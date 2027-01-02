import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const { snap } = createRequire(import.meta.url)("../core/pixels.js");

test("sem escala as medidas não mudam", () => assert.deepEqual(snap(9, 2, 1), { cell: 9, gap: 2, step: 11 }));
test("em qualquer escala o quadradinho e o espaço são pixels inteiros, e o ano cabe no painel", () => {
  for (const screen of [1, 1.1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 3]) for (const zoom of [1, 508 / 634]) {
    const scale = screen * zoom, { cell, gap, step } = snap(9, 2, scale);
    for (const n of [cell, gap, step]) assert.ok(Math.abs(n * scale - Math.round(n * scale)) < 1e-9);
    const width = 53 * step - gap;
    assert.ok(width > 550 && width < 610, `${scale}: ${width}`);
  }
});
