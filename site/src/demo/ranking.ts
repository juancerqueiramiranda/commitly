import Flame from "@flame";
import FlameRing from "@ring";
import Stats, { type Contributions, type Day } from "@stats";
import { allDays } from "./data";
import { OWNER, PEOPLE, calendarOf, type Group, type Person } from "./people";
import { byId } from "./render";

type Kind = "streak" | "commits";
type Period = "month" | "year";

/** Uma pessoa com o calendário dela. */
interface Member {
  person: Person;
  days: Day[];
}

/** Uma linha do ranking: a pessoa, o número que vale e o detalhe ao lado. */
interface Entry {
  person: Person;
  main: string;
  extra: string;
}

const TITLES: Record<Kind, string> = { streak: "Sequência", commits: "Commits" };
/** O recorde é o do último ano, como no app. */
const RECORD_DAYS = 365;
const PODIUM = 3;
const numbers = new Intl.NumberFormat("pt-BR");

const isPeriod = (value: string | undefined): value is Period => value === "month" || value === "year";
const isGroup = (value: string | undefined): value is Group => value === "friends" || value === "everyone";

function streakEntries(members: Member[]): Entry[] {
  return members
    .map(({ person, days }) => ({ person, ...Stats.streaks(days.slice(-RECORD_DAYS)) }))
    .sort((a, b) => b.current - a.current || b.longest - a.longest)
    .map(({ person, current, longest }) => ({ person, main: `${current} dias`, extra: `recorde: ${longest}` }));
}

/** Os commits das datas que começam com `period`. No empate vale o melhor dia. */
function commitEntries(members: Member[], period: string): Entry[] {
  return members
    .map(({ person, days }) => {
      const counts = days.filter((day) => day.date.startsWith(period)).map((day) => day.count);
      return { person, total: counts.reduce((sum, count) => sum + count, 0), best: Math.max(0, ...counts) };
    })
    .sort((a, b) => b.total - a.total || b.best - a.best)
    .map(({ person, total, best }) => ({ person, main: numbers.format(total), extra: `melhor dia: ${best}` }));
}

function part(className: string, text = ""): HTMLElement {
  const element = document.createElement("span");
  element.className = className;
  element.textContent = text;
  return element;
}

function face(person: Person): HTMLElement {
  if (!person.color) {
    const photo = document.createElement("img");
    photo.className = "face";
    photo.src = "/perfil.jpg";
    photo.alt = "";
    return photo;
  }
  const initial = part("face", person.name.charAt(0));
  initial.style.background = person.color;
  initial.setAttribute("aria-hidden", "true");
  return initial;
}

