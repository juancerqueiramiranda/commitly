import type { History } from "./data";
import { slideTo } from "./pixels";
import { byId, days, renderBoard } from "./render";

/** As abas de ano do app, com dados de exemplo. */
export function setupYears(history: History): void {
  const island = byId("island");
  const tabs = byId("years");

  const choose = (button: HTMLButtonElement, year: number) => {
    const record = days(history.record(year));
    renderBoard(history.board(year), year === history.current ? `Recorde: ${record}` : `Recorde de ${year}: ${record}`);
    for (const option of tabs.querySelectorAll("button")) {
      option.setAttribute("aria-pressed", String(option === button));
    }
    slideTo(button);
  };

  const buttons = history.years.map((year) => {
    const button = document.createElement("button");
    button.textContent = String(year);
    button.addEventListener("click", () => choose(button, year));
    return button;
  });
  tabs.replaceChildren(...buttons);

  const reset = () => {
    const last = buttons.at(-1);
    if (last) choose(last, history.current);
  };
  reset();

  // Ao fechar, a aba volta para o ano atual, como no app.
  new MutationObserver(() => {
    if (!island.classList.contains("open")) reset();
  }).observe(island, { attributeFilter: ["class"] });
}
