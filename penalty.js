// Jour 19, la table : « Le Stade » — tirs au but contre Croupichaton, 3 séries de 5 tirs max.
// Le plongeon de la gardienne est tiré et enregistré au moment du tir ; le gain est payé à l'encaissement.
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const DEALER = 'Croupichaton';
const SERIES = 3;
const SHOTS = 5;
// multiplicateur après k buts : 0,96 × 1,5^k
const MULT = [1, 1.44, 2.16, 3.24, 4.86, 7.29];
// 5 cibles ; la gardienne plonge à gauche (0), reste au centre (1) ou plonge à droite (2)
const ZONES = [
  { k: 'hg', side: 0, x: 18, y: 28, name: 'en haut à gauche' },
  { k: 'bg', side: 0, x: 18, y: 72, name: 'en bas à gauche' },
  { k: 'm', side: 1, x: 50, y: 50, name: 'au milieu' },
  { k: 'hd', side: 2, x: 82, y: 28, name: 'en haut à droite' },
  { k: 'bd', side: 2, x: 82, y: 72, name: 'en bas à droite' },
];
const fmt = (m) => `×${m.toLocaleString('fr-FR')}`;

const RULES = {
  title: 'Les tirs au but',
  steps: [
    'Tu choisis ta mise.',
    `${DEALER} est dans les cages. <b>Touche l'endroit du but</b> où tu veux tirer.`,
    'Au même moment, elle plonge : <b>à gauche</b>, <b>au milieu</b> ou <b>à droite</b>. Si elle plonge du bon côté, elle arrête le tir.',
    '<b>But</b> → ton gain monte : ×1,44, puis ×2,16, ×3,24, ×4,86 et ×7,29 au 5e but.',
    '<b>Arrêt</b> → la série s\'arrête et tu perds ta mise.',
    'Après chaque but, tu choisis : <b>tirer encore</b> ou <b>encaisser</b>. 5 buts, c\'est le maximum : tu encaisses automatiquement.',
    `Tu as droit à <b>${SERIES} séries</b>.`,
  ],
  example: '<p>Tu mises <b>10</b>. But, but : tu es à ×2,16. Tu encaisses → tu reçois <b>21 jetons</b>.</p><p>Si tu retires et qu\'elle arrête le ballon → tu perds tes 10.</p>',
  extra: '<p><b>Les chances</b> : à chaque tir, tu marques <b>2 fois sur 3</b> (67 %), parce qu\'elle ne peut plonger que d\'un seul côté. Marquer 5 buts d\'affilée, ça arrive environ <b>13 fois sur 100</b>.</p>',
};

