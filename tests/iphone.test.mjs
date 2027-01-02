import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { payload } from "./payload.mjs";
const src = readFileSync(new URL("../iphone/Commitly.js", import.meta.url), "utf8");
const AsyncFunction = (async () => {}).constructor;

const RENEWED = { access_token: "gho_novo", refresh_token: "ghr_novo" };
const saved = (token, refresh) => JSON.stringify({ token, refresh });

// API do Scriptable simulada. `valid` são os acessos que o GitHub aceita; `login`, as respostas dele à entrada, em ordem.
async function run({ access = "t", pending = null, valid = ["t"], net = true, cache = null, inWidget = true, family = "medium", counts = Array(371).fill(1), login = [], taps = [], onSleep = () => {}, locked = false, start, action = null, buttons = true, past = null, files = {}, screen = 2 }) {
  const keys = new Map(Object.entries({ "commitly.github": access, "commitly.login": pending }).filter(([, v]) => v !== null));
  const out = { texts: [], icons: [], actions: [], cells: 0, rects: [], borders: [], file: cache, files: { ...files }, asked: [], keys, alerts: [], opened: [], posts: [], sleeps: [], copied: null };
  const answers = [...login];
  const choices = [...taps];
  const stack = () => ({ ...(buttons && { setAction: (name, { id }) => out.actions.push([name, id]) }), addText: (s) => (out.texts.push(s), {}), addSpacer() {}, centerAlignContent() {}, addStack: stack,
    addImage: (i) => (i.icon ? out.icons.push(i.icon) : out.image = i, { centerAlignImage() {} }), setPadding() {}, presentMedium: async () => { out.presented = true; } });
  const font = new Proxy({}, { get: () => () => ({}) });
  const env = {
    Color: class {}, LinearGradient: class {}, Path: class { addRoundedRect(rect) { this.rect = rect; } }, Rect: class { constructor(x, y, w, h) { Object.assign(this, { x, y, w, h }); } }, Font: font,
    Size: class { constructor(w, h) { Object.assign(this, { w, h }); } },
    DrawContext: class { addPath(p) { this.path = p; } setFillColor() {} setStrokeColor() {} setLineWidth() {} setFont() {} setTextColor() {} drawText(s) { out.texts.push(s); } strokePath() { out.borders.push(this.path.rect); } fillPath() { out.cells++; out.rects.push(this.path.rect); } getImage() { return this.size; } },
    Device: { screenScale: () => screen }, Point: class {}, args: { widgetAction: action },
    ListWidget: class { constructor() { Object.assign(this, stack()); out.widget = this; } },
    FileManager: { local: () => ({ joinPath: (a, b) => a + b, documentsDirectory: () => "/", readString: (p) => (p.includes("-") ? out.files[p] : out.file), writeString: (p, s) => { if (p.includes("-")) out.files[p] = s; else out.file = s; } }) },
    Keychain: { contains: (k) => keys.has(k), get: (k) => { if (!keys.has(k)) throw new Error("vazio"); return keys.get(k); },
      set: (k, v) => { if (locked) throw new Error("bloqueado"); keys.set(k, v); }, remove: (k) => keys.delete(k) },
    Request: class {
      constructor(url) { this.url = url; }
      async loadJSON() {
        if (!net) throw new Error("rede");
        this.response = { statusCode: 200 };
        if (this.url.endsWith("/graphql")) {
          if (valid.includes(this.headers.Authorization.slice(7))) {
            const { query } = JSON.parse(this.body);
            out.asked.push(query);
            return query.includes("from:") ? past : withYears(payload(counts, start));
          }
          this.response.statusCode = 401;
          return { message: "Bad credentials" };
        }
        out.posts.push(JSON.parse(this.body));
        const answer = answers.shift();
        if (answer instanceof Error) throw answer;
        assert.ok(answer, "pergunta a mais ao GitHub");
        return answer;
      }
    },
    Data: { fromBase64String: (s) => s }, Image: { fromData: (icon) => ({ icon, size: { width: 40, height: 54 } }) },
    Alert: class { addAction() {} addCancelAction() {} async presentAlert() { out.alerts.push(this); assert.ok(choices.length, "alerta a mais: " + this.message); return choices.shift(); } },
    Timer: { schedule: (ms, _, done) => { out.sleeps.push(ms); onSleep(keys); queueMicrotask(done); } },
    Pasteboard: { copy: (s) => { out.copied = s; } },
    Safari: { open: (url) => out.opened.push(url) }, URLScheme: { forRunningScript: () => "scriptable:///run" },
    Script: { setWidget: () => { out.set = true; }, complete() {} }, config: { runsInWidget: inWidget, widgetFamily: family },
  };
  await new AsyncFunction(...Object.keys(env), src)(...Object.values(env));
  out.access = keys.get("commitly.github");
  return out;
}

