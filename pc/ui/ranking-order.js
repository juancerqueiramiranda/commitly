// Põe as pessoas do ranking em ordem. A tela fica em ranking.js.
const RankingOrder = (() => {
  const calendar = (p) => p.contributionsCollection.contributionCalendar;
  const byName = (a, b) => a.name.localeCompare(b.name, "pt-BR");
  // No empate vale o recorde do ano ou o melhor dia e, depois, o nome.
  const SORTS = {
    streak: (a, b) => b.current - a.current || b.longest - a.longest || byName(a, b),
    commits: (a, b) => b.total - a.total || b.best - a.best || byName(a, b),
  };

  function streak(days) {
    const { current, longest } = Stats.streaks(days);
    // O GitHub manda só o último ano: quem não falhou nele pode ter mais do que isso.
    return { current, longest, more: current > 0 && current >= days.length - 1 };
  }

  function commits(days, period) {
    const counts = days.filter((d) => d.date.startsWith(period)).map((d) => d.count);
    return { total: counts.reduce((sum, n) => sum + n, 0), best: Math.max(0, ...counts) };
  }

  /** `kind` é "streak" ou "commits". Em commits, `period` é o começo das datas que contam: "2027" ou "2027-01". */
  function order({ me, people }, kind = "streak", period = "") {
    return people
      .map((p) => {
        const days = calendar(p).weeks.flatMap((w) => w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount })));
        const score = kind === "streak" ? streak(days) : commits(days, period);
        return { login: p.login, name: p.name || p.login, avatar: p.avatarUrl, me: p.id === me, ...score };
      })
      .sort(SORTS[kind])
      .map((p, i) => ({ ...p, place: i + 1 }));
  }

  /** Quem mais contribuiu em um ano fechado, que chega do GitHub já somado. */
  function champion({ me, people }) {
    return people
      .map((p) => ({ login: p.login, name: p.name || p.login, avatar: p.avatarUrl, me: p.id === me, total: calendar(p).totalContributions, best: 0 }))
      .sort(SORTS.commits)[0];
  }

  /** O mês anterior ao de `today` ("2027-01-02" vira "2026-12"). */
  function lastMonth(today) {
    const [year, month] = today.split("-").map(Number);
    return month === 1 ? `${year - 1}-12` : `${year}-${String(month - 1).padStart(2, "0")}`;
  }

  return { order, champion, lastMonth };
})();
if (typeof module !== "undefined" && module.exports) module.exports = RankingOrder;
