// Jeitos de a chama apagar quando a sequência quebra: extintor e vento.
// Cada cena diz como a chama se comporta e o que aparece atrás e na frente dela, na grade de flame.js.
// `turn` é o instante em que ela já está cinza e o número muda.
const Endings = (() => {
  const TAU = Math.PI * 2;
  const mix = (a, b, t) => a + (b - a) * t;
  const span = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)));
  const smooth = (t) => t * t * (3 - 2 * t);
  const out = (t) => 1 - (1 - t) ** 3;
  const bump = (t, from, to) => Math.sin(Math.PI * span(t, from, to));
  const spring = (p, bounce = 11) => (p >= 1 ? 1 : 1 - Math.exp(-5.5 * p) * Math.cos(p * bounce));
  const hash = (n) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
  const STILL = { tall: 1, wide: 1, fire: 0, sway: 0, lean: 0, burst: -1 };

  // A cena cresce para dar para ver, e volta ao tamanho normal no fim.
  const ZOOM = 1.8;
  const zoom = (t, end) => mix(1, ZOOM, spring(span(t, 0, 0.6), 7) * (1 - smooth(span(t, end - 0.55, end))));

  // Várias bolinhas viram uma forma só: primeiro todas as sombras, depois os meios-tons, depois as luzes.
  function puffs(c, list) {
    for (const [color, size, dx, dy] of [["#9fb5a8", 1, 0, 0], ["#d3e2d9", 0.9, -0.06, -0.12], ["#f9fcfa", 0.6, -0.22, -0.3]]) {
      c.fillStyle = color;
      c.beginPath();
      for (const [x, y, r] of list) {
        if (r < 0.12) continue;
        c.moveTo(x + r, y);
        c.arc(x + r * dx, y + r * dy, r * size, 0, TAU);
      }
      c.fill();
    }
  }
  function gradient(c, x0, y0, x1, y1, ...colors) {
    const fill = c.createLinearGradient(x0, y0, x1, y1);
    colors.forEach((color, i) => fill.addColorStop(i / (colors.length - 1), color));
    return fill;
  }
  function box(c, x, y, w, h, r, fill) {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  }

  // ---------- Extintor ----------
  const NOZZLE = [-3.4, 10];
  const JET = [1.05, 2.15];
  // As bolas mais perto do bico nascem antes, para a nuvem crescer da esquerda para a direita.
  const CLOUD = Array.from({ length: 24 }, (_, i) => {
    const angle = i * 2.4, r = Math.sqrt((i + 0.5) / 24);
    const x = 12.2 + Math.cos(angle) * r * 9.4;
    return { x, y: 11.6 + Math.sin(angle) * r * 10.2, size: 4 + hash(i) * 2, born: 1.16 + (x - 2.8) / 19 * 0.5 + hash(i + 40) * 0.1, gone: 2.7 + (1 - (x - 2.8) / 19) * 0.35 + hash(i + 80) * 0.3 };
  });

  function drawExtinguisher(c, on) {
    c.lineCap = "round";
    c.lineJoin = "round";
    // Mangueira e bico
    c.strokeStyle = "#26302b"; c.lineWidth = 1.9;
    c.beginPath(); c.moveTo(-14.5, 4.6); c.bezierCurveTo(-9, 3, -10.6, 10, -8.6, 10); c.stroke();
    c.strokeStyle = "#5b6a62"; c.lineWidth = 0.5;
    c.beginPath(); c.moveTo(-14, 4.1); c.bezierCurveTo(-8.8, 2.7, -10.2, 9.6, -8.6, 9.6); c.stroke();
    c.fillStyle = gradient(c, 0, 7, 0, 13, "#74857c", "#36423c", "#1f2824");
    c.beginPath(); c.moveTo(-9.4, 9); c.lineTo(-4.4, 7.2); c.quadraticCurveTo(-3.4, 10, -4.4, 12.8); c.lineTo(-9.4, 11); c.closePath(); c.fill();
    // Corpo: brilho na beirada, cor em degradê e sombra do lado direito
    box(c, -20.4, 6.6, 9.8, 15.4, 3.6, "#ffa597");
    box(c, -19.8, 7.2, 9.2, 14.8, 3.2, gradient(c, -20, 0, -10.6, 0, "#fb6354", "#e23c34", "#ab1f22"));
    c.save();
    c.beginPath(); c.roundRect(-19.8, 7.2, 9.2, 14.8, 3.2); c.clip();
    c.fillStyle = gradient(c, -20, 0, -10.6, 0, "#fffaf4", "#ffeddd", "#d9bfae"); c.fillRect(-20, 12.2, 10, 5.4);
    c.fillStyle = "#7d1418"; c.fillRect(-20, 20.4, 10, 2);
    c.restore();
    c.fillStyle = "#24c064";
    c.beginPath(); c.moveTo(-15, 12.6); c.bezierCurveTo(-12.8, 14.6, -13, 17, -15.2, 17); c.bezierCurveTo(-17.4, 17, -17.4, 14.8, -15, 12.6); c.fill();
    box(c, -18.6, 8.4, 1.4, 3, 0.7, "#ffd4cb");
    // Válvula, mostrador e alavanca, que desce enquanto o jato sai
    box(c, -17.4, 3.8, 4.2, 3.6, 1, gradient(c, -17.4, 0, -13.2, 0, "#c3d0c8", "#7d8d85", "#4a5750"));
    c.fillStyle = "#eef6f1"; c.beginPath(); c.arc(-15.3, 5.6, 1.15, 0, TAU); c.fill();
    c.strokeStyle = "#e23c34"; c.lineWidth = 0.45;
    c.beginPath(); c.moveTo(-15.3, 5.6); c.lineTo(-15.3 + 0.8 * Math.cos(-0.6 - on * 2), 5.6 + 0.8 * Math.sin(-0.6 - on * 2)); c.stroke();
    c.strokeStyle = "#4a5750"; c.lineWidth = 1.7;
    c.beginPath(); c.moveTo(-16.6, 4.4); c.lineTo(-20.8, 5); c.stroke();
    c.strokeStyle = "#a9b8b0";
    c.beginPath(); c.moveTo(-15.6, 3.2); c.lineTo(-20.8, 0.9 + on * 2.1); c.stroke();
  }

  const extinguisher = {
    length: 4.7,
    turn: 2.75,
    zoom: (t) => zoom(t, 4.7),
    pose(t) {
      // Ela percebe o extintor e se afasta, tremendo, antes de o jato chegar.
      const fear = smooth(span(t, 0.55, 0.85)), hit = smooth(span(t, 1.15, 1.7));
      const shake = Math.sin(t * 48) * (fear * 0.22 + hit * 0.35);
      if (t < 2) return { ...STILL, fire: 1 - span(t, 1.75, 1.95), sway: 1 - fear * 0.45, tall: 1 + bump(t, 0.45, 0.75) * 0.1 - fear * 0.1 - hit * 0.36, wide: 1 - bump(t, 0.45, 0.75) * 0.06 - hit * 0.08, lean: fear * 2.4 + hit * 2.6 + shake };
      const back = spring(span(t, 2.85, 3.95), 10);
      return { ...STILL, tall: mix(0.54, 1, back), wide: mix(0.92, 1, back), lean: 5 * (1 - smooth(span(t, 2, 2.5))) };
    },
    front(c, t) {
      const list = [];
      // Jato: sai estreito do bico, abre em leque e entra na nuvem.
      for (let i = 0; i < 100; i++) {
        const p = (t - JET[0] - i * (JET[1] - JET[0] - 0.3) / 100) / 0.34;
        if (p <= 0 || p >= 1) continue;
        list.push([mix(NOZZLE[0], 9.5, p ** 0.85), NOZZLE[1] + (hash(i) - 0.5) * 11 * p, 0.8 + p * 3]);
      }
      CLOUD.forEach((b, i) => {
        const grow = spring(span(t, b.born, b.born + 0.55), 8), fade = span(t, b.gone, b.gone + 0.95);
        const drift = out(fade);
        list.push([b.x + Math.sin(t * 2 + i) * 0.45 + drift * (3 + (b.x - 12) * 0.5), b.y - drift * 9 + Math.cos(t * 1.8 + i * 2) * 0.4, b.size * grow * (1 - smooth(fade))]);
      });
      puffs(c, list);
      // Última tossida da chama já cinza.
      const cough = span(t, 3.55, 4.25);
      if (cough > 0 && cough < 1) puffs(c, [[13.4, 1.6 - cough * 6, 1.7 * bump(cough, 0, 1)], [15 + cough, 0.2 - cough * 4.4, 1.1 * bump(cough, 0.1, 1)]]);

      if (t < 0.12 || t > 2.95) return;
      // Chega em dois pulinhos, amassa ao pousar, recua com o jato e vai embora.
      const come = out(span(t, 0.12, 0.72)), leave = smooth(span(t, 2.4, 2.95));
      const on = span(t, 1, 1.08) * (1 - span(t, JET[1] - 0.05, JET[1] + 0.08));
      const hop = Math.abs(Math.sin(come * TAU)) * 4 * (1 - come * 0.55) + Math.abs(Math.sin(leave * TAU)) * 2.6;
      const land = bump(t, 0.68, 0.9) * 0.12 + bump(t, 2.24, 2.44) * 0.1;
      c.save();
      c.translate(-13.1 - (1 - come) * 24 - leave * 25 - on * 0.9 + Math.sin(t * 75) * 0.2 * on, 21.9 - hop);
      c.rotate(-0.1 * on + 0.1 * bump(come, 0, 1) - 0.14 * bump(leave, 0, 1));
      c.scale(1 + land, 1 - land);
      c.translate(15.5, -21.9);
      drawExtinguisher(c, on);
      c.restore();
    },
  };

  // ---------- Vento ----------
  // Cada rajada: quando começa, altura, tamanho do caracol, para que lado enrola, onde termina, grossura e se fica atrás.
  const GUSTS = [
    [0.3, 7, 0.9, 1, 21, 1.5, false],
    [0.42, 17, 0.6, -1, 5, 1, true],
    [1.2, -3.5, 1.05, 1, 14, 1.6, true],
    [1.28, 18.6, 0.75, -1, 23, 1.4, false],
    [1.36, 4.6, 1.2, 1, 27, 2, false],
    [1.5, 11.4, 0.9, -1, 30, 1.7, false],
    [1.62, 0.4, 0.7, 1, 31, 1.2, true],
    [1.72, 15.6, 0.55, 1, 15, 1.1, true],
  ];
  function gust(c, t, [start, y, size, up, end, thick, far]) {
    const p = (t - start) / 1;
    if (p <= 0 || p >= 1) return;
    const points = [];
    for (let i = 0; i <= 44; i++) points.push([mix(-34, end, i / 44), y + Math.sin(i / 44 * 5.5 + y) * 1.1]);
    const [ex, ey] = points.at(-1), r = 3.4 * size;
    for (let i = 1; i <= 36; i++) {
      const a = i / 36 * 5.1, k = r * (1 - i / 36 * 0.58);
      points.push([ex + Math.sin(a) * k, ey - up * (r - Math.cos(a) * k)]);
    }
    const head = Math.ceil(out(Math.min(1, p * 1.7)) * (points.length - 1)), tail = Math.floor(smooth(span(p, 0.22, 0.95)) * points.length);
    const line = points.slice(tail, head + 1);
    if (line.length < 3) return;
    // Fita que nasce fina, engrossa e fecha em ponta redonda.
    const edge = (side) => line.map(([x, y0], i) => {
      const [ax, ay] = line[Math.max(0, i - 1)], [bx, by] = line[Math.min(line.length - 1, i + 1)];
      const d = Math.hypot(bx - ax, by - ay) || 1, k = i / (line.length - 1);
      const w = side * thick / 2 * Math.min(1, k * 1.7) * Math.min(1, line.length / 12);
      return [x - (by - ay) / d * w, y0 + (bx - ax) / d * w];
    });
    c.fillStyle = far ? "#7fcf9f" : "#ecfff4";
    c.beginPath();
    for (const [x, y0] of [...edge(-1), ...edge(1).reverse()]) c.lineTo(x, y0);
    c.fill();
    const [hx, hy] = line.at(-1);
    c.beginPath(); c.arc(hx, hy, thick / 2 * Math.min(1, line.length / 12), 0, TAU); c.fill();
  }

  function drawLeaf(c, x, y, turn, flip) {
    c.save();
    c.translate(x, y);
    c.rotate(turn);
    c.scale(1.25, 1.25 * flip);
    c.fillStyle = "#13803f"; c.beginPath(); c.moveTo(-2.4, 0); c.quadraticCurveTo(0, -2.7, 2.4, 0); c.quadraticCurveTo(0, 2.7, -2.4, 0); c.fill();
    c.fillStyle = "#6fe797"; c.beginPath(); c.moveTo(-2.4, 0); c.quadraticCurveTo(0, -2.7, 2.4, 0); c.closePath(); c.fill();
    c.restore();
  }
  function leaf(c, t, start, y, spin) {
    const p = (t - start) / 0.95;
    if (p > 0 && p < 1) drawLeaf(c, mix(-28, 46, p), y + Math.sin(p * 9) * 2.8, p * spin, 0.45 + 0.55 * Math.abs(Math.cos(p * 8)));
  }

  // O fogo que o vento arranca: gotas grandes que voam deitadas e encolhem.
  const TORN = Array.from({ length: 11 }, (_, i) => ({ at: 1.62 + i * 0.045, x: 13 + hash(i) * 5, y: 5 + hash(i + 9) * 13, r: 1.3 + hash(i + 21) * 1.9, far: 17 + hash(i + 33) * 14 }));
  function torn(c, t) {
    for (const [color, size] of [["#9effbe", 1], ["#2fd267", 0.78]]) {
      c.fillStyle = color;
      for (const b of TORN) {
        const p = (t - b.at) / 0.62;
        if (p <= 0 || p >= 1) continue;
        const r = b.r * (1 - p) ** 0.7 * Math.min(1, p * 7) * size;
        c.save();
        c.translate(b.x + out(p) * b.far, b.y - p * 5 + Math.sin(p * 7 + b.r * 9) * 1.2);
        c.rotate(Math.PI / 2 - 0.25);
        c.beginPath(); c.moveTo(0, r * 2.8); c.bezierCurveTo(r * 0.9, r * 1.2, r, r * 0.2, r, -r * 0.1); c.bezierCurveTo(r, -r * 1.25, -r, -r * 1.25, -r, -r * 0.1); c.bezierCurveTo(-r, r * 0.2, -r * 0.9, r * 1.2, 0, r * 2.8); c.fill();
        c.restore();
      }
    }
  }

  const wind = {
    length: 4.5,
    turn: 1.95,
    zoom: (t) => zoom(t, 4.5),
    pose(t) {
      // Uma brisa só balança. Ela se estica de novo, orgulhosa, e a ventania leva o fogo embora.
      const breeze = bump(t, 0.5, 1.15), proud = bump(t, 1, 1.45), blast = smooth(span(t, 1.42, 1.8));
      if (t < 2.15) {
        const shake = Math.sin(t * 42) * (breeze * 0.35 + blast * 0.7);
        return { ...STILL, fire: 1 - span(t, 1.68, 1.95), sway: 1 - blast * 0.8, tall: 1 - breeze * 0.12 + proud * 0.12 - blast * 0.36, wide: 1 - proud * 0.05 - blast * 0.1, lean: breeze * 5 - proud * 1.2 + blast * 10 + shake };
      }
      // Passada a ventania, volta como uma vara que foi solta.
      const p = span(t, 2.15, 3.7), back = 1 - Math.exp(-5 * p) * (1 - p);
      return { ...STILL, tall: mix(0.64, 1, spring(p, 9)), wide: mix(0.9, 1, back), lean: 10 * Math.exp(-5 * p) * (1 - p) * Math.cos(p * 15) };
    },
    back(c, t) { for (const g of GUSTS) if (g[6]) gust(c, t, g); },
    front(c, t) {
      torn(c, t);
      for (const g of GUSTS) if (!g[6]) gust(c, t, g);
      leaf(c, t, 0.45, 3, 6);
      leaf(c, t, 1.4, 14, -8);
      leaf(c, t, 1.66, -1, 7);
      // Uma folha atrasada cai do lado da chama já apagada.
      const fall = span(t, 2.2, 3.5);
      if (fall > 0) {
        const gone = 1 - smooth(span(t, 3.95, 4.25));
        c.globalAlpha = gone * Math.min(1, fall * 8);
        drawLeaf(c, mix(-9, -3.4, fall) + Math.sin(fall * 9) * 3 * (1 - fall), mix(-9, 20.4, fall ** 1.2), Math.cos(fall * 9) * 0.7 * (1 - fall) - 0.12, 0.62);
        c.globalAlpha = 1;
      }
    },
  };

  return { extinguisher, wind };
})();
if (typeof module !== "undefined") module.exports = Endings;
