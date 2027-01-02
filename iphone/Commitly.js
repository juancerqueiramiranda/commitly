// Commitly: contribuições do GitHub em um widget médio do Scriptable.
// Rode uma vez dentro do app para entrar com o GitHub. O acesso fica no Keychain do iPhone.
// Para ver um ano antigo, toque nas setas do widget. Elas precisam do Scriptable 1.8 ou mais novo.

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

// Medidas que caem em pixels inteiros da tela. Com o Windows em 125%, um quadradinho de 9 vira 11,25 pixels:
// uns saem com 11, outros com 12, e os espaços entre eles também variam.
const Pixels = (() => {
  // `scale` é quantos pixels da tela cabem em 1px. Devolve o quadradinho, o espaço e o passo, na medida original.
  function snap(cell, gap, scale) {
    const space = Math.max(1, Math.round(gap * scale));
    const step = Math.max(space + 1, Math.round((cell + gap) * scale));
    return { cell: (step - space) / scale, gap: space / scale, step: step / scale };
  }

  // O navegador corta as casas finais. Sem esta sobra ínfima, 11 pixels virariam 10,98 e a diferença se somaria.
  const css = (size) => `${(size + 0.002).toFixed(4)}px`;

  return { snap, css };
})();

const ACCESS = "commitly.github";
const PENDING = "commitly.login";
// Client ID do Commitly no GitHub, o mesmo do Windows. É público, não é segredo.
const CLIENT_ID = "Ov23lirm5jcga1gehtlG";
const CODE_URL = "https://github.com/login/device/code";
const TOKEN_URL = "https://github.com/login/oauth/access_token";
const CELL = 8.6;
const GAP = 2;
// Folga em volta da grade, para a borda do dia de hoje não sair cortada.
const EDGE = 2;
const MONTHS_HEIGHT = 13;
// Meio ano ocupa 26 ou 27 semanas; com largura fixa o quadro não muda de lugar ao trocar.
const HALF_WEEKS = 27;
const GREENS = ["#1f2522", "#0e4d2b", "#0b7a3b", "#22b14c", "#3be467"];
const TEXT = new Color("#f1f5f2");
const DIM = new Color("#9aa69e");
const GLASS = new Color("#ffffff", 0.12);
const OFF = new Color("#ffffff", 0.22);
const TODAY = new Color("#ffffff", 0.7);
// Os mesmos desenhos do app no Windows, parados, porque widget não tem animação.
const FLAME = "iVBORw0KGgoAAAANSUhEUgAAACsAAAA2CAYAAABeFWCFAAAPyUlEQVR4AbRZa2xcx3U+M3Ofe3e5XJIrUg+KMi3LokSJtSm7fqkmkMauYkdt0chp2gqpnVgJijSFkSII0ABWH78aoAjQoG6MOE2KtGrUNi2iJjGS2FYTJ3ZsyZZpyXpEb5IixRUfy33cu/cxk3PucpfLl0VZMbWfZu7cM+d8850zcy+XHN7Hn39RL1nPqRd3f1298L2vq5cuf03++Pyz0Y+e+4fKd7fuV/tvOPYNT1jp2g6qg0KC3MUAvqYAfseLvM5hL3fL24Vze8+UL33jxJS1bqW+anbvG1kXVq8FYM8AQGs59PjPJgfh5Ylj8PbMWf1U4dK26dL0M7tzn0/h/RV/3heylGIJ4eMcWFMgQ/7K5Ntwxc0B9kFJBUopM5DBb0W+uXef+qq+UrZ8pYZL2ilgUMN+4DCLdri3TYH8MwXKGvMmYNybgkhKmCUat1KqZNEv/93l4Us9sMKfGyNbI0ab4+AeAYcHxAABBkT/o/vqEMAeBmDJSEk2OH0W/CgAVHMRpFKpigyf2zv2JQdW8LMyslWSaLsHgcSOHhJbtoDYks3y4XW2GD5ri3x6iBO6168xOYi/JFULQQnyQRGkQlUVjtRQLQVQUmpBGPSOernH4wxdhzAGX9aCUsxBoYKkHPSLLSdAbERiE63bRHoGRDoNImsleTqvibTTGWNny44HObBNDBh/c/I0VEJUVQISa4Ca7cetsiph+DePjj7duSyT2Rt8tp3f7Mf6U7GKvE7wIhJEckSs1TR4qdvi+TyIvAnCSmZFcSYUFiLBzX1IRS8GZRgp5yCSEaiaosu0Ukapsud+Efa/+9k7n6wCBgdBwNMDdZJlx+GkHhEkcu76Tk6k7IIUtg3CLmREyZQia5varu4P9HAmHgJg4lxhBIIovC5RWohUSquE3t5dHw/u3qMok7DkzxzZ/agmbpb+7n4kmuU1kk0zkSCSlh6KFCpqF8KYnG4oYWtt3DAibAVPmI7eJto+gVF0L/JhcPIshDJEkdUyQEu8hbUa34+kMvF0+NvzoxkTx+Z4oVntUx1UKD+piRsmn17FqRZrSqbW6Ny2Ub2iFESQyBm6FK6XFK4eCU2Tgum6dltidbPOtY9SrY6UxlHVAHBfLQ0kSYrOAelIYIEMH8y4md8bgD81QCEnHG784AaiwcN8C6CaOSdOeUm3OKU6tRprE0namuAEX2S450mheUqYac41IYWH/aSeMLc4PU9yfAiEKmJv5E5BGL1LrdJpsBBUz1LpZb/yBThjJPuPXhFAx2MDWw54DNEOL190eOvtRrxpqB49XeN6kVItuOtVFdS0SBhC8ABRIdIVicpaYi20pUxuPoaCsZHiOOT9JY4rIrMCRDLYAir5KS1dsvu7z8+KWWXMN2LaQ62dtWI9utoUT2Fb0fS4Fn2hxUqaaZf7XPCKV0RyRFAiac5Dznm7kbLubO77OFesEzcKDE5grZKqjcqtgGStJPDJJtzQf9Jk6XQKj8h+FLNWEnweUWFwIkop70rc4jzS+vD2j61/5Ld/M3X/+oxM2oaoEgyROMcSMEPQ28z2ZptbH1VMsSulHJCyGBCQ3xwk7qGVAFNDdR5J2Qm++YWKJhJufzcbgMOoMHBeVVTjKSRaxrQbmN4703e07Wy683PrrI4DrXrmnzaZGw70JXrvYcqyBFdC+EoEvhSZVNbuS/Z8Emt1vcRn/7Hx0/VzlZjW1FrY1u4taikbtEqpuOt7j2ml5Dpt0NLHT2T5wOEBzt1JTH0+zytc53ZZ42mnw+x1Nv65pVmfxrS2T3j55tdGT2w8cfXifs232v1ACS4MkXJM/RbRuQZV/QiSwVrNweXCGCgMCKr6aKV2KaA9Sj1ns9Q1xm5TIXwu6TiOv7WDFQY2sXqN2kXBTU3wh9rvfsDkxicwiDlRnoZD534Cg7lfwmgx1xVW5Ac1xU2O6naw9vTmpu6nGYM2PHLg9bETQOpS4F8XykHlw8o1NiauTmv5s0O8XqO+ELzDWWU3681/hcs2y6EH/3f+p1DyXZBYSFIqy/ejPzFDa0OKNWfvSG3fo4N+t0QVT05cgNHCNVwfqoXKxmRrLd6Pr6mtja24lRmuYF+y6DjrtHbGk9xmEQtYSktrD7Tf9/ucsV70y4+MvgOuXwGJtUippYBhFN5anA4OpLz0fyVF4qlISaPgl4BsJS4IaBPh5Jp93BKxGhbeu941ziv73ocgsG4tmAbnUbPPTFS1RTfMBHOeYMDYNTcP71y7gI9LOthRZ9qlBAkslDJ9YfpKx+FLR7SjYyfhf08fBkwXWMyANWYbmNiiD1S5YR7NfY9Avq3KC+8HC3TulwSHSlq709y+QzC+HY9f9ubYKQje5SWkEvi4mPPwytAgFColuCt9O3xl21Pwj71/EaMvtRHwhEDCankgC8pWrP5SCtMYQUqOe+Ix/SrP8ASWQDbtGK1W8x8iUchXinBm4hJECw92cl5D7ASlwjeOtHDgk12PQlp3IMI6yBgp+PSG3UDjyBRiMrV5s208NutjWcINtpUguJ0Hoo9HzGRWYBk6aPdQ+LMTQ1Wi5Ow6oJQ/0fUhIKISidZAhJ/c8GhcEjGZ6/i5ng1q4lR8uZk7+ADtadqI76FsDaDTU9cu4sEuqYugNFLtLW41ELCtqRt+o3kT0lSLsD29Ee5p2Qo609DP0j6QxLL3kAreUwigTS6YUlu5EyaNFj29C4f5tFeA8eIkSLSsrhbQGO+g5I3XTDHosFrgye7dIDhfRBSXChzH93Y9DOvtVbP1O+cLneIFfjAO9avN4jiN4zKUvTyRcHSd6f1049L0aFXVhnqJ66vhGlcCzXoSPnPbH4CtmXGdUq3GUBLwOKvDFDp8dtMeyBrNxAzIF2Cg6sIVdqvADtC9d0MgoyxPcEPjjK/GaTCcvxpPglmHS7WWMOB31+2MlUUGyF3OATXGq/r/5LPZSMLj3VjXmoPmONKw8EZyFItAC1mqDaOIcy20LQaQJaOrhUm0Q4dIFjv4ifNfbwUTcFdrD9yb7QWGaY6w6JaGrCsO6Py2pnXwyNr7wOJG7ItiLQc0wM/8uLGtVJx3JVbjyy6YAX4RMVWeiQ3jm0pBfeXUx/mrrVb48Lr7gdLbqODivkJ15yC4gJ3tfbCjdTNuSw51/7FftfR1LQOzNmgEPMXtO+h8zRWnAKXGMZws44xhH1u8iaUIJtfhg2vvgharCYkspne9EUsz4JHO+2C13Vb1i4snv8gFlmwpLtkQkA9nAl8Mhb5NYjobSyBeOa0MPcXqYrveaYe+lo3AGEOy6j2hzU7D7q4HsBx0JKhgXhyMMe96QXyU7RImiHeSUa40tfRkdCKAw86OPoh3P8rQuONvpA/AYHNzF2zNdGNs/KBvih2jRq5xrKGvAR/hjHGbjAteqUq2wYDGCXQCrHWyGOu9q0rZI5h4mnxg7Q58KxHLxqOYCxCFSp7hAGBgQqBUcXEyrjZeIbUIqheELUxoMh1MvbxpKKZgVSKDj+jUgnjIAmNVy24uNmoHTLGyaWjHOZ4s+DwEoHfXumFMGGdii4coZK1mYIzVj6MIKd8MdKHBXe2bYX48mHdNcQlkI4QY13R2kiMlDdcEfhigNfZoKbOopYIxBqTIzeta9UCP4g1Nq+fFo1gwG5dauiaQkcb5i1paTHPAK0T9/bXRkIwJblABrBl8jKqVAWbtFrZIJkKgQJC2qAywR9eIpeJSbJDg4fv888JiZSLrEdn4jMW0k+wLcQ1/cfRCH+fJlQFPjNhyYds4G+8tjLPUta5pJxJJ/ThAHqgMYrKGwLMPV0irWYhy4ME1bxpDqV8LAhXB1fIkiqmuA4jwTfurWlJMF6WhuFTyMgMG9AhFrjgZ66KanXqfymB4ZhwCFSLZWLOban3pw8nchbr/5eJyzoY0W7yGf9sJBZEthOUDVAaOYePkpVeKX+fAz/H3rWLg4omgbhp5/L3t2Ngvl40XZxZU2JJp+mvRHo67yUhqsqT4UGX4ZVzB5NrmVbBUzdTGRmZy8OboaQjkzalbwS+a3x4/B8VKGWJSKGu9bdgzGn55HhrRK5omfDFpKC0yFc+JYkEy9ULP6ltI4MUOZp3R0fbC2ddhBMshwpqLQMb/FrVK4omxGFhu8ULpBf+HZ16tnj4N5GJRZmNxxmYyLc5TdiufNmdVLTQHko9Mj3tD7vDft6dbx9tTrViwyDmuWTWfODqeKOfh4OCP4MrMNYhkBBESkxhgXovHVXUZ8//3ZQAXp0Zx/o9hJn601+LMb2m6bVn/oRnquN6i+4VZVXVpKz5dmQjPlE4NBxA8e99tfRWGm43SgpPqxKlPY/Tr+dDUVfjXo9+D42PnwA0rsboSDWTcU/H/Mr6mvorP56LvwpHhk/Bvb/wAxnCh9C0PKoGfWJV5ra7pryZXmV+Sac8tTrmKapVUNaIpxU386+qoW6wcyb/1z5vWdB3obO3APwYgT1SSCC5EiIqO5q/Bv7/xPPzP4GE4MXYe6BwmQmUkTwugo67gl/H7rwk4NnIavnXkB/CdwZeA3pkjKWNydb9zcRQ+hk9mVyWfUk0yb1ssIm522pf6sK2avQ7JtZyp3DCS57WR8uvF159+sKf/+46VKCNd9KdAkbMFIGXwOyh47eJx+OZrh+Ar//9t+MYvvgv/fewFOHT8J/DtN34Iz/7sO/DMTw/CgaPPw8mr58HD780W+cISwiCAiAQX51ozqc9GWXnBMSqhGyYlcSuEGZlq9eWlypjiJLHVFEpXRvJsabg4rF/+zI5be74smJjCkozQHzlbDFyARAM/CGC6XICz40Nw9NI78PNzb8Fbw2dgaHIMZtwyBGEIMUl0hKRgAbAOwDeEdqa9I7OXr3GPOYYVEyVOxM24OKXGSyW5KpeT3Ak8WYgCaUWh9B0RjfCLxZGWq19evab1cUzLGJa/i3EkAgOR3jcCzAzSWWZuhKVdsC37xTXrmj5idqkzlHrKckwUORG3XLZDrtq6VR4eGJA8h7VAgzXCBWUoYRUCvUu+vH5r80BLU+qLnLPRmDQe1KgMfZA4Eblh4FwIcHLJMowT6Uzijzo3NT3B1/IxIV1FqZ8j2iaJWzpfkYcB9y3sV5wuaLBGuDgeysJkCSdGUqw1Jpr6+Dc3bOh4KJ1OfsoxrUNYHjP4nlnB1AaISEm8QgrYh3mIx/CeVGijAuxVNC4mHNv6Vktr5o/bejt2ZXqNV9Ua4bl4lrphIK0AY18JJHHJeaEkbkfPT0lAonRIcbqgwZxXjI2STVrkpiAyw0C6E5FMODzia8Oxlr7M99vuzezr2pK9O9ve8rFMOrk/5SQOahp/xTbMi7ZuzgguAgL1Lc28jPdeTaIN2dKcjT3Z+9vuaf58uhdethzXI98u7hXzGsbCmB7GdkpeXVHiBnv+UxJRzCz8CgAA///OPwMBAAAABklEQVQDAG4wF2rhFAIeAAAAAElFTkSuQmCC";
const FLAME_OUT = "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";
const CROWN = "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";
const fm = FileManager.local();
const cachePath = fm.joinPath(fm.documentsDirectory(), "commitly.json");
const choicePath = fm.joinPath(fm.documentsDirectory(), "commitly-escolha.json");
const yearPath = (year) => fm.joinPath(fm.documentsDirectory(), `commitly-${year}.json`);

