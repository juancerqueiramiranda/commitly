// O período à vista no widget e a escolha feita nas setas. Entra no widget pelo build.mjs.

const yearsOf = (data) => Calendar.years(data.years || [], lastDate(data));

// As setas andam de meio em meio ano, do primeiro ano da conta até a metade em que estamos.
function periodsOf(data) {
  const today = lastDate(data);
  const now = { year: Number(today.slice(0, 4)), half: Number(today.slice(5, 7)) > 6 ? 2 : 1 };
  return yearsOf(data).flatMap((year) => [1, 2].map((half) => ({ year, half }))).filter((p) => p.year < now.year || p.half <= now.half);
}

const keyOf = (period) => `${period.year}-${period.half}`;

// O período escolhido nas setas. Fica em arquivo porque cada toque roda o script do zero. Sem escolha, vale o atual.
function readPeriod(data) {
  const saved = readCache(choicePath);
  const periods = periodsOf(data);
  return (saved && periods.find((p) => keyOf(p) === saved.period)) || periods[periods.length - 1];
}

// Quem volta para o período atual quer acompanhar o dia de hoje, então a escolha é apagada.
function saveChoice(data, period) {
  const periods = periodsOf(data);
  const current = keyOf(periods[periods.length - 1]);
  fm.writeString(choicePath, JSON.stringify({ period: period === current ? null : period }));
}
