/** As pessoas de exemplo dos rankings. */

export type Group = "friends" | "everyone";

export interface Person {
  name: string;
  color: string;
}

export interface Runner extends Person {
  streak: number;
  record: number;
  friend: boolean;
}

export interface Committer extends Person {
  /** Ritmo de commits comparado ao do dono do quadro. */
  pace: number;
  /** Em que listas a pessoa aparece. Em Todos só fica quem aceitou participar. */
  lists: Group[];
}

/** O primeiro lugar da sequência é o dono do quadro de exemplo, com a sequência dele. */
export const RUNNERS: Runner[] = [
  { name: "David", streak: 19, record: 31, color: "#8fd3ff", friend: true },
  { name: "João", streak: 16, record: 22, color: "#ffc98a", friend: true },
  { name: "Larissa", streak: 14, record: 28, color: "#ffb3c1", friend: true },
  { name: "Vinicius", streak: 12, record: 12, color: "#d9b8ff", friend: true },
  { name: "Thiago", streak: 9, record: 17, color: "#f2e58f", friend: true },
  { name: "Clara", streak: 7, record: 25, color: "#b8f0c8", friend: true },
  { name: "Miguel", streak: 5, record: 11, color: "#ffc98a", friend: false },
  { name: "Cora", streak: 3, record: 14, color: "#8fd3ff", friend: false },
  { name: "Nicolas", streak: 2, record: 8, color: "#d9b8ff", friend: false },
];
export const COMMITTERS: Committer[] = [
  { name: "Marcela", pace: 1.3, color: "#ffb0dc", lists: ["friends", "everyone"] },
  { name: "Juan", pace: 1, color: "", lists: ["friends", "everyone"] },
  { name: "Marcelo", pace: 0.96, color: "#a9c7ff", lists: ["friends"] },
  { name: "Bia", pace: 0.9, color: "#ffc98a", lists: ["friends"] },
  { name: "Larissa", pace: 0.82, color: "#ffb3c1", lists: ["friends", "everyone"] },
  { name: "David", pace: 0.74, color: "#8fd3ff", lists: ["friends", "everyone"] },
  { name: "João", pace: 0.66, color: "#ffc98a", lists: ["friends", "everyone"] },
  { name: "Clara", pace: 0.58, color: "#b8f0c8", lists: ["friends", "everyone"] },
  { name: "Cora", pace: 0.48, color: "#8fd3ff", lists: ["everyone"] },
  { name: "Vinicius", pace: 0.4, color: "#d9b8ff", lists: ["friends", "everyone"] },
  { name: "Thiago", pace: 0.3, color: "#f2e58f", lists: ["friends", "everyone"] },
  { name: "Kaio", pace: 0.2, color: "#9fe8e0", lists: ["everyone"] },
];