/** As cores da coroa são ligadas por nome e somem com o quadro escondido, então a cópia leva nomes próprios. */
function crown(): Node {
  const box = document.createElement("template");
  const original = document.querySelector("#board .crown");
  box.innerHTML = (original?.outerHTML ?? "")
    .replace(/id="([\w-]+)"/g, 'id="rank-$1"')
    .replace(/url\((?:&quot;)?#([\w-]+)(?:&quot;)?\)/g, "url(#rank-$1)");
  return box.content;
}

function podiumPlace({ person, main }: Entry, index: number, kind: Kind): HTMLElement {
  const place = document.createElement("li");
  place.className = `place p${index + 1}`;
  if (index === 0 && kind === "commits") place.append(crown());
  if (index === 0 && kind === "streak") {
    const ring = document.createElement("canvas");
    ring.className = "ring";
    place.classList.add("burning");
    place.append(ring);
    FlameRing.start(ring);
  }
  place.append(face(person), part("rank-name", person.name), part("step", main));
  return place;
}

function line({ person, main, extra }: Entry, index: number): HTMLElement {
  const row = document.createElement("li");
  row.className = "line";
  row.append(
    part("pos", String(index + PODIUM + 1)),
    face(person),
    part("rank-name", person.name),
    part("days", main),
    part("best", extra),
  );
  return row;
}

/** O mês ou o ano que acabou por último, como começo de uma data. */
function lastPeriod(period: Period, today: string): string {
  const [year = 0, month = 1] = today.split("-").map(Number);
  if (period === "year") return String(year - 1);
  return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
}

/** O mês por extenso ou o ano, a partir do começo de uma data. */
const periodName = (period: string) =>
  period.length === 4 ? period : new Date(`${period}-15T12:00:00`).toLocaleDateString("pt-BR", { month: "long" });

function smallFlame(): HTMLElement {
  const canvas = document.createElement("canvas");
  canvas.className = "flame";
  canvas.width = 84;
  canvas.height = 96;
  Flame.paint(canvas, 0.3);
  return canvas;
}

/** Quem está em primeiro aparece também no alto da lista. */
function leaderRow({ person, main }: Entry, kind: Kind, since: string): HTMLElement {
  const row = document.createElement("div");
  row.className = kind === "streak" ? "leader burning" : "leader";
  const when = kind === "streak" ? "1º lugar" : `1º em ${periodName(since)}`;
  row.append(kind === "streak" ? smallFlame() : crown(), part("when", when), face(person), part("rank-name", person.name), part("days", main));
  return row;
}

/** Quem venceu o mês ou o ano que já acabou, no canto do pódio. */
function pastWinner({ person }: Entry, period: string): HTMLElement {
  const item = document.createElement("li");
  item.className = "past";
  const name = document.createElement("b");
  name.textContent = person.name;
  item.append(`Venceu ${periodName(period)}`, name);
  return item;
}

/** Os rankings do app com pessoas de exemplo. */
export function setupRanking(data: Contributions): void {
  const island = byId("island");
  const ranking = byId("ranking");
  const board = byId("board");
  const list = byId("rank-list");
  const buttons = [...ranking.querySelectorAll<HTMLButtonElement>("[data-group], [data-period]")];
  const days = allDays(data);
  const everyone = [{ person: OWNER, days }, ...PEOPLE.map((person) => ({ person, days: calendarOf(person, days) }))];
  const today = days.at(-1)?.date ?? "";
  let kind: Kind = "streak";
  let period: Period = "month";
  let group: Group = "friends";

  const draw = () => {
    const since = today.slice(0, period === "month" ? 7 : 4);
    const before = lastPeriod(period, today);
    const members = everyone.filter(({ person }) => person.lists.includes(group));
    const entries = kind === "streak" ? streakEntries(members) : commitEntries(members, since);
    const winners = kind === "commits" ? commitEntries(members, before).slice(0, 1) : [];

    byId("rank-title").textContent = TITLES[kind];
    byId("rank-period").hidden = kind === "streak";
    byId("podium").replaceChildren(...entries.slice(0, PODIUM).map((entry, index) => podiumPlace(entry, index, kind)));
    byId("podium").append(...winners.map((entry) => pastWinner(entry, before)));
    byId("rank-leader").replaceChildren(...entries.slice(0, 1).map((entry) => leaderRow(entry, kind, since)));
    list.replaceChildren(...entries.slice(PODIUM).map(line));
    list.scrollTop = 0;
    for (const button of buttons) {
      const on = button.dataset.period === period || button.dataset.group === group;
      button.setAttribute("aria-pressed", String(on));
      if (!on) continue;
      button.parentElement?.style.setProperty("--x", `${button.offsetLeft}px`);
      button.parentElement?.style.setProperty("--w", `${button.offsetWidth}px`);
    }
  };

  const show = (open: boolean) => {
    ranking.hidden = !open;
    board.hidden = open;
    // Só com a tela à vista os botões têm medida para posicionar o destaque.
    if (open) draw();
  };
  const open = (wanted: Kind) => {
    kind = wanted;
    show(true);
  };

  for (const button of buttons) {
    button.addEventListener("click", () => {
      if (isPeriod(button.dataset.period)) period = button.dataset.period;
      if (isGroup(button.dataset.group)) group = button.dataset.group;
      draw();
    });
  }
  byId("open-streaks").addEventListener("click", () => open("streak"));
  byId("open-commits").addEventListener("click", () => open("commits"));
  byId("close-ranking").addEventListener("click", () => show(false));

  // Ao fechar, a aba volta para o quadro, como no app.
  new MutationObserver(() => {
    if (!island.classList.contains("open") && !ranking.hidden) show(false);
  }).observe(island, { attributeFilter: ["class"] });
}
