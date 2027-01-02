// Tela dos rankings de sequência e de commits. "Amigos" são as pessoas que se seguem dos dois lados;
// "Todos", quem aceitou participar.
const Ranking = (() => {
  const FRESH_MS = 10 * 60 * 1000;
  const PODIUM = 3;
  const TITLES = { streak: "Sequência", commits: "Commits" };
  const cache = {};
  const choice = { kind: "streak", period: "month", group: "friends" };
  // Cada busca ganha um número: resposta de uma tela que já não está à vista é ignorada.
  let turn = 0;

  const el = (tag, className, text = "") => {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  };

  function person(p, className) {
    const node = el("button", className);
    node.classList.toggle("me", p.me);
    node.title = `Abrir o perfil de ${p.login}`;
    node.addEventListener("click", () => invoke("open_profile", { login: p.login }));
    const face = el("img", "face");
    face.alt = "";
    face.src = p.avatar;
    return { node, face, name: el("span", "rank-name", p.me ? "Você" : p.name) };
  }

  const days = (p) => `${nf.format(p.current)}${p.more ? "+" : ""} ${p.current === 1 ? "dia" : "dias"}`;
  const SCORE = {
    streak: { main: days, extra: (p) => `recorde: ${nf.format(p.longest)}` },
    commits: { main: (p) => nf.format(p.total), extra: (p) => `melhor dia: ${nf.format(p.best)}` },
  };

  // As cores da coroa são ligadas por nome, e as do quadro somem quando ele está escondido.
  // Por isso a cópia leva nomes próprios.
  function crown() {
    const box = el("template", "");
    box.innerHTML = document.querySelector("#board .crown").outerHTML
      .replace(/id="([\w-]+)"/g, 'id="rank-$1"')
      .replace(/url\((?:&quot;)?#([\w-]+)(?:&quot;)?\)/g, "url(#rank-$1)");
    return box.content.firstElementChild;
  }

  // Na sequência, quem está na frente ganha a chama em volta da foto. Nos commits, a coroa.
  function prize(node) {
    if (choice.kind === "commits") return node.append(crown());
    const ring = el("canvas", "ring");
    node.classList.add("burning");
    node.append(ring);
    FlameRing.start(ring);
  }

  function podium(p) {
    const { node, face, name } = person(p, `place p${p.place}`);
    if (p.place === 1 && (p.current || p.total)) prize(node);
    node.append(face, name, el("span", "step", SCORE[choice.kind].main(p)));
    return node;
  }

  function line(p) {
    const { node, face, name } = person(p, "line");
    const { main, extra } = SCORE[choice.kind];
    node.append(el("span", "pos", p.place), face, name, el("span", "days", main(p)), el("span", "best", extra(p)));
    return node;
  }

  // O mês por extenso ou o ano, a partir do começo de uma data.
  const periodName = (period) =>
    period.length === 4 ? period : new Date(`${period}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "long" });

  // Uma chama parada, para a linha do alto não disputar atenção com a do pódio.
  function smallFlame() {
    const canvas = el("canvas", "flame");
    canvas.width = 84;
    canvas.height = 96;
    Flame.paint(canvas, 0.3);
    return canvas;
  }

  /** Quem está em primeiro aparece também no alto da lista. */
  function leader(p, period) {
    if (!p.current && !p.total) return;
    const { node, face, name } = person(p, "leader");
    const streak = choice.kind === "streak";
    node.classList.toggle("burning", streak);
    const when = streak ? "1º lugar" : `1º em ${periodName(period)}`;
    node.append(streak ? smallFlame() : crown(), el("span", "when", when), face, name, el("span", "days", SCORE[choice.kind].main(p)));
    $("rank-leader").replaceChildren(node);
  }

  /** Quem ganhou o mês ou o ano que já acabou, no canto do pódio. */
  function winner(p, period) {
    if (!p?.total) return;
    const { node, name } = person(p, "past");
    node.append(`Venceu ${periodName(period)}`, el("b", "", name.textContent));
    node.title = `${nf.format(p.total)} contribuições. ${node.title}`;
    $("podium").append(node);
  }

  function message(text, ...buttons) {
    for (const part of ["podium", "rank-list", "rank-leader"]) $(part).replaceChildren();
    $("rank-message").replaceChildren(el("p", "", text));
    if (buttons.length) {
      const row = el("div", "row");
      row.append(...buttons);
      $("rank-message").append(row);
    }
    $("rank-message").hidden = false;
  }

  function button(text, className, action) {
    const node = el("button", className, text);
    node.addEventListener("click", action);
    return node;
  }

  /** Devolve se havia gente para mostrar. */
  function draw(result, period) {
    const people = RankingOrder.order(result, choice.kind, period);
    $("rank-join").hidden = choice.group !== "everyone";
    $("rank-join").textContent = result.joined ? "Sair da lista" : "Participar";
    if (choice.group === "friends" && people.length < 2) {
      message("Ninguém que você segue no GitHub te segue de volta ainda. Quando alguém seguir, aparece aqui.");
      return false;
    }
    if (!people.length) {
      message("Ninguém entrou ainda. Que tal ser a primeira pessoa?");
      return false;
    }
    $("rank-message").hidden = true;
    $("rank-leader").replaceChildren();
    leader(people[0], period);
    $("podium").replaceChildren(...people.slice(0, PODIUM).map(podium));
    $("rank-list").replaceChildren(...people.slice(PODIUM).map(line));
    $("rank-list").querySelector(".me")?.scrollIntoView({ block: "center" });
    return true;
  }

  const problem = (e) => MESSAGES[e] || MESSAGES.other;

  const key = (year) => choice.group + (year ?? "");

  /** O que já foi buscado há pouco para esta conta. */
  function saved(year) {
    const found = cache[key(year)];
    return found?.login === data?.login && Date.now() - found?.at < FRESH_MS ? found.result : null;
  }

  async function search(year = null) {
    const known = saved(year);
    if (known) return known;
    const [place, login] = [key(year), data?.login];
    const result = await invoke("fetch_ranking", { group: choice.group, year });
    cache[place] = { at: Date.now(), login, result };
    return result;
  }

  async function load() {
    const mine = ++turn;
    const today = localDate();
    const monthly = choice.period === "month";
    if (!saved()) {
      $("rank-join").hidden = true;
      message("Buscando o ranking…");
    }
    try {
      const result = await search();
      if (mine !== turn || !draw(result, today.slice(0, monthly ? 7 : 4)) || choice.kind === "streak") return;
      if (!monthly) return lastYear(mine, Number(today.slice(0, 4)) - 1);
      const month = RankingOrder.lastMonth(today);
      winner(RankingOrder.order(result, "commits", month)[0], month);
    } catch (e) {
      if (mine === turn) message(problem(e), button("Tentar de novo", "glass", load));
    }
  }

  // O ano passado vem em outra busca. Se ela falhar, o ranking continua na tela sem essa linha.
  async function lastYear(mine, year) {
    try {
      const result = await search(year);
      if (mine === turn) winner(RankingOrder.champion(result), String(year));
    } catch { /* Sem o ano passado, só falta a linha de quem venceu. */ }
  }

  // Entrar pede confirmação, porque o nome passa a ser visto por quem a pessoa não conhece.
  function askToJoin() {
    turn++;
    $("rank-join").hidden = true;
    message(
      "Seu nome, sua foto, sua sequência e suas contribuições do GitHub vão aparecer para todos que usam o Commitly. Para confirmar que é você, o servidor usa seu acesso uma vez e não guarda. Você pode sair quando quiser.",
      button("Quero participar", "primary", () => change("join_ranking")),
      button("Agora não", "glass", load),
    );
  }

  async function change(command) {
    const mine = ++turn;
    $("rank-join").hidden = true;
    message("Só um instante…");
    try {
      await invoke(command);
      for (const place of Object.keys(cache)) if (place.startsWith("everyone")) delete cache[place];
      if (mine === turn) load();
    } catch (e) {
      if (mine === turn) message(problem(e), button("Voltar para a lista", "glass", load));
    }
  }

  function choose(next) {
    Object.assign(choice, next);
    $("rank-title").textContent = TITLES[choice.kind];
    $("rank-period").hidden = choice.kind === "streak";
    for (const b of document.querySelectorAll("#ranking [data-group], #ranking [data-period]")) {
      const on = b.dataset.group === choice.group || b.dataset.period === choice.period;
      b.setAttribute("aria-pressed", on);
      if (on) Size.slide(b);
    }
    load();
  }

  function open(kind) {
    $("board").hidden = true;
    $("ranking").hidden = false;
    choose({ kind });
  }

  function close() {
    if (!$("ranking").hidden) showBoard();
  }

  $("open-streaks").addEventListener("click", () => open("streak"));
  $("open-commits").addEventListener("click", () => open("commits"));
  $("close-ranking").addEventListener("click", close);
  $("rank-join").addEventListener("click", () => {
    if (cache.everyone?.result.joined) change("leave_ranking");
    else askToJoin();
  });
  for (const b of document.querySelectorAll("#ranking [data-group], #ranking [data-period]")) {
    b.addEventListener("click", () => choose({ ...b.dataset }));
  }

  return { close };
})();
