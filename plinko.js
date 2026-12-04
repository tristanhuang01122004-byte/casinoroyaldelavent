// Jour 9 : « La Fête foraine » — Plinko, 5 billes.
// Le chemin de chaque bille (12 rebonds gauche/droite) est tiré et enregistré AVANT la chute ;
// le gain est versé quand la bille arrive en bas.
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const BALLS = 5;
const ROWS = 12;
const MULTS = [50, 10, 3, 1.5, 1, 0.6, 0.3, 0.6, 1, 1.5, 3, 10, 50];
const C = (n, k) => { if (k < 0 || k > n) return 0; let r = 1; for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i; return r; };
const P = MULTS.map((_, k) => C(ROWS, k) / 2 ** ROWS);
const fmtM = (m) => `×${String(m).replace('.', ',')}`;
const pct = (p) => (p === 0 ? '0 %' : p < 0.001 ? '< 0,1 %' : `${(p * 100).toLocaleString('fr-FR', { maximumFractionDigits: p < 0.01 ? 2 : 1 })} %`);
const WINK_FALL = ['shinpei kun…', 'shinpei kun…', 'tombe, tombe…', 'à gauche… à droite…', 'shinpei kun…'];

const RULES = {
  title: 'Le Plinko',
  steps: [
    'Un grand panneau plein de clous. En bas, une rangée de cases avec chacune un <b>multiplicateur</b> (×50, ×10, ×3…).',
    'Tu choisis ta mise, puis tu <b>lâches une bille</b> en haut.',
    'La bille rebondit de clou en clou, à gauche ou à droite au hasard, et tombe dans une case.',
    'Tu gagnes <b>ta mise × le multiplicateur</b> de cette case.',
    '<b>Les cases des bords rapportent énormément, mais la bille y tombe très rarement.</b> Celles du milieu rapportent moins que ta mise, et c\'est là qu\'elle tombe le plus souvent.',
    'Tu as <b>5 billes</b>, avec une mise pour chacune.',
  ],
  example: '<p>Tu mises <b>10</b>. La bille tombe dans la case <b>×3</b> → tu reçois <b>30 jetons</b>.</p><p>Dans la case <b>×0,3</b> → tu récupères seulement <b>3 jetons</b>.</p>',
  extra: '<p><b>Les chances</b> (pour une case) : ×50 → 0,02 % · ×10 → 0,3 % · ×3 → 1,6 % · ×1,5 → 5,4 % · ×1 → 12 % · ×0,6 → 19 % · ×0,3 → 23 %. « 23 % » veut dire que sur 100 billes, environ 23 tombent dans la case du milieu.</p><p>Pendant la chute, l\'appli te montre les cases encore possibles et leurs chances.</p>',
};

