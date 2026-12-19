// Jour 19, le salaire : « Les jongles » — garder le ballon en l'air, 3 essais, on garde le meilleur.
// 2 jongles = 1 jeton, 24 jetons max. Chaque jongle est enregistré ; un essai interrompu compte tel quel.
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const DEALER = 'Croupichaton';
const TRIES = 3;
const MAX = 24;
const GOAL = MAX * 2; // 48 jongles = le maximum
const pay = (n) => Math.min(MAX, Math.floor(n / 2));

const RULES = {
  title: 'Les jongles',
  steps: [
    'Le ballon est posé sur la pelouse. <b>Touche le ballon</b> pour le faire sauter.',
    'Quand il retombe, <b>touche-le encore</b> avant qu\'il tombe par terre. Chaque touche = <b>1 jongle</b>.',
    'Vise <b>bien le milieu</b> du ballon : si tu le touches sur le côté, il part de l\'autre côté.',
    'Plus tu jongles, plus le ballon va <b>vite</b>.',
    `Tu as droit à <b>${TRIES} essais</b>. On garde ton <b>meilleur</b> essai.`,
    `<b>2 jongles = 1 jeton</b>. ${GOAL} jongles = <b>${MAX} jetons</b>, c'est le maximum.`,
  ],
  example: '<p>Tu fais <b>9</b>, puis <b>23</b>, puis <b>15</b> jongles → on garde 23 → tu reçois <b>11 jetons</b>.</p>',
  extra: '<p>Ici, pas de mise et pas de hasard : c\'est <b>ton adresse</b> qui compte. Tu ne peux rien perdre.</p>',
};

