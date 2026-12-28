// Resposta falsa do GitHub a partir de uma lista de contagens por dia.
const LV = ["NONE", "FIRST_QUARTILE", "SECOND_QUARTILE", "THIRD_QUARTILE", "FOURTH_QUARTILE"];
export function payload(counts, start = "2025-12-28") {
  const days = counts.map((c, i) => {
    const d = new Date(start + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + i);
    return { date: d.toISOString().slice(0, 10), weekday: d.getUTCDay(), contributionCount: c, contributionLevel: LV[Math.min(c, 4)] };
  });
  const weeks = [];
  for (const d of days) { if (!weeks.length || d.weekday === 0) weeks.push({ contributionDays: [] }); weeks.at(-1).contributionDays.push(d); }
  return { data: { viewer: { login: "ana", name: "Ana", avatarUrl: "https://x/a.png", contributionsCollection: { contributionCalendar: { totalContributions: counts.reduce((a, b) => a + b, 0), weeks } } } } };
}
