// Quadro de contribuições. A tela de entrada fica em setup.js, carregado antes.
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

function showBoard() {
  $("setup").hidden = true;
  $("board").hidden = false;
  Size.apply();
}

function accept(json) {
  data = Stats.parse(json);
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
  showStatus(problem ? `${problem} Dados de ${when}.` : `Atualizado: ${when}`, problem);
}

// O aviso de problema é mais longo e ocupa o lugar da legenda.
function showStatus(text, problem) {
  $("status").textContent = text;
  $("status").title = text;
  document.querySelector(".legend").hidden = !!problem;
}

const MESSAGES = {
  offline: "Sem conexão com o GitHub.",
  unauthorized: "O GitHub recusou o acesso. Ele pode ter expirado; conecte de novo.",
  other: "O GitHub não respondeu direito.",
  storage: "Sem acesso à chave guardada.",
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
      showStatus(msg + " Nova tentativa em 1 minuto.", msg);
      showBoard();
      setTimeout(refresh, 60_000);
    }
  }
}

$("avatar").addEventListener("load", () => { $("avatar").hidden = false; });
$("avatar").addEventListener("error", () => { $("avatar").hidden = true; });
$("settings").addEventListener("click", () => Setup.show());
for (const b of document.querySelectorAll(".hide-tab")) b.addEventListener("click", () => invoke("hide_tab"));
$("profile").addEventListener("click", () => data && invoke("open_profile", { login: data.login }));

listen("open", (e) => document.body.classList.toggle("open", e.payload));
listen("away", (e) => document.body.classList.toggle("away", e.payload));
listen("refresh", refresh);
listen("settings", () => { Setup.show(); Setup.peek(); });

try {
  const saved = JSON.parse(localStorage.getItem(CACHE));
  if (saved) { data = saved.data; render(); setStatus(saved.at); showBoard(); }
} catch { localStorage.removeItem(CACHE); data = null; }
refresh();
setInterval(refresh, REFRESH_MS);
