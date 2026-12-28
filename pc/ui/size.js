// Tamanho da aba e do painel. As medidas saem daqui para o CSS e para o Rust,
// que precisa delas para saber quando o mouse está em cima.
const Size = (() => {
  const KEY = "commitly-tamanho";
  // Larguras pares: centralizadas, elas caem em pixels inteiros e as emendas não borram.
  const PANEL = [634, 222];
  const TABS = { line: [72, 5], small: [92, 20], normal: [196, 30], ask: [150, 22] };
  const PANELS = { small: 508 / 634, normal: 1 };
  const choice = { tab: "small", panel: "normal" };

  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    if (saved.tab !== "ask" && TABS[saved.tab]) choice.tab = saved.tab;
    if (PANELS[saved.panel]) choice.panel = saved.panel;
  } catch { localStorage.removeItem(KEY); }

  // Leva o destaque de vidro até a opção escolhida. Escondido, o botão não tem medida.
  function slide(button) {
    if (!button.offsetWidth) return;
    button.parentElement.style.setProperty("--x", button.offsetLeft + "px");
    button.parentElement.style.setProperty("--w", button.offsetWidth + "px");
  }

  function apply() {
    // Na entrada a aba precisa de espaço para o aviso e o código.
    const name = $("setup").hidden ? choice.tab : "ask";
    const tab = TABS[name];
    const zoom = PANELS[choice.panel];
    document.body.dataset.tab = name;
    const css = document.documentElement.style;
    css.setProperty("--tab-w", tab[0] + "px");
    css.setProperty("--tab-h", tab[1] + "px");
    css.setProperty("--zoom", zoom);
    invoke("set_layout", { tab, panel: PANEL.map((n) => n * zoom) });
    for (const b of document.querySelectorAll("[data-size]")) {
      const [part, value] = b.dataset.size.split(":");
      b.setAttribute("aria-pressed", choice[part] === value);
      if (choice[part] === value) slide(b);
    }
  }

  for (const b of document.querySelectorAll("[data-size]")) {
    b.addEventListener("click", () => {
      const [part, value] = b.dataset.size.split(":");
      choice[part] = value;
      localStorage.setItem(KEY, JSON.stringify(choice));
      apply();
    });
  }

  return { apply };
})();
