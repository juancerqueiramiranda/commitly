import Flame from "@flame";
import { byId } from "./render";

const CLOSE_DELAY = 200;
const INTRO_START = 700;
const INTRO_END = 3600;

/** Fecha a aba da demonstração. */
export type CloseIsland = () => void;

/** Abre com o mouse, como no Windows. No toque e no teclado, o botão alterna. */
export function setupIsland(): CloseIsland {
  const island = byId("island");
  const tab = byId("tab");
  const flames = [byId("flame"), byId("streaks-flame")].map((canvas) => Flame.create(canvas));
  let closing: number | undefined;
  let touched = false;
  let lastPointer = "";
  // Em telas de toque o navegador simula eventos de mouse, que reabririam a aba.
  const canHover = window.matchMedia("(hover: hover)");

  const setOpen = (open: boolean) => {
    window.clearTimeout(closing);
    if (open !== island.classList.contains("open")) for (const flame of flames) flame.run(open);
    island.classList.toggle("open", open);
    tab.setAttribute("aria-expanded", String(open));
  };

  island.addEventListener("pointerenter", (event) => {
    touched = true;
    if (canHover.matches && event.pointerType === "mouse") setOpen(true);
  });
  island.addEventListener("pointerleave", (event) => {
    if (event.pointerType !== "mouse") return;
    window.clearTimeout(closing);
    closing = window.setTimeout(() => setOpen(false), CLOSE_DELAY);
  });

  tab.addEventListener("pointerdown", (event) => { lastPointer = event.pointerType; });
  tab.addEventListener("click", (event) => {
    touched = true;
    const byKeyboard = event.detail === 0;
    if (byKeyboard || lastPointer !== "mouse") setOpen(!island.classList.contains("open"));
  });

  document.addEventListener("pointerdown", (event) => {
    if (event.target instanceof Node && !island.contains(event.target)) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });

  // Uma única abertura na chegada, para mostrar o que a aba faz.
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.setTimeout(() => { if (!touched && window.scrollY < 80) setOpen(true); }, INTRO_START);
    window.setTimeout(() => { if (!touched) setOpen(false); }, INTRO_END);
  }
  return () => setOpen(false);
}
