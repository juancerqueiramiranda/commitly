declare module "@stats" {
  export interface Day {
    date: string;
    weekday: number;
    count: number;
    level: number;
    /** O dia ainda não chegou. */
    future?: boolean;
  }
  export interface Contributions {
    login: string;
    name: string;
    avatar: string;
    total: number;
    weeks: Day[][];
    current: number;
    longest: number;
  }
  const Stats: {
    parse(json: unknown): Contributions;
    streaks(days: Day[]): { current: number; longest: number };
    months(weeks: Day[][]): { week: number; label: string }[];
  };
  export default Stats;
}

declare module "@calendar" {
  import type { Day } from "@stats";
  export interface YearBoard {
    year: number;
    total: number;
    weeks: Day[][];
  }
  const Calendar: {
    build(days: Day[], year: number, today: string): YearBoard;
    recent(weeks: Day[][], columns: number): Day[][];
    half(weeks: Day[][], which: 1 | 2): Day[][];
  };
  export default Calendar;
}

declare module "@pixels" {
  const Pixels: {
    snap(cell: number, gap: number, scale: number): { cell: number; gap: number; step: number };
    css(size: number): string;
  };
  export default Pixels;
}

declare module "@fontsource-variable/funnel-display";
declare module "@fontsource-variable/funnel-sans";

declare module "@flame" {
  const Flame: {
    create(canvas: HTMLElement): { run(on: boolean): void };
    /** Desenha a chama acesa em um instante. */
    paint(canvas: HTMLCanvasElement, t: number): void;
  };
  export default Flame;
}

declare module "@ring" {
  const FlameRing: {
    /** Anima enquanto o desenho estiver à vista. */
    start(canvas: HTMLCanvasElement): void;
  };
  export default FlameRing;
}

declare module "@badges";
declare module "@ranking";
