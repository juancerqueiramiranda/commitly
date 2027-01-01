// Abas de ano do quadro. O ano atual sai dos dados já carregados; os outros são buscados no GitHub.
const Years = (() => {
  const VISIBLE = 4;
  const cache = new Map();
  // Ano antigo escolhido pela pessoa. Sem escolha, vale o atual.
  let chosen = null;
  // Último ano à vista quando há mais anos do que abas.
  let end = null;
  let wanted = 0;
  // O aviso de baixo está falando da busca de um ano.
  let notice = false;

  const days = () => data.weeks.flat();
  const today = () => days().at(-1).date;
  const current = () => Number(today().slice(0, 4));
  const list = () => Calendar.years(data.years ?? [], today());
  const key = (year) => `${data.login}:${year}`;

  /** O quadro à vista. Em ano antigo leva junto o recorde daquele ano. */
  function shown() {
    const past = chosen && cache.get(key(chosen));
    if (past) return past;
    chosen = null;
    return Calendar.build(days(), current(), today());
  }

  function arrow(text, label, next, disabled) {
    const b = document.createElement("button");
    b.className = "turn";
    b.textContent = text;
    b.setAttribute("aria-label", label);
    b.disabled = disabled;
    b.addEventListener("click", () => { end = next; draw(); });
    return b;
  }

  function draw() {
    const all = list();
    const year = chosen ?? current();
    const stop = Math.min(all.length, end ?? all.length);
    const start = Math.max(0, stop - VISIBLE);
    const tabs = all.slice(start, stop).map((y) => {
      const b = document.createElement("button");
      b.textContent = y;
      b.setAttribute("aria-pressed", y === year);
      b.addEventListener("click", () => choose(y));
      return b;
    });
    const many = all.length > VISIBLE;
    $("years").replaceChildren(
      ...(many ? [arrow("‹", "Anos anteriores", stop - 1, start === 0)] : []),
      ...tabs,
      ...(many ? [arrow("›", "Anos seguintes", stop + 1, stop === all.length)] : []),
    );
    const on = tabs.find((b) => b.getAttribute("aria-pressed") === "true");
    $("years").classList.toggle("none", !on);
    if (on) Size.slide(on);
  }

  function say(text) {
    notice = true;
    $("status").textContent = text;
  }

  function restoreStatus() {
    if (!notice) return;
    notice = false;
    setStatus(JSON.parse(localStorage.getItem(CACHE)).at);
  }

  async function choose(year) {
    const mine = ++wanted;
    if (year === current() || cache.has(key(year))) {
      chosen = year === current() ? null : year;
      restoreStatus();
      return renderBoard();
    }
    const login = data.login;
    say(`Buscando ${year}…`);
    try {
      const past = Stats.parse(await invoke("fetch_year", { year }));
      const board = Calendar.build(past.weeks.flat(), year, today());
      const { longest } = Stats.streaks(board.weeks.flat());
      cache.set(`${past.login}:${year}`, { ...board, longest });
      // Nesse meio tempo a pessoa pode ter escolhido outro ano, fechado o painel ou trocado de conta.
      if (mine !== wanted || past.login !== login || data.login !== login) return;
      chosen = year;
      restoreStatus();
      renderBoard();
    } catch (e) {
      if (mine === wanted) say(`${MESSAGES[e] || MESSAGES.other} Não deu para abrir ${year}.`);
    }
  }

  /** Quem abre a aba de novo espera ver o ano atual. */
  function reset() {
    if (!data || (!chosen && end === null && !notice)) return;
    wanted++;
    restoreStatus();
    chosen = null;
    end = null;
    renderBoard();
  }

  return { shown, draw, reset };
})();
