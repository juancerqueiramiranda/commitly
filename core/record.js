// Tempos da festa do recorde, em duas partes. Primeiro o fogo: cada dia da sequência sai do seu
// quadradinho e entra na chama, que cresce e conta junto. Depois o recorde: a chama volta para o
// quadro, a coroa cai no lugar dela e o recorde sobe. O desenho fica em party.js.
const RecordScene = (() => {
  // Até BEGIN o painel fica como sempre, para a pessoa ver de onde tudo sai.
  const BEGIN = 0.55, START = 1.05, FLY = 0.6, PAUSE = 1.05, DROP = 0.88, HOLD = 1.75, HOME = 0.65;
  // Mais quadradinhos que isso viram um enxame: a contagem pula de alguns em alguns dias.
  const MOST = 26;
  const mix = (a, b, t) => a + (b - a) * t;
  const span = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)));
  const smooth = (t) => t * t * (3 - 2 * t);
  // Mola: passa do ponto e volta até assentar.
  const spring = (p, bounce = 12) => (p >= 1 ? 1 : 1 - Math.exp(-5.5 * p) * Math.cos(p * bounce));
  // Balanço que começa do zero e morre.
  const ring = (age, decay, speed) => (age > 0 ? Math.exp(-age * decay) * Math.sin(age * speed) : 0);

  function create(days) {
    const before = days - 1;
    const sparks = Math.min(before, MOST);
    const rush = sparks > 1 ? Math.min(1.2, sparks * 0.11) : 0;
    // Os primeiros saem devagar e os últimos quase juntos. `day` conta a partir de 1.
    const flights = Array.from({ length: sparks }, (_, i) => {
      const p = sparks > 1 ? i / (sparks - 1) : 1;
      const from = START + rush * (1 - (1 - p) ** 1.7);
      return { day: Math.round(mix(1, before, p)), from, to: from + FLY };
    });
    const ready = flights.length ? flights.at(-1).to : START;
    // O de hoje sobe devagar, para um instante no alto e mergulha.
    const last = { day: days, from: ready, to: ready + 0.8 };
    const turn = last.to, swap = turn + PAUSE, land = swap + DROP, leave = land + HOLD, length = leave + HOME;

    const count = (t) => (t >= turn ? days : flights.findLast((flight) => t >= flight.to)?.day ?? 0);

    // 0 é o lugar no quadro, 1 é o meio do painel.
    const away = (t) => smooth(span(t, BEGIN, START + 0.1)) * (1 - smooth(span(t, swap, swap + 0.55)));

    // Tamanho da chama grande: cresce com cada dia e estoura no último.
    function size(t) {
      const fed = flights.reduce((sum, { to }) => sum + (t > to ? spring(span(t, to, to + 0.4), 9) : 0), 0) / (sparks || 1);
      return mix(mix(0.62, 0.82, fed), 1, t > turn ? spring(span(t, turn, turn + 1), 11) : 0);
    }

    function pose(t) {
      const crouch = smooth(span(t, turn - 0.3, turn - 0.02)) * (1 - span(t, turn, turn + 0.07));
      const jump = ring(t - turn, 4.2, 15);
      // Cada dia que chega dá um empurrão.
      const gulp = Math.min(1, flights.reduce((sum, { to }) => sum + ring(t - to, 13, 22), 0));
      return {
        tall: 1 - crouch * 0.2 + jump * 0.26 + gulp * 0.09,
        wide: 1 + crouch * 0.13 - jump * 0.12 - gulp * 0.05,
        fire: 1, lean: 0, burst: -1,
        sway: mix(0.8, 1, span(t, turn, turn + 0.3)) * (1 - crouch * 0.6),
      };
    }

    // A coroa pega impulso no quadro, sobe girando de leve depois que a chama saiu, cai com peso e volta no fim.
    function crown(t) {
      const go = span(t, swap + 0.2, land), back = smooth(span(t, leave, length)), age = t - land;
      const at = smooth(Math.min(1, go * 1.25)) * (1 - back);
      const squash = ring(age, 5.5, 17);
      return {
        at,
        // Sobe rápido, para no alto e despenca.
        lift: go < 1 ? (go < 0.6 ? Math.sin(go / 0.6 * Math.PI / 2) : 1 - ((go - 0.6) / 0.4) ** 2) * 46 : Math.sin(Math.PI * back) * 12,
        tilt: go < 1 ? Math.sin(go * Math.PI) * -0.3 : ring(age, 5, 13) * 0.05,
        wide: 1 + squash * 0.16, tall: 1 - squash * 0.22,
        // As bolinhas chegam atrasadas, uma depois da outra.
        balls: [0.03, 0.07, 0.11].map((late) => ring(age - late, 5, 17) * 4.5),
        // As pedras acendem da esquerda para a direita e a do centro por último.
        lit: [0.12, 0.24, 0.36, 0.5].map((late) => span(age, late, late + 0.1) * mix(1, 0.35, smooth(span(age, late + 0.1, late + 0.8))) * (1 - back)),
        sweep: span(age, 0.45, 1.15),
        glow: smooth(span(age, 0, 0.18)) * (1 - back),
      };
    }

    return { days, flights, last, begin: BEGIN, start: START, turn, swap, land, leave, length, count, away, size, pose, crown };
  }

  return { create };
})();
if (typeof module !== "undefined") module.exports = RecordScene;
