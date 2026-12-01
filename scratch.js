// Jour 7 (jackpot) : « Le Kiosque » — tickets à gratter.
// 1. Ticket de la maison (salaire, gratuit) → 2. bonus jackpot +50 → 3. Ticket Or (facultatif, payant)
// puis « ouvre ton cadeau n°7 » et « la banque change ton gain ».
// Les tickets virtuels reprennent le principe du vrai ticket : numéros gagnants + tes numéros.
// Chaque ticket est tiré et payé AVANT d'être gratté : gratter ne fait que révéler.
import { CONFIG } from './config.js';
import { rain } from './app.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const JACKPOT = 50;
const EURO_RATE = 10;   // 1 € gagné sur le vrai ticket = 10 jetons
const REAL_CAP = 200;   // plafond

// Ticket de la maison (gratuit) : gains en jetons.
const HOUSE = [
  { win: 30, p: 0.05 }, { win: 15, p: 0.12 }, { win: 10, p: 0.20 }, { win: 5, p: 0.28 }, { win: 0, p: 0.35 },
];
// Ticket Or : gains en multiples du prix.
const LUX = [
  { mult: 20, p: 0.01 }, { mult: 5, p: 0.05 }, { mult: 2, p: 0.15 }, { mult: 1, p: 0.20 }, { mult: 0, p: 0.59 },
];
const PRICES = [5, 10, 20];
const pct = (p) => `${(p * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;

const RULES = {
  title: 'Le ticket à gratter',
  steps: [
    'En haut, gratte avec ton doigt la zone <b>« Numéros gagnants »</b> : 5 numéros apparaissent.',
    'Ensuite, gratte la grande zone <b>« Tes numéros »</b> : 20 cases, chacune avec un numéro et, juste en dessous, une somme.',
    '<b>Si un de tes numéros est identique à un des numéros gagnants, tu gagnes la somme écrite en dessous.</b>',
    'Plusieurs numéros identiques ? <b>Les gains s\'additionnent.</b>',
    '⚠️ Ne gratte <b>jamais</b> la petite case <b>« NUL SI DÉCOUVERT »</b> : sur un vrai ticket, ça l\'annule.',
    'Le premier ticket, <b>le Ticket de la maison</b>, est offert : aucun risque.',
    'Ensuite, si tu veux, tu peux acheter <b>un Ticket Or</b> (5, 10 ou 20 jetons) : plus cher, mais les gains sont plus gros.',
    'Tout est décidé au moment où tu reçois le ticket : gratter ne fait que le révéler.',
  ],
  example: '<p>Numéros gagnants : 7 · 12 · 19 · 25 · 33.</p><p>Dans tes numéros, tu trouves un <b>12</b> avec <b>10</b> en dessous, et un <b>33</b> avec <b>5</b> en dessous → tu gagnes <b>15 jetons</b>.</p>',
  extra: '<p><b>Les pourcentages</b> : « 10 jetons → 20 % » veut dire que sur 100 tickets, environ 20 rapportent 10 jetons.</p><p>Bouton <b>« Tout gratter »</b> si tu es pressé.</p>',
};

function pick(rand, table) {
  let u = rand();
  for (const row of table) { if ((u -= row.p) < 0) return row; }
  return table[table.length - 1];
}
// Fabrique un ticket façon « CASH » : 5 numéros gagnants, 20 numéros avec une somme.
// `parts` = sommes gagnantes (souvent 2 pour apprendre que les gains s'additionnent).
function makeTicket(parts, amounts, randInt) {
  const all = Array.from({ length: 40 }, (_, i) => i + 1);
  const take = (arr) => arr.splice(randInt(arr.length), 1)[0];
  const wins = [];
  for (let k = 0; k < 5; k++) wins.push(take(all));
  const losers = [...all];          // numéros qui ne sont pas gagnants
  const winPool = [...wins];
  const nums = [];
  parts.forEach((a) => nums.push({ n: take(winPool), a, win: true }));
  while (nums.length < 20) nums.push({ n: losers[randInt(losers.length)], a: amounts[randInt(amounts.length)], win: false });
  for (let i = nums.length - 1; i > 0; i--) { const j = randInt(i + 1); [nums[i], nums[j]] = [nums[j], nums[i]]; }
  return { wins: wins.sort((x, y) => x - y), nums };
}
const SPLIT = { 15: [10, 5], 30: [20, 10] };

export const d7 = {
  steps: () => [
    {
      id: 'kiosque',
      title: 'Le salaire · Le Kiosque',
      summary: (d) => `+${(d.house?.win || 0) + (d.bonus ? JACKPOT : 0) + ((d.lux?.ret || 0) - (d.lux?.price || 0))} jetons`,
      render(el, api) {
        const d = api.data;
        const draw = () => {
          const done = d.phase === 'done';
          el.innerHTML = `
            <div class="kq-teaser">
              <div class="kq-mini"><span>?</span><span>?</span><span>?</span></div>
              <p class="lead">${done ? 'Le kiosque est fermé pour aujourd\'hui.' : d.phase ? 'Le kiosque t\'attend toujours.' : 'Jour <b>jackpot</b> ! Un kiosque t\'attend, et la maison t\'offre quelque chose à gratter.'}</p>
            </div>
            <button class="btn gold block go">${done ? 'Continuer' : d.phase ? 'Retourner au kiosque' : 'Entrer au Kiosque'}</button>`;
          el.querySelector('.go').onclick = () => {
            if (done) return api.complete();
            unlockAudio();
            openKiosque({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
          };
        };
        draw();
      },
    },
    {
      id: 'open',
      title: 'Le cadeau',
      summary: () => 'Cadeau 7 ouvert',
      render(el, api) {
        el.innerHTML = `
          <div class="kq-note">
            <p>Fini de gratter des pixels.</p>
            <p>Ton cadeau n°7, c'est <b>le vrai frisson</b> : du vrai argent à gagner, de la vraie adrénaline, et personne pour truquer quoi que ce soit.</p>
            <p>Ouvre-le maintenant. Et gratte doucement… ou pas.</p>
            <div class="kq-sign">— Croupichaton</div>
          </div>
          <button class="btn gold block">C'est ouvert</button>`;
        el.querySelector('button').onclick = () => { rain(el.querySelector('.kq-note'), 18); api.complete(); };
      },
    },
    {
      id: 'real',
      title: 'La banque change ton gain',
      summary: (d) => (d.euros ? `+${d.tokens} jetons` : 'Perdant'),
      render(el, api) {
        const d = api.data;
        el.innerHTML = `
          <p class="lead">Ton vrai ticket est gagnant ? La banque te change ton gain en jetons : <b>1 € gagné = ${EURO_RATE} jetons</b> (jusqu'à ${REAL_CAP} jetons). Et tu gardes ton gain en euros, évidemment.</p>
          <p class="muted">Sur l'honneur : ta croupière te fait confiance.</p>
          <div class="kq-real">
            <input class="input kq-eur" type="number" inputmode="decimal" min="0" step="0.5" placeholder="Montant gagné en €">
            <button class="btn gold block yes">Valider mon gain</button>
            <button class="btn ghost block no">Mon ticket est perdant</button>
          </div>`;
        const inp = el.querySelector('.kq-eur');
        el.querySelector('.yes').onclick = () => {
          const eur = Math.max(0, parseFloat(String(inp.value).replace(',', '.')) || 0);
          if (!eur) { inp.classList.add('shake'); setTimeout(() => inp.classList.remove('shake'), 400); return; }
          const tokens = Math.min(REAL_CAP, Math.round(eur * EURO_RATE));
          api.credit(tokens, `Jour 7 : vrai ticket gagnant (${eur.toLocaleString('fr-FR')} €) changé en jetons`, api.n);
          rain(el.querySelector('.kq-real'), 16);
          api.complete({ euros: eur, tokens });
        };
        el.querySelector('.no').onclick = () => api.complete({ euros: 0, tokens: 0 });
      },
    },
  ],
};

