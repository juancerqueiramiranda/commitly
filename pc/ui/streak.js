// Sequência e chama. Quando a sequência quebra ou volta, a animação espera a pessoa
// abrir o painel: até lá a tela guarda o número que ela viu por último.
const nf = new Intl.NumberFormat("pt-BR");
const plural = (n, one, many) => `${nf.format(n)} ${n === 1 ? one : many}`;

const Streak = (() => {
  const KEY = "commitly-sequencia";
  // No meio da animação, quando a chama já mudou de cor, o número muda junto.
  const TURN_MS = { break: 1400, ignite: 360 };
  const flame = Flame.create($("flame"));
  let current = null;
  let seen = null;
  let turning;

  try { seen = JSON.parse(localStorage.getItem(KEY)); } catch { localStorage.removeItem(KEY); }

  const write = (days) => { $("streak").textContent = `Sequência: ${plural(days, "dia", "dias")}`; };
  const isOpen = () => document.body.classList.contains("open") && !$("board").hidden;

  function reveal() {
    const before = seen.days;
    seen = current;
    localStorage.setItem(KEY, JSON.stringify(seen));
    const changed = (before > 0) !== (seen.days > 0);
    flame.light(seen.days > 0, changed);
    clearTimeout(turning);
    if (changed) turning = setTimeout(() => write(seen.days), TURN_MS[seen.days > 0 ? "ignite" : "break"]);
    else write(seen.days);
  }

  function show(login, days) {
    current = { login, days };
    // Primeira vez ou outra conta: não há o que comparar.
    if (seen?.login !== login) seen = current;
    write(seen.days);
    flame.light(seen.days > 0);
    if (isOpen()) {
      reveal();
      flame.run(true);
    }
  }

  function open(on) {
    if (on && current && !$("board").hidden) reveal();
    if (!on && seen) {
      clearTimeout(turning);
      write(seen.days);
    }
    flame.run(on);
  }

  return { show, open };
})();