const sleep = (ms) => new Promise((done) => Timer.schedule(ms, false, done));

function readCache(path = cachePath) {
  try { return JSON.parse(fm.readString(path)); } catch (e) { return null; }
}

async function post(url, body, headers) {
  const r = new Request(url);
  r.method = "POST";
  r.timeoutInterval = 15;
  r.headers = { Accept: "application/json", "Content-Type": "application/json", "User-Agent": "commitly-widget", ...headers };
  r.body = JSON.stringify(body);
  const json = await r.loadJSON();
  return { json, status: r.response.statusCode };
}

const query = (token, text = Stats.QUERY) => post("https://api.github.com/graphql", { query: text }, { Authorization: "Bearer " + token });

const yearQuery = (year) =>
  Stats.QUERY.replace("contributionsCollection {", `contributionsCollection(from: "${year}-01-01T00:00:00Z", to: "${year}-12-31T23:59:59Z") {`);

// Quem conectou em uma versão antiga tem só a chave guardada. Ela não renova e não vê as contribuições privadas.
function readAccess() {
  const saved = Keychain.get(ACCESS);
  try { return JSON.parse(saved); } catch (e) { return { token: saved, oldKey: true }; }
}

function saveAccess(json) {
  const access = { token: json.access_token, refresh: json.refresh_token };
  Keychain.set(ACCESS, JSON.stringify(access));
  return access;
}

