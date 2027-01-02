// Aparência escolhida nas configurações: tamanho da aba e do painel, cores dos quadradinhos.
// As medidas saem daqui para o CSS e para o Rust, que precisa delas para saber quando o mouse está em cima.
const Size = (() => {
  const KEY = "commitly-tamanho";
  const PANEL = [634, 222];
  const TABS = { line: [72, 5], small: [92, 20], normal: [196, 30], ask: [150, 22] };
  const PANELS = { small: 508 / 634, normal: 1 };
  // Lado e espaço dos quadradinhos, antes do ajuste à tela.
  const GRID = [9, 2];
  const MINI = { small: [6, 3], normal: [8, 3] };
  const WEEKS = 53;
  const COLORS = ["real", "fade"];
  const choice = { tab: "small", panel: "normal", colors: "real" };

  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {};
    if (saved.tab !== "ask" && TABS[saved.tab]) choice.tab = saved.tab;
    if (PANELS[saved.panel]) choice.panel = saved.panel;
    if (COLORS.includes(saved.colors)) choice.colors = saved.colors;
  } catch { localStorage.removeItem(KEY); }

  // Leva o destaque de vidro até a opção escolhida. Escondido, o botão não tem medida.
  // offsetLeft e offsetWidth arredondam, e o destaque parava um pixel fora do lugar.
  function slide(button) {
    const group = button.parentElement;
    const [own, all] = [button.getBoundingClientRect(), group.getBoundingClientRect()];
    if (!own.width) return;
    const zoom = PANELS[choice.panel];
    group.style.setProperty("--x", Pixels.css((own.left - all.left) / zoom));
    group.style.setProperty("--w", Pixels.css(own.width / zoom));
  }

  // Com a tela em 125% ou 150%, 634px viram meio pixel e a borda borra. Aqui a medida
  // é ajustada para pixels inteiros da tela, e a largura também para ficar centralizada.
  function fit([width, height]) {
    const scale = window.devicePixelRatio;
    const odd = Math.round(window.innerWidth * scale) % 2;
    return [(Math.round((width * scale - odd) / 2) * 2 + odd) / scale, Math.round(height * scale) / scale];
  }

  /** Quadradinhos e espaços iguais em qualquer escala. As margens se ajustam para o resto alinhar com a grade
      e começar em um pixel inteiro: o painel é centralizado na aba e pode cair no meio de um. */
  function fitCells(css, zoom, width) {
    const grid = Pixels.snap(...GRID, window.devicePixelRatio * zoom);
    const mini = Pixels.snap(...(MINI[choice.tab] ?? MINI.normal), window.devicePixelRatio);
    css.setProperty("--cell", Pixels.css(grid.cell));
    css.setProperty("--gap", Pixels.css(grid.gap));
    css.setProperty("--step", Pixels.css(grid.step));
    const scale = window.devicePixelRatio * zoom;
    const board = WEEKS * grid.step - grid.gap;
    const outside = (width / zoom - PANEL[0]) / 2;
    const left = Math.floor((width / zoom - board) / 2 * scale + 0.01) / scale;
    css.setProperty("--left", Pixels.css(left - outside));
    css.setProperty("--right", Pixels.css(width / zoom - board - left - outside));
    css.setProperty("--px", 1 / scale + "px");
    css.setProperty("--mini", Pixels.css(mini.cell));
    css.setProperty("--mini-gap", Pixels.css(mini.gap));
  }

  function apply() {
    // Na entrada a aba precisa de espaço para o aviso e o código.
    const name = $("setup").hidden ? choice.tab : "ask";
    const zoom = PANELS[choice.panel];
    const tab = fit(TABS[name]);
    const panel = fit(PANEL.map((n) => n * zoom));
    document.body.dataset.tab = name;
    document.body.dataset.colors = choice.colors;
    const css = document.documentElement.style;
    css.setProperty("--tab-w", tab[0] + "px");
    css.setProperty("--tab-h", tab[1] + "px");
    css.setProperty("--wide", panel[0] + "px");
    css.setProperty("--tall", panel[1] + "px");
    css.setProperty("--zoom", zoom);
    fitCells(css, zoom, panel[0]);
    invoke("set_layout", { tab, panel });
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

  // Trocar de monitor ou de escala muda o tamanho do pixel.
  window.addEventListener("resize", apply);

  return { apply, slide };
})();
