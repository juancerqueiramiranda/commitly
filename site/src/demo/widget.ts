import Calendar from "@calendar";
import type { Contributions } from "@stats";
import crown from "../../../iphone/icons/coroa.png";
import flameLit from "../../../iphone/icons/chama-acesa.png";
import flameOut from "../../../iphone/icons/chama-apagada.png";
import type { History } from "./data";
import { byId, cells, days, numbers, renderMonths } from "./render";

interface Period {
  year: number;
  half: 1 | 2;
}

/** O widget do iPhone com as setas, que andam de meio em meio ano, como no Scriptable. */
export function setupWidget(data: Contributions, history: History): void {
  const back = byId("widget-back");
  const next = byId("widget-next");
  const today = data.weeks.flat().at(-1)?.date ?? "";
  const currentHalf = Number(today.slice(5, 7)) > 6 ? 2 : 1;
  const periods = history.years
    .flatMap((year): Period[] => [{ year, half: 1 }, { year, half: 2 }])
    .filter(({ year, half }) => year < history.current || half <= currentHalf);
  let at = periods.length - 1;

  const render = () => {
    const { year, half } = periods[at] ?? { year: history.current, half: currentHalf };
    const board = history.board(year);
    const weeks = Calendar.half(board.weeks, half);
    byId("widget-total").textContent = `${numbers.format(board.total)} no ano`;
    byId("widget-period").textContent = `${half === 1 ? "jan–jun" : "jul–dez"} ${year}`;
    renderMonths(byId("widget-months"), weeks);
    byId("widget-grid").replaceChildren(...cells(weeks.flat()));
    byId("widget-record").textContent = `${year === history.current ? "Recorde" : `Recorde de ${year}`}: ${days(history.record(year))}`;
    back.toggleAttribute("disabled", at === 0);
    next.toggleAttribute("disabled", at === periods.length - 1);
  };
  const move = (step: number) => {
    at += step;
    render();
  };

  byId("widget-name").textContent = data.name;
  byId("widget-flame").setAttribute("src", data.current > 0 ? flameLit : flameOut);
  byId("widget-crown").setAttribute("src", crown);
  byId("widget-streak").textContent = `Sequência: ${days(data.current)}`;
  back.addEventListener("click", () => move(-1));
  next.addEventListener("click", () => move(1));
  render();
}