test("widget médio cabe na largura e mostra os números", async () => {
  const r = await run({});
  assert.ok(r.set); assert.ok(r.image.w <= 293, "largura " + r.image.w); assert.equal(r.cells, 181);
  assert.ok(r.texts.includes("2 no ano")); assert.ok(r.texts.includes("Sequência: 371 dias"));
  assert.equal(r.widget.url, "https://github.com/ana?tab=overview");
});
// Primeiro dia de uma lista de `size` dias que termina `ago` dias atrás, no fuso de quem roda o teste.
function startDate(size, ago = 0) {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() - ago - size + 1)).toISOString().slice(0, 10);
}
test("borda branca só no dia de hoje, na semana certa", async () => {
  const size = 365 + new Date().getDay(), now = new Date(), month = now.getMonth();
  const week = (from) => Math.floor((Math.round((new Date(now.getFullYear(), month, now.getDate()) - from) / 86400000) + from.getDay()) / 7);
  const sinceHalf = week(new Date(now.getFullYear(), month < 6 ? 0 : 6, 1)), sinceYear = week(new Date(now.getFullYear(), 0, 1));
  for (const [family, column, above] of [["medium", sinceHalf, 13], ["small", Math.min(sinceYear, 9), 0]]) {
    const r = await run({ family, counts: Array(size).fill(1), start: startDate(size) });
    assert.equal(r.borders.length, 1);
    assert.equal(r.borders[0].x, 1 + column * 10.5); assert.equal(r.borders[0].y, above + 1 + now.getDay() * 10.5);
  }
});
test("dados salvos de outro dia não marcam o dia errado", async () => {
  const r = await run({ start: startDate(371, 1) }); assert.equal(r.borders.length, 0);
});
const png = (name) => readFileSync(new URL(`../iphone/icons/${name}.png`, import.meta.url)).toString("base64");
test("chama acesa com sequência, cinza sem, e a coroa no recorde", async () => {
  assert.deepEqual((await run({})).icons, [png("chama-acesa"), png("coroa")]);
  const stopped = await run({ counts: [...Array(369).fill(1), 0, 0], family: "small" });
  assert.deepEqual(stopped.icons, [png("chama-apagada"), png("coroa")]); assert.ok(stopped.texts.includes("0 dias"));
});
test("sem internet usa os dados salvos", async () => {
  const { file } = await run({});
  const r = await run({ net: false, cache: file });
  assert.ok(r.texts.includes("Sem conexão")); assert.equal(r.cells, 181);
});
const withYears = (json) => { json.data.viewer.contributionsCollection.contributionYears = [2026, 2024]; return json; };
const CHOSEN = { "/commitly-escolha.json": '{"period":"2026-1"}' };
const YEAR = { files: CHOSEN, past: payload([...Array(360).fill(2), 0, 1, 1, 1, 1], "2026-01-01") };
test("sem escolha mostra a metade atual, com a seta só para trás", async () => {
  const r = await run({}); assert.deepEqual(r.actions, [["Seis meses antes", "2026-2"]]); assert.ok(r.texts.includes("jan–jun 2027"));
});
test("metade escolhida mostra o total e o recorde do ano, com as duas setas", async () => {
  const r = await run(YEAR);
  assert.equal(r.cells, 181);
  for (const text of ["724 no ano", "jan–jun 2026", "Recorde de 2026: 360 dias", "Sequência: 371 dias", "Jan", "Jun"]) assert.ok(r.texts.includes(text), text);
  assert.ok(!r.texts.includes("Jul"));
  assert.deepEqual(r.actions, [["Seis meses antes", "2024-2"], ["Seis meses depois", "2026-2"]]);
  assert.ok(r.asked[1].includes('from: "2026-01-01T00:00:00Z", to: "2026-12-31T23:59:59Z"'));
});
test("o quadro tem a mesma medida em todos os períodos", async () => {
  const now = await run({}), first = await run(YEAR);
  const second = await run({ ...YEAR, files: { "/commitly-escolha.json": '{"period":"2026-2"}' } });
  for (const r of [first, second]) { assert.deepEqual({ ...r.image }, { ...now.image }); assert.equal(r.rects[0].w, now.rects[0].w); }
  assert.ok(now.image.w <= 293, "largura " + now.image.w);
});
test("tocar na seta guarda o período e busca só na primeira vez", async () => {
  const tap = { action: { id: "2026-2" }, past: YEAR.past };
  const { file } = await run({});
  const first = await run({ ...tap, cache: file });
  assert.ok(first.set); assert.ok(first.texts.includes("jul–dez 2026")); assert.equal(first.asked.length, 2);
  const again = await run({ ...tap, action: { id: "2026-1" }, cache: file, files: first.files });
  assert.ok(again.texts.includes("jan–jun 2026")); assert.equal(again.asked.length, 0);
  const back = await run({ action: { id: "2027-1" }, cache: file, files: again.files });
  assert.ok(back.texts.includes("2 no ano")); assert.equal(back.asked.length, 0);
  assert.equal(JSON.parse(back.files["/commitly-escolha.json"]).period, null);
});
test("período escolhido sem internet usa o que foi salvo; sem nada salvo, mostra o atual", async () => {
  const { file, files } = await run(YEAR);
  assert.ok((await run({ net: false, cache: file, files })).texts.includes("724 no ano"));
  assert.ok((await run({ net: false, cache: file, files: CHOSEN })).texts.includes("jan–jun 2027"));
});
test("Scriptable antigo, sem botão, mostra o período atual sem setas", async () => {
  const r = await run({ buttons: false }); assert.ok(r.texts.includes("2 em 2027")); assert.deepEqual(r.actions, []);
});
test("widget pequeno fica nas semanas atuais, sem setas", async () => {
  const r = await run({ ...YEAR, family: "small" }); assert.equal(r.asked.length, 1); assert.deepEqual(r.actions, []);
});
test("quadradinhos caem em pixels inteiros do iPhone", async () => {
  for (const screen of [2, 3]) for (const options of [{}, YEAR, { family: "small" }]) {
    const r = await run({ ...options, screen });
    assert.ok(r.image.w <= 293.01, "largura " + r.image.w);
    for (const q of r.rects) for (const n of [q.x, q.y, q.w]) assert.ok(Math.abs(n * screen - Math.round(n * screen)) < 1e-6, String(n * screen));
  }
});
test("sem internet e sem dados avisa", async () => assert.ok((await run({ net: false })).texts.includes("Sem conexão com o GitHub.")));
const CODE = { device_code: "d1", user_code: "ABCD-1234", interval: 5, expires_in: 900 };
const WAIT = { error: "authorization_pending" };
const inApp = { access: null, inWidget: false, valid: ["gho_novo"] };

