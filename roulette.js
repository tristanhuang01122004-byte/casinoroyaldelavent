// Jour 8 : « Monte-Carlo » — roulette européenne, 3 lancers, plusieurs paris possibles.
// Le numéro est tiré et les gains payés AVANT l'animation.
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const ROUNDS = 3;
const ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const REDS = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
const color = (n) => (n === 0 ? 'vert' : REDS.has(n) ? 'rouge' : 'noir');
// Numéros porte-bonheur du couple (jamais annoncés à l'avance).
const LUCKY = { 19: 'Le 19… comme le 19 janvier, le jour où tout a commencé.', 4: 'Le 4… le chiffre préféré de ta croupière.' };
const LUCKY_BONUS = 10;

const BETS = {
  rouge: { label: 'Rouge', mult: 2, wins: (n) => color(n) === 'rouge' },
  noir: { label: 'Noir', mult: 2, wins: (n) => color(n) === 'noir' },
  pair: { label: 'Pair', mult: 2, wins: (n) => n > 0 && n % 2 === 0 },
  impair: { label: 'Impair', mult: 2, wins: (n) => n % 2 === 1 },
  petit: { label: '1 à 18', mult: 2, wins: (n) => n >= 1 && n <= 18 },
  grand: { label: '19 à 36', mult: 2, wins: (n) => n >= 19 },
  d1: { label: '1 à 12', mult: 3, wins: (n) => n >= 1 && n <= 12 },
  d2: { label: '13 à 24', mult: 3, wins: (n) => n >= 13 && n <= 24 },
  d3: { label: '25 à 36', mult: 3, wins: (n) => n >= 25 },
};
const isNum = (k) => k.startsWith('num');
const betInfo = (k) => (isNum(k) ? { label: `Le ${k.slice(3)}`, mult: 36, wins: (n) => n === +k.slice(3) } : BETS[k]);
const chance = (k) => {
  const m = betInfo(k).mult;
  return m === 36 ? 1 / 37 : m === 3 ? 12 / 37 : 18 / 37;
};
const pct = (p) => `${(p * 100).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} %`;

const RULES = {
  title: 'La roulette',
  steps: [
    'La roue a <b>37 cases</b>, numérotées de 0 à 36. Elles sont rouges ou noires, sauf le <b>0</b> qui est vert.',
    'Avant le lancer, tu <b>poses tes jetons</b> : choisis la valeur d\'un jeton (1, 5 ou 10), puis touche les cases où tu veux miser. Tu peux miser sur plusieurs cases.',
    'La croupière lance la bille. Elle tourne, ralentit… et s\'arrête sur un numéro.',
    'Chaque pari qui correspond à ce numéro est <b>gagnant</b>. Les autres sont perdus.',
    'Si la bille tombe sur le <b>0</b>, tous les paris sont perdus (sauf si tu as misé sur le 0 lui-même).',
    'Tu as <b>3 lancers</b>.',
  ],
  example: '<p>Tu mises <b>10 sur Rouge</b>. La bille tombe sur le <b>23 rouge</b> → tu reçois <b>20 jetons</b> (tes 10 + 10 de gain).</p><p>Tu mises <b>2 sur le 7</b>. La bille tombe sur le 7 → tu reçois <b>72 jetons</b> (2 × 36).</p>',
  extra: '<p><b>Les gains</b> : Rouge, Noir, Pair, Impair, 1 à 18, 19 à 36 → mise ×2 · une douzaine (1 à 12, 13 à 24, 25 à 36) → mise ×3 · un seul numéro → mise ×36.</p><p><b>Les chances</b> : « Rouge → 48,6 % » veut dire que sur 100 lancers, la bille tombe sur un rouge environ 49 fois. Un seul numéro : environ 3 fois sur 100.</p>',
};

