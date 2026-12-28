import type { CloseIsland } from "./island";
import { byId } from "./render";

const SAMPLE = "Dados de exemplo. No app, entram os seus.";
const ACCOUNT = "No app, aqui você entra com outra conta do GitHub.";

/** Leva o destaque de vidro até a opção escolhida. */
function choose(button: HTMLButtonElement): void {
  const group = button.parentElement;
  if (!group) return;
  for (const option of group.querySelectorAll("button")) {
    option.setAttribute("aria-pressed", String(option === button));
  }
  group.style.setProperty("--x", `${button.offsetLeft}px`);
  group.style.setProperty("--w", `${button.offsetWidth}px`);
}

/** Os mesmos ajustes do app, valendo só para a demonstração. */
export function setupSettings(close: CloseIsland): void {
  const island = byId("island");
  const board = byId("board");
  const settings = byId("settings");
  const sample = byId("sample");
  const buttons = [...settings.querySelectorAll<HTMLButtonElement>(".sizes button")];
  const isChosen = ({ dataset }: HTMLButtonElement) =>
    dataset.tabSize === island.dataset.tab ||
    dataset.panelSize === island.dataset.panel ||
    dataset.colorsOf === island.dataset.colors;

  const show = (inSettings: boolean) => {
    board.hidden = inSettings;
    settings.hidden = !inSettings;
    // Só agora os botões têm medida para posicionar o destaque.
    if (inSettings) buttons.filter(isChosen).forEach(choose);
  };

  for (const button of buttons) {
    button.addEventListener("click", () => {
      const { tabSize, panelSize, colorsOf } = button.dataset;
      if (tabSize) island.dataset.tab = tabSize;
      if (panelSize) island.dataset.panel = panelSize;
      if (colorsOf) island.dataset.colors = colorsOf;
      choose(button);
    });
  }
  byId("open-settings").addEventListener("click", () => show(true));
  byId("close-settings").addEventListener("click", () => show(false));
  byId("switch-account").addEventListener("click", () => { sample.textContent = ACCOUNT; });
  byId("hide-tab").addEventListener("click", close);

  // Ao fechar, a aba volta para o quadro, como no app.
  new MutationObserver(() => {
    if (island.classList.contains("open")) return;
    show(false);
    sample.textContent = SAMPLE;
  }).observe(island, { attributeFilter: ["class"] });
}
