// Chama ao lado da sequência. O contorno é um desenho fixo, deformado por ruído que sobe:
// por isso ela ondula como fogo e nunca repete o movimento.
// O app e o site usam este mesmo arquivo (npm run sync).
const Flame = (() => {
  // Desenho em uma grade de 24 por 24. Cada trecho é uma curva: dois controles e o fim.
  const BASE = 22.5;
  const OUTER = [[12, BASE], [6.9, BASE, 3.7, 19.2, 3.7, 14.9], [3.7, 11.7, 5.3, 9.6, 6.7, 7.2], [7.1, 9.1, 7.9, 10.4, 9.3, 11.1], [8.9, 7.2, 10.5, 3.5, 13.8, .8], [13.7, 4.2, 15.1, 6.2, 17, 8.5], [19, 10.9, 20.3, 12.7, 20.3, 15.1], [20.3, 19.3, 17.1, BASE, 12, BASE]];
  const INNER = [[12.1, BASE], [9.3, BASE, 7.4, 20.7, 7.4, 18.3], [7.4, 15.5, 10.5, 14, 11.5, 10.3], [14.3, 12.3, 16.7, 15.3, 16.7, 18.2], [16.7, 20.7, 14.9, BASE, 12.1, BASE]];
  const STEPS = 12;

  const hash = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);

  // Ruído suave entre -1 e 1.
  function noise(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y);
    const fx = smooth(x - ix), fy = smooth(y - iy);
    const top = mix(hash(ix, iy), hash(ix + 1, iy), fx);
    const low = mix(hash(ix, iy + 1), hash(ix + 1, iy + 1), fx);
    return mix(top, low, fy) * 2 - 1;
  }

  // Transforma as curvas em pontos próximos, que podem ser deformados um a um.
  function trace([start, ...curves]) {
    let [x, y] = start;
    return curves.flatMap(([ax, ay, bx, by, cx, cy]) => {
      const points = Array.from({ length: STEPS }, (_, i) => {
        const t = (i + 1) / STEPS, r = 1 - t;
        const at = (p, a, b, c) => r * r * r * p + 3 * r * r * t * a + 3 * r * t * t * b + t * t * t * c;
        return [at(x, ax, bx, cx), at(y, ay, by, cy)];
      });
      [x, y] = [cx, cy];
      return points;
    });
  }
  const outer = trace(OUTER), inner = trace(INNER);

  // A base fica firme. Quanto mais alto o ponto, mais ele balança e estica.
  function shape(context, points, t, force) {
    context.beginPath();
    for (const [x, y] of points) {
      const h = (BASE - y) / BASE;
      const sway = noise(h * 2.1 - t * 1.7, 4.2) * 4.2 + noise(h * 4.6 - t * 3.1, 8.8) * 1.5;
      const stretch = noise(x * 0.23, t * 2.1) * 3 - 0.2;
      context.lineTo(x + sway * h ** 1.35 * force, y - stretch * h ** 1.2 * force);
    }
    context.closePath();
    context.fill();
  }

  function gradient(context, from, to, stops) {
    const fill = context.createLinearGradient(0, from, 0, to);
    stops.forEach((color, i) => fill.addColorStop(i / (stops.length - 1), color));
    return fill;
  }

  function paint(canvas, t) {
    const context = canvas.getContext("2d");
    // 28 unidades de largura e 32 de altura: a grade mais a folga para o brilho e a ponta.
    const scale = canvas.width / 28;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    context.setTransform(scale, 0, 0, scale, 2 * scale, canvas.height - 25 * scale);

    const pulse = 0.26 + noise(t * 2.3, 1) * 0.06;
    const halo = context.createRadialGradient(12, 14, 2, 12, 14, 11);
    halo.addColorStop(0, `rgba(59, 228, 103, ${pulse})`);
    halo.addColorStop(1, "rgba(59, 228, 103, 0)");
    context.fillStyle = halo;
    context.fillRect(-2, -7, 28, 32);

    context.fillStyle = gradient(context, 1, BASE, ["#0a7d3c", "#18b050", "#35dc6c"]);
    shape(context, outer, t, 1);
    context.fillStyle = gradient(context, 10, BASE, ["#46e87a", "#9dffbe", "#ecfff2"]);
    context.translate(0, -1.1);
    shape(context, inner, t + 0.12, 1.1);
  }

  // Desenha enquanto ligada. Com o painel fechado ela fica parada e não gasta processador.
  function create(canvas) {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;

    const draw = (now) => {
      const box = canvas.getBoundingClientRect();
      const width = Math.round(box.width * window.devicePixelRatio);
      const height = Math.round(box.height * window.devicePixelRatio);
      if (width && height) {
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        paint(canvas, now / 1000);
      }
      frame = still.matches ? 0 : requestAnimationFrame(draw);
    };
    return {
      run(on) {
        cancelAnimationFrame(frame);
        frame = on ? requestAnimationFrame(draw) : 0;
      },
    };
  }

  return { create, paint };
})();
if (typeof module !== "undefined") module.exports = Flame;
