import Calendar from "@calendar";
import type { Contributions } from "@stats";
import crown from "../../../iphone/icons/coroa.png";
import flameLit from "../../../iphone/icons/chama-acesa.png";
import flameOut from "../../../iphone/icons/chama-apagada.png";
import type { History } from "./data";
import { byId, cells, days, plural, renderMonths } from "./render";

const WEEKS = 23;

/** O widget do iPhone com as setas de ano, como no Scriptable. */
export function setupWidget(data: Contributions, history: History): void {
  const widget = byId("widget");
  const back = byId("widget-back");
  const next = byId("widget-next");
  let year = history.current;

  const render = () => {
    const board = history.board(year);
    const past = year !== history.current;
    const at = history.years.indexOf(year);
    widget.classList.toggle("whole", past);
    byId("widget-total").textContent = plural(board.total, "contribuição", "contribuições");
    byId("widget-year").textContent = String(year);
    renderMonths(byId("widget-months"), past ? board.weeks : []);
    byId("widget-grid").replaceChildren(...cells((past ? board.weeks : Calendar.recent(board.weeks, WEEKS)).flat()));
    byId("widget-record").textContent = `${past ? `Recorde de ${year}` : "Recorde"}: ${days(history.record(year))}`;
    back.toggleAttribute("disabled", at === 0);
    next.toggleAttribute("disabled", at === history.years.length - 1);
  };
  const move = (step: number) => {
    year = history.years[history.years.indexOf(year) + step] ?? year;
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