export const d19s = {
  title: 'Les jongles',
  summary: (d) => (d.total == null ? '' : `Record ${Math.max(0, ...(d.scores || []))} jongles · +${d.total} jetons`),
  render(el, api) {
    const d = api.data;
    const draw = () => {
      const over = d.total != null;
      const n = (d.scores || []).length;
      el.innerHTML = `
        <div class="jg-teaser">
          <div class="pn-mini">⚽</div>
          <p class="lead">${over ? `Ton record : <b>${Math.max(...d.scores)} jongles</b> → <b>+${d.total} jetons</b>.`
            : n ? `Essai ${n + 1} sur ${TRIES} : le ballon t'attend.`
            : `Le stade s'est vidé, il reste un ballon sur la pelouse… et ${DEALER} qui compte.`}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : n ? 'Retourner sur la pelouse' : 'Entrer sur la pelouse'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openJongles({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function openJongles({ api, onClose }) {
  const d = api.data;
  d.scores ||= [];
  d.whispers ||= [];
  // essai interrompu (sortie, appli fermée) : il compte tel quel
  if (d.cur != null) { d.scores.push(d.cur); d.cur = null; api.save(); }

  const room = document.createElement('div');
  room.className = 'room stade jongles';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="pn-lights"><i></i><i></i></div>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill jg-try"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="pn-title">Les Jongles</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="jg-live"></div>
    <div class="jg-field">
      <div class="jg-count">0</div>
      <div class="jg-shadow"></div>
      <div class="jg-ball">⚽</div>
    </div>
    <div class="pn-msg jg-msg" aria-live="polite"></div>
    <div class="pn-panel jg-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.25);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const field = q('.jg-field'), ballEl = q('.jg-ball'), shadow = q('.jg-shadow'), countEl = q('.jg-count');
  const msg = q('.jg-msg'), panel = q('.jg-panel');
  let closed = false, raf = 0, shown = 0;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));

  const best = () => Math.max(0, ...d.scores, d.cur ?? 0);
  const liveBar = () => {
    const n = Math.min(d.scores.length + (d.total == null ? 1 : 0), TRIES);
    q('.jg-try').innerHTML = `Essai <b>${Math.max(1, n)}</b> / ${TRIES}`;
    q('.jg-live').innerHTML = `<span>Jongles <b>${d.cur ?? shown}</b></span><span>Record <b>${best()}</b></span><span>Salaire <b>+${pay(best())}</b></span>`;
  };

  // ── physique ──
  const R = 26;
  let W = 0, H = 0, bx = 0, by = 0, vx = 0, vy = 0, rot = 0, last = 0, lastKick = 0, state = 'idle';
  const g = () => 1500 * (1 + Math.min(d.cur || 0, 60) * 0.02);
  const measure = () => { const r = field.getBoundingClientRect(); W = r.width; H = r.height; };
  const place = () => {
    ballEl.style.transform = `translate(${bx - R}px, ${by - R}px) rotate(${rot}deg)`;
    const h = Math.max(0, Math.min(1, (H - R - by) / H));
    shadow.style.transform = `translate(${bx - 24}px, 0) scale(${1 - h * 0.6})`;
    shadow.style.opacity = String(0.45 - h * 0.3);
  };
  const reset = () => { measure(); bx = W / 2; by = H - R; vx = 0; vy = 0; rot = 0; place(); };

  function kick(tx) {
    const n = (d.cur || 0) + 1;
    d.cur = n; api.save();
    const off = (bx - tx) / R; // -1 … 1
    vy = -Math.sqrt(2 * g() * H * 0.58);
    vx = vx * 0.35 + off * 230 + (Math.random() * 2 - 1) * (30 + Math.min(n, 50) * 5);
    vx = Math.max(-380, Math.min(380, vx));
    countEl.textContent = n;
    countEl.classList.remove('bump'); void countEl.offsetWidth; countEl.classList.add('bump');
    tone(440 + Math.min(n, 48) * 14, 0.06, { vol: 0.09 });
    api.haptic(12);
    liveBar();
    if (n % 10 === 0) {
      sfx.win(false);
      const r = field.getBoundingClientRect();
      fx.emit(r.left + bx, r.top + by, 36, { speed: 4 });
      msg.innerHTML = `<b>${n} jongles !</b> +${pay(n)} jetons`;
    } else if (n === 1) msg.innerHTML = 'Garde-le en l\'air !';
    if (n === 10) whisper('a', 'pas mal bébé');
    if (n === 20) whisper('b', 'frime pas trop, bébou');
    if (n === 32) whisper('c', 'ok là je suis impressionnée');
    if (n >= GOAL) { state = 'done'; endTry(true); }
  }

  field.addEventListener('pointerdown', (e) => {
    if (closed || (state !== 'ready' && state !== 'play')) return;
    unlockAudio();
    const r = field.getBoundingClientRect();
    const tx = e.clientX - r.left, ty = e.clientY - r.top;
    if (Math.hypot(tx - bx, ty - by) > R + 24) return;
    const now = performance.now();
    if (now - lastKick < 160) return;
    lastKick = now;
    if (state === 'ready') { state = 'play'; last = now; raf = requestAnimationFrame(step); }
    kick(tx);
  });

  function step(now) {
    if (closed || state !== 'play') return;
    const dt = Math.min(0.033, (now - last) / 1000);
    last = now;
    vy += g() * dt;
    bx += vx * dt; by += vy * dt;
    vx *= 1 - 0.25 * dt;
    rot += vx * dt * 2;
    if (bx < R) { bx = R; vx = Math.abs(vx) * 0.8; }
    if (bx > W - R) { bx = W - R; vx = -Math.abs(vx) * 0.8; }
    if (by < R) { by = R; vy = Math.abs(vy) * 0.4; }
    if (by > H - R) { by = H - R; place(); state = 'done'; return endTry(false); }
    place();
    raf = requestAnimationFrame(step);
  }

  function endTry(maxed) {
    const n = d.cur || 0;
    d.scores.push(n); d.cur = null; shown = n; api.save();
    liveBar();
    if (maxed) {
      room.classList.add('flash'); later(() => room.classList.remove('flash'), 700);
      sfx.win(true);
      api.haptic([30, 40, 30, 40, 60]);
    } else {
      tone(200, 0.25, { type: 'triangle', vol: 0.25, slide: 0.6 });
      api.haptic(40);
      if (n < 5) whisper('d', 'il est glissant ce ballon, hein ?');
    }
    const isRecord = n > 0 && n === Math.max(...d.scores) && d.scores.indexOf(n) === d.scores.length - 1;
    msg.innerHTML = maxed ? `<b>${GOAL} jongles !</b> C'est le maximum.`
      : `Le ballon est tombé : <b>${n} jongle${n > 1 ? 's' : ''}</b>${isRecord && d.scores.length > 1 ? ' · nouveau record !' : ''}`;
    if (maxed || d.scores.length >= TRIES) return later(finish, 1400);
    panel.innerHTML = `<button class="lever jg-next">Essai suivant (${d.scores.length + 1} / ${TRIES})</button>`;
    q('.jg-next').onclick = () => { panel.innerHTML = ''; ready(); };
    // le terrain a rétréci (bouton ajouté) : on repose le ballon au sol
    requestAnimationFrame(() => { measure(); by = H - R; bx = Math.max(R, Math.min(W - R, bx)); place(); });
  }

  function ready() {
    state = 'ready';
    d.cur = null; shown = 0;
    countEl.textContent = '0';
    reset();
    liveBar();
    msg.innerHTML = d.scores.length ? `Essai ${d.scores.length + 1} : touche le ballon.` : 'Touche le ballon pour le faire sauter.';
  }

  function finish() {
    if (closed) return;
    if (d.total == null) {
      const b = Math.max(0, ...d.scores);
      d.total = pay(b);
      if (d.total) api.credit(d.total, `Jour 19 : salaire, ${b} jongles`, api.n);
      api.save(); api.refresh();
    }
    liveBar();
    const b = Math.max(0, ...d.scores);
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Ton salaire du jour</div>
        <div class="end-total">+${d.total}</div>
        <div class="end-sub">jetons · record ${b} jongle${b > 1 ? 's' : ''} (essais : ${d.scores.join(', ')})</div>
        <p>${d.total >= MAX ? `${DEALER} : « ${GOAL} jongles… tu me fais une démo au salon quand tu veux, mon chaton. »` : `${DEALER} : « Pas mal bébou. Mais je t'ai vu tricher avec le genou, hein. »`}</p>
        <button class="lever end-btn">Continuer</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(id, text) {
    if (closed || d.whispers.includes(id)) return;
    d.whispers.push(id); api.save();
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = field.getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = text;
    w.style.setProperty('--y', `${rr.top + 40}px`);
    room.append(w);
    setTimeout(() => w.classList.add('out'), 2000);
    setTimeout(() => w.remove(), 2500);
  }

  function close(finished = false) {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    // essai en cours : il compte tel quel
    if (state === 'play' && d.cur != null) { d.scores.push(d.cur); d.cur = null; api.save(); }
    timers.forEach(clearTimeout);
    removeEventListener('hashchange', onHash);
    removeEventListener('resize', onResize);
    music.play('lounge');
    fx.destroy();
    room.classList.remove('open');
    document.body.classList.remove('in-room');
    setTimeout(() => room.remove(), 250);
    api.refresh();
    onClose?.(finished && d.total != null);
  }
  const onHash = () => close();
  const onResize = () => { if (state !== 'play') reset(); else measure(); };
  addEventListener('hashchange', onHash);
  addEventListener('resize', onResize);
  room.addEventListener('pointerdown', unlockAudio, true);
  q('.room-quit').onclick = () => close();
  q('.howto-btn').onclick = () => { if (state !== 'play') showHowTo(room, RULES); };
  q('.room-sound').onclick = (e) => {
    setSound(!sound.on);
    e.target.textContent = sound.on ? '♪ on' : '♪ off';
    document.querySelector('#snd')?.classList.toggle('off', !sound.on);
  };

  requestAnimationFrame(() => {
    if (closed) return;
    if (d.total != null || d.scores.length >= TRIES || Math.max(0, ...d.scores) >= GOAL) { reset(); state = 'done'; return finish(); }
    ready();
    if (d.scores.length) msg.innerHTML = `On reprend : essai ${d.scores.length + 1} sur ${TRIES}.`;
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  });
}
