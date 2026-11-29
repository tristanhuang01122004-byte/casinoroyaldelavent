// Jour 4 : « Le Fumoir » — table « La Fumée » (jeu de crash), 3 parties.
// Le point où la fumée se dissipe est tiré et enregistré AVANT chaque partie.
import { CONFIG } from './config.js';
import { rain } from './app.js';
import { VIBES } from './vibes.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const RULES = {
  title: '« La Fumée »',
  steps: [
    'Tu choisis combien de jetons tu mises.',
    'Tu lances la fumée. Un chiffre se met à monter : ×1, ×1,5, ×2, ×3… C\'est <b>par combien ta mise sera multipliée</b>.',
    'Quand tu veux, tu appuies sur <b>« Encaisser »</b> : tu gagnes ta mise × le chiffre affiché à ce moment-là.',
    'Mais à un moment <b>au hasard</b>, la fumée disparaît d\'un coup. Si tu n\'as pas encaissé avant, <b>tu perds ta mise</b>.',
    'Plus tu attends, plus tu peux gagner gros… et plus tu risques que la fumée disparaisse avant.',
    'Tu joues <b>3 parties</b>, avec une nouvelle mise à chaque fois. Le chiffre ne dépasse jamais ×10.',
  ],
  example: '<p>Tu mises <b>10 jetons</b>.</p><p>Tu encaisses à <b>×2</b> → tu reçois <b>20 jetons</b> (tes 10 + 10 de gain).</p><p>Si la fumée disparaît à ×1,8 avant que tu encaisses → tu perds tes 10 jetons.</p>',
  extra: '<p><b>Encaissement automatique</b> (facultatif) : choisis un chiffre, par exemple ×2. Dès que la fumée l\'atteint, l\'appli encaisse toute seule pour toi.</p><p><b>Les pourcentages</b> : « ×2 → 49 % » veut dire que sur 100 parties, la fumée tient jusqu\'à ×2 environ 49 fois.</p>',
};

const ROUNDS = 3;
const MAX = 10;          // multiplicateur maximum
const EDGE = 0.97;       // P(la fumée tient jusqu'à x) = 0.97 / x
const SPEED = 0.18;      // vitesse de montée : m(t) = e^(0.18 t) → ×2 vers 3,9 s, ×10 vers 12,8 s
const AUTOS = [0, 1.5, 2, 3, 5];
const MARKS = [1.5, 2, 3, 5, 10];

const fmtX = (m) => `×${m.toFixed(2).replace('.', ',')}`;
const pct = (p) => `${(p * 100).toLocaleString('fr-FR', { maximumFractionDigits: p < 0.1 ? 1 : 0 })} %`;
const survive = (x, from = 1) => (x <= from ? 1 : Math.min(1, (from === 1 ? EDGE : 1) * from / x));

// Résout une partie interrompue (sortie ou rechargement) sans avantage possible.
function settleLeft(r) {
  if (r.done) return;
  r.done = true;
  if (r.auto && r.auto <= r.crash) { r.out = r.auto; r.win = Math.floor(r.bet * r.auto); }
  else { r.out = 0; r.win = 0; }
}

