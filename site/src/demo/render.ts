import Stats, { type Contributions, type Day } from "@stats";
import type { YearBoard } from "@calendar";

export const numbers = new Intl.NumberFormat("pt-BR");
export const plural = (n: number, one: string, many: string) => `${numbers.format(n)} ${n === 1 ? one : many}`;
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

/** Os quadradinhos em ordem, com o primeiro no dia da semana certo. */
export function cells(all: Day[], draw: (day: Day) => HTMLElement = cell): HTMLElement[] {
  const squares = all.map((day) => (day.future ? futureCell(day) : draw(day)));
  if (squares[0] && all[0]) squares[0].style.gridRowStart = String(all[0].weekday + 1);
  return squares;
}

export function renderMonths(target: HTMLElement, weeks: Day[][]): void {
  target.replaceChildren(
    ...Stats.months(weeks).map(({ week, label }) => {
      const month = document.createElement("span");
      month.style.left = `calc(${week} * var(--step))`;
      month.textContent = label;
      return month;
    }),
  );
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
  byId("grid").replaceChildren(...cells(all, describedCell));
  renderMonths(byId("months"), board.weeks);
  // Em telas estreitas o ano não cabe inteiro: fica à vista o último dia que já chegou.
  const arrived = board.weeks.filter((week) => week.some((day) => !day.future)).length;
  const frame = byId("year-frame");
  const step = Number.parseFloat(getComputedStyle(frame).getPropertyValue("--step"));
  frame.scrollLeft = (arrived + 1) * step - frame.clientWidth;
}
