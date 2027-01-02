import Calendar, { type YearBoard } from "@calendar";
import Stats, { type Contributions, type Day } from "@stats";

const LEVELS = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"];
const STREAK = 23;
const DAY_MS = 24 * 60 * 60 * 1000;
/** Quantos anos antigos a demonstração mostra. */
const PAST_YEARS = 2;

interface ApiDay {
  date: string;
  weekday: number;
  contributionCount: number;
  contributionLevel: string;
}

/** Sorteio com semente fixa: o quadro de exemplo é o mesmo em toda visita. */
function seeded(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function countFor(index: number, total: number, weekday: number, random: () => number): number {
  const inStreak = index >= total - STREAK;
  if (index === total - STREAK - 1) return 0;
  // Ondas de ritmo ao longo do ano, com fins de semana mais calmos.
  const rhythm = 0.5 + 0.35 * Math.sin(index / 21) + 0.15 * Math.sin(index / 6);
  const chance = rhythm * (weekday === 0 || weekday === 6 ? 0.4 : 1.15);
  const active = random() < chance;
  const amount = 1 + Math.floor(random() * random() * 14 * (0.5 + rhythm));
  return active || inStreak ? amount : 0;
}

function levelFor(count: number): string {
  const level = count === 0 ? 0 : count < 3 ? 1 : count < 5 ? 2 : count < 8 ? 3 : 4;
  return LEVELS[level] ?? "NONE";
}

/** Dias anteriores aos do quadro principal, para os anos antigos da demonstração. */
function sampleHistory(firstDay: string, years: number): Day[] {
  const random = seeded(31);
  const end = Date.parse(firstDay);
  const start = Date.UTC(new Date(end).getUTCFullYear() - years, 0, 1);
  const total = Math.round((end - start) / DAY_MS);
  return Array.from({ length: total }, (_, index) => {
    const day = new Date(start + index * DAY_MS);
    const weekday = day.getUTCDay();
    const count = countFor(index, total, weekday, random);
    return { date: day.toISOString().slice(0, 10), weekday, count, level: LEVELS.indexOf(levelFor(count)) };
  });
}

export interface History {
  /** Do mais antigo ao atual. */
  years: number[];
  current: number;
  board(year: number): YearBoard;
  /** Recorde à vista: o dos últimos 12 meses ou, em ano antigo, o dele. */
  record(year: number): number;
}

/** Os anos da demonstração, para as abas do app e as setas do widget. */
export function yearHistory(data: Contributions): History {
  const recent = data.weeks.flat();
  const today = recent.at(-1)?.date ?? "";
  const current = Number(today.slice(0, 4));
  const all = allDays(data);
  const board = (year: number) => Calendar.build(all, year, today);
  return {
    years: Array.from({ length: PAST_YEARS + 1 }, (_, index) => current - PAST_YEARS + index),
    current,
    board,
    record: (year) => (year === current ? data.longest : Stats.streaks(board(year).weeks.flat()).longest),
  };
}

/** Monta uma resposta no formato do GitHub, para passar pelos mesmos cálculos do app. */
export function sampleContributions(today: Date): Contributions {
  const random = seeded(77);
  const total = 52 * 7 + today.getDay() + 1;
  const weeks: { contributionDays: ApiDay[] }[] = [];
  let sum = 0;
  for (let i = 0; i < total; i++) {
    const day = new Date(Date.UTC(today.getFullYear(), today.getMonth(), today.getDate() - (total - 1 - i)));
    const weekday = day.getUTCDay();
    const count = countFor(i, total, weekday, random);
    sum += count;
    if (weekday === 0) weeks.push({ contributionDays: [] });
    weeks.at(-1)?.contributionDays.push({
      date: day.toISOString().slice(0, 10),
      weekday,
      contributionCount: count,
      contributionLevel: levelFor(count),
    });
  }
  return Stats.parse({
    data: {
      viewer: {
        login: "juan",
        name: "Juan Pablo",
        avatarUrl: "",
        contributionsCollection: { contributionCalendar: { totalContributions: sum, weeks } },
      },
    },
  });
}

/** Todos os dias do quadro de exemplo, com os anos antigos. */
export function allDays(data: Contributions): Day[] {
  const recent = data.weeks.flat();
  const first = recent[0]?.date;
  return first ? [...sampleHistory(first, PAST_YEARS), ...recent] : [];
}