// O acesso dura 8 horas e cada renovação só vale uma vez. Quem entrou por código renova sem segredo do app.
async function renew(access) {
  // Se o Keychain não aceitar gravar agora, para aqui, antes de gastar a renovação.
  Keychain.set(ACCESS, JSON.stringify(access));
  const { json } = await post(TOKEN_URL, { client_id: CLIENT_ID, grant_type: "refresh_token", refresh_token: access.refresh });
  if (json.access_token) return saveAccess(json);
  if (!json.error) throw new Error("Resposta inesperada do GitHub");
  // Outro widget pode ter renovado ao mesmo tempo: nesse caso, usa o acesso que ele guardou.
  await sleep(2000);
  const current = readAccess();
  return current.token === access.token ? null : current;
}

// Devolve { data, problem }; sem internet usa os últimos dados salvos.
async function load() {
  if (!Keychain.contains(ACCESS)) return { data: null, problem: "no_token" };
  try {
    let access = readAccess();
    let answer = await query(access.token);
    if (answer.status === 401 && access.refresh) {
      access = await renew(access);
      if (access) answer = await query(access.token);
    }
    if (answer.status === 401) return { data: readCache(), problem: "unauthorized" };
    const data = Stats.parse(answer.json);
    fm.writeString(cachePath, JSON.stringify(data));
    return { data, problem: null, token: access.token };
  } catch (e) {
    return { data: readCache(), problem: "offline" };
  }
}