export const d19 = {
  title: 'Les tirs au but',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const draw = () => {
      const done = d.rounds.filter((r) => r.over && r.paid !== false).length;
      const over = done >= SERIES;
      el.innerHTML = `
        <div class="pn-teaser">
          <div class="pn-mini">⚽</div>
          <p class="lead">${over ? `Bilan des 3 séries : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : d.rounds.length ? `Série ${Math.min(done + 1, SERIES)} sur ${SERIES} : ${DEALER} t'attend dans les cages.`
            : `Un stade la nuit, les projecteurs allumés, et ${DEALER} qui enfile ses gants… <b>3 séries.</b>`}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.rounds.length ? 'Retourner sur le terrain' : 'Entrer sur le terrain'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openStade({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function openStade({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  const room = document.createElement('div');
  room.className = 'room stade';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="pn-lights"><i></i><i></i></div>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill pn-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="pn-title">Le Stade</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="pn-ladder">${MULT.slice(1).map((m, i) => `<span data-i="${i + 1}">${fmt(m)}</span>`).join('')}</div>
    <div class="pn-pitch">
      <div class="pn-goal">
        <div class="pn-net"></div>
        <div class="pn-keeper"><div class="pn-head"><i></i><i></i></div><div class="pn-body"></div><b class="pn-glove l"></b><b class="pn-glove r"></b></div>
        ${ZONES.map((z, i) => `<button class="pn-zone" data-i="${i}" style="left:${z.x}%;top:${z.y}%"></button>`).join('')}
      </div>
      <div class="pn-ball">⚽</div>
      <div class="pn-spot"></div>
    </div>
    <div class="pn-live"></div>
    <div class="pn-msg" aria-live="polite"></div>
    <div class="pn-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.pn-panel'), msg = q('.pn-msg'), live = q('.pn-live');
  const keeper = q('.pn-keeper'), ball = q('.pn-ball'), goalEl = q('.pn-goal');
  let closed = false, busy = false;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const finished = () => d.rounds.filter((r) => r.over && r.paid !== false).length;
  const cur = () => d.rounds.find((r) => !r.over && !r.skipped);
  const goals = (r) => r.shots.filter((s) => s.goal).length;
  const recount = () => { d.net = d.rounds.reduce((a, r) => a + (r.ret || 0) - (r.bet || 0), 0); };
  const header = (n) => { q('.pn-round').innerHTML = `Série <b>${Math.max(1, Math.min(n, SERIES))}</b> / ${SERIES}`; };
  const ladder = (k) => room.querySelectorAll('.pn-ladder span').forEach((s) => { s.classList.toggle('done', +s.dataset.i <= k); s.classList.toggle('next', +s.dataset.i === k + 1); });
  const resetScene = () => {
    keeper.className = 'pn-keeper';
    ball.className = 'pn-ball';
    ball.style.cssText = '';
    room.querySelectorAll('.pn-zone').forEach((z) => z.classList.remove('pick'));
  };

  // ── Écran de mise (à part) ──
  function betScreen() {
    header(finished() + 1);
    ladder(0);
    resetScene();
    room.classList.remove('aiming');
    live.innerHTML = '';
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    const last = [...d.rounds].reverse().find((r) => r.over && !r.skipped);
    msg.innerHTML = last ? (last.ret ? `Série précédente : encaissée ! <b>+${last.ret - last.bet}</b>` : 'Série précédente : arrêtée…') : 'Marque, marque encore… et encaisse avant l\'arrêt.';
    panel.innerHTML = max < 1 ? `
      <div class="pn-bet"><p class="pn-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button></div>` : `
      <div class="pn-bet">
        <div class="pn-cap">La table des paris · série ${finished() + 1} sur ${SERIES}</div>
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="pn-note">Chaque but fait monter ton gain (1 but → <b>${Math.floor(d.pick * MULT[1])}</b>, 5 buts → <b>${Math.floor(d.pick * MULT[5])}</b>). Un arrêt : tu perds ${d.pick}.</p>
        <button class="lever go-start">Poser le ballon</button>
      </div>`;
    panel.querySelectorAll('.chip-btn').forEach((b) => b.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +b.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); betScreen(); });
    panel.querySelector('.go-start')?.addEventListener('click', start);
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betScreen(); });
    panel.querySelector('.stop')?.addEventListener('click', finishAll);
  }

  function start() {
    if (busy) return;
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    if (max < 1) return betScreen();
    unlockAudio();
    const bet = Math.max(1, Math.min(max, d.pick));
    const r = { bet, shots: [], ret: 0, over: false };
    d.rounds.push(r);
    d.started = true;
    api.debit(bet, `Jour 19 : tirs au but, série ${d.rounds.length} : mise de ${bet}`, api.n);
    recount(); api.save(); api.refresh();
    aim(r);
  }

  // ── Viser ──
  function aim(r) {
    const k = goals(r);
    header(d.rounds.indexOf(r) + 1);
    ladder(k);
    resetScene();
    room.classList.add('aiming');
    live.innerHTML = `<span>Tir ${r.shots.length + 1} sur ${SHOTS} · tu marques <b>2 fois sur 3</b> (67 %)</span><span>${k ? `Gain actuel : <b>${fmt(MULT[k])} → ${Math.floor(r.bet * MULT[k])}</b> · ` : ''}si but : <b>${fmt(MULT[k + 1])} → ${Math.floor(r.bet * MULT[k + 1])}</b></span>`;
    msg.innerHTML = 'Touche le but là où tu veux <b>tirer</b>.';
    panel.innerHTML = k ? `<div class="pn-bet"><button class="lever ghost cash">Encaisser ${Math.floor(r.bet * MULT[k])} jetons</button></div>` : '';
    panel.querySelector('.cash')?.addEventListener('click', () => cashOut(r));
  }

  async function shoot(i) {
    const r = cur();
    if (!r || busy || !room.classList.contains('aiming')) return;
    busy = true;
    room.classList.remove('aiming');
    const z = ZONES[i];
    const dive = api.randInt(3);
    const goal = dive !== z.side;
    r.shots.push({ z: i, dive, goal });
    const k = goals(r);
    if (!goal) { r.over = true; r.ret = 0; }
    else if (k >= SHOTS) { r.over = true; r.ret = Math.floor(r.bet * MULT[k]); r.paid = false; }
    recount(); api.save();
    await kick(z, dive, goal, r);
    if (closed) return;
    if (!goal) return lost(r);
    if (r.over) { busy = false; return cashOut(r, true); }
    busy = false;
    aim(r);
  }
  room.querySelectorAll('.pn-zone').forEach((b) => b.addEventListener('click', () => shoot(+b.dataset.i)));

  async function kick(z, dive, goal, r) {
    room.querySelectorAll('.pn-zone')[ZONES.indexOf(z)].classList.add('pick');
    panel.innerHTML = '';
    msg.innerHTML = 'Elle te fixe… tu prends ton élan…';
    if (r.shots.length === 1 && !r.whispered) { r.whispered = true; whisper(['je vais tout arrêter, bébé', 'tire pas sur moi hein', 't\'as peur de moi ou quoi ?', 'vise bien, bébou']); }
    for (let j = 0; j < 10; j++) tone(90 + Math.random() * 30, 0.06, { type: 'triangle', vol: 0.11, delay: j * 0.1 });
    keeper.classList.add('ready');
    await wait(1200);
    if (closed) return;
    // le tir
    const g = goalEl.getBoundingClientRect(), b = ball.getBoundingClientRect();
    const tx = g.left + (g.width * z.x) / 100 - (b.left + b.width / 2);
    const ty = g.top + (g.height * z.y) / 100 - (b.top + b.height / 2);
    tone(120, 0.15, { type: 'square', vol: 0.2 });
    ball.style.transform = `translate(${tx}px, ${ty}px) scale(.55) rotate(540deg)`;
    ball.classList.add('fly');
    keeper.classList.remove('ready');
    keeper.classList.add(['dive-l', 'stay', 'dive-r'][dive]);
    await wait(650);
    if (closed) return;
    if (goal) {
      q('.pn-net').classList.add('ripple');
      later(() => q('.pn-net')?.classList.remove('ripple'), 700);
    } else {
      ball.style.transform = `translate(${tx * 0.6}px, ${ty * 0.2 + 40}px) scale(.7) rotate(700deg)`;
      tone(200, 0.2, { type: 'triangle', vol: 0.25 });
    }
    await wait(350);
  }

  function lost(r) {
    msg.innerHTML = `<b>Arrêté !</b> ${DEALER} a plongé du bon côté. Tu perds ta mise de ${r.bet}.`;
    live.innerHTML = '';
    sfx.lose();
    api.haptic([60, 40, 60]);
    keeper.classList.add('proud');
    later(() => { if (!closed) next(); }, 1300);
  }

  function pay(r) {
    if (r.paid !== false) return;
    r.paid = true;
    if (r.ret) api.credit(r.ret, `Jour 19 : tirs au but, ${goals(r)} but${goals(r) > 1 ? 's' : ''} (${fmt(MULT[goals(r)])})`, api.n);
    recount(); api.save();
  }

  async function cashOut(r, auto = false) {
    if (busy) return;
    busy = true;
    const k = goals(r);
    if (!r.over) { r.over = true; r.ret = Math.floor(r.bet * MULT[k]); r.paid = false; recount(); api.save(); }
    room.classList.remove('aiming');
    panel.innerHTML = '';
    msg.innerHTML = auto ? '<b>5 buts sur 5 !</b>' : 'Tu ramasses le ballon…';
    if (!auto) for (let j = 0; j < 8; j++) tone(90 + Math.random() * 30, 0.06, { type: 'triangle', vol: 0.1, delay: j * 0.09 });
    await wait(auto ? 400 : 800);
    if (closed) return;
    pay(r); api.refresh();
    live.innerHTML = `<div class="pn-big"><small>${k} but${k > 1 ? 's' : ''} · ${fmt(MULT[k])}</small><b>+${r.ret}</b></div>`;
    msg.innerHTML = `Tu reçois <b>${r.ret} jetons</b> (+${r.ret - r.bet}).`;
    sfx.win(k >= 4);
    api.haptic([25, 40, 25]);
    const g = goalEl.getBoundingClientRect();
    fx.emit(g.left + g.width / 2, g.top + g.height / 2, k >= 4 ? 170 : 70, { speed: 7 });
    if (k >= 3) { room.classList.add('flash'); later(() => room.classList.remove('flash'), 700); }
    await wait(800);
    busy = false;
    next();
  }

  function next() {
    if (closed) return;
    busy = false;
    const more = finished() < SERIES;
    panel.innerHTML = `<div class="pn-bet"><button class="lever ${more ? 'nxt' : 'end'}">${more ? `Série suivante (${finished() + 1} / ${SERIES})` : 'Voir le bilan'}</button></div>`;
    panel.querySelector('.nxt')?.addEventListener('click', betScreen);
    panel.querySelector('.end')?.addEventListener('click', showEnd);
  }

  function finishAll() {
    while (d.rounds.length < SERIES) d.rounds.push({ skipped: true, over: true, shots: [], bet: 0, ret: 0 });
    recount(); api.save(); showEnd();
  }
  function showEnd() {
    if (closed || q('.room-end')) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan du stade</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 3 séries</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Série ${i + 1}</span><span>${r.skipped ? '—' : r.ret ? `${goals(r)} but${goals(r) > 1 ? 's' : ''}, encaissé` : `arrêté au tir ${r.shots.length}`}</span><b>${r.skipped ? '' : `${r.ret - r.bet >= 0 ? '+' : ''}${r.ret - r.bet}`}</b></li>`).join('')}</ul>
        <p>${d.net > 0 ? `${DEALER} enlève ses gants : « Ok… t'es meilleur que moi aux penaltys, mon chaton. »` : `${DEALER} enlève ses gants : « J'ai tout arrêté, bébou. Faudra t'entraîner. »`}</p>
        <button class="lever end-btn">Quitter le stade</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(list) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.pn-pitch').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = list[Math.floor(Math.random() * list.length)];
    w.style.setProperty('--y', `${rr.bottom - 30}px`);
    room.append(w);
    setTimeout(() => w.classList.add('out'), 2000);
    setTimeout(() => w.remove(), 2500);
  }

  function close(fin = false) {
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
    onClose?.(fin && finished() >= SERIES);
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
  const unpaid = d.rounds.find((r) => r.over && r.paid === false);
  const open = cur();
  if (unpaid) { header(d.rounds.indexOf(unpaid) + 1); ladder(goals(unpaid)); cashOut(unpaid, goals(unpaid) >= SHOTS); }
  else if (open) aim(open);
  else if (finished() >= SERIES) showEnd();
  else {
    betScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
