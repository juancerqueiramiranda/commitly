declare module "@stats" {
  export interface Day {
    date: string;
    weekday: number;
    count: number;
    level: number;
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
    months(weeks: Day[][]): { week: number; label: string }[];
  };
  export default Stats;
}

declare module "@fontsource-variable/funnel-display";
declare module "@fontsource-variable/funnel-sans";

declare module "@flame" {
  const Flame: {
    create(canvas: HTMLElement): { run(on: boolean): void };
  };
  export default Flame;
}

declare module "@badges";
declare module "@ranking";