const lastDate = (data) => data.weeks.flat().pop().date;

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

// No toque da seta a resposta vem dos dados salvos, sem esperar a internet.
async function start(action) {
  if (!action) return load();
  const data = readCache();
  if (!data || !data.years || !Keychain.contains(ACCESS)) return load();
  saveChoice(data, action.id);
  const { year } = readPeriod(data);
  return year < Number(lastDate(data).slice(0, 4)) && !readCache(yearPath(year)) ? load() : { data, problem: null, quick: true };
}

// O quadro a mostrar. Sem internet, um ano antigo sai dos dados salvos; sem eles, fica o atual.
async function loadBoard({ data, token, quick }, family) {
  const today = lastDate(data);
  const current = Number(today.slice(0, 4));
  const { year, half } = readPeriod(data);
  const isPast = family !== "small" && year < current;
  let past = null;
  if (isPast && !quick && token) {
    try {
      past = Stats.parse((await query(token, yearQuery(year))).json);
      fm.writeString(yearPath(year), JSON.stringify(past));
    } catch (e) {
      past = null;
    }
  }
  if (isPast && !past) past = readCache(yearPath(year));
  if (!past || past.login !== data.login) {
    const now = periodsOf(data).pop();
    return { ...Calendar.build(data.weeks.flat(), current, today), half: isPast ? now.half : half };
  }
  const board = Calendar.build(past.weeks.flat(), year, today);
  return { ...board, half, longest: Stats.streaks(board.weeks.flat()).longest };
}

