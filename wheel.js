// Jour 16 : « Le Cabaret » — une grande roue de 24 cases, 5 tours.
// La (ou les) case(s) d'arrivée sont tirées et enregistrées dès la mise ; le gain est payé à l'arrêt de la roue.
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const DEALER = 'Croupichaton';
const TOURS = 5;
const SPIN_MS = 8600;
// 24 cases : ×2 ×10, ×4 ×5, ×7 ×3, ×10 ×2, ×20 ×1, étoile ×1, cœur de Chaton ×2
const WHEEL = ['2', '4', '2', '7', '2', '10', '2', '4', 'C', '2', '7', '4', '2', 'B', '2', '10', '4', '2', '7', '2', '4', 'C', '2', '20'];
const SEG = 360 / WHEEL.length;
const SYMS = [
  { k: '2', m: 2, col: '#1aa39a' },
  { k: '4', m: 4, col: '#2f6fd6' },
  { k: '7', m: 7, col: '#8b3fd1' },
  { k: '10', m: 10, col: '#e2701b' },
  { k: '20', m: 20, col: '#e8b923' },
];
const SPECIAL = { B: { col: '#fff4d6', label: '★' }, C: { col: '#6d0820', label: '♥' } };
const sym = (k) => SYMS.find((s) => s.k === k);
const count = (k) => WHEEL.filter((x) => x === k).length;
const pct = (n) => `${Math.round((n / WHEEL.length) * 100)} %`;
const label = (k) => (sym(k) ? `×${k}` : SPECIAL[k].label);

const RULES = {
  title: 'La grande roue',
  steps: [
    'La grande roue a <b>24 cases</b>. Sur chaque case : <b>×2</b>, <b>×4</b>, <b>×7</b>, <b>×10</b> ou <b>×20</b>, plus deux cases spéciales.',
    'Tu choisis ta mise, puis <b>le multiplicateur</b> sur lequel tu paries.',
    `${DEALER} lance la roue. Quand elle s'arrête, c'est la case sous la <b>flèche</b> qui compte.`,
    'Si c\'est ton multiplicateur, <b>tu reçois ta mise multipliée</b>. Sinon, tu perds ta mise.',
    '<b>★ L\'étoile</b> : la roue est relancée et ton gain sera <b>doublé</b>. <b>♥ Le cœur de Chaton</b> : personne ne gagne.',
    'Tu as droit à <b>5 tours</b>. ×20 c\'est le maximum (×40 avec une étoile).',
  ],
  example: '<p>Tu mises <b>10</b> sur <b>×4</b>. La roue s\'arrête sur ×4 → tu reçois <b>40 jetons</b>.</p><p>Elle s\'arrête sur l\'étoile, puis sur ×4 → tu reçois <b>80 jetons</b>. Elle s\'arrête sur autre chose → tu perds tes 10.</p>',
  extra: '<p><b>Les chances</b> : plus le multiplicateur est gros, plus il est rare. <b>×2</b> = 10 cases sur 24 (42 %) : sur 100 tours, il sort environ 42 fois. <b>×20</b> = 1 case sur 24 (4 %) : environ 4 fois sur 100.</p>',
};

