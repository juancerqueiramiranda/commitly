// Quadro de um ano do calendário, de 1º de janeiro a 31 de dezembro. Usado pelo app, pelo site e pelo widget.
const Calendar = (() => {
  const DAY_MS = 24 * 60 * 60 * 1000;
  const yearOf = (day) => Number(day.date.slice(0, 4));

  // `days` pode ter dias de outros anos e terminar antes de dezembro: o que falta vira quadradinho vazio.
  // `today` é a última data com dados do GitHub; depois dela o dia ainda não chegou.
  function build(days, year, today) {
    const known = new Map(days.filter((d) => yearOf(d) === year).map((d) => [d.date, d]));
    const weeks = [];
    let total = 0;
    for (let at = Date.UTC(year, 0, 1); at < Date.UTC(year + 1, 0, 1); at += DAY_MS) {
      const day = new Date(at);
      const date = day.toISOString().slice(0, 10);
      const weekday = day.getUTCDay();
      const cell = known.get(date) ?? { date, weekday, count: 0, level: 0 };
      if (!weeks.length || weekday === 0) weeks.push([]);
      weeks.at(-1).push(date > today ? { ...cell, future: true } : cell);
      total += cell.count;
    }
    return { year, total, weeks };
  }

  // Do mais antigo ao atual. O GitHub só lista anos com atividade, e o atual precisa aparecer desde o dia 1º.
  const years = (listed, today) =>
    [...new Set([...listed, Number(today.slice(0, 4))])].sort((a, b) => a - b);

  // Parte do ano que cabe em `columns` semanas, terminando na atual. No começo do ano, as primeiras.
  function recent(weeks, columns) {
    const arrived = weeks.filter((week) => week.some((day) => !day.future)).length;
    return weeks.slice(Math.max(0, arrived - columns)).slice(0, columns);
  }

  // Metade do ano: 1 vai de janeiro a junho, 2 de julho a dezembro.
  const half = (weeks, which) =>
    weeks.map((week) => week.filter((day) => (Number(day.date.slice(5, 7)) > 6 ? 2 : 1) === which)).filter((week) => week.length);

  return { build, years, recent, half };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Calendar;