// Entrada com o GitHub por código. Entra no widget pelo build.mjs.

function readPending() {
  if (!Keychain.contains(PENDING)) return null;
  const pending = JSON.parse(Keychain.get(PENDING));
  return pending.expires > Date.now() ? pending : null;
}

const savePending = (pending) => Keychain.set(PENDING, JSON.stringify(pending));
async function newCode() {
  const { json } = await post(CODE_URL, { client_id: CLIENT_ID, scope: "read:user" });
  if (!json.user_code) throw new Error("Resposta inesperada do GitHub");
  const pending = { device: json.device_code, code: json.user_code, interval: json.interval || 5, expires: Date.now() + json.expires_in * 1000 };
  savePending(pending);
  return pending;
}

// Pergunta algumas vezes se a pessoa já confirmou. Devolve "done", "waiting" ou "failed".
async function checkLogin(pending, tries) {
  for (let i = 0; i < tries; i++) {
    await sleep(pending.interval * 1000);
    let json;
    try {
      ({ json } = await post(TOKEN_URL, { client_id: CLIENT_ID, device_code: pending.device, grant_type: "urn:ietf:params:oauth:grant-type:device_code" }));
    } catch (e) {
      continue; // A conexão cai quando o iPhone troca de app.
    }
    if (json.access_token) {
      saveAccess(json);
      Keychain.remove(PENDING);
      return "done";
    }
    if (json.error === "slow_down") {
      pending.interval = json.interval || pending.interval + 5;
      savePending(pending);
    } else if (json.error !== "authorization_pending") {
      Keychain.remove(PENDING);
      return "failed";
    }
  }
  return "waiting";
}