test("sem conta o widget pede para tocar e não abre alerta", async () => {
  const r = await run({ access: null }); assert.equal(r.widget.url, "scriptable:///run"); assert.equal(r.alerts.length, 0);
});
test("entra com o código, sem client secret", async () => {
  const r = await run({ ...inApp, login: [CODE, WAIT, RENEWED], taps: [0] });
  assert.equal(r.alerts[0].title, "ABCD-1234"); assert.equal(r.copied, "ABCD-1234");
  assert.deepEqual(r.opened, ["https://github.com/login/device"]);
  assert.equal(r.access, saved("gho_novo", "ghr_novo")); assert.ok(!r.keys.has("commitly.login"));
  assert.ok(r.posts.every((p) => p.client_id && !("client_secret" in p))); assert.ok(r.texts.includes("2 no ano"));
});
test("volta sem confirmar: mostra o mesmo código de novo", async () => {
  const r = await run({ ...inApp, login: [CODE, new Error("rede"), WAIT, WAIT, RENEWED], taps: [0, 1] });
  assert.deepEqual(r.alerts.map((a) => a.title), ["ABCD-1234", "ABCD-1234"]); assert.ok(r.access);
});
test("Scriptable fechado no meio: continua com o código guardado", async () => {
  const pending = JSON.stringify({ device: "d1", code: "ABCD-1234", interval: 5, expires: Date.now() + 6e5 });
  const r = await run({ ...inApp, pending, login: [RENEWED] }); assert.equal(r.alerts.length, 0); assert.ok(r.access);
});
test("GitHub pede mais calma: espera o novo intervalo", async () => {
  const r = await run({ ...inApp, login: [CODE, { error: "slow_down", interval: 12 }, RENEWED], taps: [0] });
  assert.deepEqual(r.sleeps, [5000, 12000]);
});
test("recusado ou vencido: oferece outro código", async () => {
  const r = await run({ ...inApp, login: [CODE, { error: "access_denied" }, { ...CODE, user_code: "WXYZ-9876" }], taps: [0, -1] });
  assert.equal(r.alerts[1].title, "WXYZ-9876"); assert.equal(r.access, undefined); assert.ok(r.presented);
});
test("sem internet na entrada avisa", async () => {
  const r = await run({ ...inApp, net: false, taps: [-1] }); assert.match(r.alerts[0].message, /Sem conexão/);
});
test("acesso vencido: o widget renova sozinho e guarda o novo", async () => {
  const r = await run({ access: saved("velho", "ghr_1"), valid: ["gho_novo"], login: [RENEWED] });
  assert.equal(r.posts[0].refresh_token, "ghr_1"); assert.ok(!("client_secret" in r.posts[0]));
  assert.equal(r.access, saved("gho_novo", "ghr_novo")); assert.ok(r.texts.includes("Recorde: 371 dias"));
});
test("dois widgets renovando juntos: usa o acesso do outro", async () => {
  const r = await run({ access: saved("velho", "ghr_1"), valid: ["gho_outro"], login: [{ error: "bad_refresh_token" }],
    onSleep: (keys) => keys.set("commitly.github", saved("gho_outro", "ghr_outro")) });
  assert.ok(r.texts.includes("Recorde: 371 dias"));
});
test("Keychain bloqueado: não gasta a renovação", async () => {
  const { file } = await run({});
  const r = await run({ access: saved("velho", "ghr_1"), valid: [], cache: file, locked: true });
  assert.equal(r.posts.length, 0); assert.equal(r.access, saved("velho", "ghr_1")); assert.ok(r.texts.includes("Sem conexão"));
});
test("renovação recusada pede para entrar de novo", async () => {
  const { file } = await run({});
  const r = await run({ access: saved("velho", "ghr_1"), valid: [], cache: file, login: [{ error: "bad_refresh_token" }] });
  assert.ok(r.texts.includes("Toque para entrar")); assert.equal(r.widget.url, "scriptable:///run");
});
test("chave antiga recusada também pede para entrar", async () => {
  const { file } = await run({});
  const r = await run({ access: "github_pat_x", cache: file }); assert.ok(r.texts.includes("Toque para entrar"));
});
test("chave antiga que ainda vale: no app, oferece a entrada por código e troca", async () => {
  const r = await run({ access: "github_pat_x", valid: ["github_pat_x", "gho_novo"], inWidget: false, login: [CODE, RENEWED], taps: [0] });
  assert.match(r.alerts[0].message, /repositórios privados/); assert.equal(r.access, saved("gho_novo", "ghr_novo"));
});
test("chave antiga: cancelar mantém a chave, e o widget não pergunta nada", async () => {
  const r = await run({ access: "github_pat_x", valid: ["github_pat_x"], inWidget: false, login: [CODE], taps: [-1] });
  assert.equal(r.access, "github_pat_x"); assert.ok(r.texts.includes("2 no ano"));
  assert.equal((await run({ access: "github_pat_x", valid: ["github_pat_x"] })).alerts.length, 0);
});
test("o Client ID do PC e o do iPhone são iguais", () => {
  const id = /CLIENT_ID = "(\w+)"/.exec(src)[1];
  assert.ok(readFileSync(new URL("../pc/src-tauri/src/login.rs", import.meta.url), "utf8").includes(id));
});
test("a consulta do PC e a do iPhone são iguais", () => {
  const { QUERY } = createRequire(import.meta.url)("../core/stats.js");
  assert.ok(readFileSync(new URL("../pc/src-tauri/src/github.rs", import.meta.url), "utf8").includes(QUERY));
});