export const d4 = {
  steps: () => [
    {
      id: 'fumoir',
      title: 'La table · La Fumée',
      optional: true,
      summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
      render(el, api) {
        const d = api.data;
        d.rounds ||= [];
        const over = d.rounds.length >= ROUNDS && d.rounds.every((r) => r.done);
        el.innerHTML = `
          <div class="fm-teaser">
            <div class="fm-cloud"><i></i><i></i><i></i></div>
            <p class="lead">${over ? `Bilan des 3 parties : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
              : d.rounds.length ? `Partie ${Math.min(d.rounds.length + 1, ROUNDS)} sur ${ROUNDS} : le fumoir t'attend.`
              : 'Un salon enfumé t\'attend. Tu mises, un chiffre monte… et tu dois encaisser avant que la fumée disparaisse. <b>3 parties.</b>'}</p>
            ${over ? '' : '<p class="muted">Facultatif : tu peux aussi passer ton tour.</p>'}
          </div>
          <button class="btn gold block go">${over ? 'Continuer' : d.rounds.length ? 'Retourner au fumoir' : 'Entrer dans le fumoir'}</button>
          ${!d.rounds.length ? '<button class="btn ghost block skip">Je passe mon tour</button>' : ''}`;
        el.querySelector('.go').onclick = () => {
          if (over) return api.complete();
          unlockAudio();
          openFumoir({ api, onClose: (done) => (done ? api.complete() : this.render(el, api)) });
        };
        el.querySelector('.skip')?.addEventListener('click', () => api.complete({ skipped: true }));
      },
    },
    {
      id: 'open',
      title: 'Le cadeau',
      summary: () => 'Cadeau 4 ouvert',
      render(el, api) {
        el.innerHTML = `
          <div class="fm-teaser"><div class="fm-cloud fade"><i></i><i></i><i></i></div>
          <p class="lead center">La fumée se dissipe…<br>Maintenant, ouvre ton cadeau n°<b>4</b>.</p></div>
          <button class="btn gold block">C'est ouvert</button>`;
        el.querySelector('button').onclick = () => { rain(el.querySelector('.fm-cloud'), 20); api.complete(); };
      },
    },
  ],
};

