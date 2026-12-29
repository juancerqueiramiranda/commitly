// Chama ao lado da sequência. O calor sobe em ondas: a base puxa, as pontas chegam depois,
// esticam e soltam um pedaço de fogo. Os ritmos não se encontram, então nada se repete.
// O app e o site usam este mesmo arquivo (npm run sync).
const Flame = (() => {
  // Desenho em uma grade de 24 por 24. Cada trecho é uma curva: dois controles e o fim.
  const BASE = 21.8;
  const OUTER = [[12, BASE], [7.2, BASE, 4, 18.8, 4, 14.6], [4, 12, 4.9, 9.9, 6, 8.2], [6.7, 7.2, 7.7, 7.4, 8.1, 8.5], [8.4, 9.3, 9.1, 9.4, 9.5, 8.6], [10.4, 6.8, 10.7, 4.8, 11.3, 2.7], [11.7, 1.5, 13, 1.2, 13.9, 2.1], [17.2, 5.4, 20, 9.8, 20, 14.5], [20, 18.8, 16.8, BASE, 12, BASE]];
  const INNER = [[12.1, 19.7], [9.7, 19.7, 8.1, 18.2, 8.1, 16.1], [8.1, 13.9, 9.9, 12.7, 11.1, 10.9], [11.6, 10.1, 12.6, 10.1, 13.1, 10.9], [14.3, 12.7, 16.1, 14, 16.1, 16.1], [16.1, 18.2, 14.5, 19.7, 12.1, 19.7]];
  const STEPS = 10;
  // Cores acesa e apagada: brilho da beirada, corpo em cima, corpo embaixo, miolo em cima e embaixo.
  const LIT = [[158, 255, 190], [64, 226, 116], [17, 160, 74], [226, 255, 236], [160, 250, 190]];
  const OUT = [[122, 136, 128], [84, 97, 90], [56, 67, 61], [126, 140, 132], [100, 113, 106]];
  const IGNITE = 1.7;
  // Largura do espaço da cena, igual à de .flame.stage em badges.css.
  const STAGE = 144;

  const hash = (x, y) => {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  };
  const mix = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  // Progresso de 0 a 1 entre dois instantes.
  const span = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)));
  // Mola: passa do ponto e volta até assentar.
  const spring = (p, bounce = 13) => (p >= 1 ? 1 : 1 - Math.exp(-5.5 * p) * Math.cos(p * bounce));
  // Sobe até o valor e volta a zero dentro do intervalo.
  const bump = (t, from, to) => Math.sin(Math.PI * span(t, from, to));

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

  // Uma língua estica devagar e, quando a ponta se solta, recolhe como elástico.
  const SNAP = 0.62;
  function lick(t, period, seed) {
    const beat = t / period + noise(t * 0.4, seed) * 0.3;
    const p = beat - Math.floor(beat);
    const loose = p < SNAP ? -1 : (p - SNAP) / (1 - SNAP);
    const pull = loose < 0 ? smooth(p / SNAP) : Math.exp(-4.5 * loose) * Math.cos(loose * 10);
    return { pull, loose };
  }

  // Inclinação da chama em cada altura. O atraso cresce para cima: a ponta faz um S.
  function bend(h, t, sway) {
    const gust = 0.7 + noise(t * 0.7, 2.6) * 0.45;
    return h ** 1.5 * sway * (
      Math.sin(t * 6.1 - h * 3.6) * 2.5 * gust +
      Math.sin(t * 9.7 - h * 5.4 + 1) * 0.9 +
      noise(t * 1.1 - h, 7.3) * 1.6
    );
  }

  function outline(context, points, t, sway, main, side) {
    context.beginPath();
    for (const [x, y] of points) {
      const h = (BASE - y) / BASE;
      // Barrigas de calor que nascem embaixo e sobem pelos lados, uma de cada vez.
      const flank = Math.min(1, Math.max(-1, (x - 12) / 6));
      const swell = Math.sin(h * 7.5 - t * 8.3 + (x > 12 ? 2.3 : 0)) * Math.sin(Math.PI * Math.min(1, h)) * 0.6;
      // A língua menor e a ponta principal esticam em tempos diferentes.
      const inMain = smooth(span(x, 7.6, 9.6));
      const lift = main * inMain * smooth(span(h, 0.5, 0.95)) * 3 + side * (1 - inMain) * smooth(span(h, 0.42, 0.66)) * 2.4;
      context.lineTo(x + bend(h, t, sway) + flank * swell * sway, y - lift * sway);
    }
    context.closePath();
  }

  // Pedaço de fogo solto: uma gota que sobe com o vento e encolhe até sumir.
  function drop(context, x, y, size) {
    if (size < 0.08) return;
    context.beginPath();
    context.moveTo(x, y - size * 1.9);
    context.bezierCurveTo(x + size * 0.5, y - size * 0.9, x + size, y - size * 0.4, x + size, y + size * 0.2);
    context.bezierCurveTo(x + size, y + size * 1.3, x - size, y + size * 1.3, x - size, y + size * 0.2);
    context.bezierCurveTo(x - size, y - size * 0.4, x - size * 0.5, y - size * 0.9, x, y - size * 1.9);
    context.fill();
  }

  // Altura, largura, fogo, vento e inclinação em cada instante.
  function pose(lit, act) {
    if (!act) return { tall: 1, wide: 1, fire: lit ? 1 : 0, sway: lit ? 1 : 0, lean: 0, burst: -1 };
    const { age } = act;

    // Quem apaga a chama é uma cena de endings.js.
    if (act.scene) return act.scene.pose(age);
    // Encolhe tremendo, pega impulso e estoura para cima, jogando gotas de fogo.
    const crouch = smooth(span(age, 0, 0.34));
    const jump = spring(span(age, 0.34, 1.55), 15);
    const shiver = Math.sin(age * 60) * 0.03 * crouch;
    return {
      tall: age < 0.34 ? 1 - crouch * 0.6 + shiver : mix(0.4, 1, jump),
      wide: age < 0.34 ? 1 + crouch * 0.16 - shiver : mix(1.16, 1, jump),
      fire: span(age, 0.3, 0.4), sway: span(age, 0.34, 0.6) * (1 + bump(age, 0.4, 1.5) * 0.35),
      lean: 0, burst: span(age, 0.4, 1.05),
    };
  }

  const rgb = (c) => `rgb(${c.map(Math.round).join()})`;

  // As pontas da cena somem aos poucos, para nada parecer cortado.
  function soften(context, { width, height }) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    const mask = context.createLinearGradient(0, 0, width, 0);
    mask.addColorStop(0, "transparent");
    mask.addColorStop(0.12, "#000");
    mask.addColorStop(0.86, "#000");
    mask.addColorStop(1, "transparent");
    context.globalCompositeOperation = "destination-in";
    context.fillStyle = mask;
    context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = "source-over";
  }

  // O corpo da chama na grade de 24 por 24, já com a transformação da pose. `loose` solta as gotas das pontas.
  function figure(context, t, now, colors, loose) {
    const [rim, top, low, coreTop, coreLow] = colors.map(rgb);
    const fade = (from, to, a, b) => {
      const fill = context.createLinearGradient(0, from, 0, to);
      fill.addColorStop(0, a);
      fill.addColorStop(1, b);
      return fill;
    };
    context.save();

    // As duas pontas, cada uma no seu tempo. A altura cede quando elas esticam, como se tivesse peso.
    const main = lick(t, 1.15, 5), side = lick(t + 0.4, 0.83, 9);
    const weight = main.pull * 0.045 * now.sway;
    context.translate(12, BASE);
    context.transform(now.wide * (1 - weight), 0, -now.lean / BASE, now.tall * (1 + weight), 0, 0);
    context.translate(-12, -BASE);

    context.fillStyle = top;
    if (now.sway > 0.6 && loose) {
      const tip = 12.8 + bend(1, t, now.sway);
      if (main.loose >= 0) drop(context, tip, -0.6 - main.loose * 4.6, 1.5 * (1 - main.loose) ** 0.8);
      if (side.loose >= 0) drop(context, 6.6 + bend(0.7, t, now.sway) - side.loose, 5.4 - side.loose * 5, 1.1 * (1 - side.loose) ** 0.8);
    }
    if (now.burst > 0 && now.burst < 1) {
      for (const [x, y, size] of [[-9.5, 7, 1.7], [9, 9, 1.9], [4, 14, 1.4]]) {
        const p = now.burst;
        drop(context, 12 + x * (1 - (1 - p) ** 2), 13 - y * (1 - (1 - p) ** 2) + p * p * 3, size * (1 - p));
      }
    }

    // O corpo entra um pouco deslocado sobre a cor clara: sobra um fio de luz na beirada.
    outline(context, outer, t, now.sway, main.pull, side.pull);
    context.fillStyle = rim;
    context.fill();
    context.save();
    context.clip();
    context.translate(0.75, 0.55);
    outline(context, outer, t, now.sway, main.pull, side.pull);
    context.fillStyle = fade(2, BASE, top, low);
    context.fill();
    context.restore();

    // O miolo tem ritmo próprio: pulsa mais rápido e responde um pouco depois.
    const beat = Math.sin(t * 7.9) * 0.05 + noise(t * 2.7, 12) * 0.07;
    context.translate(12, 19.7);
    context.scale(1 - beat * 0.6 * now.sway, 1 + (beat + main.pull * 0.07) * now.sway);
    context.translate(-12, -19.7);
    outline(context, inner, t * 1.17 - 0.16, now.sway * 0.62, 0, 0);
    context.fillStyle = fade(10, 20, coreTop, coreLow);
    context.fill();
    context.restore();
  }

  /** A chama acesa em um contexto já posicionado na grade de 24 por 24. */
  const body = (context, t, now) => figure(context, t, now, LIT, true);

  function paint(canvas, t, lit = true, act = null) {
    const context = canvas.getContext("2d");
    // 28 unidades de largura e 32 de altura: a grade mais a folga para o brilho. A cena usa um espaço maior.
    const scene = act?.scene;
    const scale = canvas.width / (scene ? STAGE : 28);
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    if (scene) {
      const zoom = scale * scene.zoom(act.age);
      context.setTransform(zoom, 0, 0, zoom, canvas.width / 2 - 12 * zoom, canvas.height - 10 * scale - BASE * zoom);
    } else context.setTransform(scale, 0, 0, scale, 2 * scale, canvas.height - 25 * scale);

    const now = pose(lit, act);
    const halo = context.createRadialGradient(12, 14, 3, 12, 14, 11);
    halo.addColorStop(0, `rgba(59, 228, 103, ${0.24 * now.fire})`);
    halo.addColorStop(1, "rgba(59, 228, 103, 0)");
    context.fillStyle = halo;
    context.fillRect(-2, -7, 28, 32);

    figure(context, t, now, LIT.map((c, i) => c.map((v, k) => mix(OUT[i][k], v, now.fire))), !(act && lit));
    if (!scene) return;
    scene.front(context, act.age);
    soften(context, canvas);
  }

  // Desenha enquanto ligada. Com o painel fechado ela fica parada e não gasta processador.
  function create(canvas) {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let lit = true;
    let act = null;

    const finish = () => {
      act?.scene?.done?.();
      act = null;
    };
    const draw = (ms) => {
      const now = ms / 1000;
      if (act) {
        act.start ??= now;
        act.age = now - act.start;
        if (still.matches || act.age > (act.scene?.length ?? IGNITE)) finish();
      }
      // A festa do recorde tem paint() próprio: responde se já assumiu o desenho no painel inteiro.
      const wide = act?.scene?.paint, own = wide?.(now, act.age);
      canvas.classList.toggle("stage", Boolean(act?.scene && !wide));
      const box = canvas.getBoundingClientRect();
      const width = Math.round(box.width * window.devicePixelRatio);
      const height = Math.round(box.height * window.devicePixelRatio);
      if (width && height && !own) {
        if (canvas.width !== width) canvas.width = width;
        if (canvas.height !== height) canvas.height = height;
        paint(canvas, now, lit, wide ? null : act);
      }
      // Apagada ela não se mexe, então não precisa de novos quadros.
      frame = still.matches || (!lit && !act) ? 0 : requestAnimationFrame(draw);
    };
    const run = (on) => {
      cancelAnimationFrame(frame);
      frame = on ? requestAnimationFrame(draw) : 0;
      if (on) return;
      finish();
      canvas.classList.remove("stage");
    };
    return {
      run,
      /** Acende ou apaga. `animated` é a cena de endings.js ao apagar, ou `true` ao acender. */
      light(on, animated = null) {
        finish();
        act = animated && on !== lit ? { scene: on ? null : animated, age: 0 } : null;
        lit = on;
      },
      /** Uma cena com a chama acesa: a festa do recorde, de party.js. */
      play(scene) {
        finish();
        act = { scene, age: 0 };
      },
    };
  }

  return { create, paint, body, drop };
})();
if (typeof module !== "undefined") module.exports = Flame;