async function showCode(code, note) {
  const a = new Alert();
  a.title = code;
  a.message = note;
  a.addAction("Copiar e abrir o GitHub");
  a.addAction("Já confirmei");
  a.addCancelAction("Cancelar");
  return a.presentAlert();
}

// O código fica guardado: se o iPhone fechar o Scriptable no meio, a próxima abertura continua dali.
async function signIn(why = "") {
  let note = why + "Cole este código no GitHub e confirme. Depois volte para o Scriptable.";
  let pending = readPending();
  let state = pending ? await checkLogin(pending, 1) : "waiting";
  while (state !== "done") {
    if (state === "failed") note = "A entrada foi recusada ou o código venceu. Use este novo.";
    if (state === "failed" || !pending || pending.expires <= Date.now()) pending = await newCode();
    const choice = await showCode(pending.code, note);
    if (choice === -1) return false;
    if (choice === 0) {
      Pasteboard.copy(pending.code);
      Safari.open("https://github.com/login/device");
    }
    state = await checkLogin(pending, choice === 0 ? 3 : 1);
    note = "O GitHub ainda não confirmou. Cole este código lá e depois volte para o Scriptable.";
  }
  return true;
}

async function tell(message) {
  const a = new Alert();
  Object.assign(a, { title: "Não deu para entrar", message });
  a.addCancelAction("Fechar");
  await a.presentAlert();
}

