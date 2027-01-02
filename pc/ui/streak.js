// Sequência, chama e recorde. Quando a sequência quebra, volta ou passa do recorde, a animação
// espera a pessoa abrir o painel: até lá a tela guarda os números que ela viu por último.
const nf = new Intl.NumberFormat("pt-BR");
const plural = (n, one, many) => `${nf.format(n)} ${n === 1 ? one : many}`;

const Streak = (() => {
  const KEY = "commitly-sequencia";
  const LAST = "commitly-apagou-com";
  // No meio da animação, quando a chama já mudou de cor, o número muda junto.
  const IGNITE_TURN = 0.36;
  const flame = Flame.create($("flame"));
  const button = Flame.create($("streaks-flame"));
  let current = null;
  let seen = null;
  let turning;
  let past = null;

  try { seen = JSON.parse(localStorage.getItem(KEY)); } catch { localStorage.removeItem(KEY); }

  const write = ({ days, record }) => {
    $("streak").textContent = `Sequência: ${plural(days, "dia", "dias")}`;
    $("record").textContent = past
      ? `Recorde de ${past.year}: ${plural(past.longest, "dia", "dias")}`
      : `Recorde: ${plural(record, "dia", "dias")}`;
  };
  const isOpen = () => document.body.classList.contains("open") && !$("board").hidden;

  // Extintor e vento se revezam: cada sequência quebrada usa um.
  function ending() {
    const name = localStorage.getItem(LAST) === "extinguisher" ? "wind" : "extinguisher";
    localStorage.setItem(LAST, name);
    return Endings[name];
  }

  function celebrate(record) {
    flame.play(Party.scene(seen.days, record, () => {
      write(seen);
      $("record").classList.add("new-record");
    }));
  }

  function reveal() {
    const before = seen;
    seen = current;
    localStorage.setItem(KEY, JSON.stringify(seen));
    const lit = seen.days > 0;
    const changed = (before.days > 0) !== lit;
    const party = seen.leading && !before.leading;
    const scene = changed && !lit ? ending() : null;
    flame.light(lit, scene ?? (changed && !party));
    clearTimeout(turning);
    if (party) return celebrate(before.record);
    if (changed) turning = setTimeout(() => write(seen), (scene?.turn ?? IGNITE_TURN) * 1000);
    else write(seen);
  }

  function show(login, days, record) {
    const known = seen?.login === login && seen.record !== undefined;
    // Passou do recorde que ela viu. Nos dias seguintes continua na frente, sem festa de novo.
    const leading = days > 0 && days === record && (known ? seen.leading || days > seen.record : true);
    current = { login, days, record, leading };
    // Primeira vez ou outra conta: não há o que comparar.
    if (seen?.login !== login) seen = current;
    else if (!known) seen = { ...seen, record, leading };
    write(seen);
    flame.light(seen.days > 0);
    if (isOpen()) {
      reveal();
      flame.run(true);
      button.run(true);
    }
  }

  function open(on) {
    if (on && current && !$("board").hidden) reveal();
    // Fechar no meio da festa termina a cena, que escreve os números; por isso vem antes da limpeza.
    flame.run(on);
    button.run(on);
    if (!on && seen) {
      clearTimeout(turning);
      $("record").classList.remove("new-record");
      write(seen);
    }
  }

  /** Em um ano antigo o recorde à vista é o dele. Com null, volta o dos últimos 12 meses. */
  function showPast(board) {
    if (past === board) return;
    past = board;
    if (seen) write(seen);
  }

  return { show, open, past: showPast };
})();
