// Jour 15 : « La Mine d'or » — une grille de 16 pierres, des pépites et quelques bâtons de dynamite.
// Les dynamites de chaque partie sont tirées et enregistrées dès la mise ; le gain est payé à l'encaissement.
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const DEALER = 'Croupichaton';
const N = 16; // 4 × 4 pierres
const PARTIES = 3;
const MAXM = 10;
const LEVELS = [
  { key: 'p', name: 'Prudent', mines: 2 },
  { key: 'a', name: 'Audacieux', mines: 4 },
  { key: 'f', name: 'Fou', mines: 6 },
];
const lvl = (k) => LEVELS.find((l) => l.key === k) || LEVELS[0];
const fmt = (m) => `×${m.toLocaleString('fr-FR', { minimumFractionDigits: m % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
const pct = (p) => `${Math.round(p * 100)} %`;
// multiplicateur après k pépites avec m dynamites (avantage maison 4 %), plafonné à ×10
function mult(k, m) {
  if (!k) return 1;
  let x = 0.96;
  for (let i = 0; i < k; i++) x *= (N - i) / (N - m - i);
  return Math.min(MAXM, Math.floor(x * 100) / 100);
}
const safeP = (k, m) => (N - m - k) / (N - k); // chance que la prochaine pierre soit une pépite

const RULES = {
  title: 'La mine d\'or',
  steps: [
    'Devant toi, <b>16 pierres</b>. Sous la plupart, une <b>pépite d\'or</b>. Sous quelques-unes, de la <b>dynamite</b>.',
    'Avant de jouer, tu choisis ta mise et ton niveau : <b>Prudent</b> (2 dynamites), <b>Audacieux</b> (4) ou <b>Fou</b> (6).',
    'Touche une pierre pour la casser. <b>Pépite</b> : ton gain monte. <b>Dynamite</b> : boum, tu perds ta mise.',
    'Après chaque pépite, tu choisis : <b>continuer</b> à creuser, ou <b>encaisser</b> ce que tu as gagné.',
    'Plus il y a de dynamite, plus chaque pépite rapporte. <b>×10 c\'est le maximum</b> : arrivé là, tu encaisses automatiquement.',
    'Tu as droit à <b>3 parties</b>.',
  ],
  example: '<p>Niveau Audacieux, tu mises <b>10</b>. Tu trouves 3 pépites (×2,44) et tu encaisses → tu reçois <b>24 jetons</b>.</p><p>Si tu continues et que tu tombes sur la dynamite → tu perds tes 10.</p>',
  extra: '<p><b>Les chances</b> sont affichées en direct. Par exemple, au niveau Prudent, la première pierre est une pépite <b>14 fois sur 16</b> (88 %) : sur 100 parties, tu tomberais sur la dynamite environ 12 fois seulement. Au niveau Fou, c\'est <b>10 fois sur 16</b> (63 %), mais chaque pépite rapporte bien plus.</p>',
};

export const d15 = {
  title: 'La mine d\'or',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const draw = () => {
      const done = d.rounds.filter((r) => r.over || r.skipped).length;
      const over = done >= PARTIES;
      el.innerHTML = `
        <div class="mi-teaser">
          <div class="mi-mini">⛏️</div>
          <p class="lead">${over ? `Bilan des 3 parties : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : done || d.rounds.length ? `Partie ${Math.min(done + 1, PARTIES)} sur ${PARTIES} : la lanterne est encore allumée.`
            : `Un vieil ascenseur, une lanterne, et ${DEALER} qui t'attend tout en bas… <b>3 parties.</b>`}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.rounds.length ? 'Redescendre' : 'Descendre dans la mine'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openMine({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

const GEM = '<svg viewBox="0 0 40 40" class="mi-gem"><path d="M8 15 L14 7 H26 L32 15 L20 34 Z" fill="#ffd23f" stroke="#7a5200" stroke-width="2"/><path d="M8 15 H32 M14 7 L17 15 L20 34 L23 15 L26 7" fill="none" stroke="#b88400" stroke-width="1.4"/><path d="M15 9 L13 14" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>';
const TNT = '<svg viewBox="0 0 40 40" class="mi-tnt"><rect x="9" y="12" width="7" height="22" rx="2" fill="#d6283f" stroke="#3a0509" stroke-width="1.6"/><rect x="16.5" y="12" width="7" height="22" rx="2" fill="#e5384f" stroke="#3a0509" stroke-width="1.6"/><rect x="24" y="12" width="7" height="22" rx="2" fill="#d6283f" stroke="#3a0509" stroke-width="1.6"/><rect x="7" y="20" width="26" height="5" fill="#2a1a0a"/><path d="M20 12 Q22 6 27 5" fill="none" stroke="#2a1a0a" stroke-width="1.6"/><circle cx="28" cy="5" r="3" fill="#ffb02e"/></svg>';

function openMine({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  const room = document.createElement('div');
  room.className = 'room mine';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="mi-beams"></div>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill mi-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="mi-title">La Mine d'or</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="mi-live"></div>
    <div class="mi-grid">${Array.from({ length: N }, (_, i) => `<button class="mi-rock" data-i="${i}"><span class="mi-face"></span></button>`).join('')}</div>
    <div class="mi-msg" aria-live="polite"></div>
    <div class="mi-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.mi-panel'), msg = q('.mi-msg'), live = q('.mi-live');
  const rocks = [...room.querySelectorAll('.mi-rock')];
  let closed = false, busy = false;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const done = () => d.rounds.filter((r) => r.over || r.skipped).length;
  const cur = () => d.rounds.find((r) => !r.over && !r.skipped);
  const gems = (r) => r.picks.filter((i) => !r.mines.includes(i)).length;
  const recount = () => { d.net = d.rounds.reduce((a, r) => a + (r.ret || 0) - (r.bet || 0), 0); };
  const header = (n) => { q('.mi-round').innerHTML = `Partie <b>${Math.max(1, Math.min(n, PARTIES))}</b> / ${PARTIES}`; };

  function paintGrid(r, revealAll = false) {
    rocks.forEach((b, i) => {
      b.className = 'mi-rock';
      const face = b.querySelector('.mi-face');
      face.innerHTML = '';
      if (!r) return;
      const isMine = r.mines.includes(i);
      if (r.picks.includes(i)) { b.classList.add('open', isMine ? 'boom' : 'gold'); face.innerHTML = isMine ? TNT : GEM; }
      else if (revealAll) { b.classList.add('open', 'ghost', isMine ? 'boom' : 'gold'); face.innerHTML = isMine ? TNT : GEM; }
    });
  }

  function showLive(r) {
    const lv = lvl(r.level), k = gems(r);
    const now = mult(k, lv.mines), nxt = mult(k + 1, lv.mines);
    live.innerHTML = `
      <div><span>Gain actuel</span><b>${k ? `${fmt(now)} → ${Math.floor(r.bet * now)}` : '—'}</b></div>
      <div><span>Prochaine pierre</span><b class="mi-p">${pct(safeP(k, lv.mines))} pépite</b></div>
      <div><span>Si pépite</span><b>${fmt(nxt)} → ${Math.floor(r.bet * nxt)}</b></div>`;
  }

  // ── Écran de mise (à part) ──
  function betScreen() {
    header(done() + 1);
    room.classList.remove('digging');
    paintGrid(null);
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    d.level ||= 'p';
    const lv = lvl(d.level);
    const last = [...d.rounds].reverse().find((r) => r.over && !r.skipped);
    live.innerHTML = '';
    msg.innerHTML = last ? (last.ret ? `Partie précédente : encaissée ! <b>+${last.ret - last.bet}</b>` : 'Partie précédente : boum…') : 'Casse les pierres, garde les pépites.';
    panel.innerHTML = max < 1 ? `
      <div class="mi-bet"><p class="mi-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button></div>` : `
      <div class="mi-bet">
        <div class="mi-cap">La table des paris · partie ${done() + 1} sur ${PARTIES}</div>
        <div class="mi-levels">${LEVELS.map((l) => `<button class="mi-lv ${l.key === d.level ? 'on' : ''}" data-k="${l.key}"><b>${l.name}</b><small>${l.mines} dynamites</small></button>`).join('')}</div>
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="mi-note">1re pierre : pépite <b>${N - lv.mines} fois sur 16</b> (${pct(safeP(0, lv.mines))}) → ${fmt(mult(1, lv.mines))}. Encaisse quand tu veux ; la dynamite te fait perdre ta mise.</p>
        <button class="lever go-dig">Allumer la lanterne</button>
      </div>`;
    panel.querySelectorAll('.chip-btn').forEach((b) => b.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +b.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); betScreen(); });
    panel.querySelectorAll('.mi-lv').forEach((b) => b.onclick = () => { d.level = b.dataset.k; tone(700, 0.05, { vol: 0.05 }); betScreen(); });
    panel.querySelector('.go-dig')?.addEventListener('click', start);
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betScreen(); });
    panel.querySelector('.stop')?.addEventListener('click', finishAll);
  }

  function start() {
    if (busy) return;
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    if (max < 1) return betScreen();
    unlockAudio();
    const lv = lvl(d.level);
    const bet = Math.max(1, Math.min(max, d.pick));
    const pool = Array.from({ length: N }, (_, i) => i), mines = [];
    for (let k = 0; k < lv.mines; k++) mines.push(pool.splice(api.randInt(pool.length), 1)[0]);
    const r = { bet, level: lv.key, mines, picks: [], ret: 0, over: false };
    d.rounds.push(r);
    d.started = true;
    api.debit(bet, `Jour 15 : mine d'or, partie ${done() + 1} : mise de ${bet}`, api.n);
    recount(); api.save(); api.refresh();
    dig(r);
  }

  // ── On creuse ──
  function dig(r) {
    header(d.rounds.filter((x) => !x.skipped).indexOf(r) + 1);
    paintGrid(r);
    showLive(r);
    room.classList.add('digging');
    const k = gems(r);
    msg.innerHTML = k ? `<b>${k} pépite${k > 1 ? 's' : ''}</b> ! Tu continues ?` : 'Touche une pierre pour la casser.';
    const win = Math.floor(r.bet * mult(k, lvl(r.level).mines));
    panel.innerHTML = `<div class="mi-bet"><button class="lever cash" ${k ? '' : 'disabled'}>${k ? `Encaisser ${win} jetons` : 'Trouve une pépite pour encaisser'}</button></div>`;
    panel.querySelector('.cash').onclick = () => cashOut(r);
  }

  async function hit(i) {
    const r = cur();
    if (!r || busy || r.picks.includes(i)) return;
    busy = true;
    room.classList.remove('digging');
    const lv = lvl(r.level);
    const isMine = r.mines.includes(i);
    r.picks.push(i);
    const k = gems(r);
    if (isMine) { r.over = true; r.ret = 0; }
    else if (mult(k, lv.mines) >= MAXM || k === N - lv.mines) { r.over = true; r.ret = Math.floor(r.bet * mult(k, lv.mines)); r.paid = false; r.auto = true; }
    recount(); api.save();
    // suspense : la pierre tremble, les coups de pioche
    const b = rocks[i];
    b.classList.add('shake');
    panel.innerHTML = '<div class="mi-bet"><button class="lever" disabled>Coup de pioche…</button></div>';
    const n = 4 + Math.min(4, k);
    for (let j = 0; j < n; j++) tone(110 + j * 12, 0.07, { type: 'square', vol: 0.06, delay: j * 0.16 });
    if (k === 2 && !isMine && !r.whispered) { r.whispered = true; whisper(['doucement bébé…', 'creuse, mon chaton', 't\'as peur bébou ?', 'encaisse ou continue… je dis rien', 'je te regarde creuser, bébé']); }
    await wait(n * 160 + 200);
    if (closed) return;
    b.classList.remove('shake');
    b.classList.add('open', isMine ? 'boom' : 'gold');
    b.querySelector('.mi-face').innerHTML = isMine ? TNT : GEM;
    const rr = b.getBoundingClientRect();
    if (isMine) {
      sfx.lose();
      tone(70, 0.6, { type: 'sawtooth', vol: 0.25, slide: 0.4 });
      api.haptic([90, 40, 120]);
      room.classList.add('quake'); later(() => room.classList.remove('quake'), 600);
      live.innerHTML = '';
      msg.innerHTML = `Boum ! Tu perds ta mise de <b>${r.bet}</b>.`;
      await wait(900);
      if (closed) return;
      paintGrid(r, true);
      busy = false;
      return nextButton();
    }
    tone(900 + k * 80, 0.12, { vol: 0.08 });
    tone(1350 + k * 80, 0.12, { vol: 0.06, delay: 0.08 });
    api.haptic(20);
    fx.emit(rr.left + rr.width / 2, rr.top + rr.height / 2, 18 + k * 4, { speed: 4 });
    if (r.over) { busy = false; return cashOut(r, true); }
    busy = false;
    dig(r);
  }
  rocks.forEach((b) => b.addEventListener('click', () => hit(+b.dataset.i)));

  function pay(r) {
    if (r.paid !== false) return;
    r.paid = true;
    if (r.ret) api.credit(r.ret, `Jour 15 : mine d'or encaissée (${fmt(mult(gems(r), lvl(r.level).mines))})`, api.n);
    api.save();
  }
  async function cashOut(r, auto = false) {
    if (busy) return;
    busy = true;
    const m = mult(gems(r), lvl(r.level).mines);
    if (!r.over) { r.over = true; r.ret = Math.floor(r.bet * m); r.paid = false; recount(); api.save(); }
    room.classList.remove('digging');
    panel.innerHTML = '';
    msg.innerHTML = auto ? (m >= MAXM ? '<b>×10</b>, le maximum !' : 'Toutes les pépites !') : 'On remonte le wagonnet…';
    for (let i = 0; i < 8; i++) tone(90 + Math.random() * 30, 0.06, { type: 'triangle', vol: 0.1, delay: i * 0.09 });
    await wait(900);
    if (closed) return;
    pay(r); api.refresh();
    paintGrid(r, true);
    live.innerHTML = `<div class="mi-big"><small>${fmt(m)}</small><b>+${r.ret}</b><small>jetons</small></div>`;
    msg.innerHTML = `Tu reçois <b>${r.ret} jetons</b> (+${r.ret - r.bet}).`;
    sfx.win(m >= 3);
    api.haptic([25, 40, 25]);
    const g = q('.mi-grid').getBoundingClientRect();
    fx.emit(g.left + g.width / 2, g.top + g.height / 2, m >= 3 ? 150 : 70, { speed: 7 });
    if (m >= 3) { room.classList.add('flash'); later(() => room.classList.remove('flash'), 700); }
    await wait(700);
    busy = false;
    nextButton();
  }

  function nextButton() {
    if (closed) return;
    const more = done() < PARTIES;
    panel.innerHTML = `<div class="mi-bet"><button class="lever ${more ? 'nxt' : 'end'}">${more ? `Partie suivante (${done() + 1} / ${PARTIES})` : 'Voir le bilan'}</button></div>`;
    panel.querySelector('.nxt')?.addEventListener('click', betScreen);
    panel.querySelector('.end')?.addEventListener('click', showEnd);
  }

  function finishAll() {
    while (d.rounds.length < PARTIES) d.rounds.push({ skipped: true, bet: 0, ret: 0 });
    recount(); api.save(); showEnd();
  }
  function showEnd() {
    if (closed || q('.room-end')) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan de la mine</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 3 parties</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Partie ${i + 1}</span><span>${r.skipped ? '—' : r.ret ? `${lvl(r.level).name} ${fmt(mult(gems(r), lvl(r.level).mines))}` : `${lvl(r.level).name} · boum`}</span><b>${r.skipped ? '' : `${r.ret - r.bet >= 0 ? '+' : ''}${r.ret - r.bet}`}</b></li>`).join('')}</ul>
        <p>${d.net > 0 ? `${DEALER} souffle la lanterne : « T'as trouvé de l'or, mon chaton. Je suis fière de toi. »` : `${DEALER} souffle la lanterne : « Viens là bébé, la prochaine fois on creuse ensemble. »`}</p>
        <button class="lever end-btn">Remonter à la surface</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(list) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.mi-grid').getBoundingClientRect();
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
    onClose?.(finished && done() >= PARTIES);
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
  d.rounds.forEach((r) => r.over && pay(r));
  const open = cur();
  if (open) dig(open);
  else if (done() >= PARTIES) showEnd();
  else {
    betScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