export const d8 = {
  title: 'La roulette',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const draw = () => {
      const over = d.rounds.length >= ROUNDS;
      el.innerHTML = `
        <div class="mc-teaser">
          <div class="mc-mini"></div>
          <p class="lead">${over ? `Bilan des 3 lancers : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : d.rounds.length ? `Lancer ${d.rounds.length + 1} sur ${ROUNDS} : la roue t'attend.`
            : 'Le grand casino de Monte-Carlo t\'ouvre ses portes. Une roue, une bille, <b>3 lancers</b>.'}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.rounds.length ? 'Retourner à la roue' : 'Entrer à Monte-Carlo'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (d.rounds.length >= ROUNDS) return api.complete();
        unlockAudio();
        openMonteCarlo({ api, onClose: (done) => (done ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function wheelSVG() {
  const R = 100, seg = 360 / 37;
  let out = '';
  ORDER.forEach((n, i) => {
    const a0 = (i * seg - seg / 2 - 90) * Math.PI / 180, a1 = (i * seg + seg / 2 - 90) * Math.PI / 180;
    const p = (a, r) => `${(110 + r * Math.cos(a)).toFixed(2)} ${(110 + r * Math.sin(a)).toFixed(2)}`;
    const fill = n === 0 ? '#1f7a4a' : REDS.has(n) ? '#b3122e' : '#111';
    out += `<path d="M ${p(a0, 62)} L ${p(a0, R)} A ${R} ${R} 0 0 1 ${p(a1, R)} L ${p(a1, 62)} A 62 62 0 0 0 ${p(a0, 62)} Z" fill="${fill}" stroke="#e8d9a8" stroke-width=".6"/>`;
    const am = (i * seg - 90) * Math.PI / 180;
    out += `<text x="${(110 + 86 * Math.cos(am)).toFixed(2)}" y="${(110 + 86 * Math.sin(am)).toFixed(2)}" transform="rotate(${(i * seg).toFixed(2)} ${(110 + 86 * Math.cos(am)).toFixed(2)} ${(110 + 86 * Math.sin(am)).toFixed(2)})" text-anchor="middle" dominant-baseline="central" font-size="9" font-weight="800" fill="#fff">${n}</text>`;
  });
  return `<svg viewBox="0 0 220 220" class="mc-svg">
    <circle cx="110" cy="110" r="108" fill="#3a2a12" stroke="#e8d9a8" stroke-width="3"/>
    ${out}
    <circle cx="110" cy="110" r="62" fill="#5a3d16" stroke="#e8d9a8" stroke-width="1.5"/>
    <circle cx="110" cy="110" r="40" fill="#2a1d0a"/>
    <g stroke="#e8d9a8" stroke-width="5" stroke-linecap="round"><line x1="110" y1="80" x2="110" y2="140"/><line x1="80" y1="110" x2="140" y2="110"/></g>
    <circle cx="110" cy="110" r="9" fill="#e8d9a8"/>
  </svg>`;
}

/* ───────────── La salle ───────────── */
function openMonteCarlo({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  d.chip ||= 1;
  d.bets ||= {};
  const room = document.createElement('div');
  room.className = 'room montecarlo';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill mc-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="mc-title">Monte-Carlo</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="mc-wheel-wrap">
      <div class="mc-wheel">${wheelSVG()}</div>
      <div class="mc-ball-track"><i class="mc-ball"></i></div>
      <div class="mc-pointer">▼</div>
      <div class="mc-result"></div>
    </div>
    <div class="mc-msg" aria-live="polite"></div>
    <div class="mc-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.mc-panel'), msg = q('.mc-msg');
  const wheel = q('.mc-wheel'), track = q('.mc-ball-track');
  let closed = false, busy = false, wheelAngle = 0;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const recount = () => { d.net = d.rounds.reduce((a, r) => a + r.ret - r.total, 0); };
  const header = () => { q('.mc-round').innerHTML = `Lancer <b>${Math.min(d.rounds.length + 1, ROUNDS)}</b> / ${ROUNDS}`; };
  const total = () => Object.values(d.bets).reduce((a, v) => a + v, 0);

  // ── Écran de mise : le tapis ──
  function betScreen() {
    header();
    q('.mc-result').className = 'mc-result';
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    const t = total();
    const last = d.rounds[d.rounds.length - 1];
    msg.innerHTML = last ? `Dernier numéro : <b class="c-${color(last.n)}">${last.n}</b>.` : 'Choisis la valeur de ton jeton, puis touche les cases où tu mises.';
    const cell = (k) => `<button class="mc-b ${k === 'rouge' ? 'red' : k === 'noir' ? 'blk' : ''}" data-k="${k}"><span>${betInfo(k).label}</span><small>×${betInfo(k).mult}</small>${d.bets[k] ? `<i class="mc-chip">${d.bets[k]}</i>` : ''}</button>`;
    const nums = Object.keys(d.bets).filter(isNum);
    panel.innerHTML = max < 1 ? `
      <div class="mc-bet"><p class="mc-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button></div>` : `
      <div class="mc-bet">
        <div class="mc-chips"><span>Jeton :</span>${[1, 5, 10].map((v) => `<button class="mc-cv ${d.chip === v ? 'on' : ''}" data-v="${v}">${v}</button>`).join('')}<span class="mc-tot">Misé : <b>${t}</b> / ${max}</span></div>
        <div class="mc-grid">${['rouge', 'noir', 'pair', 'impair', 'petit', 'grand'].map(cell).join('')}</div>
        <div class="mc-grid three">${['d1', 'd2', 'd3'].map(cell).join('')}</div>
        <button class="mc-num-btn">Miser sur un numéro (×36)${nums.length ? ` · ${nums.map((k) => `${k.slice(3)} (${d.bets[k]})`).join(', ')}` : ''}</button>
        <div class="row-btns"><button class="lever ghost clear" ${t ? '' : 'disabled'}>Effacer</button><button class="lever spin" ${t ? '' : 'disabled'}>Lancer la bille</button></div>
      </div>`;
    panel.querySelectorAll('.mc-cv').forEach((b) => b.onclick = () => { d.chip = +b.dataset.v; tone(1200, 0.04, { vol: 0.05 }); betScreen(); });
    panel.querySelectorAll('.mc-b').forEach((b) => b.onclick = () => addBet(b.dataset.k));
    panel.querySelector('.mc-num-btn')?.addEventListener('click', numberPicker);
    panel.querySelector('.clear')?.addEventListener('click', () => { d.bets = {}; tone(500, 0.08, { vol: 0.05 }); betScreen(); });
    panel.querySelector('.spin')?.addEventListener('click', () => { unlockAudio(); spin(); });
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betScreen(); });
    panel.querySelector('.stop')?.addEventListener('click', finishAll);
  }
  function addBet(k) {
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    const add = Math.min(d.chip, max - total());
    if (add <= 0) { api.toast(`Maximum ${max} jetons misés par lancer (la moitié de ton solde).`); return; }
    d.bets[k] = (d.bets[k] || 0) + add;
    tone(1500, 0.05, { type: 'triangle', vol: 0.08 }); api.haptic(8);
    betScreen();
  }
  function numberPicker() {
    const ov = document.createElement('div');
    ov.className = 'howto-ov';
    ov.innerHTML = `
      <div class="howto-card mc-pick">
        <div class="howto-cap">Un seul numéro</div>
        <h3>Choisis ton numéro</h3>
        <p class="mc-pick-note">S'il sort : ta mise ×36. Chance : 2,7 % (environ 3 fois sur 100). Jeton posé : <b>${d.chip}</b>.</p>
        <div class="mc-nums"><button class="mc-n green" data-n="0">0</button>${Array.from({ length: 36 }, (_, i) => i + 1).map((n) => `<button class="mc-n ${REDS.has(n) ? 'red' : 'blk'}" data-n="${n}">${n}${d.bets['num' + n] ? `<i>${d.bets['num' + n]}</i>` : ''}</button>`).join('')}</div>
        <button class="lever howto-ok">Terminé</button>
      </div>`;
    room.append(ov);
    ov.querySelectorAll('.mc-n').forEach((b) => b.onclick = () => { addBet('num' + b.dataset.n); ov.remove(); numberPicker(); });
    ov.querySelector('.howto-ok').onclick = () => { ov.remove(); betScreen(); };
  }

  // ── Le lancer ──
  function spin() {
    if (busy || !total()) return;
    busy = true;
    const bets = { ...d.bets };
    const t = total();
    const n = api.randInt(37);
    let ret = 0;
    Object.entries(bets).forEach(([k, v]) => { if (betInfo(k).wins(n)) ret += v * betInfo(k).mult; });
    const luckyHit = LUCKY[n] && bets['num' + n] ? LUCKY_BONUS : 0;
    const r = { bets, total: t, n, ret, lucky: luckyHit, paid: false };
    d.rounds.push(r);
    d.bets = {};
    d.started = true;
    api.debit(t, `Jour 8 : roulette, lancer ${d.rounds.length} : ${t} misés`, api.n);
    recount(); api.save();
    animate(r);
  }

  function animate(r) {
    api.refresh();
    panel.innerHTML = `
      <div class="live mc-live">
        <div class="live-head"><div><div class="live-cap">Tes paris</div><div class="live-state">${r.total} jetons misés</div></div><div class="live-big">?</div></div>
        ${Object.entries(r.bets).map(([k, v]) => `<div class="live-row" data-k="${k}"><span class="lr-label">${betInfo(k).label}</span><span class="lr-bar"><i style="width:${chance(k) * 100}%"></i></span><span class="lr-pct">${pct(chance(k))}</span><span class="lr-gain">${v * betInfo(k).mult}</span></div>`).join('')}
      </div>`;
    msg.innerHTML = 'Les jeux sont faits… rien ne va plus !';
    q('.mc-result').className = 'mc-result';
    // Roue : tourne ~4 tours ; bille : sens inverse, finit en haut sur le bon numéro.
    const idx = ORDER.indexOf(r.n), seg = 360 / 37;
    const DUR = 9000;
    const w0 = wheelAngle, w1 = Math.ceil(w0 / 360) * 360 + 4 * 360 - idx * seg;
    const b0 = 0, b1 = -(9 * 360);
    const t0 = performance.now();
    let lastTick = 0, lastSlot = -1;
    const ease = (k) => 1 - Math.pow(1 - k, 3.2);
    const frame = (now) => {
      if (closed) return;
      const k = Math.min(1, (now - t0) / DUR);
      const e = ease(k);
      const wa = w0 + (w1 - w0) * e;
      const ba = b0 + (b1 - b0) * Math.min(1, ease(Math.min(1, k * 1.08)));
      wheel.style.transform = `rotate(${wa}deg)`;
      const rad = k < 0.75 ? 46 : 46 - 9 * ((k - 0.75) / 0.25) + (k > 0.85 && k < 0.95 ? Math.sin(k * 120) * 1.5 : 0);
      track.style.transform = `rotate(${ba}deg)`;
      track.style.setProperty('--r', `${rad}%`);
      const slot = Math.floor((((ba - wa) % 360) + 360) % 360 / seg);
      if (slot !== lastSlot && now - lastTick > 45) { lastSlot = slot; lastTick = now; tone(1800, 0.02, { vol: 0.03 + 0.05 * k }); }
      if (k < 1) requestAnimationFrame(frame);
      else { wheelAngle = w1; done(r); }
    };
    requestAnimationFrame(frame);
    tone(200, 1.2, { type: 'sine', vol: 0.06, slide: 1.5 });
    later(() => whisper(['rouge… noir…', 'tourne, tourne…', 'allez la bille…', 'rien ne va plus…']), 2500);
  }

  function pay(r) {
    if (r.paid !== false) return;
    r.paid = true;
    if (r.ret) api.credit(r.ret, `Jour 8 : roulette, le ${r.n} sort : gagné`, api.n);
    if (r.lucky) api.credit(r.lucky, 'Jour 8 : cadeau de Croupichaton', api.n);
    api.save();
  }
  function done(r) {
    pay(r);
    const res = q('.mc-result');
    res.innerHTML = `<b>${r.n}</b><small>${color(r.n)}</small>`;
    res.className = `mc-result show c-${color(r.n)}`;
    tone(900, 0.08, { vol: 0.1 }); tone(140, 0.4, { type: 'triangle', vol: 0.3 });
    q('.mc-live .live-big').textContent = r.n;
    Object.keys(r.bets).forEach((k) => q(`.mc-live .live-row[data-k="${k}"]`)?.classList.add(betInfo(k).wins(r.n) ? 'hit' : 'miss'));
    const profit = r.ret - r.total;
    msg.innerHTML = `Le <b class="c-${color(r.n)}">${r.n} ${color(r.n)}</b> sort ! ${r.ret ? `Tu reçois <b>${r.ret} jetons</b> (${profit >= 0 ? '+' : ''}${profit}).` : 'Tous tes paris sont perdus.'}`;
    if (r.ret) {
      sfx.win(profit > r.total * 2);
      api.haptic([25, 40, 25]);
      const rr = q('.mc-wheel-wrap').getBoundingClientRect();
      fx.emit(rr.left + rr.width / 2, rr.top + rr.height / 2, profit > r.total * 2 ? 150 : 70, { speed: 8 });
    } else { sfx.lose(); api.haptic([60, 40, 60]); }
    api.refresh();
    const next = () => {
      busy = false;
      const more = d.rounds.length < ROUNDS;
      panel.querySelector('.mc-next-wrap')?.remove();
      panel.insertAdjacentHTML('beforeend', `<div class="mc-next-wrap"><button class="lever ${more ? 'next' : 'end'}">${more ? `Lancer suivant (${d.rounds.length + 1} / ${ROUNDS})` : 'Voir le bilan'}</button></div>`);
      panel.querySelector('.next')?.addEventListener('click', betScreen);
      panel.querySelector('.end')?.addEventListener('click', showEnd);
    };
    // Numéros porte-bonheur : un petit mot de Croupichaton.
    if (LUCKY[r.n]) later(() => luckyNote(r, next), 1400);
    else next();
  }

  function luckyNote(r, next) {
    const box = document.createElement('div');
    box.className = 'mc-lucky';
    box.innerHTML = `
      <div class="mc-lucky-card">
        <div class="mc-lucky-n">${r.n}</div>
        <p>${LUCKY[r.n]}</p>
        ${r.lucky ? `<p class="mc-lucky-b">Et tu avais misé dessus… Croupichaton t'offre <b>+${r.lucky} jetons</b> en plus.</p>` : '<p class="mc-lucky-b">Tu n\'avais pas misé dessus… la prochaine fois, écoute ton cœur.</p>'}
        <div class="mc-lucky-sign">— Croupichaton</div>
        <button class="lever">♥</button>
      </div>`;
    room.append(box);
    [523, 659, 784, 1046].forEach((f, j) => tone(f, 1, { type: 'sine', vol: 0.06, delay: j * 0.15 }));
    api.haptic([20, 60, 20]);
    const rr = box.querySelector('.mc-lucky-n').getBoundingClientRect();
    fx.emit(rr.left + rr.width / 2, rr.top + rr.height / 2, 60, { speed: 6 });
    api.refresh();
    box.querySelector('.lever').onclick = () => { box.remove(); next(); };
  }

  function finishAll() { while (d.rounds.length < ROUNDS) d.rounds.push({ bets: {}, total: 0, ret: 0, n: null, skipped: true }); recount(); api.save(); showEnd(); }

  function showEnd() {
    if (closed || q('.room-end')) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan de Monte-Carlo</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 3 lancers</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Lancer ${i + 1}</span><span>${r.skipped ? '—' : `le ${r.n} · misé ${r.total}`}</span><b>${r.skipped ? '' : `${r.ret - r.total >= 0 ? '+' : ''}${r.ret - r.total}`}</b></li>`).join('')}</ul>
        <button class="lever end-btn">Quitter Monte-Carlo</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(list) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.mc-wheel-wrap').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = list[Math.floor(Math.random() * list.length)];
    w.style.setProperty('--y', `${rr.top + 6}px`);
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
    onClose?.(finished && d.rounds.length >= ROUNDS);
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

  d.rounds.forEach(pay); // un lancer interrompu est payé à la réouverture
  if (d.rounds.length >= ROUNDS) { header(); showEnd(); }
  else {
    betScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
