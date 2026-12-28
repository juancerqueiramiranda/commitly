const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;
const $ = (id) => document.getElementById(id);
const CACHE = "commitly-dados";
const REFRESH_MS = 15 * 60 * 1000;
const nf = new Intl.NumberFormat("pt-BR");
const plural = (n, one, many) => `${nf.format(n)} ${n === 1 ? one : many}`;

let data = null;

function cell(day) {
  const i = document.createElement("i");
  i.className = "l" + day.level;
  return i;
}

function render() {
  const days = data.weeks.flat();
  $("mini").replaceChildren(...days.slice(-7).map(cell));
  $("tab-text").textContent = plural(data.current, "dia", "dias");
  $("name").textContent = data.name;
  if ($("avatar").src !== data.avatar) $("avatar").src = data.avatar;
  $("total").innerHTML = "<b></b> no último ano";
  $("total").firstChild.textContent = plural(data.total, "contribuição", "contribuições");
  $("streak").textContent = `Sequência: ${plural(data.current, "dia", "dias")} · Recorde do ano: ${plural(data.longest, "dia", "dias")}`;
  $("months").replaceChildren(...Stats.months(data.weeks).map((m) => {
    const s = document.createElement("span");
    s.style.left = m.week * 11 + "px";
    s.textContent = m.label;
    return s;
  }));
  $("grid").replaceChildren(...days.map((d, n) => {
    const i = cell(d);
    if (n === 0) i.style.gridRowStart = d.weekday + 1;
    const when = new Date(d.date + "T12:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
    i.title = `${plural(d.count, "contribuição", "contribuições")} em ${when}`;
    return i;
  }));
}

function showSetup(error = "") {
  $("board").hidden = true;
  $("setup").hidden = false;
  $("setup-error").textContent = error;
  $("cancel").hidden = !data;
  invoke("set_pinned", { pinned: true });
}

function showBoard() {
  $("setup").hidden = true;
  $("board").hidden = false;
  $("token").value = "";
  invoke("set_pinned", { pinned: false });
}

function accept(json) {
  data = Stats.parse(json);
  const at = Date.now();
  localStorage.setItem(CACHE, JSON.stringify({ at, data }));
  render();
  setStatus(at);
}

function setStatus(at, problem) {
  const time = new Date(at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  $("status").textContent = problem ? `${problem} Dados de ${time}.` : `Atualizado em ${time}`;
}

const MESSAGES = {
  offline: "Sem conexão com o GitHub.",
  unauthorized: "O GitHub recusou essa chave. Ela pode ter expirado; crie outra.",
  other: "O GitHub não respondeu como esperado.",
  storage: "O Windows não deixou acessar a chave guardada.",
};

async function refresh() {
  try {
    accept(await invoke("fetch_contributions"));
    if ($("setup").hidden) showBoard();
  } catch (e) {
    if (e === "no_token") return showSetup();
    if (e === "unauthorized") return showSetup(MESSAGES.unauthorized);
    const msg = MESSAGES[e] || MESSAGES.other;
    if (data) setStatus(JSON.parse(localStorage.getItem(CACHE)).at, msg);
    else {
      $("tab-text").textContent = "Sem dados";
      $("name").textContent = "Sem dados ainda";
      $("status").textContent = msg + " Nova tentativa em 1 minuto.";
      showBoard();
      setTimeout(refresh, 60_000);
    }
  }
}

$("setup").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  $("connect").disabled = true;
  $("connect").textContent = "Conectando…";
  $("setup-error").textContent = "";
  try {
    accept(await invoke("connect", { token: $("token").value.trim() }));
    showBoard();
  } catch (e) {
    $("setup-error").textContent = MESSAGES[e] || MESSAGES.other;
  }
  $("connect").disabled = false;
  $("connect").textContent = "Conectar";
});
$("avatar").addEventListener("load", () => { $("avatar").hidden = false; });
$("avatar").addEventListener("error", () => { $("avatar").hidden = true; });
$("create-token").addEventListener("click", () => invoke("open_token_page"));
$("cancel").addEventListener("click", showBoard);
$("settings").addEventListener("click", () => showSetup());
$("profile").addEventListener("click", () => data && invoke("open_profile", { login: data.login }));

listen("open", (e) => document.body.classList.toggle("open", e.payload));
listen("away", (e) => document.body.classList.toggle("away", e.payload));
listen("refresh", refresh);
listen("settings", () => showSetup());

try {
  const saved = JSON.parse(localStorage.getItem(CACHE));
  if (saved) { data = saved.data; render(); setStatus(saved.at); showBoard(); }
} catch { localStorage.removeItem(CACHE); data = null; }
refresh();
setInterval(refresh, REFRESH_MS);
