// Tela do ranking: "Amigos" (quem se segue dos dois lados) e "Todos" (quem aceitou participar).
const Ranking = (() => {
  const FRESH_MS = 10 * 60 * 1000;
  const PODIUM = 3;
  const cache = {};
  let group = "friends";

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

  // As cores da coroa são ligadas por nome, e as do quadro somem quando ele está escondido.
  // Por isso a cópia leva nomes próprios.
  function crown() {
    const box = el("template", "");
    box.innerHTML = document.querySelector("#board .crown").outerHTML
      .replace(/id="([\w-]+)"/g, 'id="rank-$1"')
      .replace(/url\((?:&quot;)?#([\w-]+)(?:&quot;)?\)/g, "url(#rank-$1)");
    return box.content.firstElementChild;
  }

  function podium(p) {
    const { node, face, name } = person(p, `place p${p.place}`);
    if (p.place === 1) node.append(crown());
    node.append(face, name, el("span", "step", days(p)));
    return node;
  }

  function line(p) {
    const { node, face, name } = person(p, "line");
    node.append(el("span", "pos", p.place), face, name, el("span", "days", days(p)), el("span", "best", `recorde: ${nf.format(p.longest)}`));
    return node;
  }

  function message(text, ...buttons) {
    $("podium").replaceChildren();
    $("rank-list").replaceChildren();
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

  function draw(result) {
    const people = RankingOrder.order(result);
    $("rank-join").hidden = group !== "everyone";
    $("rank-join").textContent = result.joined ? "Sair da lista" : "Participar";
    if (group === "friends" && people.length < 2) {
      return message("Ninguém que você segue no GitHub te segue de volta ainda. Quando alguém seguir, aparece aqui.");
    }
    if (!people.length) return message("Ninguém entrou ainda. Que tal ser a primeira pessoa?");
    $("rank-message").hidden = true;
    $("podium").replaceChildren(...people.slice(0, PODIUM).map(podium));
    $("rank-list").replaceChildren(...people.slice(PODIUM).map(line));
    $("rank-list").querySelector(".me")?.scrollIntoView({ block: "center" });
  }

  const problem = (e) => MESSAGES[e] || MESSAGES.other;

  async function load() {
    const wanted = group;
    const login = data?.login;
    const saved = cache[wanted];
    $("rank-join").hidden = true;
    if (saved?.login === login && Date.now() - saved.at < FRESH_MS) return draw(saved.result);
    message("Buscando as sequências…");
    try {
      const result = await invoke("fetch_ranking", { group: wanted });
      cache[wanted] = { at: Date.now(), login, result };
      if (group === wanted) draw(result);
    } catch (e) {
      if (group === wanted) message(problem(e), button("Tentar de novo", "glass", load));
    }
  }

  // Entrar pede confirmação, porque o nome passa a ser visto por quem a pessoa não conhece.
  function askToJoin() {
    $("rank-join").hidden = true;
    message(
      "Seu nome, sua foto e sua sequência do GitHub vão aparecer para todos que usam o Commitly. Para confirmar que é você, o servidor usa seu acesso uma vez e não guarda. Você pode sair quando quiser.",
      button("Quero participar", "primary", () => change("join_ranking")),
      button("Agora não", "glass", load),
    );
  }

  async function change(command) {
    $("rank-join").hidden = true;
    message("Só um instante…");
    try {
      await invoke(command);
      delete cache.everyone;
      if (group === "everyone") load();
    } catch (e) {
      if (group === "everyone") message(problem(e), button("Voltar para a lista", "glass", load));
    }
  }

  function choose(next) {
    group = next;
    for (const b of document.querySelectorAll("[data-group]")) {
      const on = b.dataset.group === group;
      b.setAttribute("aria-pressed", on);
      if (on) Size.slide(b);
    }
    load();
  }

  function open() {
    $("board").hidden = true;
    $("ranking").hidden = false;
    choose(group);
  }

  function close() {
    if (!$("ranking").hidden) showBoard();
  }

  $("open-ranking").addEventListener("click", open);
  $("close-ranking").addEventListener("click", close);
  $("rank-join").addEventListener("click", () => {
    if (cache.everyone?.result.joined) change("leave_ranking");
    else askToJoin();
  });
  for (const b of document.querySelectorAll("[data-group]")) b.addEventListener("click", () => choose(b.dataset.group));

  return { close };
})();
