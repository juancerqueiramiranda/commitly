// Chama em volta da foto de quem está em primeiro na sequência. Usa as cores e o ritmo de flame.js.
// O app e o site usam este mesmo arquivo (npm run sync).
const FlameRing = (() => {
  // Lado do desenho, igual ao de .ring em ranking.css, e raio do fogo em volta da foto de 38 px.
  const SIZE = 96;
  const RADIUS = 21.6;
  const STEPS = 22;
  // Parte do tempo em que a língua estica; no resto ela solta a ponta e recolhe como elástico.
  const SNAP = 0.62;
  const RIM = "rgb(158, 255, 190)";
  const TOP = "rgb(74, 232, 124)";
  const LOW = "rgb(17, 160, 74)";
  const CORE_TOP = "rgb(226, 255, 236)";
  const CORE_LOW = "rgb(150, 246, 182)";

  // Línguas de fogo, das de trás para a da frente: ângulo a partir do topo, altura,
  // meia largura na base, duração de cada esticada e ritmo próprio.
  const TONGUES = [
    { at: -2, tall: 15, wide: 5.2, beat: 0.7, seed: 6 },
    { at: 2.1, tall: 14, wide: 5, beat: 0.66, seed: 7 },
    { at: -1.32, tall: 20, wide: 6.6, beat: 0.74, seed: 4, sparks: 1.4 },
    { at: 1.42, tall: 19, wide: 6.4, beat: 0.78, seed: 5, sparks: 1.4 },
    { at: -0.66, tall: 25, wide: 8, beat: 0.82, seed: 2, sparks: 1.4 },
    { at: 0.78, tall: 23.5, wide: 7.6, beat: 0.88, seed: 3, sparks: 1.4 },
    { at: 0.06, tall: 32, wide: 10.5, beat: 1, seed: 1, sparks: 1.9 },
  ];

  const hash = (n) => {
    const v = Math.sin(n * 127.1) * 43758.5453;
    return v - Math.floor(v);
  };
  const smooth = (t) => t * t * (3 - 2 * t);
  // Ruído suave entre -1 e 1, para as línguas nunca baterem juntas.
  function noise(x, seed) {
    const i = Math.floor(x), f = smooth(x - i);
    return (hash(i + seed * 57) * (1 - f) + hash(i + 1 + seed * 57) * f) * 2 - 1;
  }

  /** O quanto a língua está esticada e, depois que solta a ponta, há quanto tempo soltou (0 a 1). */
  function lick(t, { beat, seed }) {
    const time = t / beat + seed * 0.37 + noise(t * 0.5, seed) * 0.3;
    const p = time - Math.floor(time);
    const loose = p < SNAP ? -1 : (p - SNAP) / (1 - SNAP);
    const pull = loose < 0 ? smooth(p / SNAP) : Math.exp(-4.5 * loose) * Math.cos(loose * 10);
    return { pull, loose };
  }

  // O meio da língua: nasce para fora da foto, vira para cima e a ponta ondula atrasada.
  function spine({ at, seed }, t, length) {
    let x = Math.sin(at) * RADIUS * 0.74, y = -Math.cos(at) * RADIUS * 0.74;
    return Array.from({ length: STEPS + 1 }, (_, i) => {
      const k = i / STEPS;
      const wave = k ** 1.2 * (Math.sin(t * 7.2 - k * 3.6 + seed * 1.7) * 0.5 + Math.sin(t * 11.3 - k * 5.2 + seed) * 0.18);
      const turn = at * 0.62 * (1 - k) ** 1.5 - Math.sin(at) * 0.3 * k + wave;
      const point = { x, y, turn, k };
      x += Math.sin(turn) * length / STEPS;
      y -= Math.cos(turn) * length / STEPS;
      return point;
    });
  }

  // Traça o contorno de uma língua e devolve onde ficou a ponta.
  function trace(context, tongue, t, pull, size) {
    const points = spine(tongue, t, tongue.tall * size * (0.86 + pull * 0.24));
    const base = tongue.wide * size * (1 - pull * 0.07);
    const edge = (side) => ({ x, y, turn, k }) => {
      const swell = Math.sin(k * 7 - t * 8.3 + tongue.seed + side) * 0.45 * Math.sin(Math.PI * k);
      const half = base * ((1 - k) ** 0.95 * (1 + 0.75 * k) + 0.02) + swell;
      return [x + side * Math.cos(turn) * half, y + side * Math.sin(turn) * half];
    };
    context.beginPath();
    for (const [x, y] of [...points.map(edge(-1)), ...points.map(edge(1)).reverse()]) context.lineTo(x, y);
    context.closePath();
    return points[STEPS];
  }

  function fade(context, from, to, top, low) {
    const fill = context.createLinearGradient(0, from, 0, to);
    fill.addColorStop(0, top);
    fill.addColorStop(1, low);
    return fill;
  }

  // Uma camada da chama: as línguas e o anel, todos da mesma cor, viram uma forma só.
  function layer(context, t, pulls, { color, line, radius = RADIUS, size = 1 }) {
    context.fillStyle = context.strokeStyle = color;
    context.lineWidth = line;
    const tips = TONGUES.map((tongue, i) => {
      const tip = trace(context, tongue, t, pulls[i], size);
      context.fill();
      context.stroke();
      return tip;
    });
    context.beginPath();
    context.arc(0, 0, radius, 0, Math.PI * 2);
    context.fill();
    context.stroke();
    return tips;
  }

  function paint(canvas, t) {
    const context = canvas.getContext("2d");
    const scale = canvas.width / SIZE;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    // O centro da foto fica abaixo do meio: o fogo precisa de mais espaço em cima.
    context.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height * 0.64);
    context.lineJoin = "round";

    const halo = context.createRadialGradient(0, -6, 16, 0, -6, 44);
    halo.addColorStop(0, "rgba(59, 228, 103, .34)");
    halo.addColorStop(1, "rgba(59, 228, 103, 0)");
    context.fillStyle = halo;
    context.fillRect(-SIZE / 2, -SIZE, SIZE, SIZE * 2);

    // O corpo entra um pouco deslocado sobre a cor clara: sobra um fio de luz na beirada.
    const licks = TONGUES.map((tongue) => lick(t, tongue));
    const pulls = licks.map(({ pull }) => pull);
    const tips = layer(context, t, pulls, { color: RIM, line: 2.6 });
    context.save();
    context.translate(0.35, 0.4);
    layer(context, t, pulls, { color: fade(context, -42, 22, TOP, LOW), line: 1.1 });
    context.restore();

    context.fillStyle = TOP;
    TONGUES.forEach(({ sparks }, i) => {
      const { loose } = licks[i];
      if (sparks && loose >= 0) Flame.drop(context, tips[i].x, tips[i].y - 2 - loose * 6, sparks * (1 - loose) ** 0.8);
    });

    const core = { color: fade(context, -30, 20, CORE_TOP, CORE_LOW), line: 0.8, radius: 20, size: 0.62 };
    layer(context, t * 1.1 - 0.14, pulls.map((pull) => pull * 0.7), core);
  }

  /** Anima enquanto o desenho estiver à vista. Escondido ou trocado por outro, para sozinho. */
  function start(canvas) {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const draw = (ms) => {
      const side = Math.round(canvas.getBoundingClientRect().width * window.devicePixelRatio);
      if (!side) return;
      if (canvas.width !== side) canvas.width = canvas.height = side;
      paint(canvas, ms / 1000);
      if (!still.matches) requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }

  return { start, paint, lick };
})();
if (typeof module !== "undefined") module.exports = FlameRing;
