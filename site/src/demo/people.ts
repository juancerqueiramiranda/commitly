/** As pessoas de exemplo dos rankings. Cada uma tem um calendário, e todo número sai dele. */
import type { Day } from "@stats";

export type Group = "friends" | "everyone";

export interface Person {
  name: string;
  /** Sem cor é o dono do quadro, que aparece com a foto. */
  color: string;
  /** Em que listas a pessoa aparece. Em Todos só fica quem aceitou participar. */
  lists: Group[];
}

interface Habits extends Person {
  /** Dias seguidos até hoje. */
  streak: number;
  /** Chance de contribuir em um dia de semana. */
  chance: number;
  /** Quanto maior, mais contribuições em cada dia. */
  volume: number;
}

export const OWNER: Person = { name: "Juan", color: "", lists: ["friends", "everyone"] };
export const PEOPLE: Habits[] = [
  { name: "David", color: "#8fd3ff", lists: ["friends", "everyone"], streak: 19, chance: 0.7, volume: 9 },
  { name: "João", color: "#ffc98a", lists: ["friends", "everyone"], streak: 16, chance: 0.66, volume: 8 },
  { name: "Larissa", color: "#ffb3c1", lists: ["friends", "everyone"], streak: 14, chance: 0.72, volume: 12 },
  { name: "Vinicius", color: "#d9b8ff", lists: ["friends", "everyone"], streak: 12, chance: 0.5, volume: 5 },
  { name: "Thiago", color: "#f2e58f", lists: ["friends", "everyone"], streak: 9, chance: 0.45, volume: 4 },
  { name: "Clara", color: "#b8f0c8", lists: ["friends", "everyone"], streak: 7, chance: 0.6, volume: 7 },
  { name: "Marcela", color: "#ffb0dc", lists: ["friends", "everyone"], streak: 6, chance: 0.82, volume: 22 },
  { name: "Marcelo", color: "#a9c7ff", lists: ["friends"], streak: 5, chance: 0.74, volume: 13 },
  { name: "Bia", color: "#ffc98a", lists: ["friends"], streak: 4, chance: 0.72, volume: 12 },
  { name: "Cora", color: "#8fd3ff", lists: ["everyone"], streak: 3, chance: 0.55, volume: 6 },
  { name: "Kaio", color: "#9fe8e0", lists: ["everyone"], streak: 2, chance: 0.35, volume: 3 },
];

/** Muda o sorteio de todos. */
const SEED = 1304;

/** Um número de 0 a 1 que é sempre o mesmo para a mesma pessoa e o mesmo dia. */
function chanceOf(key: string): number {
  let hash = 2166136261;
  for (const letter of key) hash = Math.imul(hash ^ letter.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  hash = Math.imul(hash ^ (hash >>> 13), 3266489909);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
}

/** As contribuições da pessoa nos mesmos dias do dono do quadro. */
export function calendarOf({ name, streak, chance, volume }: Habits, days: Day[]): Day[] {
  return days.map((day, index) => {
    const left = days.length - index;
    const weekend = day.weekday === 0 || day.weekday === 6;
    const active = chanceOf(`${name}${SEED} ${day.date} ativo`) < chance * (weekend ? 0.45 : 1);
    const amount = 1 + Math.floor(chanceOf(`${name}${SEED} ${day.date} a`) * chanceOf(`${name}${SEED} ${day.date} b`) * volume);
    const count = left <= streak || (active && left !== streak + 1) ? amount : 0;
    return { ...day, count };
  });
}
