// Quadro de contribuições. A tela de entrada fica em setup.js, carregado antes.
const CACHE = "commitly-dados";
const REFRESH_MS = 15 * 60 * 1000;

let data = null;

/** Data de hoje neste computador, como AAAA-MM-DD. */
function localDate() {
  const now = new Date();
  const two = (n) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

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
  renderBoard();
  Streak.show(data.login, data.current, data.longest);
}

/** O ano à vista. A sequência e a aba fechada seguem sempre os dias mais recentes. */
function renderBoard() {
  const board = Years.shown();
  const today = localDate();
  $("total").textContent = plural(board.total, "contribuição", "contribuições");
  Streak.past(board.longest === undefined ? null : board);
  Years.draw();
  $("months").replaceChildren(...Stats.months(board.weeks).map((m) => {
    const s = document.createElement("span");
    s.style.left = `calc(${m.week} * var(--step))`;
    s.textContent = m.label;
    return s;
  }));
  $("grid").replaceChildren(...board.weeks.flat().map((d, n) => {
    const i = cell(d);
    if (n === 0) i.style.gridRowStart = d.weekday + 1;
    if (d.future) {
      i.classList.add("future");
      return i;
    }
    const when = new Date(d.date + "T12:00:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
    i.dataset.date = d.date;
    if (d.date === today) i.classList.add("today");
    i.title = `${plural(d.count, "contribuição", "contribuições")} em ${when}`;
    return i;
  }));
}

function showBoard() {
  $("setup").hidden = true;
  $("settings").hidden = true;
  $("ranking").hidden = true;
  $("board").hidden = false;
  Size.apply();
  // Escondidas, as abas não tinham medida para posicionar o destaque.
  if (data) Years.draw();
}

function accept(json) {
  // A lista de anos só interessa ao app, por isso não passa pelos cálculos divididos com o iPhone.
  data = { ...Stats.parse(json), years: json.data.viewer.contributionsCollection.contributionYears ?? [] };
  const at = Date.now();
  localStorage.setItem(CACHE, JSON.stringify({ at, data }));
  render();
  setStatus(at);
}

function setStatus(at, problem = "") {
  const date = new Date(at);
  const time = date.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  const today = date.toDateString() === new Date().toDateString();
  const when = today ? time : `${date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}, ${time}`;
  $("status").textContent = problem ? `${problem} Dados de ${when}.` : `Atualizado: ${when}`;
}

const MESSAGES = {
  offline: "Sem conexão com o GitHub.",
  unauthorized: "O GitHub recusou o acesso. Ele pode ter expirado; conecte de novo.",
  other: "O GitHub não respondeu direito.",
  storage: "Sem acesso à chave guardada.",
  ranking_offline: "O ranking não respondeu. Seus dados continuam normais.",
  ranking_login: "Para entrar ou sair da lista, entre com o GitHub pelo navegador, em Trocar conta. Com chave colada não dá.",
  login_expired: "O código venceu. Peça outro.",
  login_denied: "A entrada foi cancelada no GitHub.",
};

async function refresh() {
  try {
    accept(await invoke("fetch_contributions"));
    if ($("setup").hidden) showBoard();
  } catch (e) {
    if (e === "no_token") {
      // Já na tela de entrada: não apaga o que a pessoa está fazendo.
      if ($("setup").hidden) await Setup.show();
      return Setup.welcome();
    }
    if (e === "unauthorized") return Setup.show(MESSAGES.unauthorized);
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

$("avatar").addEventListener("load", () => { $("avatar").hidden = false; });
$("avatar").addEventListener("error", () => { $("avatar").hidden = true; });
for (const b of document.querySelectorAll(".hide-tab")) b.addEventListener("click", () => invoke("hide_tab"));
$("profile").addEventListener("click", () => data && invoke("open_profile", { login: data.login }));

// O quadro é refeito a cada atualização; por isso o clique fica na grade, e não em cada dia.
$("grid").addEventListener("click", (e) => {
  const { date } = e.target.dataset;
  if (date) invoke("open_day", { login: data.login, date });
});

listen("open", (e) => {
  document.body.classList.toggle("open", e.payload);
  Streak.open(e.payload);
  if (e.payload) return;
  Settings.close();
  Ranking.close();
  Years.reset();
});
listen("away", (e) => document.body.classList.toggle("away", e.payload));
listen("refresh", refresh);
listen("settings", () => { Setup.show(); Setup.peek(); });

try {
  const saved = JSON.parse(localStorage.getItem(CACHE));
  if (saved) { data = saved.data; render(); setStatus(saved.at); showBoard(); }
} catch { localStorage.removeItem(CACHE); data = null; }
refresh();
setInterval(refresh, REFRESH_MS);
