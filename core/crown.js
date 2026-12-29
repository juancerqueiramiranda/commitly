// Coroa do recorde em canvas, com o mesmo desenho do SVG do quadro (grade de 48 por 42).
// Serve para a festa do recorde, onde ela aparece grande.
const Crown = (() => {
  const SHAPE = "M8.8 34L4.9 15.8C4.4 12.9 7.6 11.4 9.6 13.4L14.8 18.6C16 19.8 17.9 19.5 18.7 18L21.9 11.3C22.8 9.5 25.2 9.5 26.1 11.3L29.3 18C30.1 19.5 32 19.8 33.2 18.6L38.4 13.4C40.4 11.4 43.6 12.9 43.1 15.8L39.2 34Z";
  const GEM = "M22.3 18.9C23.2 17.8 24.8 17.8 25.7 18.9L29 22.9C29.7 23.8 29.7 25 29 25.9L25.7 29.9C24.8 31 23.2 31 22.3 29.9L19 25.9C18.3 25 18.3 23.8 19 22.9Z";
  const GLINT = "M21.3 23.6L23.3 21.1C23.9 20.4 24.8 21.2 24.3 21.9L22.4 24.4C21.8 25.1 20.7 24.4 21.3 23.6Z";
  const BALLS = [[6.2, 10.8, 3.5], [24, 6.2, 4.2], [41.8, 10.8, 3.5]];
  /** Centro e pé da coroa na grade, para quem posiciona. */
  const MIDDLE = 24, FOOT = 39.5;
  let paths = null;

  function blend(gradient, stops) {
    stops.forEach(([at, color]) => gradient.addColorStop(at, color));
    return gradient;
  }

  function stone(context, x, y, radius, lit, draw) {
    if (lit > 0) {
      const reach = radius * 3.2;
      context.fillStyle = blend(context.createRadialGradient(x, y, radius * 0.4, x, y, reach), [[0, `rgba(120, 255, 170, ${0.85 * lit})`], [1, "rgba(77, 255, 147, 0)"]]);
      context.fillRect(x - reach, y - reach, reach * 2, reach * 2);
    }
    context.fillStyle = blend(context.createRadialGradient(x - radius * 0.3, y - radius * 0.4, 0, x, y, radius * 1.5), [[0, lit > 0.3 ? "#d9ffe6" : "#8dffb4"], [0.5, lit > 0.3 ? "#4bf08c" : "#2bcf6b"], [1, "#0a8a41"]]);
    draw();
  }

  /**
   * `sweep` (0 a 1) é a faixa de luz que atravessa o metal, `lift` a altura das bolinhas, que chegam
   * atrasadas, e `lit` o brilho de cada pedra: esquerda, meio de cima, direita e a do centro.
   */
  function paint(context, { sweep = 0, lift = [0, 0, 0], lit = [0, 0, 0, 0] } = {}) {
    paths ??= { shape: new Path2D(SHAPE), gem: new Path2D(GEM), glint: new Path2D(GLINT) };
    context.fillStyle = "#fff0bd";
    context.fill(paths.shape);
    context.save();
    context.clip(paths.shape);
    context.translate(1.3, 1.5);
    context.fillStyle = blend(context.createLinearGradient(0, 10, 0, 34), [[0, "#ffdf7e"], [1, "#f3ab2e"]]);
    context.fill(paths.shape);
    if (sweep > 0 && sweep < 1) {
      const x = -22 + sweep * 78;
      context.fillStyle = "rgba(255, 255, 255, .6)";
      context.beginPath();
      [[x + 6, 4], [x + 15, 4], [x + 9, 40], [x, 40]].forEach(([a, b]) => context.lineTo(a, b));
      context.fill();
    }
    context.restore();
    context.fillStyle = blend(context.createLinearGradient(0, 31, 0, 39.5), [[0, "#ffd76a"], [0.3, "#e8982a"], [1, "#c97716"]]);
    context.beginPath();
    context.roundRect(7, 31, 34, 8.5, 4.2);
    context.fill();
    stone(context, 24, 24.4, 6, lit[3] * 0.5, () => context.fill(paths.gem));
    context.fillStyle = "#e9fff1";
    context.fill(paths.glint);
    BALLS.forEach(([x, y, radius], i) => {
      const at = y - lift[i];
      stone(context, x, at, radius, lit[i], () => { context.beginPath(); context.arc(x, at, radius, 0, Math.PI * 2); context.fill(); });
      context.fillStyle = "#e9fff1";
      context.beginPath();
      context.arc(x - radius * 0.3, at - radius * 0.31, radius * 0.29, 0, Math.PI * 2);
      context.fill();
    });
  }

  return { paint, MIDDLE, FOOT };
})();
if (typeof module !== "undefined") module.exports = Crown;
