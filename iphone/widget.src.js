// Commitly: contribuições do GitHub em um widget médio do Scriptable.
// Rode uma vez dentro do app para colar a chave. Ela fica no Keychain do iPhone.

/*__STATS__*/

const KEY = "commitly.github";
const CELL = 10;
const GAP = 2.5;
const GREENS = ["#1f2522", "#0e4d2b", "#0b7a3b", "#22b14c", "#3be467"];
const TEXT = new Color("#f1f5f2");
const DIM = new Color("#9aa69e");
const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), "commitly.json");

async function askToken(message) {
  const a = new Alert();
  a.title = "Conecte seu GitHub";
  a.message = message;
  a.addSecureTextField("github_pat_…");
  a.addAction("Conectar");
  a.addAction("Criar chave no GitHub");
  a.addCancelAction("Cancelar");
  const choice = await a.presentAlert();
  if (choice === 1) Safari.open("https://github.com/settings/personal-access-tokens/new");
  if (choice !== 0) return false;
  Keychain.set(KEY, a.textFieldValue(0).trim());
  return true;
}

function readCache() {
  try { return JSON.parse(fm.readString(cachePath)); } catch (e) { return null; }
}

// Devolve { data, problem }; sem internet usa os últimos dados salvos.
async function load() {
  if (!Keychain.contains(KEY)) return { data: null, problem: "no_token" };
  try {
    const r = new Request("https://api.github.com/graphql");
    r.method = "POST";
    r.timeoutInterval = 15;
    r.headers = { Authorization: "Bearer " + Keychain.get(KEY), "Content-Type": "application/json", "User-Agent": "commitly-widget" };
    r.body = JSON.stringify({ query: Stats.QUERY });
    const json = await r.loadJSON();
    if (r.response.statusCode === 401) return { data: readCache(), problem: "unauthorized" };
    const data = Stats.parse(json);
    fm.writeString(cachePath, JSON.stringify(data));
    return { data, problem: null };
  } catch (e) {
    return { data: readCache(), problem: "offline" };
  }
}

function gridImage(weeks) {
  const step = CELL + GAP;
  const ctx = new DrawContext();
  ctx.size = new Size(weeks.length * step - GAP, 7 * step - GAP);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  weeks.forEach((week, x) => week.forEach((d) => {
    const p = new Path();
    p.addRoundedRect(new Rect(x * step, d.weekday * step, CELL, CELL), 2.5, 2.5);
    ctx.addPath(p);
    ctx.setFillColor(new Color(GREENS[d.level]));
    ctx.fillPath();
  }));
  return ctx.getImage();
}

function label(stack, text, font, color) {
  const t = stack.addText(text);
  t.font = font;
  t.textColor = color;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.7;
  return t;
}

function buildWidget({ data, problem }, family) {
  const w = new ListWidget();
  const bg = new LinearGradient();
  bg.colors = [new Color("#0b0d0c"), new Color("#0b0d0c"), new Color("#0a5c2c")];
  bg.locations = [0, 0.62, 1];
  w.backgroundGradient = bg;
  w.setPadding(12, 14, 12, 14);
  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);

  if (!data) {
    label(w, "Commitly", Font.semiboldSystemFont(15), TEXT);
    w.addSpacer(6);
    const t = label(w, problem === "offline" ? "Sem conexão com o GitHub." : "Toque para conectar seu GitHub.", Font.systemFont(13), DIM);
    t.lineLimit = 3;
    if (problem !== "offline") w.url = URLScheme.forRunningScript();
    return w;
  }

  const small = family === "small";
  const nf = (n) => n.toLocaleString("pt-BR");
  const days = (n) => `${n} ${n === 1 ? "dia" : "dias"}`;
  w.url = problem === "unauthorized" ? URLScheme.forRunningScript() : "https://github.com/" + data.login;

  const top = w.addStack();
  top.centerAlignContent();
  label(top, data.name, Font.semiboldSystemFont(13), TEXT);
  if (!small) {
    top.addSpacer();
    label(top, `${nf(data.total)} no último ano`, Font.systemFont(11), DIM);
  }
  w.addSpacer(7);
  const img = w.addImage(gridImage(data.weeks.slice(small ? -10 : -23)));
  img.centerAlignImage();
  w.addSpacer(7);

  const bottom = w.addStack();
  const warn = { offline: "Sem conexão", unauthorized: "Chave recusada: toque" }[problem];
  label(bottom, small ? days(data.current) : `Sequência: ${days(data.current)}`, Font.mediumSystemFont(11), TEXT);
  if (!small) {
    bottom.addSpacer();
    label(bottom, warn || `Recorde: ${days(data.longest)}`, Font.systemFont(11), TEXT);
  }
  return w;
}

let result = await load();
if (!config.runsInWidget && (result.problem === "no_token" || result.problem === "unauthorized")) {
  const why = result.problem === "no_token"
    ? "Cole uma chave sem nenhuma permissão extra."
    : "O GitHub recusou a chave. Ela pode ter expirado; crie outra.";
  if (await askToken(why)) result = await load();
}
const widget = buildWidget(result, config.widgetFamily);
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentMedium();
Script.complete();