/* ───────────── La salle ───────────── */
function openKiosque({ api, onClose }) {
  const d = api.data;
  const room = document.createElement('div');
  room.className = 'room kiosque';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill kq-step"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="kq-title"><div class="kq-bulbs">${'<i></i>'.repeat(13)}</div>Le Kiosque<div class="kq-bulbs">${'<i></i>'.repeat(13)}</div></div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="kq-stage"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const stage = q('.kq-stage');
  let closed = false;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const step = (t) => { q('.kq-step').textContent = t; };

  function go() {
    if (!d.phase || d.phase === 'house') return house();
    if (d.phase === 'bonus') return bonus();
    if (d.phase === 'lux-offer') return luxOffer();
    if (d.phase === 'lux') return luxScratch();
    return showEnd();
  }

  // 1. Ticket de la maison
  function house() {
    d.phase = 'house';
    step('Ticket offert');
    if (!d.house) {
      const o = pick(api.rand, HOUSE);
      d.house = { win: o.win, ...makeTicket(o.win ? (SPLIT[o.win] || [o.win]) : [], [5, 10, 20, 30, 50, 100], api.randInt) };
      if (o.win) api.credit(o.win, `Jour 7 : ticket de la maison, ${o.win} jetons`, api.n);
      d.started = true;
      api.save();
    }
    ticket({
      kind: 'house', title: 'Ticket de la maison', sub: 'Offert · un de tes numéros = un numéro gagnant → tu gagnes la somme',
      tk: d.house,
      odds: HOUSE.map((o) => [o.win ? `${o.win} jetons` : 'Perdant', o.p]),
      onDone: () => {
        const w = d.house.win;
        result(w ? `${explain(d.house)} Tu gagnes <b>${w} jetons</b>.` : 'Aucun de tes numéros n\'est gagnant… mais la journée n\'est pas finie.', w, w >= 15, () => { d.phase = 'bonus'; api.save(); bonus(); });
      },
    });
  }

  // 2. Bonus jackpot : la grande scène « Lucky Seven » (plein écran)
  function bonus() {
    step('Jour jackpot');
    if (!d.bonus) { d.bonus = true; api.credit(JACKPOT, `Jour 7 : bonus jackpot Lucky Seven`, api.n); api.save(); }
    stage.innerHTML = '';
    music.stop();
    const sc = document.createElement('div');
    sc.className = 'l7';
    sc.innerHTML = `
      <div class="l7-rays"></div>
      <div class="l7-frame">${'<i></i>'.repeat(28)}</div>
      <div class="l7-top">Le 7 décembre…</div>
      <div class="l7-sevens"><span>7</span><span>7</span><span>7</span></div>
      <div class="l7-title"><b>LUCKY</b><b>SEVEN</b></div>
      <div class="l7-num">+<span>0</span></div>
      <div class="l7-sub">jetons offerts par la maison</div>
      <button class="lever l7-go">Continuer</button>`;
    room.append(sc);
    const cymbal = (bright = true) => {
      tone(bright ? 70 : 50, 0.7, { type: 'sine', vol: 0.6, slide: 0.5 });
      for (let k = 0; k < 6; k++) tone(3000 + Math.random() * 3000, 0.5, { type: 'square', vol: 0.02, delay: k * 0.01 });
    };
    const roll = (sec) => { const n = Math.floor(sec * 24); for (let k = 0; k < n; k++) tone(90 + k, 0.05, { type: 'triangle', vol: 0.05 + 0.22 * (k / n), delay: (k / n) ** 0.8 * sec }); };
    const burstAt = (x, y, n = 110) => fx.emit(x, y, n, { speed: 10, g: 0.12, life: 80 });
    const W = innerWidth, H = innerHeight;
    // 1) Noir, roulement de tambour
    later(() => { sc.classList.add('dark'); roll(2.2); api.haptic([10, 80, 10, 80, 10, 80, 10]); }, 100);
    // 2) Trois « 7 » qui tombent un par un
    [0, 1, 2].forEach((i) => later(() => {
      sc.querySelectorAll('.l7-sevens span')[i].classList.add('in');
      cymbal(); api.haptic(70);
      room.classList.add('shake'); later(() => room.classList.remove('shake'), 400);
      burstAt(W * (0.25 + i * 0.25), H * 0.36, 60);
    }, 2400 + i * 900));
    // 3) LUCKY SEVEN + éclair + feux d'artifice
    later(() => {
      sc.classList.add('lit');
      room.classList.add('flash'); later(() => room.classList.remove('flash'), 900);
      sfx.win(true);
      api.haptic([60, 50, 60, 50, 200]);
      for (let k = 0; k < 10; k++) later(() => burstAt(W * (0.1 + Math.random() * 0.8), H * (0.12 + Math.random() * 0.4)), k * 230);
      let f = 0;
      const fountain = setInterval(() => {
        fx.emit(0, H, 12, { angle: -Math.PI / 3, spread: 0.5, speed: 15, g: 0.22, life: 75 });
        fx.emit(W, H, 12, { angle: (-2 * Math.PI) / 3, spread: 0.5, speed: 15, g: 0.22, life: 75 });
        if (++f > 45 || closed) clearInterval(fountain);
      }, 60);
    }, 2400 + 3 * 900 + 200);
    // 4) Le compteur qui monte jusqu'à +50, pièces vers le solde
    later(() => {
      sc.classList.add('count');
      const el = sc.querySelector('.l7-num span');
      const t0 = performance.now();
      const stepN = (t) => {
        const k = Math.min(1, (t - t0) / 1800);
        const v = Math.round(JACKPOT * (1 - Math.pow(1 - k, 3)));
        if (el.textContent !== String(v)) { el.textContent = v; tone(700 + v * 14, 0.04, { type: 'triangle', vol: 0.06 }); }
        if (k < 1) requestAnimationFrame(stepN);
        else { cymbal(); api.haptic([40, 40, 120]); rain(sc.querySelector('.l7-num'), 16); later(() => sc.classList.add('done'), 900); }
      };
      requestAnimationFrame(stepN);
    }, 2400 + 3 * 900 + 1500);
    sc.querySelector('.l7-go').onclick = () => {
      sc.classList.add('out');
      music.play('room');
      setTimeout(() => sc.remove(), 500);
      d.phase = 'lux-offer'; api.save(); luxOffer();
    };
  }

  // 3. Ticket Or (écran de mise à part)
  function luxOffer() {
    step('Ticket Or · facultatif');
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    const ok = PRICES.filter((p) => p <= max);
    d.luxPick = ok.includes(d.luxPick) ? d.luxPick : ok[0];
    stage.innerHTML = `
      <div class="kq-offer">
        <div class="kq-gold-mini">Ticket Or</div>
        <p class="kq-txt">Tu veux tenter un <b>Ticket Or</b> ? Il est payant, mais il peut rapporter jusqu'à <b>20 fois son prix</b>.</p>
        ${ok.length ? `
        <div class="kq-prices">${PRICES.map((p) => `<button class="kq-price ${p === d.luxPick ? 'on' : ''}" data-p="${p}" ${p > max ? 'disabled' : ''}><b>${p}</b><small>jetons</small></button>`).join('')}</div>
        <div class="kq-odds">${LUX.map((o) => `<div><span>${o.mult ? `${o.mult * d.luxPick} jetons` : 'Perdant'}</span><small>${o.mult ? `×${o.mult}` : ''}</small><b>${pct(o.p)}</b></div>`).join('')}</div>
        <p class="kq-note2">Sur 100 Ticket Or, environ 41 rendent au moins leur prix, et 1 seul rapporte ×20.</p>
        <button class="lever buy">Acheter le Ticket Or (${d.luxPick} jetons)</button>` : `<p class="kq-txt">Pas assez de jetons pour un Ticket Or (mise max ${max}).</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}`}
        <button class="lever ghost skip">Non merci</button>
      </div>`;
    stage.querySelectorAll('.kq-price').forEach((b) => b.onclick = () => { d.luxPick = +b.dataset.p; tone(1000, 0.05, { vol: 0.05 }); luxOffer(); });
    stage.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); luxOffer(); });
    stage.querySelector('.buy')?.addEventListener('click', () => {
      const price = d.luxPick;
      const o = pick(api.rand, LUX);
      const ret = price * o.mult;
      const vals = [1, 2, 5, 10, 20, 50].map((m) => m * price);
      const parts = !ret ? [] : o.mult === 2 ? [price, price] : o.mult === 20 ? [ret / 2, ret / 2] : [ret];
      d.lux = { price, mult: o.mult, ret, ...makeTicket(parts, vals, api.randInt) };
      api.debit(price, `Jour 7 : Ticket Or à ${price} jetons`, api.n);
      if (ret) api.credit(ret, `Jour 7 : Ticket Or, ${ret} jetons`, api.n);
      d.phase = 'lux';
      api.save();
      api.refresh();
      luxScratch();
    });
    stage.querySelector('.skip').onclick = () => { d.lux = null; d.phase = 'done'; api.save(); showEnd(); };
  }

  function luxScratch() {
    step('Ticket Or');
    const L = d.lux;
    ticket({
      kind: 'gold', title: 'Ticket Or', sub: `Payé ${L.price} jetons · un de tes numéros = un numéro gagnant → tu gagnes la somme`,
      tk: L,
      odds: LUX.map((o) => [o.mult ? `${o.mult * L.price} jetons` : 'Perdant', o.p]),
      onDone: () => {
        const big = L.mult >= 5;
        result(L.ret ? `${explain(L)} Tu reçois <b>${L.ret} jetons</b>${L.mult === 1 ? ' (ton prix remboursé)' : ''}.` : `Ticket perdant… tes ${L.price} jetons restent au kiosque.`, L.ret, big,
          () => { d.phase = 'done'; api.save(); showEnd(); }, L.ret ? null : true);
      },
    });
  }

  // Phrase qui explique les numéros gagnants trouvés.
  function explain(t) {
    const hits = t.nums.filter((x) => x.win);
    return hits.map((x) => `Ton <b>${x.n}</b> est un numéro gagnant : +${x.a}.`).join(' ');
  }

  // ── Un ticket à gratter façon CASH (deux zones à gratter) ──
  function ticket({ kind, title, sub, tk, odds, onDone }) {
    if (!tk.nums) { const t = makeTicket(tk.win ? [tk.win] : tk.ret ? [tk.ret] : [], [5, 10, 20], api.randInt); tk.wins = t.wins; tk.nums = t.nums; api.save(); }
    stage.innerHTML = `
      <div class="kq-ticket ${kind}">
        <div class="kq-head"><b>${title}</b><small>${sub}</small></div>
        <div class="kq-top"><div class="kq-zlabel">① Numéros gagnants</div><button class="kq-nul" aria-label="Nul si découvert">NUL SI<br>DÉCOUVERT</button></div>
        <div class="kq-area z1">
          <div class="kq-wins">${tk.wins.map((n) => `<div class="kq-w">${n}</div>`).join('')}</div>
          <canvas class="kq-foil"></canvas>
        </div>
        <div class="kq-zlabel">② Tes numéros</div>
        <div class="kq-area z2 locked">
          <div class="kq-grid">${tk.nums.map((x) => `<div class="kq-cell"><b>${x.n}</b><small>${x.a}</small></div>`).join('')}</div>
          <canvas class="kq-foil"></canvas>
          <div class="kq-lock">Gratte d'abord les numéros gagnants ↑</div>
        </div>
      </div>
      <div class="kq-odds small">${odds.map(([l, p]) => `<div><span>${l}</span><b>${pct(p)}</b></div>`).join('')}</div>
      <button class="lever ghost all">Tout gratter</button>`;
    let finished = false;
    const zones = [...stage.querySelectorAll('.kq-area')];
    // Il gratte jusqu'au bout : rien ne s'efface tout seul avant ~97 %.
    const allBtn = () => stage.querySelector('.all');
    const states = zones.map((z, i) => foil(z, kind, i === 0 ? 'GAGNANTS' : 'GRATTE ICI', (ratio) => {
      if (i === 0 && ratio > 0.5 && zones[1].classList.contains('locked')) { zones[1].classList.remove('locked'); tone(1500, 0.1, { type: 'triangle', vol: 0.08 }); }
      if (i === 1 && ratio > 0.6 && allBtn() && !allBtn().classList.contains('done-btn')) { allBtn().textContent = 'J\'ai fini de gratter'; allBtn().classList.add('done-btn'); }
      if (i === 1 && ratio > 0.97) finish();
    }));
    function finish() {
      if (finished) return;
      finished = true;
      states.forEach((st) => st.clear());
      allBtn()?.remove();
      // 5 secondes pour regarder ses numéros avant le verdict.
      const wait = document.createElement('div');
      wait.className = 'kq-wait';
      stage.querySelector('.kq-ticket').after(wait);
      let t = 5;
      const tick = () => {
        if (t > 0) { wait.innerHTML = `Compare tes numéros avec les numéros gagnants… <b>${t}</b>`; tone(900, 0.05, { vol: 0.04 }); t--; later(tick, 1000); }
        else { wait.remove(); verdict(); }
      };
      tick();
    }
    function verdict() {
      const set = new Set(tk.wins);
      stage.querySelectorAll('.kq-w').forEach((w) => w.classList.add(tk.nums.some((x) => x.win && x.n === +w.textContent) ? 'hit' : 'idle'));
      stage.querySelectorAll('.kq-cell').forEach((c, i) => c.classList.add(set.has(tk.nums[i].n) ? 'hit' : 'miss'));
      later(onDone, 1100);
    }
    stage.querySelector('.all').onclick = () => { zones[1].classList.remove('locked'); finish(); };
    // Comme sur le vrai ticket : cette case ne se gratte JAMAIS.
    stage.querySelector('.kq-nul').onclick = (e) => {
      const b = e.currentTarget;
      b.classList.remove('nope'); void b.offsetWidth; b.classList.add('nope');
      tone(160, 0.35, { type: 'square', vol: 0.12 });
      api.haptic([60, 40, 60]);
      showHowTo(room, {
        cap: '⚠️ Attention',
        title: 'Stop ! Pas celle-là',
        steps: [
          'La case <b>« NUL SI DÉCOUVERT »</b> ne se gratte <b>jamais</b>.',
          'Sur le vrai ticket, elle sert au buraliste pour vérifier que le ticket est valable.',
          'Si tu la grattes, <b>le ticket ne vaut plus rien</b>, même s\'il est gagnant.',
        ],
        example: '<p>Ici, rien n\'est perdu : c\'était un entraînement. Sur le vrai ticket, garde tes doigts loin de cette case !</p>',
        button: 'Compris',
      });
    };
  }

  // Une couche argentée qui se gratte au doigt.
  function foil(area, kind, label, onClear) {
    const cv = area.querySelector('.kq-foil');
    const ctx = cv.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const R = area.getBoundingClientRect();
    cv.width = R.width * dpr; cv.height = R.height * dpr;
    ctx.scale(dpr, dpr);
    const g = ctx.createLinearGradient(0, 0, R.width, R.height);
    g.addColorStop(0, kind === 'gold' ? '#e9c46a' : '#cfd4dc'); g.addColorStop(0.5, kind === 'gold' ? '#fff1b8' : '#f4f6f9'); g.addColorStop(1, kind === 'gold' ? '#b8892a' : '#9aa2ae');
    ctx.fillStyle = g; ctx.fillRect(0, 0, R.width, R.height);
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.font = 'bold 14px serif'; ctx.textAlign = 'center';
    for (let y = 22; y < R.height + 10; y += 32) for (let x = (y / 32) % 2 ? 50 : 100; x < R.width; x += 110) ctx.fillText(label === 'GAGNANTS' ? '★ ★ ★' : label, x, Math.min(y, R.height - 8));
    ctx.globalCompositeOperation = 'destination-out';
    let done = false, drawing = false, lx = 0, ly = 0, moves = 0, lastSnd = 0;
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    const scratchTo = (x, y) => {
      ctx.lineWidth = 40; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(x, y); ctx.stroke();
      lx = x; ly = y;
      const now = performance.now();
      if (now - lastSnd > 70) { lastSnd = now; tone(2400 + Math.random() * 1600, 0.04, { type: 'sawtooth', vol: 0.015 }); }
      if (++moves % 12 === 0) check();
    };
    cv.addEventListener('pointerdown', (e) => { if (done || area.classList.contains('locked')) return; drawing = true; cv.setPointerCapture(e.pointerId); [lx, ly] = pos(e); scratchTo(lx + 0.1, ly); });
    cv.addEventListener('pointermove', (e) => { if (drawing && !done) { const [x, y] = pos(e); scratchTo(x, y); } });
    const up = () => { drawing = false; check(); };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
    function check() {
      if (done) return;
      const img = ctx.getImageData(0, 0, cv.width, cv.height).data;
      let clear = 0, n = 0;
      for (let i = 3; i < img.length; i += 4 * 40) { n++; if (img[i] === 0) clear++; }
      onClear(clear / n);
    }
    function clearIt() { done = true; cv.classList.add('gone'); }
    return { clear: () => { if (!done) clearIt(); } };
  }

  function result(html, win, big, next, lost) {
    const box = document.createElement('div');
    box.className = 'kq-result';
    box.innerHTML = `<p>${html}</p><button class="lever kq-next">Continuer</button>`;
    stage.append(box);
    if (win) {
      sfx.win(big); api.haptic([25, 40, 25]);
      const r = stage.querySelector('.kq-ticket').getBoundingClientRect();
      fx.emit(r.left + r.width / 2, r.top + r.height / 2, big ? 150 : 70, { speed: 8 });
      if (big) { room.classList.add('flash'); later(() => room.classList.remove('flash'), 700); }
    } else { sfx.lose(); api.haptic(60); }
    api.refresh();
    box.querySelector('.kq-next').onclick = next;
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function showEnd() {
    if (closed || q('.room-end')) return;
    step('Bilan');
    const L = d.lux;
    const total = (d.house?.win || 0) + (d.bonus ? JACKPOT : 0) + (L ? L.ret - L.price : 0);
    stage.innerHTML = '';
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan du kiosque</div>
        <div class="end-total">${total >= 0 ? '+' : ''}${total}</div>
        <div class="end-sub">jetons aujourd'hui</div>
        <ul>
          <li><span>Ticket de la maison</span><span></span><b>+${d.house?.win || 0}</b></li>
          <li><span>Bonus jackpot</span><span></span><b>+${JACKPOT}</b></li>
          ${L ? `<li><span>Ticket Or</span><span>${L.price} → ${L.ret}</span><b>${L.ret - L.price >= 0 ? '+' : ''}${L.ret - L.price}</b></li>` : ''}
        </ul>
        <p>Il te reste une chose à gratter… pour de vrai.</p>
        <button class="lever end-btn">Sortir du kiosque</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  function close(finished = false) {
    if (closed) return;
    closed = true;
    timers.forEach(clearTimeout);
    removeEventListener('hashchange', onHash);
    music.play('lounge');
    fx.destroy();
    room.classList.remove('open');
    document.body.classList.remove('in-room');
    setTimeout(() => room.remove(), 250);
    api.refresh();
    onClose?.(finished && d.phase === 'done');
  }
  const onHash = () => close();
  addEventListener('hashchange', onHash);
  room.addEventListener('pointerdown', unlockAudio, true);
  q('.room-quit').onclick = () => close();
  q('.howto-btn').onclick = () => showHowTo(room, RULES);
  q('.room-sound').onclick = (e) => {
    setSound(!sound.on);
    e.target.textContent = sound.on ? '♪ on' : '♪ off';
    document.querySelector('#snd')?.classList.toggle('off', !sound.on);
  };
  go();
  if (!d.rulesSeen && d.phase === 'house') showHowTo(room, { ...RULES, button: 'J\'ai compris, je gratte' }, () => { d.rulesSeen = true; api.save(); });
}
