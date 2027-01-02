import Stats, { type Contributions, type Day } from "@stats";
import Calendar, { type YearBoard } from "@calendar";
import crown from "../../../iphone/icons/coroa.png";
import flameLit from "../../../iphone/icons/chama-acesa.png";
import flameOut from "../../../iphone/icons/chama-apagada.png";

const numbers = new Intl.NumberFormat("pt-BR");
const plural = (n: number, one: string, many: string) => `${numbers.format(n)} ${n === 1 ? one : many}`;
const WIDGET_WEEKS = 23;
export const days = (n: number) => plural(n, "dia", "dias");

export function byId(id: string): HTMLElement {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Elemento #${id} não encontrado na página`);
  return element;
}

function cell(day: Day): HTMLElement {
  const square = document.createElement("i");
  square.className = `l${day.level}`;
  return square;
}

function describedCell(day: Day): HTMLElement {
  const square = cell(day);
  const when = new Date(`${day.date}T12:00:00`).toLocaleDateString("pt-BR", { day: "numeric", month: "long" });
  square.title = `${plural(day.count, "contribuição", "contribuições")} em ${when}`;
  return square;
}

function futureCell(day: Day): HTMLElement {
  const square = cell(day);
  square.classList.add("future");
  return square;
}

export function renderTab(data: Contributions): void {
  const all = data.weeks.flat();
  byId("mini").replaceChildren(...all.slice(-7).map(cell));
  byId("tab-text").textContent = days(data.current);
  byId("name").textContent = data.name;
  byId("streak").textContent = `Sequência: ${days(data.current)}`;
}

/** O quadro de um ano. `record` é o recorde à vista, já com o texto. */
export function renderBoard(board: YearBoard, record: string): void {
  const all = board.weeks.flat();
  byId("total").textContent = plural(board.total, "contribuição", "contribuições");
  byId("record").textContent = record;
  const cells = all.map((day) => (day.future ? futureCell(day) : describedCell(day)));
  const first = cells[0];
  if (first && all[0]) first.style.gridRowStart = String(all[0].weekday + 1);
  byId("grid").replaceChildren(...cells);
  byId("months").replaceChildren(
    ...Stats.months(board.weeks).map(({ week, label }) => {
      const month = document.createElement("span");
      month.style.left = `calc(${week} * var(--step))`;
      month.textContent = label;
      return month;
    }),
  );
  // Em telas estreitas o ano não cabe inteiro: fica à vista o último dia que já chegou.
  const arrived = board.weeks.filter((week) => week.some((day) => !day.future)).length;
  const frame = byId("year-frame");
  const step = Number.parseFloat(getComputedStyle(frame).getPropertyValue("--step"));
  frame.scrollLeft = (arrived + 1) * step - frame.clientWidth;
}

export function renderWidget(data: Contributions): void {
  const all = data.weeks.flat();
  const today = all.at(-1)?.date ?? "";
  const board = Calendar.build(all, Number(today.slice(0, 4)), today);
  const shown = Calendar.recent(board.weeks, WIDGET_WEEKS).flat();
  const cells = shown.map((day) => (day.future ? futureCell(day) : cell(day)));
  if (cells[0] && shown[0]) cells[0].style.gridRowStart = String(shown[0].weekday + 1);
  byId("widget-name").textContent = data.name;
  byId("widget-total").textContent = `${numbers.format(board.total)} em ${board.year}`;
  byId("widget-grid").replaceChildren(...cells);
  byId("widget-flame").setAttribute("src", data.current > 0 ? flameLit : flameOut);
  byId("widget-crown").setAttribute("src", crown);
  byId("widget-streak").textContent = `Sequência: ${days(data.current)}`;
  byId("widget-record").textContent = `Recorde: ${days(data.longest)}`;
}
