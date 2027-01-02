import Pixels from "@pixels";
import { byId } from "./render";

const PANEL_WIDTH = 634;
const PANEL_MARGIN = 14;
const WEEKS = 53;
const MINI = { small: 6, normal: 8 };

/** Quantos pixels da tela cabem em 1px do elemento, contando o zoom dele. */
function scaleOf(element: HTMLElement): number {
  return window.devicePixelRatio * (element.currentCSSZoom || 1);
}

/** Leva o destaque de vidro até a opção escolhida. offsetLeft e offsetWidth arredondam, e ele parava um pixel fora do lugar. */
export function slideTo(button: HTMLElement): void {
  const group = button.parentElement;
  const own = button.getBoundingClientRect();
  if (!group || !own.width) return;
  const zoom = button.currentCSSZoom || 1;
  group.style.setProperty("--x", Pixels.css((own.left - group.getBoundingClientRect().left) / zoom));
  group.style.setProperty("--w", Pixels.css(own.width / zoom));
}

function setCells(element: HTMLElement, cell: number, gap: number): number {
  const fit = Pixels.snap(cell, gap, scaleOf(element));
  element.style.setProperty("--cell", Pixels.css(fit.cell));
  element.style.setProperty("--gap", Pixels.css(fit.gap));
  element.style.setProperty("--step", Pixels.css(fit.step));
  return WEEKS * fit.step - fit.gap;
}

/** Quadradinhos e espaços iguais em qualquer escala de tela, como no app. */
export function setupPixels(): void {
  const island = byId("island");
  const panel = byId("panel");

  const apply = () => {
    const grid = setCells(panel, 9, 2);
    panel.style.setProperty("--px", `${1 / scaleOf(panel)}px`);
    // Em telas estreitas a grade rola e as margens são fixas.
    if (window.innerWidth >= PANEL_WIDTH + 2 * PANEL_MARGIN) panel.style.setProperty("--side", `${(PANEL_WIDTH - grid) / 2}px`);
    else panel.style.removeProperty("--side");
    const mini = Pixels.snap(island.dataset.tab === "small" ? MINI.small : MINI.normal, 3, window.devicePixelRatio);
    island.style.setProperty("--mini", Pixels.css(mini.cell));
    island.style.setProperty("--mini-gap", Pixels.css(mini.gap));
    const whole = byId("widget").classList.contains("whole");
    setCells(byId("widget-board"), whole ? 4.4 : 10, whole ? 1 : 2.5);
  };
  apply();
  window.addEventListener("resize", apply);
  new MutationObserver(apply).observe(island, { attributeFilter: ["data-tab", "data-panel"] });
  // Ao trocar de ano, o widget muda o tamanho dos quadradinhos.
  new MutationObserver(apply).observe(byId("widget"), { attributeFilter: ["class"] });
}
