// Jour 13 : « Le Bonneteau » — 3 gobelets, une bille, 3 manches de plus en plus rapides.
// Le mélange de chaque manche est tiré et enregistré dès la mise ; le gain est payé à la révélation.
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const DEALER = 'Croupichaton';
const MANCHES = [
  { name: 'tranquille', mult: 1.5, swaps: 6, ms: 560 },
  { name: 'rapide', mult: 2, swaps: 10, ms: 340 },
  { name: 'à la parisienne', mult: 3, swaps: 15, ms: 215 },
];
const ROUNDS = MANCHES.length;
const X = [17, 50, 83]; // positions des gobelets (en % de la largeur)
const fmt = (m) => `×${m.toLocaleString('fr-FR')}`;

const RULES = {
  title: 'Le bonneteau',
  steps: [
    `${DEALER} pose une <b>bille</b> sous l'un des <b>3 gobelets</b>. Tu la vois.`,
    'Puis elle <b>mélange</b> les gobelets. Suis des yeux celui qui cache la bille !',
    'Quand elle s\'arrête, <b>touche le gobelet</b> où tu penses que se trouve la bille.',
    'Si la bille est dessous, <b>tu gagnes</b>. Sinon, tu perds ta mise.',
    'Il y a <b>3 manches</b>, chacune plus rapide que la précédente, et qui rapporte plus : <b>×1,5</b>, puis <b>×2</b>, puis <b>×3</b>.',
    'Avant chaque manche, tu choisis ta mise.',
  ],
  example: '<p>Manche 2 (×2) : tu mises <b>10</b> et tu trouves la bille → tu reçois <b>20 jetons</b> (tes 10 + 10 de gain).</p><p>Si tu te trompes de gobelet → tu perds tes 10.</p>',
  extra: '<p><b>Les chances</b> : au hasard, tu as <b>1 chance sur 3</b> (33 %) : sur 100 essais au hasard, tu trouverais environ 33 fois. Mais si tu suis bien la bille, tu peux faire beaucoup mieux : tout dépend de tes yeux.</p>',
};

