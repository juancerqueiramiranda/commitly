// Põe as pessoas do ranking em ordem. A tela fica em ranking.js.
const RankingOrder = (() => {
  // Maior sequência primeiro. No empate vale o recorde do ano e, depois, o nome.
  function order({ me, people }) {
    return people
      .map((p) => {
        const weeks = p.contributionsCollection.contributionCalendar.weeks;
        const days = weeks.flatMap((w) => w.contributionDays.map((d) => ({ count: d.contributionCount })));
        const { current, longest } = Stats.streaks(days);
        // O GitHub manda só o último ano: quem não falhou nele pode ter mais do que isso.
        const more = current > 0 && current >= days.length - 1;
        return { login: p.login, name: p.name || p.login, avatar: p.avatarUrl, current, longest, more, me: p.id === me };
      })
      .sort((a, b) => b.current - a.current || b.longest - a.longest || a.name.localeCompare(b.name, "pt-BR"))
      .map((p, i) => ({ ...p, place: i + 1 }));
  }

  return { order };
})();
if (typeof module !== "undefined" && module.exports) module.exports = RankingOrder;
