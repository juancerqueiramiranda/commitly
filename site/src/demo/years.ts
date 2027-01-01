import Calendar from "@calendar";
import Stats, { type Contributions } from "@stats";
import { sampleHistory } from "./data";
import { byId, days, renderBoard } from "./render";

const PAST_YEARS = 2;

/** As abas de ano do app, com dados de exemplo. */
export function setupYears(data: Contributions): void {
  const island = byId("island");
  const tabs = byId("years");
  const recent = data.weeks.flat();
  const today = recent.at(-1)?.date ?? "";
  const current = Number(today.slice(0, 4));
  const all = [...sampleHistory(recent[0]?.date ?? today, PAST_YEARS), ...recent];

  const choose = (button: HTMLButtonElement, year: number) => {
    const board = Calendar.build(all, year, today);
    const record = year === current
      ? `Recorde: ${days(data.longest)}`
      : `Recorde de ${year}: ${days(Stats.streaks(board.weeks.flat()).longest)}`;
    renderBoard(board, record);
    for (const option of tabs.querySelectorAll("button")) {
      option.setAttribute("aria-pressed", String(option === button));
    }
    tabs.style.setProperty("--x", `${button.offsetLeft}px`);
    tabs.style.setProperty("--w", `${button.offsetWidth}px`);
  };

  const buttons = Array.from({ length: PAST_YEARS + 1 }, (_, index) => {
    const year = current - PAST_YEARS + index;
    const button = document.createElement("button");
    button.textContent = String(year);
    button.addEventListener("click", () => choose(button, year));
    return button;
  });
  tabs.replaceChildren(...buttons);

  const reset = () => {
    const last = buttons.at(-1);
    if (last) choose(last, current);
  };
  reset();

  // Ao fechar, a aba volta para o ano atual, como no app.
  new MutationObserver(() => {
    if (!island.classList.contains("open")) reset();
  }).observe(island, { attributeFilter: ["class"] });
}