/* ───────────── La salle ───────────── */
function openFumoir({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  d.rounds.forEach(settleLeft); // une partie en suspens est réglée sans bonus
  recount();
  api.save();

  const room = document.createElement('div');
  room.className = 'room fumoir';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill fm-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="fm-title">Le Fumoir</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="fm-stage">
      <canvas class="fm-smoke"></canvas>
      <div class="fm-mult">×1,00</div>
      <div class="fm-sub"></div>
    </div>
    <div class="fm-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');

  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.fm-panel');
  const multEl = q('.fm-mult');
  const subEl = q('.fm-sub');
  const smoke = makeSmoke(q('.fm-smoke'));
  let closed = false, raf = 0, playing = null;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));

  function recount() {
    d.net = d.rounds.reduce((a, r) => a + (r.done ? r.win - r.bet : 0), 0);
  }
  const roundNo = () => Math.min(d.rounds.length + (current() ? 0 : 1), ROUNDS);
  const current = () => d.rounds.find((r) => !r.done);

  function header() {
    q('.fm-round').innerHTML = `Partie <b>${roundNo()}</b> / ${ROUNDS}`;
  }

  // ── Écran de mise (à part) ──
  function betScreen() {
    header();
    room.classList.remove('crashed', 'cashed', 'flying');
    room.classList.add('betting');
    smoke.idle();
    multEl.textContent = '×1,00';
    subEl.textContent = '';
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    d.auto ??= 2;
    const last = d.rounds[d.rounds.length - 1];
    panel.innerHTML = `
      <div class="fm-bet">
        <div class="fm-h">Ta mise pour la partie ${roundNo()}</div>
        ${last ? `<p class="fm-last">Partie précédente : la fumée s'est dissipée à <b>${fmtX(last.crash)}</b>${last.win ? ` · tu as encaissé à ${fmtX(last.out)}` : ''}.</p>` : `<p class="fm-last">Mise, lance la fumée, et appuie sur « Encaisser » avant qu'elle disparaisse. Ta mise est multipliée par le chiffre affiché.</p>`}
        ${max < 1 ? `<p class="fm-last">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button>` : `
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <div class="fm-auto-h">Encaisser tout seul à… <small>(facultatif)</small></div>
        <div class="fm-autos">${AUTOS.map((a) => `<button class="fm-a ${a === d.auto ? 'on' : ''}" data-a="${a}">${a ? fmtX(a).replace(',00', '') : 'Non'}</button>`).join('')}</div>
        <div class="fm-auto-h">Chances que la fumée tienne jusqu'à :</div>
        <div class="fm-odds">${MARKS.map((x) => `<span><b>${fmtX(x).replace(',00', '')}</b>${pct(survive(x))}</span>`).join('')}</div>
        <button class="lever go-fly">Lancer la fumée</button>`}
      </div>`;
    panel.querySelectorAll('.chip-btn').forEach((b) => b.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +b.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); betScreen(); });
    panel.querySelectorAll('.fm-a').forEach((b) => b.onclick = () => { d.auto = +b.dataset.a; tone(900, 0.06, { vol: 0.05 }); betScreen(); });
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betScreen(); });
    panel.querySelector('.stop')?.addEventListener('click', () => finishAll());
    panel.querySelector('.go-fly')?.addEventListener('click', () => { unlockAudio(); start(); });
  }

  // ── Une partie ──
  function start() {
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    if (max < 1 || playing) return;
    const bet = Math.max(1, Math.min(max, d.pick));
    // Tirage du point de dissipation, enregistré avant l'animation.
    const u = api.rand();
    let crash = Math.floor((EDGE / (1 - u)) * 100) / 100;
    if (crash < 1) crash = 1;
    if (crash > MAX) crash = MAX;
    const r = { bet, auto: d.auto || 0, crash, done: false, win: 0, out: 0 };
    d.rounds.push(r);
    d.started = true;
    api.debit(bet, `Jour 4 : la fumée, partie ${d.rounds.length} : mise de ${bet}`, api.n);
    api.save();
    api.refresh();
    header();
    playing = r;
    room.classList.remove('betting');
    room.classList.add('flying');
    panel.innerHTML = `
      <div class="live fm-live">
        <div class="live-head"><div><div class="live-cap">Gain si tu encaisses maintenant</div><div class="live-state">Mise ${bet}${r.auto ? ` · auto ${fmtX(r.auto)}` : ''}</div></div><div class="live-big fm-gain">${bet}</div></div>
        ${MARKS.map((x) => `<div class="live-row" data-x="${x}"><span class="lr-label">${fmtX(x).replace(',00', '')}</span><span class="lr-bar"><i></i></span><span class="lr-pct"></span><span class="lr-gain">${Math.floor(bet * x)}</span></div>`).join('')}
      </div>
      <button class="lever cash">Encaisser</button>`;
    const cashBtn = panel.querySelector('.cash');
    cashBtn.onclick = () => cashOut();
    smoke.start();
    music.intensity(0.6);
    later(() => whisper(['ça monte…', 'tiens bon…', 'encaisse ?', 'doucement…', 'elle tient…', 'presque…']), 1800 + Math.random() * 1500);
    const t0 = performance.now();
    let lastInt = 1, lastTone = 0;
    const step = (now) => {
      if (closed || playing !== r) return;
      const t = (now - t0) / 1000;
      const m = Math.min(MAX, Math.exp(SPEED * t));
      r.m = m;
      if (m >= r.crash) return burst(r);
      if (r.auto && m >= r.auto) return cashOut(r.auto);
      multEl.textContent = fmtX(m);
      q('.fm-gain').textContent = Math.floor(bet * m);
      cashBtn.innerHTML = `Encaisser <small>${Math.floor(bet * m)} jetons</small>`;
      smoke.level(m);
      room.style.setProperty('--heat', Math.min(1, (m - 1) / 4).toFixed(3));
      MARKS.forEach((x) => {
        const row = panel.querySelector(`.live-row[data-x="${x}"]`);
        const p = m >= x ? 1 : m / x;
        row.classList.toggle('hit', m >= x);
        row.querySelector('i').style.width = `${p * 100}%`;
        row.querySelector('.lr-pct').textContent = m >= x ? 'passé' : pct(p);
      });
      if (Math.floor(m) > lastInt) { lastInt = Math.floor(m); api.haptic(15); tone(500 + lastInt * 90, 0.12, { type: 'triangle', vol: 0.1 }); }
      if (now - lastTone > 260) { lastTone = now; tone(220 + m * 60, 0.25, { type: 'sine', vol: 0.03 }); }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }

  function cashOut(at) {
    const r = playing;
    if (!r || r.done) return;
    const m = at || r.m || 1;
    if (m >= r.crash) return burst(r);
    cancelAnimationFrame(raf);
    r.done = true; r.out = Math.floor(m * 100) / 100; r.win = Math.floor(r.bet * r.out);
    api.credit(r.win, `Jour 4 : la fumée, partie ${d.rounds.length} : encaissé à ${fmtX(r.out)}`, api.n);
    recount(); api.save(); api.refresh();
    playing = null;
    room.classList.add('cashed');
    multEl.textContent = fmtX(r.out);
    subEl.innerHTML = `Encaissé : <b>+${r.win}</b> jetons`;
    sfx.win(r.out >= 3);
    api.haptic([25, 40, 25]);
    const rr = q('.fm-stage').getBoundingClientRect();
    fx.emit(rr.left + rr.width / 2, rr.top + rr.height / 2, r.out >= 3 ? 110 : 60, { speed: 8 });
    panel.innerHTML = '<div class="fm-wait">La fumée continue sans toi…</div>';
    // La fumée continue jusqu'au point réel, pour le frisson.
    const t0 = performance.now(), m0 = r.out;
    const tail = (now) => {
      if (closed) return;
      const m = Math.min(r.crash, m0 * Math.exp(SPEED * 1.6 * ((now - t0) / 1000)));
      smoke.level(m);
      q('.fm-wait').textContent = `La fumée continue sans toi… ${fmtX(m)}`;
      if (m >= r.crash) { smoke.blow(); tone(140, 0.5, { type: 'triangle', vol: 0.2, slide: 0.5 }); subEl.innerHTML = `Encaissé à ${fmtX(r.out)} · dissipée à <b>${fmtX(r.crash)}</b>`; return after(); }
      requestAnimationFrame(tail);
    };
    requestAnimationFrame(tail);
  }

  function burst(r) {
    cancelAnimationFrame(raf);
    r.done = true; r.out = 0; r.win = 0;
    recount(); api.save(); api.refresh();
    playing = null;
    smoke.blow();
    room.classList.add('crashed');
    multEl.textContent = fmtX(r.crash);
    subEl.innerHTML = r.crash <= 1 ? 'Dissipée tout de suite…' : `Dissipée à <b>${fmtX(r.crash)}</b>`;
    sfx.lose();
    tone(90, 0.8, { type: 'sawtooth', vol: 0.12, slide: 0.4 });
    api.haptic([70, 40, 70]);
    room.classList.add('shake'); later(() => room.classList.remove('shake'), 500);
    after();
  }

  function after() {
    music.intensity(0.3);
    const next = d.rounds.length < ROUNDS;
    panel.innerHTML = `<button class="lever ${next ? 'next' : 'end'}">${next ? `Partie suivante (${d.rounds.length + 1} / ${ROUNDS})` : 'Voir le bilan'}</button>`;
    panel.querySelector('.next')?.addEventListener('click', betScreen);
    panel.querySelector('.end')?.addEventListener('click', finishAll);
  }

  function finishAll() {
    while (d.rounds.length < ROUNDS) d.rounds.push({ bet: 0, crash: 0, done: true, win: 0, out: 0, skipped: true });
    recount(); api.save();
    showEnd();
  }

  function showEnd() {
    if (closed || q('.room-end')) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan du fumoir</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 3 parties</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Partie ${i + 1}</span><span>${r.skipped ? '—' : r.win ? `encaissé ${fmtX(r.out)}` : `dissipée ${fmtX(r.crash)}`}</span><b>${r.skipped ? '' : `${r.win - r.bet >= 0 ? '+' : ''}${r.win - r.bet}`}</b></li>`).join('')}</ul>
        <button class="lever end-btn">Sortir du fumoir</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(list) {
    if (closed || !playing) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const r = q('.fm-stage').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = list[Math.floor(Math.random() * list.length)];
    w.style.setProperty('--y', `${r.top + 16}px`);
    room.append(w);
    setTimeout(() => w.classList.add('out'), 2000);
    setTimeout(() => w.remove(), 2500);
  }

  function close(finished = false) {
    if (closed) return;
    if (playing) { settleLeft(playing); if (playing.win) api.credit(playing.win, `Jour 4 : la fumée, encaissé automatiquement à ${fmtX(playing.out)}`, api.n); playing = null; recount(); api.save(); }
    closed = true;
    timers.forEach(clearTimeout);
    cancelAnimationFrame(raf);
    smoke.stop();
    removeEventListener('hashchange', onHash);
    music.play('lounge');
    fx.destroy();
    room.classList.remove('open');
    document.body.classList.remove('in-room');
    setTimeout(() => room.remove(), 250);
    api.refresh();
    const allDone = d.rounds.length >= ROUNDS && d.rounds.every((r) => r.done);
    onClose?.(finished && allDone);
  }
  const onHash = () => close();
  addEventListener('hashchange', onHash);
  room.addEventListener('pointerdown', unlockAudio, true);
  q('.room-quit').onclick = () => close();
  q('.room-sound').onclick = (e) => {
    setSound(!sound.on);
    e.target.textContent = sound.on ? '♪ on' : '♪ off';
    document.querySelector('#snd')?.classList.toggle('off', !sound.on);
  };

  q('.howto-btn').onclick = () => { if (!playing) showHowTo(room, RULES); };
  if (d.rounds.length >= ROUNDS && d.rounds.every((r) => r.done)) { header(); betScreenless(); showEnd(); }
  else {
    betScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
  function betScreenless() { panel.innerHTML = ''; smoke.idle(); }
}

/* ───────────── La fumée (canvas) : violette, reflets fruits rouges ───────────── */
function makeSmoke(canvas) {
  const ctx = canvas.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  let W = 0, H = 0, parts = [], rate = 0.25, mode = 'idle', run = true, lastT = performance.now();
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    W = r.width; H = r.height;
    canvas.width = W * dpr; canvas.height = H * dpr;
  };
  resize();
  addEventListener('resize', resize);
  const COLORS = [[150, 70, 255], [190, 90, 255], [120, 60, 220], [255, 60, 120], [210, 110, 255]];
  function emit(n) {
    for (let i = 0; i < n; i++) {
      const c = COLORS[Math.random() < 0.22 ? 3 : Math.floor(Math.random() * COLORS.length)];
      parts.push({ x: W / 2 + (Math.random() - 0.5) * 30, y: H - 8, vx: (Math.random() - 0.5) * 0.6, vy: -(0.6 + Math.random() * 1.2) * (mode === 'fly' ? 1.4 : 0.7),
        r: 10 + Math.random() * 16, g: 0.25 + Math.random() * 0.35, life: 1, c });
    }
  }
  function frame(now) {
    if (!run) return;
    const dt = Math.min(50, now - lastT) / 16.7; lastT = now;
    if (W === 0) resize();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    if (mode !== 'blown') { let k = rate * dt; while (k > 0) { if (Math.random() < k) emit(1); k -= 1; } }
    parts = parts.filter((p) => {
      p.x += p.vx * dt + Math.sin((p.y + p.r) / 40) * 0.25 * dt;
      p.y += p.vy * dt;
      p.r += p.g * dt;
      p.life -= (mode === 'blown' ? 0.035 : 0.006) * dt;
      if (mode === 'blown') { p.vx *= 1.04; p.vy *= 1.02; }
      if (p.life <= 0 || p.y < -p.r) return false;
      const a = Math.max(0, p.life) * 0.22;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      g.addColorStop(0, `rgba(${p.c[0]},${p.c[1]},${p.c[2]},${a})`);
      g.addColorStop(1, `rgba(${p.c[0]},${p.c[1]},${p.c[2]},0)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      return true;
    });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return {
    idle() { mode = 'idle'; rate = 0.25; },
    start() { mode = 'fly'; rate = 0.6; },
    level(m) { rate = 0.6 + Math.min(3, (m - 1) * 0.55); },
    blow() { mode = 'blown'; parts.forEach((p) => { p.vx = (Math.random() - 0.5) * 7; p.vy = (Math.random() - 0.5) * 7; }); },
    stop() { run = false; removeEventListener('resize', resize); },
  };
}
