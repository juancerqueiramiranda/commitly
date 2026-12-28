import Stats, { type Contributions, type Day } from "@stats";

const numbers = new Intl.NumberFormat("pt-BR");
const plural = (n: number, one: string, many: string) => `${numbers.format(n)} ${n === 1 ? one : many}`;
const days = (n: number) => plural(n, "dia", "dias");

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

export function renderTab(data: Contributions): void {
  const all = data.weeks.flat();
  byId("mini").replaceChildren(...all.slice(-7).map(cell));
  byId("tab-text").textContent = days(data.current);
  byId("name").textContent = data.name;
  byId("total").textContent = `${plural(data.total, "contribuição", "contribuições")} no último ano`;
  byId("streak").textContent = `Sequência: ${days(data.current)}`;
  byId("record").textContent = `Recorde do ano: ${days(data.longest)}`;
  byId("flame").classList.toggle("out", data.current === 0);
  byId("grid").replaceChildren(...all.map(describedCell));
  byId("months").replaceChildren(
    ...Stats.months(data.weeks).map(({ week, label }) => {
      const month = document.createElement("span");
      month.style.left = `${week * 11}px`;
      month.textContent = label;
      return month;
    }),
  );
}

export function renderWidget(data: Contributions): void {
  byId("widget-name").textContent = data.name;
  byId("widget-total").textContent = `${numbers.format(data.total)} no último ano`;
  byId("widget-grid").replaceChildren(...data.weeks.slice(-23).flat().map(cell));
  byId("widget-streak").textContent = `Sequência: ${days(data.current)}`;
  byId("widget-record").textContent = `Recorde: ${days(data.longest)}`;
}
