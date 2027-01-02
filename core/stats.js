// Cálculos compartilhados entre o PC (window.Stats) e o iPhone (embutido por iphone/build.mjs).
const Stats = (() => {
  const QUERY =
    "query { viewer { login name avatarUrl(size: 96) contributionsCollection { contributionYears contributionCalendar { totalContributions weeks { contributionDays { date weekday contributionCount contributionLevel } } } } } }";
  const LEVELS = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"];
  const MONTHS = ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"];

  // O último dia é hoje. Se ainda está zerado, a sequência conta a partir de ontem.
  function streaks(days) {
    let longest = 0;
    let run = 0;
    for (const d of days) {
      run = d.count > 0 ? run + 1 : 0;
      longest = Math.max(longest, run);
    }
    let i = days.length - 1;
    if (i >= 0 && days[i].count === 0) i--;
    let current = 0;
    while (i >= 0 && days[i].count > 0) { current++; i--; }
    return { current, longest };
  }

  function parse(json) {
    const v = json && json.data && json.data.viewer;
    if (!v) throw new Error((json && json.errors && json.errors[0].message) || "Resposta inesperada do GitHub");
    const cal = v.contributionsCollection.contributionCalendar;
    const weeks = cal.weeks.map((w) =>
      w.contributionDays.map((d) => ({
        date: d.date,
        weekday: d.weekday,
        count: d.contributionCount,
        level: Math.max(0, LEVELS.indexOf(d.contributionLevel)),
      })));
    return {
      login: v.login,
      name: v.name || v.login,
      avatar: v.avatarUrl,
      years: v.contributionsCollection.contributionYears || [],
      total: cal.totalContributions,
      weeks,
      ...streaks(weeks.flat()),
    };
  }

  // Um rótulo na primeira semana que começa em cada mês novo.
  function months(weeks) {
    const out = [];
    let last = null;
    weeks.forEach((w, i) => {
      const m = Number(w[0].date.slice(5, 7)) - 1;
      if (m === last) return;
      last = m;
      const prev = out[out.length - 1];
      if (prev && i - prev.week < 3) out.pop();
      if (i <= weeks.length - 2) out.push({ week: i, label: MONTHS[m] });
    });
    return out;
  }

  return { QUERY, parse, streaks, months };
})();
if (typeof module !== "undefined" && module.exports) module.exports = Stats;
