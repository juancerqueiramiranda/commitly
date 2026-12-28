import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { payload } from "./payload.mjs";
const src = readFileSync(new URL("../iphone/Commitly.js", import.meta.url), "utf8");
const AsyncFunction = (async () => {}).constructor;

// API do Scriptable simulada: guarda os textos e o tamanho da imagem.
async function run({ token = "t", status = 200, net = true, cache = null, inWidget = true, family = "medium", counts = Array(371).fill(1) }) {
  const out = { texts: [], cells: 0, store: { file: cache, token }, alert: null };
  const stack = () => ({ addText: (s) => (out.texts.push(s), {}), addSpacer() {}, centerAlignContent() {}, addStack: stack,
    addImage: (i) => (out.image = i, { centerAlignImage() {} }), setPadding() {}, presentMedium: async () => { out.presented = true; } });
  const font = new Proxy({}, { get: () => () => ({}) });
  const env = {
    Color: class {}, LinearGradient: class {}, Path: class { addRoundedRect() {} }, Rect: class {}, Font: font,
    Size: class { constructor(w, h) { Object.assign(this, { w, h }); } },
    DrawContext: class { addPath() {} setFillColor() {} fillPath() { out.cells++; } getImage() { return this.size; } },
    ListWidget: class { constructor() { Object.assign(this, stack()); out.widget = this; } },
    FileManager: { local: () => ({ joinPath: (a, b) => a + b, documentsDirectory: () => "/", readString: () => out.store.file, writeString: (_, s) => { out.store.file = s; } }) },
    Keychain: { contains: () => out.store.token !== null, get: () => out.store.token, set: (_, v) => { out.store.token = v; } },
    Request: class { async loadJSON() { if (!net) throw new Error("rede"); this.response = { statusCode: status }; return status === 200 ? payload(counts) : { message: "Bad credentials" }; } },
    Alert: class { addSecureTextField() {} addAction() {} addCancelAction() {} async presentAlert() { out.alert = this.message; return 0; } textFieldValue() { return " nova "; } },
    Safari: { open() {} }, URLScheme: { forRunningScript: () => "scriptable:///run" },
    Script: { setWidget: () => { out.set = true; }, complete() {} }, config: { runsInWidget: inWidget, widgetFamily: family },
  };
  await new AsyncFunction(...Object.keys(env), src)(...Object.values(env));
  return out;
}

test("widget médio cabe na largura e mostra os números", async () => {
  const r = await run({});
  assert.ok(r.set); assert.ok(r.image.w <= 293, "largura " + r.image.w); assert.equal(r.cells, 23 * 7);
  assert.ok(r.texts.includes("371 no último ano")); assert.ok(r.texts.includes("Sequência: 371 dias"));
  assert.equal(r.widget.url, "https://github.com/ana");
});
test("sem internet usa os dados salvos", async () => {
  const { store } = await run({});
  const r = await run({ net: false, cache: store.file });
  assert.ok(r.texts.includes("Sem conexão")); assert.equal(r.cells, 23 * 7);
});
test("sem internet e sem dados avisa", async () => assert.ok((await run({ net: false })).texts.includes("Sem conexão com o GitHub.")));
test("sem chave o widget pede para tocar", async () => {
  const r = await run({ token: null }); assert.equal(r.widget.url, "scriptable:///run"); assert.equal(r.alert, null);
});
test("no app, sem chave, pergunta e guarda", async () => {
  const r = await run({ token: null, inWidget: false }); assert.ok(r.alert); assert.equal(r.store.token, "nova"); assert.ok(r.presented);
});
test("chave recusada avisa no widget", async () => {
  const { store } = await run({});
  const r = await run({ status: 401, cache: store.file }); assert.ok(r.texts.includes("Chave recusada: toque")); assert.equal(r.widget.url, "scriptable:///run");
});
test("a consulta do PC e a do iPhone são iguais", () => {
  const { QUERY } = createRequire(import.meta.url)("../core/stats.js");
  assert.ok(readFileSync(new URL("../pc/src-tauri/src/github.rs", import.meta.url), "utf8").includes(QUERY));
});