export const d13 = {
  title: 'Le bonneteau',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const draw = () => {
      const done = d.rounds.filter((r) => r.pick != null || r.skipped).length;
      const over = done >= ROUNDS;
      el.innerHTML = `
        <div class="bn-teaser">
          <div class="bn-mini"><i></i><i></i><i></i></div>
          <p class="lead">${over ? `Bilan des 3 manches : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : done ? `Manche ${done + 1} sur ${ROUNDS} : ${DEALER} t'attend sur le trottoir.`
            : `Une rue de Paris, la nuit. Un carton posé sur le trottoir, et ${DEALER} qui t'appelle… <b>3 manches.</b>`}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : done ? 'Retourner dans la rue' : 'Descendre dans la rue'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openTrottoir({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function cupSVG() {
  return `<svg viewBox="0 0 80 92" class="bn-cup-svg">
    <defs><linearGradient id="bnG" x1="0" x2="1"><stop offset="0" stop-color="#7a0f1d"/><stop offset=".35" stop-color="#d6283f"/><stop offset=".55" stop-color="#ff6b7d"/><stop offset="1" stop-color="#6b0a17"/></linearGradient></defs>
    <path d="M14 6 H66 L76 86 H4 Z" fill="url(#bnG)" stroke="#2a0509" stroke-width="2"/>
    <rect x="1" y="82" width="78" height="9" rx="3" fill="#f3d27a" stroke="#2a0509" stroke-width="2"/>
    <rect x="12" y="2" width="56" height="7" rx="3" fill="#f3d27a" stroke="#2a0509" stroke-width="2"/>
    <path d="M22 26 H58" stroke="#fff" stroke-opacity=".35" stroke-width="3"/>
  </svg>`;
}

function openTrottoir({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  const room = document.createElement('div');
  room.className = 'room trottoir';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="bn-sky"><div class="bn-moon"></div><svg class="bn-tower" viewBox="0 0 60 140"><path d="M30 0 L33 30 L38 62 L44 92 L58 140 H44 Q30 112 16 140 H2 L16 92 L22 62 L27 30 Z M20 92 H40 M24 62 H36" fill="#0b0f22" stroke="#2c3560" stroke-width="1.5"/></svg><div class="bn-lamp"></div></div>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill bn-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="bn-title">Le Bonneteau</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="bn-box">
      <div class="bn-cups">
        <div class="bn-ball"></div>
        ${[0, 1, 2].map((i) => `<button class="bn-cup" data-c="${i}" style="left:${X[i]}%">${cupSVG()}</button>`).join('')}
      </div>
      <div class="bn-scrawl"></div>
    </div>
    <div class="bn-msg" aria-live="polite"></div>
    <div class="bn-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.bn-panel'), msg = q('.bn-msg');
  const cups = [...room.querySelectorAll('.bn-cup')];
  const ball = q('.bn-ball');
  let closed = false, busy = false, pickable = false, pos = [0, 1, 2];
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const done = () => d.rounds.filter((r) => r.pick != null || r.skipped).length;
  const recount = () => { d.net = d.rounds.reduce((a, r) => a + (r.ret || 0) - (r.bet || 0), 0); };
  const header = () => { const n = Math.min(done() + 1, ROUNDS); q('.bn-round').innerHTML = `Manche <b>${n}</b> / ${ROUNDS}`; };
  const place = () => cups.forEach((c, i) => { c.style.left = `${X[pos[i]]}%`; c.classList.remove('up', 'pick', 'right', 'wrong'); });
  const showBall = (cupId) => { ball.style.left = `${X[pos[cupId]]}%`; };

  // ── Écran de mise (à part) ──
  function betScreen() {
    header();
    pos = [0, 1, 2]; place();
    ball.classList.remove('show');
    const m = MANCHES[done()];
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    q('.bn-scrawl').textContent = `Manche ${done() + 1} : ${m.name} · ${fmt(m.mult)}`;
    const last = [...d.rounds].reverse().find((r) => r.pick != null);
    msg.innerHTML = last ? (last.win ? `Manche précédente : trouvée ! <b>+${last.ret - last.bet}</b>` : 'Manche précédente : ratée…') : 'Suis la bille. Trouve-la et tu gagnes.';
    panel.innerHTML = max < 1 ? `
      <div class="bn-bet"><p class="bn-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button></div>` : `
      <div class="bn-bet">
        <div class="bn-cap">La table des paris · manche ${done() + 1} (${m.name})</div>
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="bn-note">Trouve la bille : tu reçois <b>${Math.floor(d.pick * m.mult)} jetons</b> (${fmt(m.mult)}). Sinon, tu perds ${d.pick}.</p>
        <button class="lever go-mix">Poser la bille</button>
      </div>`;
    panel.querySelectorAll('.chip-btn').forEach((b) => b.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +b.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); betScreen(); });
    panel.querySelector('.go-mix')?.addEventListener('click', start);
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betScreen(); });
    panel.querySelector('.stop')?.addEventListener('click', finishAll);
  }

  function start() {
    if (busy) return;
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    if (max < 1) return betScreen();
    unlockAudio();
    const i = done();
    const m = MANCHES[i];
    const bet = Math.max(1, Math.min(max, d.pick));
    const swaps = [];
    for (let k = 0; k < m.swaps; k++) { const a = api.randInt(3); let b = api.randInt(2); if (b >= a) b++; swaps.push([a, b]); }
    const r = { bet, mult: m.mult, ball: api.randInt(3), swaps, pick: null, ret: 0 };
    d.rounds.push(r);
    d.started = true;
    api.debit(bet, `Jour 13 : bonneteau, manche ${i + 1} : mise de ${bet}`, api.n);
    recount(); api.save(); api.refresh();
    play(r);
  }

  // ── La bille, le mélange ──
  async function play(r) {
    busy = true; pickable = false;
    header();
    const i = d.rounds.indexOf(r);
    const m = MANCHES[i];
    q('.bn-scrawl').textContent = `Manche ${i + 1} : ${m.name} · ${fmt(m.mult)}`;
    panel.innerHTML = `<div class="bn-live"><span>Au hasard : <b>1 chance sur 3</b> (33 %)</span><span>Ta mise : <b>${r.bet}</b> → <b>${Math.floor(r.bet * r.mult)}</b></span></div>`;
    pos = [0, 1, 2]; place();
    msg.innerHTML = `${DEALER} pose la bille…`;
    // on montre la bille
    showBall(r.ball);
    await wait(400);
    cups[r.ball].classList.add('up');
    ball.classList.add('show');
    tone(900, 0.1, { vol: 0.06 });
    await wait(1400);
    cups[r.ball].classList.remove('up');
    await wait(450);
    ball.classList.remove('show');
    msg.innerHTML = 'Suis-la bien…';
    if (closed) return;
    // mélange
    for (let k = 0; k < r.swaps.length; k++) {
      if (closed) return;
      const [pa, pb] = r.swaps[k];
      const ca = pos.indexOf(pa), cb = pos.indexOf(pb);
      const dur = m.ms;
      const arc = (el, from, to, dy, z) => {
        el.style.zIndex = z;
        el.animate([
          { left: `${X[from]}%`, transform: 'translate(-50%, 0) scale(1)' },
          { left: `${(X[from] + X[to]) / 2}%`, transform: `translate(-50%, ${dy}px) scale(${dy > 0 ? 1.07 : 0.93})` },
          { left: `${X[to]}%`, transform: 'translate(-50%, 0) scale(1)' },
        ], { duration: dur, easing: 'ease-in-out' });
        el.style.left = `${X[to]}%`;
      };
      arc(cups[ca], pa, pb, 16, 3);
      arc(cups[cb], pb, pa, -16, 1);
      pos[ca] = pb; pos[cb] = pa;
      tone(300 + Math.random() * 200, 0.05, { type: 'triangle', vol: 0.05, slide: 1.4 });
      if (k === Math.floor(r.swaps.length / 2) && !r.whispered) { r.whispered = true; whisper(['regarde-les droit dans les yeux bébé', 'suis la bille bébou', 'j\'espère que ça va pas trop vite pour toi', 'ne cligne pas des yeux !', 'je triche pas hein']); }
      await wait(dur + 40);
    }
    cups.forEach((c) => (c.style.zIndex = ''));
    if (closed) return;
    msg.innerHTML = 'Alors… <b>sous quel gobelet</b> est la bille ? Touche-le.';
    busy = false; pickable = true;
    room.classList.add('picking');
  }

  function pay(r) {
    if (r.paid !== false) return;
    r.paid = true;
    if (r.ret) api.credit(r.ret, `Jour 13 : bonneteau, bille trouvée (${fmt(r.mult)})`, api.n);
    api.save();
  }
  async function choose(cupId) {
    if (!pickable || busy) return;
    pickable = false; busy = true;
    room.classList.remove('picking');
    const r = d.rounds[d.rounds.length - 1];
    r.pick = cupId;
    r.win = cupId === r.ball;
    r.ret = r.win ? Math.floor(r.bet * r.mult) : 0;
    r.paid = false;
    recount(); api.save();
    cups[cupId].classList.add('pick');
    msg.innerHTML = 'Voyons voir…';
    for (let i = 0; i < 12; i++) tone(90 + Math.random() * 30, 0.06, { type: 'triangle', vol: 0.11, delay: i * 0.09 });
    await wait(1300);
    if (closed) return;
    showBall(r.ball);
    cups[cupId].classList.add('up');
    if (r.win) ball.classList.add('show');
    await wait(500);
    pay(r); api.refresh();
    if (r.win) {
      cups[cupId].classList.add('right');
      msg.innerHTML = `Trouvée ! Tu reçois <b>${r.ret} jetons</b> (+${r.ret - r.bet}).`;
      sfx.win(r.mult >= 3);
      api.haptic([25, 40, 25]);
      tone(140, 0.4, { type: 'triangle', vol: 0.25 });
      const rr = cups[cupId].getBoundingClientRect();
      fx.emit(rr.left + rr.width / 2, rr.top + rr.height, r.mult >= 3 ? 150 : 70, { speed: 7 });
      if (r.mult >= 3) { room.classList.add('flash'); later(() => room.classList.remove('flash'), 700); }
    } else {
      cups[cupId].classList.add('wrong');
      msg.innerHTML = 'Vide…';
      sfx.lose();
      api.haptic([60, 40, 60]);
      await wait(900);
      if (closed) return;
      cups[r.ball].classList.add('up');
      ball.classList.add('show');
      msg.innerHTML = `La bille était là ! Tu perds ta mise de <b>${r.bet}</b>.`;
    }
    await wait(900);
    if (closed) return;
    busy = false;
    const more = done() < ROUNDS;
    panel.innerHTML = `<div class="bn-bet"><button class="lever ${more ? 'nxt' : 'end'}">${more ? `Manche suivante (${done() + 1} / ${ROUNDS}) · ${fmt(MANCHES[done()].mult)}` : 'Voir le bilan'}</button></div>`;
    panel.querySelector('.nxt')?.addEventListener('click', betScreen);
    panel.querySelector('.end')?.addEventListener('click', showEnd);
  }
  cups.forEach((c) => c.addEventListener('click', () => choose(+c.dataset.c)));

  function finishAll() {
    while (d.rounds.length < ROUNDS) d.rounds.push({ skipped: true, bet: 0, ret: 0 });
    recount(); api.save(); showEnd();
  }
  function showEnd() {
    if (closed || q('.room-end')) return;
    header();
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan du trottoir</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 3 manches</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Manche ${i + 1}</span><span>${r.skipped ? '—' : r.win ? `trouvée ${fmt(r.mult)}` : 'ratée'}</span><b>${r.skipped ? '' : `${r.ret - r.bet >= 0 ? '+' : ''}${r.ret - r.bet}`}</b></li>`).join('')}</ul>
        <p>${d.rounds.every((r) => r.win) ? `${DEALER} range son carton : « Trois sur trois bébé ! T'as des yeux de lynx, mon chaton. »` : `${DEALER} range son carton : « Reviens quand tu veux, chef. »`}</p>
        <button class="lever end-btn">Quitter la rue</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(list) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.bn-box').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = list[Math.floor(Math.random() * list.length)];
    w.style.setProperty('--y', `${rr.top - 4}px`);
    room.append(w);
    setTimeout(() => w.classList.add('out'), 2000);
    setTimeout(() => w.remove(), 2500);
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
    onClose?.(finished && done() >= ROUNDS);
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

  // Reprise
  d.rounds.forEach((r) => r.pick != null && pay(r));
  const open = d.rounds.find((r) => !r.skipped && r.pick == null);
  if (open) play(open); // le mélange est rejoué depuis le début (même mélange)
  else if (done() >= ROUNDS) showEnd();
  else {
    betScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
