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
    // Em telas estreitas a grade rola e as margens são fixas.
    if (window.innerWidth >= PANEL_WIDTH + 2 * PANEL_MARGIN) panel.style.setProperty("--side", `${(PANEL_WIDTH - grid) / 2}px`);
    else panel.style.removeProperty("--side");
    const mini = Pixels.snap(island.dataset.tab === "small" ? MINI.small : MINI.normal, 3, window.devicePixelRatio);
    island.style.setProperty("--mini", Pixels.css(mini.cell));
    island.style.setProperty("--mini-gap", Pixels.css(mini.gap));
    setCells(byId("widget"), 10, 2.5);
  };
  apply();
  window.addEventListener("resize", apply);
  new MutationObserver(apply).observe(island, { attributeFilter: ["data-tab", "data-panel"] });
}
