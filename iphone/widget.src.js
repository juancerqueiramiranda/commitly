// Commitly: contribuições do GitHub em um widget médio do Scriptable.
// Rode uma vez dentro do app para entrar com o GitHub. O acesso fica no Keychain do iPhone.
// Para ver um ano antigo, segure o widget, toque em Editar Widget e escreva o ano em "Parameter".

/*__CORE__*/

const ACCESS = "commitly.github";
const PENDING = "commitly.login";
// Client ID do Commitly no GitHub, o mesmo do Windows. É público, não é segredo.
const CLIENT_ID = "Ov23lirm5jcga1gehtlG";
const CODE_URL = "https://github.com/login/device/code";
const TOKEN_URL = "https://github.com/login/oauth/access_token";
const CELL = 10;
const GAP = 2.5;
// Folga em volta da grade, para a borda do dia de hoje não sair cortada.
const EDGE = 2;
// Um ano antigo aparece inteiro, então os quadradinhos encolhem para caber na largura.
const WIDE = 293;
const MONTHS_HEIGHT = 15;
const GREENS = ["#1f2522", "#0e4d2b", "#0b7a3b", "#22b14c", "#3be467"];
const TEXT = new Color("#f1f5f2");
const DIM = new Color("#9aa69e");
const FUTURE = new Color("#1f2522", 0.45);
const TODAY = new Color("#ffffff", 0.7);
// Os mesmos desenhos do app no Windows, parados, porque widget não tem animação.
const FLAME = "__ICON_chama-acesa__";
const FLAME_OUT = "__ICON_chama-apagada__";
const CROWN = "__ICON_coroa__";
const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), "commitly.json");
const yearPath = (year) => fm.joinPath(fm.documentsDirectory(), `commitly-${year}.json`);

const sleep = (ms) => new Promise((done) => Timer.schedule(ms, false, done));

function readCache(path = cachePath) {
  try { return JSON.parse(fm.readString(path)); } catch (e) { return null; }
}

async function post(url, body, headers) {
  const r = new Request(url);
  r.method = "POST";
  r.timeoutInterval = 15;
  r.headers = { Accept: "application/json", "Content-Type": "application/json", "User-Agent": "commitly-widget", ...headers };
  r.body = JSON.stringify(body);
  const json = await r.loadJSON();
  return { json, status: r.response.statusCode };
}

const query = (token, text = Stats.QUERY) => post("https://api.github.com/graphql", { query: text }, { Authorization: "Bearer " + token });

const yearQuery = (year) =>
  Stats.QUERY.replace("contributionsCollection {", `contributionsCollection(from: "${year}-01-01T00:00:00Z", to: "${year}-12-31T23:59:59Z") {`);

// Quem conectou em uma versão antiga tem só a chave guardada. Ela não renova e não vê as contribuições privadas.
function readAccess() {
  const saved = Keychain.get(ACCESS);
  try { return JSON.parse(saved); } catch (e) { return { token: saved, oldKey: true }; }
}

function saveAccess(json) {
  const access = { token: json.access_token, refresh: json.refresh_token };
  Keychain.set(ACCESS, JSON.stringify(access));
  return access;
}

// O acesso dura 8 horas e cada renovação só vale uma vez. Quem entrou por código renova sem segredo do app.
async function renew(access) {
  // Se o Keychain não aceitar gravar agora, para aqui, antes de gastar a renovação.
  Keychain.set(ACCESS, JSON.stringify(access));
  const { json } = await post(TOKEN_URL, { client_id: CLIENT_ID, grant_type: "refresh_token", refresh_token: access.refresh });
  if (json.access_token) return saveAccess(json);
  if (!json.error) throw new Error("Resposta inesperada do GitHub");
  // Outro widget pode ter renovado ao mesmo tempo: nesse caso, usa o acesso que ele guardou.
  await sleep(2000);
  const current = readAccess();
  return current.token === access.token ? null : current;
}

// Devolve { data, problem }; sem internet usa os últimos dados salvos.
async function load() {
  if (!Keychain.contains(ACCESS)) return { data: null, problem: "no_token" };
  try {
    let access = readAccess();
    let answer = await query(access.token);
    if (answer.status === 401 && access.refresh) {
      access = await renew(access);
      if (access) answer = await query(access.token);
    }
    if (answer.status === 401) return { data: readCache(), problem: "unauthorized" };
    const data = Stats.parse(answer.json);
    fm.writeString(cachePath, JSON.stringify(data));
    return { data, problem: null, token: access.token };
  } catch (e) {
    return { data: readCache(), problem: "offline" };
  }
}

