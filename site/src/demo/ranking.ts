import type { Contributions } from "@stats";
import { byId } from "./render";

interface Person {
  name: string;
  streak: number;
  record: number;
  color: string;
  friend: boolean;
}

/** O primeiro lugar é o dono do quadro de exemplo, com a sequência dele. */
const OTHERS: Person[] = [
  { name: "David", streak: 19, record: 31, color: "#8fd3ff", friend: true },
  { name: "João", streak: 16, record: 22, color: "#ffc98a", friend: true },
  { name: "Larissa", streak: 14, record: 28, color: "#ffb3c1", friend: true },
  { name: "Adrian", streak: 12, record: 12, color: "#d9b8ff", friend: false },
  { name: "Guilherme", streak: 9, record: 17, color: "#f2e58f", friend: false },
  { name: "Clara", streak: 7, record: 25, color: "#b8f0c8", friend: true },
  { name: "Miguel", streak: 5, record: 11, color: "#ffc98a", friend: false },
  { name: "Cora", streak: 3, record: 14, color: "#8fd3ff", friend: false },
  { name: "Nicolas", streak: 2, record: 8, color: "#d9b8ff", friend: false },
];
const PODIUM = 3;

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

function podiumPlace(person: Person, index: number): HTMLElement {
  const place = document.createElement("li");
  place.className = `place p${index + 1}`;
  if (index === 0) place.append(crown());
  place.append(face(person), part("rank-name", person.name), part("step", `${person.streak} dias`));
  return place;
}

function line(person: Person, index: number): HTMLElement {
  const row = document.createElement("li");
  row.className = "line";
  row.append(
    part("pos", String(index + PODIUM + 1)),
    face(person),
    part("rank-name", person.name),
    part("days", `${person.streak} dias`),
    part("best", `recorde: ${person.record}`),
  );
  return row;
}

/** O ranking do app com pessoas de exemplo. */
export function setupRanking(data: Contributions): void {
  const island = byId("island");
  const ranking = byId("ranking");
  const board = byId("board");
  const list = byId("rank-list");
  const groups = [...ranking.querySelectorAll<HTMLButtonElement>("[data-group]")];
  const owner: Person = { name: "Juan", streak: data.current, record: data.longest, color: "", friend: true };
  const everyone = [owner, ...OTHERS];

  const choose = (button: HTMLButtonElement) => {
    const people = button.dataset.group === "friends" ? everyone.filter((person) => person.friend) : everyone;
    byId("podium").replaceChildren(...people.slice(0, PODIUM).map(podiumPlace));
    list.replaceChildren(...people.slice(PODIUM).map(line));
    list.scrollTop = 0;
    for (const option of groups) option.setAttribute("aria-pressed", String(option === button));
    button.parentElement?.style.setProperty("--x", `${button.offsetLeft}px`);
    button.parentElement?.style.setProperty("--w", `${button.offsetWidth}px`);
  };

  const show = (open: boolean) => {
    ranking.hidden = !open;
    board.hidden = open;
    // Só com a tela à vista os botões têm medida para posicionar o destaque.
    const current = groups.find((button) => button.getAttribute("aria-pressed") === "true") ?? groups[0];
    if (open && current) choose(current);
  };

  for (const button of groups) button.addEventListener("click", () => choose(button));
  byId("open-ranking").addEventListener("click", () => show(true));
  byId("close-ranking").addEventListener("click", () => show(false));

  // Ao fechar, a aba volta para o quadro, como no app.
  new MutationObserver(() => {
    if (!island.classList.contains("open") && !ranking.hidden) show(false);
  }).observe(island, { attributeFilter: ["class"] });
}