// A data no fuso do iPhone, no mesmo formato que o GitHub usa.
function localDate(date) {
  const two = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

// O quadro tem a mesma medida em qualquer período. O widget pequeno fica sem os meses.
function gridImage(weeks, withMonths) {
  const { cell, gap, step } = Pixels.snap(CELL, GAP, Device.screenScale());
  const round = cell / 4;
  const columns = withMonths ? Math.max(HALF_WEEKS, weeks.length) : weeks.length;
  const above = withMonths ? MONTHS_HEIGHT : 0;
  const today = localDate(new Date());
  const ctx = new DrawContext();
  ctx.size = new Size(columns * step - gap + 2 * EDGE, above + 7 * step - gap + 2 * EDGE);
  ctx.opaque = false;
  ctx.respectScreenScale = true;
  if (withMonths) {
    ctx.setFont(Font.systemFont(9));
    ctx.setTextColor(DIM);
    for (const m of Stats.months(weeks)) ctx.drawText(m.label, new Point(EDGE + m.week * step, 0));
  }
  weeks.forEach((week, x) => week.forEach((d) => {
    const left = EDGE + x * step;
    const top = above + EDGE + d.weekday * step;
    const p = new Path();
    p.addRoundedRect(new Rect(left, top, cell, cell), round, round);
    ctx.addPath(p);
    ctx.setFillColor(new Color(GREENS[d.level]));
    ctx.fillPath();
    // Com dados salvos de outro dia, hoje ainda está entre os dias que não chegaram.
    if (d.date !== today || d.future) return;
    const border = new Path();
    border.addRoundedRect(new Rect(left - 1, top - 1, cell + 2, cell + 2), 3.3, 3.3);
    ctx.addPath(border);
    ctx.setStrokeColor(TODAY);
    ctx.setLineWidth(0.6);
    ctx.strokePath();
  }));
  return ctx.getImage();
}

function label(stack, text, font, color) {
  const t = stack.addText(text);
  t.font = font;
  t.textColor = color;
  t.lineLimit = 1;
  t.minimumScaleFactor = 0.7;
  return t;
}

function badge(stack, icon, height, text, font) {
  const image = Image.fromData(Data.fromBase64String(icon));
  const picture = stack.addImage(image);
  picture.imageSize = new Size(height * image.size.width / image.size.height, height);
  stack.addSpacer(4);
  label(stack, text, font, TEXT);
}

// Um lado do seletor. Nas pontas da lista a seta fica apagada e não responde.
function arrow(stack, text, name, period) {
  const side = stack.addStack();
  side.size = new Size(30, 20);
  side.centerAlignContent();
  label(side, text, Font.semiboldSystemFont(15), period ? TEXT : OFF);
  if (period) side.setAction(name, { id: keyOf(period) });
}

// Setas para trocar de período sem sair da Tela de Início.
function periodSwitch(stack, periods, shown) {
  const at = periods.findIndex((p) => keyOf(p) === keyOf(shown));
  const box = stack.addStack();
  box.centerAlignContent();
  box.backgroundColor = GLASS;
  box.cornerRadius = 10;
  arrow(box, "‹", "Seis meses antes", periods[at - 1]);
  label(box, `${shown.half === 1 ? "jan–jun" : "jul–dez"} ${shown.year}`, Font.semiboldSystemFont(11), TEXT);
  arrow(box, "›", "Seis meses depois", periods[at + 1]);
}

function buildWidget({ data, problem, board }, family) {
  const w = new ListWidget();
  const bg = new LinearGradient();
  bg.colors = [new Color("#0b0d0c"), new Color("#0b0d0c"), new Color("#0a5c2c")];
  bg.locations = [0, 0.62, 1];
  w.backgroundGradient = bg;
  w.setPadding(10, 14, 11, 14);
  w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);

  if (!data) {
    label(w, "Commitly", Font.semiboldSystemFont(15), TEXT);
    w.addSpacer(6);
    const t = label(w, problem === "offline" ? "Sem conexão com o GitHub." : "Toque para entrar com o GitHub.", Font.systemFont(13), DIM);
    t.lineLimit = 3;
    if (problem !== "offline") w.url = URLScheme.forRunningScript();
    return w;
  }

  const small = family === "small";
  const nf = (n) => n.toLocaleString("pt-BR");
  const days = (n) => `${n} ${n === 1 ? "dia" : "dias"}`;
  // O app do GitHub não mostra o gráfico. Com "tab=overview" ele não captura o link, que abre no navegador.
  w.url = problem === "unauthorized" ? URLScheme.forRunningScript() : `https://github.com/${data.login}?tab=overview`;

  const top = w.addStack();
  top.centerAlignContent();
  label(top, data.name, Font.semiboldSystemFont(13), TEXT);
  if (!small) {
    top.addSpacer();
    // O Scriptable antigo não tem botão: fica só a metade atual.
    const periods = periodsOf(data);
    const canSwitch = typeof top.setAction === "function" && periods.length > 1;
    label(top, canSwitch ? `${nf(board.total)} no ano` : `${nf(board.total)} em ${board.year}`, Font.systemFont(11), DIM);
    if (canSwitch) {
      top.addSpacer(8);
      periodSwitch(top, periods, board);
    }
  }
  // Só um ano antigo traz o próprio recorde.
  const past = board.longest !== undefined;
  w.addSpacer(5 - EDGE);
  const img = w.addImage(gridImage(small ? Calendar.recent(board.weeks, 10) : Calendar.half(board.weeks, board.half), !small));
  img.centerAlignImage();
  w.addSpacer(5 - EDGE);

  const bottom = w.addStack();
  bottom.centerAlignContent();
  const warn = { offline: "Sem conexão", unauthorized: "Toque para entrar" }[problem];
  const flame = data.current > 0 ? FLAME : FLAME_OUT;
  badge(bottom, flame, 17, small ? days(data.current) : `Sequência: ${days(data.current)}`, Font.mediumSystemFont(11));
  bottom.addSpacer();
  if (warn && !small) label(bottom, warn, Font.systemFont(11), TEXT);
  else badge(bottom, CROWN, 13, small ? nf(data.longest) : past ? `Recorde de ${board.year}: ${days(board.longest)}` : `Recorde: ${days(data.longest)}`, Font.systemFont(11));
  return w;
}

const action = args.widgetAction;
const inWidget = config.runsInWidget || Boolean(action);
let result = await start(action);
const oldKey = !inWidget && Keychain.contains(ACCESS) && readAccess().oldKey;
if (!inWidget && (oldKey || result.problem === "no_token" || result.problem === "unauthorized")) {
  try {
    const why = oldKey ? "Sua chave antiga pode deixar de fora os repositórios privados. " : "";
    if (await signIn(why)) result = await load();
  } catch (e) {
    await tell("Sem conexão com o GitHub. Tente de novo em instantes.");
  }
}
if (result.data) result.board = await loadBoard(result, config.widgetFamily);
const widget = buildWidget(result, config.widgetFamily);
if (inWidget) Script.setWidget(widget);
else await widget.presentMedium();
Script.complete();
