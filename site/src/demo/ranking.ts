import FlameRing from "@ring";
import type { Contributions, Day } from "@stats";
import { COMMITTERS, RUNNERS, type Group, type Person } from "./people";
import { byId } from "./render";

type Kind = "streak" | "commits";
type Period = "month" | "year";

/** Uma linha do ranking: a pessoa, o número que vale e o detalhe ao lado. */
interface Entry {
  person: Person;
  main: string;
  extra: string;
}

const TITLES: Record<Kind, string> = { streak: "Sequência", commits: "Commits" };
/** Quem venceu o mês e o ano que já acabaram, neste exemplo. */
const WINNERS: Record<Period, { name: string; total: number }> = {
  month: { name: "David", total: 214 },
  year: { name: "João", total: 1932 },
};
const PODIUM = 3;
const numbers = new Intl.NumberFormat("pt-BR");

const isPeriod = (value: string | undefined): value is Period => value === "month" || value === "year";
const isGroup = (value: string | undefined): value is Group => value === "friends" || value === "everyone";

/** A sequência de todos, com o dono do quadro na frente. */
function streakEntries(data: Contributions, group: Group): Entry[] {
  const owner = { name: "Juan", color: "", streak: data.current, record: data.longest, friend: true };
  return [owner, ...RUNNERS]
    .filter(({ friend }) => friend || group === "everyone")
    .map((person) => ({ person, main: `${person.streak} dias`, extra: `recorde: ${person.record}` }));
}

/** Os commits das datas que começam com `period`, no ritmo de cada pessoa. */
function commitEntries(days: Day[], group: Group, period: string): Entry[] {
  const counts = days.filter((day) => day.date.startsWith(period)).map((day) => day.count);
  const total = counts.reduce((sum, count) => sum + count, 0);
  const best = Math.max(0, ...counts);
  return COMMITTERS.filter(({ lists }) => lists.includes(group)).map((person) => ({
    person,
    main: numbers.format(Math.round(total * person.pace)),
    extra: `melhor dia: ${Math.round(best * person.pace)}`,
  }));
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

function winnerRow(entries: Entry[], period: Period, today: string): HTMLElement[] {
  const { name, total } = WINNERS[period];
  const person = entries.find((entry) => entry.person.name === name)?.person;
  if (!person) return [];
  const year = Number(today.slice(0, 4));
  const before = new Date(year, Number(today.slice(5, 7)) - 2, 15);
  const when = period === "year" ? String(year - 1) : before.toLocaleDateString("pt-BR", { month: "long" });
  const row = document.createElement("div");
  row.className = "winner";
  row.append(crown(), part("when", `Venceu ${when}`), face(person), part("rank-name", name), part("days", numbers.format(total)));
  return [row];
}

/** Os rankings do app com pessoas de exemplo. */
export function setupRanking(data: Contributions): void {
  const island = byId("island");
  const ranking = byId("ranking");
  const board = byId("board");
  const list = byId("rank-list");
  const buttons = [...ranking.querySelectorAll<HTMLButtonElement>("[data-group], [data-period]")];
  const days = data.weeks.flat();
  const today = days.at(-1)?.date ?? "";
  let kind: Kind = "streak";
  let period: Period = "month";
  let group: Group = "friends";

  const draw = () => {
    const since = today.slice(0, period === "month" ? 7 : 4);
    const entries = kind === "streak" ? streakEntries(data, group) : commitEntries(days, group, since);

    byId("rank-title").textContent = TITLES[kind];
    byId("rank-period").hidden = kind === "streak";
    byId("podium").replaceChildren(...entries.slice(0, PODIUM).map((entry, index) => podiumPlace(entry, index, kind)));
    byId("rank-winner").replaceChildren(...(kind === "commits" ? winnerRow(entries, period, today) : []));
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
