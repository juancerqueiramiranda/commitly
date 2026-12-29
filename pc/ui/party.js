// Festa do recorde no painel inteiro. Primeiro o fogo: os dias voam dos quadradinhos para a chama e a
// sequência conta. Depois o recorde: a coroa cai no meio e o número antigo dá lugar ao novo.
// Os tempos vêm de record.js.
const Party = (() => {
  // Largura do painel sem o zoom do tamanho menor, e onde a chama grande fica em pé.
  const WIDE = 634, GROUND = 182, BIG = 6.4, BASE = 21.8, REGAL = 2.75;
  const TAU = Math.PI * 2;
  const canvas = $("party"), context = canvas.getContext("2d"), panel = $("board"), badge = $("flame"), jewel = panel.querySelector(".crown");
  const GREEN = { light: "59, 228, 103", spark: ["#c9ffdb", "#4bf08c"], number: ["#d9ffe6", "#3be467"], label: "#7df5a3" };
  const GOLD = { light: "255, 196, 84", spark: ["#ffe9a8", "#ffc548"], number: ["#fff0bd", "#f7b23a"], label: "#ffd766" };
  const mix = (a, b, t) => a + (b - a) * t;
  const span = (t, from, to) => Math.min(1, Math.max(0, (t - from) / (to - from)));
  const smooth = (t) => t * t * (3 - 2 * t);
  const out = (t) => 1 - (1 - t) ** 3;
  const spring = (p, bounce = 10) => (p >= 1 ? 1 : 1 - Math.exp(-6 * p) * Math.cos(p * bounce));
  const hash = (n) => { const s = Math.sin(n * 127.1 + 3.7) * 43758.5453; return s - Math.floor(s); };
  const font = (size, weight) => { context.font = `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`; };

  // Fagulhas do estouro e as que continuam subindo por um tempo.
  const EMBERS = Array.from({ length: 46 }, (_, i) => {
    const burst = i < 22, angle = -Math.PI / 2 + (i / 21 - 0.5) * 3.9, speed = 230 + hash(i + 40) * 230;
    return {
      burst, x: burst ? 0 : (hash(i) - 0.5) * 110, y: burst ? -58 : -hash(i + 9) * 70,
      vx: burst ? Math.cos(angle) * speed : (hash(i + 20) - 0.5) * 24, vy: burst ? Math.sin(angle) * speed : -46 - hash(i + 40) * 50,
      from: burst ? 0 : 0.15 + hash(i + 60) * 1.5, life: burst ? 0.6 + hash(i + 80) * 0.6 : 0.8 + hash(i + 80) * 0.6,
      size: burst ? 2 + hash(i + 100) * 3 : 1.2 + hash(i + 100) * 1.6,
    };
  });

  // Posições medidas uma vez: durante a festa nada muda de lugar por baixo.
  function measure(days) {
    const area = canvas.getBoundingClientRect(), k = area.width / WIDE;
    const spot = (node) => {
      const box = node.getBoundingClientRect();
      return { x: (box.left + box.width / 2 - area.left) / k, y: (box.top + box.height / 2 - area.top) / k, bottom: (box.bottom - area.top) / k };
    };
    const cells = [...$("grid").children];
    const today = cells.findLastIndex((cell) => !cell.classList.contains("l0"));
    const flame = spot(badge), crown = spot(jewel), known = new Map();
    canvas.width = Math.round(area.width * devicePixelRatio);
    canvas.height = Math.round(area.height * devicePixelRatio);
    return {
      scale: canvas.width / WIDE, tall: area.height / k,
      home: { x: flame.x, y: flame.bottom - 3.2 },
      crown: { x: crown.x, y: crown.bottom - 1.2 },
      cell(day) {
        if (!known.has(day)) {
          const node = cells[Math.max(0, today - days + day)];
          known.set(day, { ...spot(node), color: getComputedStyle(node).backgroundColor });
        }
        return known.get(day);
      },
    };
  }

  function glow(x, y, radius, color, alpha) {
    if (alpha <= 0) return;
    const light = context.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, `rgba(${color}, ${alpha})`);
    light.addColorStop(0.45, `rgba(${color}, ${alpha * 0.32})`);
    light.addColorStop(1, `rgba(${color}, 0)`);
    context.fillStyle = light;
    context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function tile(x, y, side, round, color) {
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(x - side / 2, y - side / 2, side, side, round);
    context.fill();
  }

  // Curva do quadradinho até o miolo da chama: sobe um pouco e é puxado.
  function path(from, to, p, arch) {
    const r = 1 - p, midX = mix(from.x, to.x, 0.35), midY = Math.min(from.y, to.y, 60) - arch;
    return { x: r * r * from.x + 2 * r * p * midX + p * p * to.x, y: r * r * from.y + 2 * r * p * midY + p * p * to.y };
  }

  // Rastro de luz que afina e some. `at` recebe de 0 (agora) a 1 (o ponto mais antigo).
  function trail(at, width, color) {
    context.strokeStyle = color;
    context.lineCap = "butt";
    for (let n = 14; n > 0; n--) {
      const a = at(n / 14), b = at((n - 1) / 14), near = 1 - n / 15;
      context.globalAlpha = 0.42 * near ** 1.6;
      context.lineWidth = width * near;
      context.beginPath();
      context.moveTo(a.x, a.y);
      context.lineTo(b.x, b.y);
      context.stroke();
    }
    context.globalAlpha = 1;
  }

  function flight(cell, heart, p, i) {
    const pull = p * p * (1.6 - 0.6 * p), arch = 50 + hash(i) * 46;
    trail((n) => path(cell, heart, Math.max(0, pull - n * 0.2 * p), arch), 6, "#6bf592");
    const at = path(cell, heart, pull, arch), side = 9 * (1 + 0.35 * Math.sin(Math.PI * Math.min(1, p * 2))) * (1 - pull * 0.35);
    glow(at.x, at.y, 15, "59, 228, 103", 0.4 * span(p, 0, 0.3));
    tile(at.x, at.y, side, mix(2, side / 2, pull), p < 0.12 ? cell.color : "#6bf592");
  }

  // O de hoje ganha brilho próprio, para no alto e mergulha na chama.
  function finale(cell, heart, p) {
    const top = { x: heart.x + 74, y: 30 }, rise = smooth(span(p, 0, 0.62)), dive = span(p, 0.74, 1) ** 2.2;
    const at = (d) => {
      const up = path(cell, top, rise, 0);
      return { x: mix(up.x, heart.x, d), y: mix(up.y, heart.y, d) - Math.sin(Math.PI * d) * 12 + Math.sin(p * 30) * 0.8 * (1 - d) };
    };
    if (dive > 0) trail((n) => at(Math.max(0, dive - n * 0.6)), 12, "#9effbe");
    const spot = at(dive), side = mix(9, 16, rise) * (1 - dive * 0.3);
    glow(spot.x, spot.y, 44, "110, 255, 160", 0.6 * rise);
    context.save();
    context.translate(spot.x, spot.y);
    context.rotate(rise * Math.PI / 2 + dive * 2);
    tile(0, 0, side, side * 0.24, "#6bf592");
    tile(-side * 0.12, -side * 0.12, side * 0.5, side * 0.16, "#eafff1");
    context.restore();
  }

  // `tint` são as cores da parte: verde no fogo, ouro no recorde.
  function embers(age, x, tint, until) {
    for (const e of EMBERS) {
      const own = age - e.from;
      if (own <= 0 || own >= e.life) continue;
      const p = own / e.life, drag = e.burst ? (1 - Math.exp(-4 * own)) / 4 : own;
      context.globalAlpha = Math.min(1, (1 - p) * 2) * Math.min(1, own * 12) * (1 - span(age, until, until + 0.25));
      context.fillStyle = tint.spark[e.burst && e.size > 3.4 ? 0 : 1];
      Flame.drop(context, x + e.x + e.vx * drag + Math.sin(own * 6 + e.x) * 3, GROUND + e.y + e.vy * drag - (e.burst ? 18 * own : 0), e.size * (1 - p * 0.8));
    }
    context.globalAlpha = 1;
  }

  const LINE = 126;
  const big = () => { font(84, 800); context.letterSpacing = "-3px"; };
  const width = (value) => { big(); return context.measureText(nf.format(value)).width; };

  // Número grande com "dias" ao lado e o nome embaixo. `age` conta a partir da virada: o número
  // antigo sobe, o novo entra por baixo colorido e o nome novo toma o lugar do outro.
  function words({ x, from, to, age, pop, labels, tint, show }) {
    if (show <= 0) return;
    const wide = width(to), turned = age >= 0;
    const paintNumber = (value, y, scale, alpha, color) => {
      context.save();
      context.globalAlpha = show * alpha;
      context.translate(x + wide / 2, LINE - 30 + y);
      context.scale(scale, scale);
      context.fillStyle = color;
      context.textAlign = "center";
      context.fillText(nf.format(value), 0, 30);
      context.restore();
    };
    context.save();
    context.beginPath();
    context.rect(x - 20, LINE - 84, 400, 91);
    context.clip();
    if (!turned || age < 0.22) paintNumber(from, turned ? -60 * out(age / 0.22) : 0, 1 + pop, turned ? 1 - age / 0.22 : 1, "#f1f5f2");
    if (turned) {
      const fill = context.createLinearGradient(0, -34, 0, 32);
      tint.number.forEach((color, i) => fill.addColorStop(i, color));
      paintNumber(to, 92 * (1 - spring(span(age, 0, 0.75), 11)), 1, 1, fill);
    }
    context.restore();
    context.save();
    context.globalAlpha = show;
    context.letterSpacing = "0px";
    font(26, 600);
    context.fillStyle = "#c3d6ca";
    context.fillText((turned ? to : from) === 1 ? "dia" : "dias", x + wide + 12, LINE);
    font(20, 700);
    const title = span(age, 0.1, 0.7), same = labels[0] === labels[1];
    context.beginPath();
    context.rect(x - 4, LINE + 10, 320, 32);
    context.clip();
    context.fillStyle = "#9fb5a7";
    if (same ? !turned : title < 1) context.fillText(labels[0], x + 3, LINE + 32 - (same ? 0 : 34 * out(title)));
    context.fillStyle = tint.label;
    if (same ? turned : title > 0) context.fillText(labels[1], x + 3, LINE + 32 + (same ? 0 : 34 * (1 - spring(title, 8))));
    context.restore();
  }

  function fire(plan, place, center, now, t) {
    const pose = plan.pose(t), away = plan.away(t), age = t - plan.turn, home = place.home;
    const x = mix(home.x, center, away), y = mix(home.y, GROUND, away) - Math.sin(Math.PI * away) * 10;
    const size = mix(1, BIG * plan.size(t), away), heart = { x, y: y - size * 7 };
    const flash = age > 0 ? Math.exp(-age * 5) : 0;
    glow(x, y - size * 9, 60 + 90 * away + 80 * flash, GREEN.light, (0.34 + 0.4 * flash) * away);

    // Quem ainda não saiu espera aceso no lugar dele.
    const waiting = smooth(span(t, plan.begin, plan.begin + 0.15));
    for (const one of [...plan.flights, plan.last]) {
      if (t >= one.from) continue;
      const cell = place.cell(one.day);
      context.globalAlpha = waiting;
      tile(cell.x, cell.y, 9, 2, cell.color);
      context.globalAlpha = 1;
    }
    plan.flights.forEach((one, i) => {
      if (t >= one.from && t < one.to) flight(place.cell(one.day), heart, span(t, one.from, one.to), i);
    });
    // As fagulhas saem de trás da chama.
    if (age > 0) embers(age, x, GREEN, plan.swap - plan.turn - 0.2);
    context.save();
    // De volta ao quadro ela espera apagada até os números aparecerem junto.
    const gone = span(t, plan.swap + 0.3, plan.swap + 0.55) * (1 - span(t, plan.leave + 0.2, plan.leave + 0.5));
    context.globalAlpha = 1 - gone;
    context.translate(x - 12 * size, y - BASE * size);
    context.scale(size, size);
    if (gone < 1) Flame.body(context, now, pose);
    context.restore();
    if (t >= plan.last.from && t < plan.last.to) finale(place.cell(plan.days), heart, span(t, plan.last.from, plan.last.to));
  }

  function regalia(plan, place, center, t) {
    const now = plan.crown(t), home = place.crown, age = t - plan.land;
    // Some com o quadro no começo e reaparece na hora dela.
    const alpha = Math.max(1 - span(t, plan.begin, plan.begin + 0.35), span(t, plan.swap + 0.2, plan.swap + 0.32));
    if (alpha <= 0) return;
    const x = mix(home.x, center, now.at), y = mix(home.y, GROUND - 14, now.at) - now.lift;
    const size = mix(0.5, REGAL, now.at), flash = age > 0 ? Math.exp(-age * 5) : 0;
    glow(x, y - size * 18, 170 + 70 * flash, GOLD.light, (0.34 + 0.45 * flash) * now.glow);
    if (age > 0) embers(age, x, GOLD, plan.leave - plan.land - 0.1);
    context.save();
    context.globalAlpha = alpha;
    context.translate(x, y);
    context.rotate(now.tilt);
    context.scale(size * now.wide, size * now.tall);
    context.translate(-Crown.MIDDLE, -Crown.FOOT);
    Crown.paint(context, { sweep: now.sweep, lift: now.balls, lit: now.lit });
    context.restore();
  }

  function paint(plan, place, record, now, t) {
    const { scale, tall } = place;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
    // O conjunto fica no meio: chama ou coroa, número e "dias".
    const text = Math.max(200, width(plan.days) + 70), left = (WIDE - 140 - text) / 2, center = left + 59, x = left + 140;
    const thud = (age, force) => (age > 0 ? Math.exp(-age * 9) * Math.sin(age * 70) * force : 0);
    context.setTransform(scale, 0, 0, scale, 0, (thud(t - plan.turn, 2) + thud(t - plan.land, 3.2)) * scale);

    fire(plan, place, center, now, t);
    regalia(plan, place, center, t);

    const first = plan.flights[0]?.to ?? plan.turn, beat = plan.flights.findLast((one) => t >= one.to);
    const away = smooth(span(t, plan.swap - 0.05, plan.swap + 0.2)), enter = smooth(span(t, plan.swap + 0.22, plan.swap + 0.5));
    words({
      x: x - 26 * away, from: Math.max(1, t < plan.turn ? plan.count(t) : plan.days - 1), to: plan.days, age: t - plan.turn,
      pop: beat && t < plan.turn ? Math.exp(-(t - beat.to) * 14) * 0.09 : 0,
      labels: ["de sequência", "de sequência"], tint: GREEN, show: smooth(span(t, first - 0.02, first + 0.16)) * (1 - away),
    });
    words({
      x: x + 26 * (1 - enter), from: record, to: plan.days, age: t - plan.land, pop: 0,
      labels: ["Recorde do ano", "Novo recorde do ano"], tint: GOLD, show: enter * (1 - smooth(span(t, plan.leave - 0.08, plan.leave + 0.2))),
    });
    // Perto da borda de baixo o brilho some, para não cortar o contorno do painel.
    context.globalCompositeOperation = "destination-out";
    const edge = context.createLinearGradient(0, tall - 26, 0, tall);
    edge.addColorStop(0, "#0000");
    edge.addColorStop(1, "#000");
    context.fillStyle = edge;
    context.fillRect(0, tall - 26, WIDE, 40);
    context.globalCompositeOperation = "source-over";
  }

  /** A cena para a chama. `record` é o recorde antigo e `arrive` roda uma vez, quando o quadro volta com os números novos. */
  function scene(days, record, arrive) {
    const plan = RecordScene.create(days);
    let place = null, back = false;
    const home = () => {
      if (back) return;
      back = true;
      panel.classList.remove("party");
      arrive();
    };
    return {
      length: plan.length,
      paint(now, t) {
        if (t < plan.begin) return false;
        if (!place) {
          canvas.hidden = false;
          place = measure(days);
          panel.classList.add("party", "flying");
        }
        if (t >= plan.leave + 0.2) home();
        paint(plan, place, record, now, t);
        return true;
      },
      done() {
        home();
        canvas.hidden = true;
        panel.classList.remove("flying");
      },
    };
  }

  return { scene };
})();