const lastDate = (data) => data.weeks.flat().pop().date;

// O ano escrito na configuração do widget. Vazio, inválido ou atual: null.
function chosenYear(data) {
  const text = String(args.widgetParameter || "").trim();
  const year = Number(text);
  return /^20\d\d$/.test(text) && year >= 2008 && year < Number(lastDate(data).slice(0, 4)) ? year : null;
}

// O quadro a mostrar. Sem internet, um ano antigo sai dos dados salvos; sem eles, fica o atual.
async function loadBoard({ data, token }, family) {
  const today = lastDate(data);
  const year = family === "small" ? null : chosenYear(data);
  let past = null;
  if (year) {
    try {
      if (!token) throw new Error("Sem acesso ao GitHub");
      past = Stats.parse((await query(token, yearQuery(year))).json);
      fm.writeString(yearPath(year), JSON.stringify(past));
    } catch (e) {
      past = readCache(yearPath(year));
    }
  }
  if (!past || past.login !== data.login) return Calendar.build(data.weeks.flat(), Number(today.slice(0, 4)), today);
  const board = Calendar.build(past.weeks.flat(), year, today);
  return { ...board, longest: Stats.streaks(board.weeks.flat()).longest };
}

function readPending() {
  if (!Keychain.contains(PENDING)) return null;
  const pending = JSON.parse(Keychain.get(PENDING));
  return pending.expires > Date.now() ? pending : null;
}

const savePending = (pending) => Keychain.set(PENDING, JSON.stringify(pending));
async function newCode() {
  const { json } = await post(CODE_URL, { client_id: CLIENT_ID, scope: "read:user" });
  if (!json.user_code) throw new Error("Resposta inesperada do GitHub");
  const pending = { device: json.device_code, code: json.user_code, interval: json.interval || 5, expires: Date.now() + json.expires_in * 1000 };
  savePending(pending);
  return pending;
}

// Pergunta algumas vezes se a pessoa já confirmou. Devolve "done", "waiting" ou "failed".
async function checkLogin(pending, tries) {
  for (let i = 0; i < tries; i++) {
    await sleep(pending.interval * 1000);
    let json;
    try {
      ({ json } = await post(TOKEN_URL, { client_id: CLIENT_ID, device_code: pending.device, grant_type: "urn:ietf:params:oauth:grant-type:device_code" }));
    } catch (e) {
      continue; // A conexão cai quando o iPhone troca de app.
    }
    if (json.access_token) {
      saveAccess(json);
      Keychain.remove(PENDING);
      return "done";
    }
    if (json.error === "slow_down") {
      pending.interval = json.interval || pending.interval + 5;
      savePending(pending);
    } else if (json.error !== "authorization_pending") {
      Keychain.remove(PENDING);
      return "failed";
    }
  }
  return "waiting";
}

async function showCode(code, note) {
  const a = new Alert();
  a.title = code;
  a.message = note;
  a.addAction("Copiar e abrir o GitHub");
  a.addAction("Já confirmei");
  a.addCancelAction("Cancelar");
  return a.presentAlert();
}

// O código fica guardado: se o iPhone fechar o Scriptable no meio, a próxima abertura continua dali.
async function signIn(why = "") {
  let note = why + "Cole este código no GitHub e confirme. Depois volte para o Scriptable.";
  let pending = readPending();
  let state = pending ? await checkLogin(pending, 1) : "waiting";
  while (state !== "done") {
    if (state === "failed") note = "A entrada foi recusada ou o código venceu. Use este novo.";
    if (state === "failed" || !pending || pending.expires <= Date.now()) pending = await newCode();
    const choice = await showCode(pending.code, note);
    if (choice === -1) return false;
    if (choice === 0) {
      Pasteboard.copy(pending.code);
      Safari.open("https://github.com/login/device");
    }
    state = await checkLogin(pending, choice === 0 ? 3 : 1);
    note = "O GitHub ainda não confirmou. Cole este código lá e depois volte para o Scriptable.";
  }
  return true;
}

async function tell(message) {
  const a = new Alert();
  Object.assign(a, { title: "Não deu para entrar", message });
  a.addCancelAction("Fechar");
  await a.presentAlert();
}

