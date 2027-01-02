import FlameRing from "@ring";
import type { Contributions, Day } from "@stats";
import { byId } from "./render";

type Kind = "streak" | "commits";
type Period = "month" | "year";

interface Score {
  total: number;
  best: number;
}

interface Person {
  name: string;
  streak: number;
  record: number;
  /** Ritmo de commits comparado ao do dono do quadro. */
  pace: number;
  color: string;
  friend: boolean;
}

/** O primeiro lugar é o dono do quadro de exemplo, com a sequência dele. */
const OTHERS: Person[] = [
  { name: "David", streak: 19, record: 31, pace: 0.9, color: "#8fd3ff", friend: true },
  { name: "João", streak: 16, record: 22, pace: 0.82, color: "#ffc98a", friend: true },
  { name: "Larissa", streak: 14, record: 28, pace: 0.55, color: "#ffb3c1", friend: true },
  { name: "Vinicius", streak: 12, record: 12, pace: 0.74, color: "#d9b8ff", friend: true },
  { name: "Thiago", streak: 9, record: 17, pace: 0.66, color: "#f2e58f", friend: true },
  { name: "Clara", streak: 7, record: 25, pace: 0.47, color: "#b8f0c8", friend: true },
  { name: "Miguel", streak: 5, record: 11, pace: 0.39, color: "#ffc98a", friend: false },
  { name: "Cora", streak: 3, record: 14, pace: 0.3, color: "#8fd3ff", friend: false },
  { name: "Nicolas", streak: 2, record: 8, pace: 0.2, color: "#d9b8ff", friend: false },
];
const TITLES: Record<Kind, string> = { streak: "Sequência", commits: "Commits" };
/** Quem venceu o mês e o ano que já acabaram, neste exemplo. */
const WINNERS: Record<Period, { name: string; total: number }> = {
  month: { name: "David", total: 214 },
  year: { name: "João", total: 1932 },
};
const PODIUM = 3;
const numbers = new Intl.NumberFormat("pt-BR");

function isPeriod(value: string | undefined): value is Period {
  return value === "month" || value === "year";
}

/** A soma e o melhor dia das datas que começam com `period`. */
function ownerScore(days: Day[], period: string): Score {
  const counts = days.filter((day) => day.date.startsWith(period)).map((day) => day.count);
  return { total: counts.reduce((sum, count) => sum + count, 0), best: Math.max(0, ...counts) };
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

/** Os textos de uma pessoa: o número que vale e o detalhe ao lado. */
type Texts = (person: Person) => { main: string; extra: string };

function podiumPlace(person: Person, index: number, kind: Kind, texts: Texts): HTMLElement {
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
  place.append(face(person), part("rank-name", person.name), part("step", texts(person).main));
  return place;
}

function line(person: Person, index: number, texts: Texts): HTMLElement {
  const row = document.createElement("li");
  row.className = "line";
  const { main, extra } = texts(person);
  row.append(
    part("pos", String(index + PODIUM + 1)),
    face(person),
    part("rank-name", person.name),
    part("days", main),
    part("best", extra),
  );
  return row;
}

function winnerRow(people: Person[], period: Period, today: string): HTMLElement[] {
  const { name, total } = WINNERS[period];
  const person = people.find((candidate) => candidate.name === name);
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
  const owner: Person = { name: "Juan", streak: data.current, record: data.longest, pace: 1, color: "", friend: true };
  const everyone = [owner, ...OTHERS];
  const days = data.weeks.flat();
  const today = days.at(-1)?.date ?? "";
  let kind: Kind = "streak";
  let period: Period = "month";
  let friendsOnly = true;

  const draw = () => {
    const score = ownerScore(days, today.slice(0, period === "month" ? 7 : 4));
    const people = everyone.filter((person) => person.friend || !friendsOnly);
    if (kind === "commits") people.sort((a, b) => b.pace - a.pace);
    const texts: Texts = ({ streak, record, pace }) =>
      kind === "streak"
        ? { main: `${streak} dias`, extra: `recorde: ${record}` }
        : { main: numbers.format(Math.round(score.total * pace)), extra: `melhor dia: ${Math.round(score.best * pace)}` };

    byId("rank-title").textContent = TITLES[kind];
    byId("rank-period").hidden = kind === "streak";
    byId("podium").replaceChildren(...people.slice(0, PODIUM).map((person, index) => podiumPlace(person, index, kind, texts)));
    byId("rank-winner").replaceChildren(...(kind === "commits" ? winnerRow(people, period, today) : []));
    list.replaceChildren(...people.slice(PODIUM).map((person, index) => line(person, index, texts)));
    list.scrollTop = 0;
    for (const button of buttons) {
      const on = button.dataset.period === period || button.dataset.group === (friendsOnly ? "friends" : "everyone");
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
      if (button.dataset.group) friendsOnly = button.dataset.group === "friends";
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