export const d9 = {
  title: 'Le Plinko',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const draw = () => {
      const over = d.rounds.length >= BALLS && d.rounds.every((r) => r.paid !== false);
      el.innerHTML = `
        <div class="pk-teaser">
          <div class="pk-mini">${'<i></i>'.repeat(10)}</div>
          <p class="lead">${over ? `Bilan des 5 billes : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : d.rounds.length ? `Bille ${Math.min(d.rounds.length + 1, BALLS)} sur ${BALLS} : la fête continue.`
            : 'La fête foraine t\'attend. Des clous, une bille, et des cases jusqu\'à <b>×50</b>. <b>5 billes.</b>'}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.rounds.length ? 'Retourner à la fête' : 'Entrer à la fête foraine'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openFete({ api, onClose: (done) => (done ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

/* ───────────── La salle ───────────── */
function openFete({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  const room = document.createElement('div');
  room.className = 'room fete';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill pk-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="pk-title">La Fête foraine</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="pk-board"><canvas class="pk-cv"></canvas></div>
    <div class="pk-slots">${MULTS.map((m, k) => `<div class="pk-s t${Math.min(k, 12 - k)}" data-k="${k}"><b>${fmtM(m).replace('×', '')}</b><small></small></div>`).join('')}</div>
    <div class="pk-msg" aria-live="polite"></div>
    <div class="pk-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.pk-panel'), msg = q('.pk-msg');
  const cv = q('.pk-cv'), ctx = cv.getContext('2d');
  let closed = false, busy = false, W = 0, H = 0, dpr = 1;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const recount = () => { d.net = d.rounds.filter((r) => r.paid).reduce((a, r) => a + r.ret - r.bet, 0); };
  const header = () => { q('.pk-round').innerHTML = `Bille <b>${Math.min(d.rounds.length + (busy ? 0 : 1), BALLS)}</b> / ${BALLS}`; };

  // ── Le panneau de clous ──
  const lit = new Map();
  let ball = null;
  function geom() {
    const r = cv.parentElement.getBoundingClientRect();
    dpr = Math.min(2, devicePixelRatio || 1);
    W = r.width; H = r.height;
    cv.width = W * dpr; cv.height = H * dpr;
  }
  const gap = () => W / (ROWS + 1);
  const pegX = (row, i) => W / 2 + (i - row / 2) * gap();
  const pegY = (row) => H * 0.08 + row * ((H * 0.86) / (ROWS - 1));
  function drawBoard(now = performance.now()) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    for (let row = 0; row < ROWS; row++) {
      for (let i = 0; i <= row + 1; i++) {
        if (row === 0 && i > 1) continue;
        const x = pegX(row + 1, i) , y = pegY(row);
        const key = `${row}:${i}`;
        const t = lit.get(key);
        const glow = t ? Math.max(0, 1 - (now - t) / 600) : 0;
        ctx.beginPath(); ctx.arc(x, y, 3 + glow * 3, 0, Math.PI * 2);
        ctx.fillStyle = glow ? `rgba(255,${120 + 135 * (1 - glow)},${220},1)` : '#c9b8ff';
        ctx.shadowColor = '#ff4fd8'; ctx.shadowBlur = glow * 18;
        ctx.fill();
      }
    }
    ctx.shadowBlur = 0;
    if (ball) {
      ctx.beginPath(); ctx.arc(ball.x, ball.y, Math.max(5, gap() * 0.22), 0, Math.PI * 2);
      const g = ctx.createRadialGradient(ball.x - 2, ball.y - 2, 1, ball.x, ball.y, gap() * 0.25);
      g.addColorStop(0, '#fff'); g.addColorStop(1, '#ffd23f');
      ctx.fillStyle = g; ctx.shadowColor = '#ffd23f'; ctx.shadowBlur = 16; ctx.fill(); ctx.shadowBlur = 0;
    }
  }
  let raf = 0;
  const loop = (t) => { if (closed) return; drawBoard(t); raf = requestAnimationFrame(loop); };

  function showOdds(row, rights) {
    // Chances de chaque case, sachant les rebonds déjà faits.
    const left = ROWS - row;
    room.querySelectorAll('.pk-s').forEach((s, k) => {
      const p = C(left, k - rights) / 2 ** left;
      s.classList.toggle('off', p === 0);
      s.querySelector('small').textContent = p ? pct(p) : '';
    });
  }
  function clearSlots() { room.querySelectorAll('.pk-s').forEach((s) => s.classList.remove('off', 'hit')); showOdds(0, 0); }

  // ── Écran de mise ──
  function betScreen() {
    header();
    clearSlots();
    ball = null;
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    const last = d.rounds[d.rounds.length - 1];
    msg.innerHTML = last ? `Bille précédente : case <b>${fmtM(MULTS[last.slot])}</b> (${last.ret - last.bet >= 0 ? '+' : ''}${last.ret - last.bet}).` : 'Choisis ta mise, puis lâche la bille.';
    panel.innerHTML = `
      <div class="pk-bet">
        ${max < 1 ? `<p class="pk-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button>` : `
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="pk-note">Bords : <b>${d.pick * 50}</b> · milieu : <b>${Math.floor(d.pick * 0.3)}</b> (ta mise × la case).</p>
        <button class="lever drop">Lâcher la bille</button>`}
      </div>`;
    panel.querySelectorAll('.chip-btn').forEach((b) => b.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +b.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); betScreen(); });
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betScreen(); });
    panel.querySelector('.stop')?.addEventListener('click', finishAll);
    panel.querySelector('.drop')?.addEventListener('click', () => { unlockAudio(); drop(); });
  }

  // ── Une bille ──
  function drop() {
    if (busy) return;
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    if (max < 1) return betScreen();
    busy = true;
    const bet = Math.max(1, Math.min(max, d.pick));
    const path = Array.from({ length: ROWS }, () => api.randInt(2));
    const slot = path.reduce((a, v) => a + v, 0);
    const ret = Math.floor(bet * MULTS[slot]);
    const r = { bet, path, slot, ret, paid: false };
    d.rounds.push(r);
    d.started = true;
    api.debit(bet, `Jour 9 : Plinko, bille ${d.rounds.length} : mise de ${bet}`, api.n);
    api.save(); api.refresh();
    header();
    panel.innerHTML = `<div class="pk-yourbet">Mise : <b>${bet}</b> · la bille tombe…</div>`;
    msg.textContent = '';
    fall(r);
  }

  function fall(r) {
    let rights = 0;
    const HOP = 330;
    const start = { x: W / 2, y: H * 0.01 };
    ball = { ...start };
    const hops = [];
    let px = start.x, py = start.y;
    for (let row = 0; row < ROWS; row++) {
      // la bille touche le clou de la rangée, puis part à gauche ou à droite
      const hx = pegX(row + 1, rights + (row === 0 ? 0 : 0)) ;
      const tx = W / 2 + (rights + r.path[row] - (row + 1) / 2) * gap();
      const ty = pegY(row) - gap() * 0.32;
      hops.push({ from: [px, py], to: [tx, ty], row, peg: `${row}:${rights + r.path[row]}` });
      px = tx; py = ty; rights += r.path[row];
      void hx;
    }
    // chute finale dans la case
    hops.push({ from: [px, py], to: [px, H + 10], row: ROWS, last: true });
    let i = 0;
    rights = 0;
    later(() => whisper(WINK_FALL), 700);
    const next = () => {
      if (closed) return;
      if (i >= hops.length) return land(r);
      const h = hops[i++];
      const t0 = performance.now(), dur = h.last ? 260 : HOP * (h.row < 2 ? 1.25 : 1);
      const step = (now) => {
        if (closed) return;
        const k = Math.min(1, (now - t0) / dur);
        ball.x = h.from[0] + (h.to[0] - h.from[0]) * k;
        ball.y = h.from[1] + (h.to[1] - h.from[1]) * k - (h.last ? 0 : Math.sin(k * Math.PI) * gap() * 0.45);
        if (k < 1) return requestAnimationFrame(step);
        if (!h.last) {
          lit.set(h.peg, performance.now());
          tone(1100 + h.row * 60 + Math.random() * 80, 0.04, { type: 'triangle', vol: 0.06 });
          api.haptic(6);
          rights += r.path[h.row];
          showOdds(h.row + 1, rights);
        }
        next();
      };
      requestAnimationFrame(step);
    };
    next();
  }

  function land(r) {
    ball = null;
    const slotEl = q(`.pk-s[data-k="${r.slot}"]`);
    slotEl.classList.add('hit');
    if (r.paid === false) {
      r.paid = true;
      if (r.ret) api.credit(r.ret, `Jour 9 : Plinko, case ${fmtM(MULTS[r.slot])}`, api.n);
      recount(); api.save();
    }
    api.refresh();
    const m = MULTS[r.slot];
    const profit = r.ret - r.bet;
    msg.innerHTML = `Case <b>${fmtM(m)}</b> ! ${r.ret ? `Tu reçois <b>${r.ret} jetons</b> (${profit >= 0 ? '+' : ''}${profit}).` : 'Rien cette fois.'}`;
    const sr = slotEl.getBoundingClientRect();
    if (m >= 3) {
      sfx.win(m >= 10);
      api.haptic(m >= 10 ? [40, 60, 40, 60, 160] : [25, 40, 25]);
      fx.emit(sr.left + sr.width / 2, sr.top, m >= 10 ? 180 : 90, { speed: 10 });
      if (m >= 10) { room.classList.add('flash'); later(() => room.classList.remove('flash'), 700); for (let k = 0; k < 6; k++) later(() => fx.emit(innerWidth * (0.15 + Math.random() * 0.7), innerHeight * (0.15 + Math.random() * 0.35), 90, { speed: 9 }), k * 240); }
    } else if (m >= 1) { tone(880, 0.15, { type: 'triangle', vol: 0.1 }); fx.emit(sr.left + sr.width / 2, sr.top, 25, { speed: 5 }); }
    else { sfx.lose(); api.haptic(40); }
    busy = false;
    const go = () => {
      const more = d.rounds.length < BALLS;
      panel.innerHTML = `<button class="lever ${more ? 'next' : 'end'}">${more ? `Bille suivante (${d.rounds.length + 1} / ${BALLS})` : 'Voir le bilan'}</button>`;
      panel.querySelector('.next')?.addEventListener('click', betScreen);
      panel.querySelector('.end')?.addEventListener('click', showEnd);
    };
    if (m >= 3) later(() => wink(go), 1300); else go();
  }

  // Clin d'œil perso sur les grosses cases.
  function wink(next) {
    const box = document.createElement('div');
    box.className = 'pk-wink';
    box.innerHTML = `<div class="pk-wink-card"><div class="pk-wink-t">Tanoshiyo shinpei kun ♥</div><div class="pk-wink-s">— Croupichaton</div></div>`;
    room.append(box);
    [659, 784, 988].forEach((f, j) => tone(f, 0.6, { type: 'sine', vol: 0.06, delay: j * 0.12 }));
    later(() => { box.classList.add('out'); later(() => box.remove(), 400); next(); }, 2200);
  }

  function finishAll() { while (d.rounds.length < BALLS) d.rounds.push({ bet: 0, ret: 0, slot: 6, skipped: true, paid: true }); recount(); api.save(); showEnd(); }

  function showEnd() {
    if (closed || q('.room-end')) return;
    recount(); api.save();
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan de la fête</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 5 billes</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Bille ${i + 1}</span><span>${r.skipped ? '—' : `case ${fmtM(MULTS[r.slot])}`}</span><b>${r.skipped ? '' : `${r.ret - r.bet >= 0 ? '+' : ''}${r.ret - r.bet}`}</b></li>`).join('')}</ul>
        <button class="lever end-btn">Quitter la fête</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(list) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.pk-board').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = list[Math.floor(Math.random() * list.length)];
    w.style.setProperty('--y', `${rr.top + 10}px`);
    room.append(w);
    setTimeout(() => w.classList.add('out'), 2000);
    setTimeout(() => w.remove(), 2500);
  }

  function close(finished = false) {
    if (closed) return;
    // une bille en pleine chute est payée tout de suite (son chemin est déjà tiré)
    d.rounds.forEach((r) => { if (r.paid === false) { r.paid = true; if (r.ret) api.credit(r.ret, `Jour 9 : Plinko, case ${fmtM(MULTS[r.slot])}`, api.n); } });
    recount(); api.save();
    closed = true;
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout);
    removeEventListener('hashchange', onHash);
    removeEventListener('resize', onResize);
    music.play('lounge');
    fx.destroy();
    room.classList.remove('open');
    document.body.classList.remove('in-room');
    setTimeout(() => room.remove(), 250);
    api.refresh();
    onClose?.(finished && d.rounds.length >= BALLS);
  }
  const onHash = () => close();
  const onResize = () => geom();
  addEventListener('hashchange', onHash);
  addEventListener('resize', onResize);
  room.addEventListener('pointerdown', unlockAudio, true);
  q('.room-quit').onclick = () => close();
  q('.howto-btn').onclick = () => { if (!busy) showHowTo(room, RULES); };
  q('.room-sound').onclick = (e) => {
    setSound(!sound.on);
    e.target.textContent = sound.on ? '♪ on' : '♪ off';
    document.querySelector('#snd')?.classList.toggle('off', !sound.on);
  };

  requestAnimationFrame(() => {
    geom();
    raf = requestAnimationFrame(loop);
    d.rounds.forEach((r) => { if (r.paid === false) { r.paid = true; if (r.ret) api.credit(r.ret, `Jour 9 : Plinko, case ${fmtM(MULTS[r.slot])}`, api.n); } });
    recount(); api.save(); api.refresh();
    if (d.rounds.length >= BALLS) { header(); showEnd(); }
    else {
      betScreen();
      if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
    }
  });
}