// A data no fuso do iPhone, no mesmo formato que o GitHub usa.
function localDate(date) {
  const two = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

function gridImage(weeks, whole) {
  const scale = Device.screenScale();
  // O ano inteiro arredonda para baixo, para não passar da largura.
  const fit = Math.floor(((WIDE - 2 * EDGE + 1) / weeks.length) * scale) / scale;
  const { cell, gap, step } = whole ? Pixels.snap(fit - 1, 1, scale) : Pixels.snap(CELL, GAP, scale);
  const round = cell / 4;
  const above = whole ? MONTHS_HEIGHT : 0;
  const today = localDate(new Date());
  const ctx = new DrawContext();
  ctx.size = new Size(weeks.length * step - gap + 2 * EDGE, above + 7 * step - gap + 2 * EDGE);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  if (whole) {
    ctx.setFont(Font.systemFont(9));
    ctx.setTextColor(DIM);
    for (const m of Stats.months(weeks)) ctx.drawText(m.label, new Point(EDGE + m.week * step, 0));
  }
  weeks.forEach((week, x) => week.forEach((d) => {
    const left = EDGE + x * step;
    const top = above + EDGE + d.weekday * step;
    const p = new Path();
    p.addRoundedRect(new Rect(left, top, cell, cell), round, round);
    ctx.addPath(p);
    ctx.setFillColor(d.future ? FUTURE : new Color(GREENS[d.level]));
    ctx.fillPath();
    // Com dados salvos de outro dia, hoje ainda está entre os dias que não chegaram.
    if (d.date !== today || d.future) return;
    const border = new Path();
    border.addRoundedRect(new Rect(left - 1, top - 1, cell + 2, cell + 2), 3.3, 3.3);
    ctx.addPath(border);
    ctx.setStrokeColor(TODAY);
    ctx.setLineWidth(0.6);
    ctx.strokePath();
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

function badge(stack, icon, height, text, font) {
  const image = Image.fromData(Data.fromBase64String(icon));
  const picture = stack.addImage(image);
  picture.imageSize = new Size(height * image.size.width / image.size.height, height);
  stack.addSpacer(4);
  label(stack, text, font, TEXT);
}

function buildWidget({ data, problem, board }, family) {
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
    const t = label(w, problem === "offline" ? "Sem conexão com o GitHub." : "Toque para entrar com o GitHub.", Font.systemFont(13), DIM);
    t.lineLimit = 3;
    if (problem !== "offline") w.url = URLScheme.forRunningScript();
    return w;
  }

  const small = family === "small";
  const nf = (n) => n.toLocaleString("pt-BR");
  const days = (n) => `${n} ${n === 1 ? "dia" : "dias"}`;
  // O app do GitHub não mostra o gráfico. Com "tab=overview" ele não captura o link, que abre no navegador.
  w.url = problem === "unauthorized" ? URLScheme.forRunningScript() : `https://github.com/${data.login}?tab=overview`;

  const top = w.addStack();
  top.centerAlignContent();
  label(top, data.name, Font.semiboldSystemFont(13), TEXT);
  if (!small) {
    top.addSpacer();
    label(top, `${nf(board.total)} em ${board.year}`, Font.systemFont(11), DIM);
  }
  // Só um ano antigo traz o próprio recorde.
  const past = board.longest !== undefined;
  if (past) w.addSpacer();
  else w.addSpacer(7 - EDGE);
  const img = w.addImage(gridImage(past ? board.weeks : Calendar.recent(board.weeks, small ? 10 : 23), past));
  img.centerAlignImage();
  if (past) w.addSpacer();
  else w.addSpacer(5 - EDGE);

  const bottom = w.addStack();
  bottom.centerAlignContent();
  const warn = { offline: "Sem conexão", unauthorized: "Toque para entrar" }[problem];
  const flame = data.current > 0 ? FLAME : FLAME_OUT;
  badge(bottom, flame, 17, small ? days(data.current) : `Sequência: ${days(data.current)}`, Font.mediumSystemFont(11));
  bottom.addSpacer();
  if (warn && !small) label(bottom, warn, Font.systemFont(11), TEXT);
  else badge(bottom, CROWN, 13, small ? nf(data.longest) : past ? `Recorde de ${board.year}: ${days(board.longest)}` : `Recorde: ${days(data.longest)}`, Font.systemFont(11));
  return w;
}

let result = await load();
const oldKey = !config.runsInWidget && Keychain.contains(ACCESS) && readAccess().oldKey;
if (!config.runsInWidget && (oldKey || result.problem === "no_token" || result.problem === "unauthorized")) {
  try {
    const why = oldKey ? "Sua chave antiga pode deixar de fora os repositórios privados. " : "";
    if (await signIn(why)) result = await load();
  } catch (e) {
    await tell("Sem conexão com o GitHub. Tente de novo em instantes.");
  }
}
if (result.data) result.board = await loadBoard(result, config.widgetFamily);
const widget = buildWidget(result, config.widgetFamily);
if (config.runsInWidget) Script.setWidget(widget);
else await widget.presentMedium();
Script.complete();
