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
if (typeof module !== "undefined" && module.exports) module.exports = Pixels;