export const d16 = {
  title: 'La grande roue',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const draw = () => {
      const done = d.rounds.length;
      const over = done >= TOURS && d.rounds.every((r) => r.paid !== false);
      el.innerHTML = `
        <div class="rf-teaser">
          <div class="rf-mini">🎭</div>
          <p class="lead">${over ? `Bilan des 5 tours : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : done ? `Tour ${Math.min(done + 1, TOURS)} sur ${TOURS} : le projecteur est encore allumé.`
            : `Un rideau de velours rouge, un projecteur, et ${DEALER} qui t'attend sur scène… <b>5 tours.</b>`}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : done ? 'Retourner au cabaret' : 'Entrer au cabaret'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openCabaret({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function wheelSVG() {
  const R = 100, r0 = 26;
  const pt = (a, rad) => { const t = ((a - 90) * Math.PI) / 180; return `${(110 + rad * Math.cos(t)).toFixed(2)} ${(110 + rad * Math.sin(t)).toFixed(2)}`; };
  const segs = WHEEL.map((k, i) => {
    const a0 = i * SEG, a1 = a0 + SEG, mid = a0 + SEG / 2;
    const col = sym(k)?.col || SPECIAL[k].col;
    const txt = label(k);
    const tc = k === 'B' ? '#b8860b' : k === '20' ? '#3a2600' : '#fff';
    const [tx, ty] = pt(mid, 76).split(' ');
    return `<path d="M${pt(a0, r0)} L${pt(a0, R)} A${R} ${R} 0 0 1 ${pt(a1, R)} L${pt(a1, r0)} A${r0} ${r0} 0 0 0 ${pt(a0, r0)} Z" fill="${col}" stroke="#2a0510" stroke-width="1.2"/>
      <text x="${tx}" y="${ty}" transform="rotate(${mid} ${tx} ${ty})" text-anchor="middle" dominant-baseline="central" fill="${tc}" class="rf-t ${txt.length > 2 ? 'sm' : ''}">${txt}</text>`;
  }).join('');
  const studs = WHEEL.map((_, i) => { const [x, y] = pt(i * SEG, 104).split(' '); return `<circle cx="${x}" cy="${y}" r="2.6" fill="#ffe7a3"/>`; }).join('');
  return `<svg viewBox="0 0 220 220" class="rf-svg">
    <circle cx="110" cy="110" r="108" fill="#2a0510" stroke="#e8b923" stroke-width="4"/>
    <g class="rf-rot">${segs}${studs}</g>
    <circle cx="110" cy="110" r="25" fill="#2a0510" stroke="#e8b923" stroke-width="3"/>
    <text x="110" y="111" text-anchor="middle" dominant-baseline="central" class="rf-hub">♣</text>
  </svg>`;
}

function openCabaret({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  const room = document.createElement('div');
  room.className = 'room cabaret';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="rf-curtain l"></div><div class="rf-curtain r"></div><div class="rf-spot"></div>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill rf-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="rf-title">Le Cabaret</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="rf-wheel"><div class="rf-arrow"></div>${wheelSVG()}<div class="rf-bonus"></div></div>
    <div class="rf-live"></div>
    <div class="rf-msg" aria-live="polite"></div>
    <div class="rf-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.rf-panel'), msg = q('.rf-msg'), live = q('.rf-live');
  const rot = q('.rf-rot'), arrow = q('.rf-arrow');
  let closed = false, busy = false, angle = d.angle || 0, raf = 0;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const setAngle = (a) => { angle = a; rot.setAttribute('transform', `rotate(${a % 360} 110 110)`); };
  setAngle(angle);
  const under = (a) => WHEEL[Math.floor((((-a % 360) + 360) % 360) / SEG) % WHEEL.length];
  const recount = () => { d.net = d.rounds.reduce((a, r) => a + (r.ret || 0) - (r.bet || 0), 0); };
  const header = (n) => { q('.rf-round').innerHTML = `Tour <b>${Math.max(1, Math.min(n, TOURS))}</b> / ${TOURS}`; };
  const bonusTag = (n) => { q('.rf-bonus').innerHTML = n ? `★ gain ×${2 ** n}` : ''; q('.rf-bonus').classList.toggle('on', !!n); };

  // ── Écran de mise (à part) ──
  function betScreen() {
    header(d.rounds.length + 1);
    bonusTag(0);
    live.innerHTML = '';
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    d.sym ||= '2';
    const s = sym(d.sym), n = count(d.sym);
    const last = d.rounds.at(-1);
    msg.innerHTML = last ? (last.ret ? `Tour précédent : gagné ! <b>+${last.ret - last.bet}</b>` : 'Tour précédent : perdu…') : 'Choisis ton multiplicateur.';
    panel.innerHTML = max < 1 ? `
      <div class="rf-bet"><p class="rf-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button></div>` : `
      <div class="rf-bet">
        <div class="rf-cap">La table des paris · tour ${d.rounds.length + 1} sur ${TOURS}</div>
        <div class="rf-syms">${SYMS.map((x) => `<button class="rf-sym ${x.k === d.sym ? 'on' : ''}" data-k="${x.k}" style="--c:${x.col}"><b>×${x.k}</b><small>${count(x.k)}/24</small></button>`).join('')}</div>
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="rf-note">Si la roue s'arrête sur <b>×${s.k}</b>, tu reçois <b>${d.pick * s.m} jetons</b>. Chances : <b>${n} sur 24</b> (${pct(n)}).</p>
        <button class="lever go-spin">Lancer la roue</button>
      </div>`;
    panel.querySelectorAll('.chip-btn').forEach((b) => b.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +b.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); betScreen(); });
    panel.querySelectorAll('.rf-sym').forEach((b) => b.onclick = () => { d.sym = b.dataset.k; tone(700, 0.05, { vol: 0.05 }); betScreen(); });
    panel.querySelector('.go-spin')?.addEventListener('click', start);
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betScreen(); });
    panel.querySelector('.stop')?.addEventListener('click', finishAll);
  }

  function start() {
    if (busy) return;
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    if (max < 1) return betScreen();
    unlockAudio();
    const bet = Math.max(1, Math.min(max, d.pick));
    const chain = [];
    do chain.push(api.randInt(WHEEL.length)); while (WHEEL[chain.at(-1)] === 'B' && chain.length < 4);
    const fin = WHEEL[chain.at(-1)];
    const stars = chain.filter((i) => WHEEL[i] === 'B').length;
    const win = fin === d.sym;
    const r = { bet, sym: d.sym, chain, win, ret: win ? bet * sym(d.sym).m * 2 ** stars : 0, paid: false };
    d.rounds.push(r);
    d.started = true;
    api.debit(bet, `Jour 16 : grande roue, tour ${d.rounds.length} : ${bet} sur ×${d.sym}`, api.n);
    recount(); api.save(); api.refresh();
    play(r);
  }

  // ── La roue tourne ──
  function spinTo(idx, ms) {
    return new Promise((res) => {
      const jitter = (Math.random() - 0.5) * SEG * 0.7;
      const target = -(idx * SEG + SEG / 2 + jitter);
      const base = angle;
      let delta = ((target - base) % 360 + 360) % 360;
      delta += 360 * (ms > 5000 ? 6 : 3);
      const t0 = performance.now();
      let lastSeg = Math.floor(base / SEG);
      const ease = (t) => 1 - Math.pow(1 - t, 4);
      const step = (now) => {
        if (closed) return res();
        const t = Math.min(1, (now - t0) / ms);
        const a = base + delta * ease(t);
        setAngle(a);
        const sg = Math.floor(a / SEG);
        if (sg !== lastSeg) {
          lastSeg = sg;
          tone(1500, 0.025, { vol: 0.05 });
          arrow.classList.remove('flick'); void arrow.offsetWidth; arrow.classList.add('flick');
          const k = under(a);
          const nowEl = live.querySelector('.rf-now');
          if (nowEl) { nowEl.textContent = label(k); nowEl.style.color = sym(k)?.col || (k === 'B' ? '#fff4d6' : '#ff5a7a'); }
        }
        if (t < 1) raf = requestAnimationFrame(step);
        else { d.angle = a % 360; res(); }
      };
      raf = requestAnimationFrame(step);
    });
  }

  async function play(r) {
    busy = true;
    header(d.rounds.indexOf(r) + 1);
    const s = sym(r.sym), n = count(r.sym);
    bonusTag(0);
    panel.innerHTML = '';
    live.innerHTML = `<span>Ton pari : <b style="color:${s.col}">×${r.sym}</b> · ${n} chances sur 24 (${pct(n)})</span><span>Sous la flèche : <b class="rf-now">—</b></span>`;
    msg.innerHTML = `${DEALER} lance la roue…`;
    sfx.lever();
    let stars = 0;
    for (let c = 0; c < r.chain.length; c++) {
      const idx = r.chain[c];
      if (c === 0 && !r.whispered) { r.whispered = true; later(() => whisper(['tourne, tourne, bébé…', 'je souffle dessus pour toi, mon chaton', 'ferme les yeux bébou…', 'allez, s\'il te plaît…', 'regarde-la ralentir, bébé']), 2600); }
      later(() => { if (!closed) msg.innerHTML = 'Elle ralentit…'; }, (c ? 3800 : SPIN_MS) * 0.55);
      await spinTo(idx, c ? 4200 : SPIN_MS);
      if (closed) return;
      if (WHEEL[idx] === 'B' && c < r.chain.length - 1) {
        stars++;
        bonusTag(stars);
        msg.innerHTML = `<b>★ Étoile !</b> On relance… et ton gain sera doublé !`;
        [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.18, { type: 'square', vol: 0.12, delay: i * 0.08 }));
        api.haptic([20, 30, 20, 30]);
        room.classList.add('flash'); later(() => room.classList.remove('flash'), 700);
        await wait(1800);
        if (closed) return;
      }
    }
    sfx.stop();
    await wait(500);
    if (closed) return;
    pay(r); api.refresh();
    const fin = WHEEL[r.chain.at(-1)];
    const box = q('.rf-wheel').getBoundingClientRect();
    if (r.win) {
      const m = r.ret / r.bet;
      live.innerHTML = `<div class="rf-big"><small>×${m}</small><b>+${r.ret}</b><small>jetons</small></div>`;
      msg.innerHTML = `<b>×${fin}</b> ! Tu reçois <b>${r.ret} jetons</b> (+${r.ret - r.bet}).`;
      sfx.win(m >= 7);
      api.haptic([25, 40, 25]);
      tone(140, 0.4, { type: 'triangle', vol: 0.25 });
      fx.emit(box.left + box.width / 2, box.top + 20, m >= 7 ? 160 : 70, { speed: 7 });
      if (m >= 7) { room.classList.add('flash'); later(() => room.classList.remove('flash'), 700); }
    } else {
      msg.innerHTML = fin === 'C' ? `<b>♥ Le cœur de Chaton.</b> Tu perds ta mise de ${r.bet}.` : `La roue s'arrête sur <b>${label(fin)}</b>. Tu perds ta mise de ${r.bet}.`;
      sfx.lose();
      api.haptic([60, 40, 60]);
    }
    await wait(900);
    if (closed) return;
    busy = false;
    const more = d.rounds.length < TOURS;
    panel.innerHTML = `<div class="rf-bet"><button class="lever ${more ? 'nxt' : 'end'}">${more ? `Tour suivant (${d.rounds.length + 1} / ${TOURS})` : 'Voir le bilan'}</button></div>`;
    panel.querySelector('.nxt')?.addEventListener('click', betScreen);
    panel.querySelector('.end')?.addEventListener('click', showEnd);
  }

  function pay(r) {
    if (r.paid !== false) return;
    r.paid = true;
    if (r.ret) api.credit(r.ret, `Jour 16 : grande roue, ×${r.sym}${r.ret / r.bet > sym(r.sym).m ? ` avec étoile (×${r.ret / r.bet})` : ''}`, api.n);
    api.save();
  }

  function finishAll() {
    while (d.rounds.length < TOURS) d.rounds.push({ skipped: true, bet: 0, ret: 0 });
    recount(); api.save(); showEnd();
  }
  function showEnd() {
    if (closed || q('.room-end')) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan du cabaret</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 5 tours</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Tour ${i + 1}</span><span>${r.skipped ? '—' : `×${r.sym} → ${label(WHEEL[r.chain.at(-1)])}`}</span><b>${r.skipped ? '' : `${r.ret - r.bet >= 0 ? '+' : ''}${r.ret - r.bet}`}</b></li>`).join('')}</ul>
        <p>${d.net > 0 ? `${DEALER} salue sous le projecteur : « La roue t'aime presque autant que moi, mon chaton. »` : `${DEALER} salue sous le projecteur : « Viens dans mes bras bébé, la roue est jalouse. »`}</p>
        <button class="lever end-btn">Quitter le cabaret</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(list) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.rf-wheel').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = list[Math.floor(Math.random() * list.length)];
    w.style.setProperty('--y', `${rr.bottom - 24}px`);
    room.append(w);
    setTimeout(() => w.classList.add('out'), 2000);
    setTimeout(() => w.remove(), 2500);
  }

  function close(finished = false) {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout);
    removeEventListener('hashchange', onHash);
    music.play('lounge');
    fx.destroy();
    api.save();
    room.classList.remove('open');
    document.body.classList.remove('in-room');
    setTimeout(() => room.remove(), 250);
    api.refresh();
    onClose?.(finished && d.rounds.length >= TOURS && d.rounds.every((r) => r.paid !== false));
  }
  const onHash = () => close();
  addEventListener('hashchange', onHash);
  room.addEventListener('pointerdown', unlockAudio, true);
  q('.room-quit').onclick = () => close();
  q('.howto-btn').onclick = () => { if (!busy) showHowTo(room, RULES); };
  q('.room-sound').onclick = (e) => {
    setSound(!sound.on);
    e.target.textContent = sound.on ? '♪ on' : '♪ off';
    document.querySelector('#snd')?.classList.toggle('off', !sound.on);
  };

  // Reprise : un tour misé mais pas encore vu est rejoué (même résultat)
  const open = d.rounds.find((r) => r.paid === false);
  if (open) play(open);
  else if (d.rounds.length >= TOURS) showEnd();
  else {
    betScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
