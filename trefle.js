// Jour 21, le salaire : « Le trèfle à 4 feuilles » — jeu d'observation, 3 prés, 4 trèfles à 4 feuilles cachés par pré.
// 2 jetons par trèfle trouvé (24 max). Chaque trouvaille est enregistrée ; un pré interrompu compte tel quel.
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const DEALER = 'Croupichaton';
const FIELDS = [{ n: 40, t: 25 }, { n: 60, t: 25 }, { n: 80, t: 25 }];
const LUCKY = 4;
const PER = 2;
const MAX = FIELDS.length * LUCKY * PER;

const RULES = {
  title: 'Le trèfle à 4 feuilles',
  steps: [
    'Un pré rempli de <b>trèfles à 3 feuilles</b> apparaît.',
    `Quelque part, <b>${LUCKY} trèfles à 4 feuilles</b> se cachent. Trouve-les et <b>touche-les</b> avant la fin du temps.`,
    'Regarde bien : ils sont tournés dans tous les sens.',
    'Si tu touches un trèfle à 3 feuilles, tu perds <b>2 secondes</b>.',
    `Il y a <b>${FIELDS.length} prés</b>, de plus en plus remplis, avec <b>${FIELDS[0].t} secondes</b> pour chacun.`,
    `Chaque trèfle à 4 feuilles = <b>${PER} jetons</b>. Les ${FIELDS.length * LUCKY} trèfles = <b>${MAX} jetons</b>, c'est le maximum.`,
  ],
  example: `<p>Tu trouves 4, puis 3, puis 2 trèfles → 9 trèfles → tu reçois <b>${9 * PER} jetons</b>.</p>`,
  extra: '<p>Ici, pas de mise et pas de hasard : c\'est <b>ton œil</b> qui compte. Tu ne peux rien perdre.</p>',
};

// un trèfle en SVG : 3 ou 4 feuilles en cœur, même couleur
const leaf = 'M0 0 C -9 -6 -11 -17 -4 -20 C -1 -21 0 -18 0 -16 C 0 -18 1 -21 4 -20 C 11 -17 9 -6 0 0 Z';
function clover(k, rot, hue) {
  const step = 360 / k;
  const leaves = Array.from({ length: k }, (_, i) => `<path d="${leaf}" transform="rotate(${i * step})"/>`).join('');
  return `<svg viewBox="-24 -24 48 48" style="transform:rotate(${rot}deg)"><path d="M0 2 Q 4 14 10 22" stroke="hsl(${hue} 45% 28%)" stroke-width="2.5" fill="none"/><g fill="hsl(${hue} 55% 38%)" stroke="hsl(${hue} 50% 24%)" stroke-width="1">${leaves}</g><circle r="2.2" fill="hsl(${hue} 50% 24%)"/></svg>`;
}

export const d21s = {
  title: 'Le trèfle à 4 feuilles',
  summary: (d) => (d.total == null ? '' : `${(d.found || []).reduce((a, b) => a + b, 0)} trèfles · +${d.total} jetons`),
  render(el, api) {
    const d = api.data;
    const draw = () => {
      const over = d.total != null;
      const n = (d.found || []).length;
      el.innerHTML = `
        <div class="tf-teaser">
          <div class="pn-mini">🍀</div>
          <p class="lead">${over ? `Tu as trouvé <b>${d.found.reduce((a, b) => a + b, 0)} trèfles à 4 feuilles</b> : <b>+${d.total} jetons</b>.`
            : n ? `Pré ${n + 1} sur ${FIELDS.length} : il reste des trèfles à trouver.`
            : 'Un grand pré au soleil, des milliers de trèfles… et quelques-uns qui portent chance.'}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : n ? 'Retourner au pré' : 'Entrer dans le pré'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openPre({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function openPre({ api, onClose }) {
  const d = api.data;
  d.found ||= [];
  d.whispers ||= [];
  if (d.cur != null) { d.found.push(d.cur); d.cur = null; api.save(); }

  const room = document.createElement('div');
  room.className = 'room pre';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill tf-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="tf-title">Le Pré porte-bonheur</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="tf-live"></div>
    <div class="tf-timer"><i></i></div>
    <div class="tf-field"></div>
    <div class="pn-msg tf-msg" aria-live="polite"></div>
    <div class="pn-panel tf-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.25);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const field = q('.tf-field'), msg = q('.tf-msg'), panel = q('.tf-panel'), bar = q('.tf-timer i');
  let closed = false, playing = false, left = 0, lastT = 0, raf = 0, got = 0;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const total = () => d.found.reduce((a, b) => a + b, 0) + (playing ? got : 0);

  const liveBar = () => {
    const n = Math.min(d.found.length + (d.total == null ? 1 : 0), FIELDS.length);
    q('.tf-round').innerHTML = `Pré <b>${Math.max(1, n)}</b> / ${FIELDS.length}`;
    q('.tf-live').innerHTML = `<span>Dans ce pré <b>${playing ? got : 0} / ${LUCKY}</b></span><span>Temps <b>${playing ? Math.ceil(left) : FIELDS[Math.min(d.found.length, 2)].t} s</b></span><span>Salaire <b>+${total() * PER}</b></span>`;
  };

  function build(f) {
    const cols = f.n <= 40 ? 7 : f.n <= 60 ? 8 : 9;
    const rows = Math.ceil(f.n / cols);
    const cells = [...Array(cols * rows).keys()].sort(() => Math.random() - 0.5).slice(0, f.n);
    const lucky = new Set(cells.slice(0, LUCKY));
    field.style.setProperty('--cols', cols);
    field.style.setProperty('--rows', rows);
    field.innerHTML = [...Array(cols * rows).keys()].map((c) => {
      if (!cells.includes(c)) return '<span class="tf-gap"></span>';
      const k = lucky.has(c) ? 4 : 3;
      const jx = (Math.random() - 0.5) * 30, jy = (Math.random() - 0.5) * 30, s = 0.85 + Math.random() * 0.35;
      return `<button class="tf-c" data-k="${k}" style="--jx:${jx}%;--jy:${jy}%;--s:${s}">${clover(k, Math.random() * 360, 100 + Math.random() * 25)}</button>`;
    }).join('');
    field.querySelectorAll('.tf-c').forEach((b) => b.addEventListener('pointerdown', () => tap(b)));
  }

  function tap(b) {
    if (!playing || closed || b.classList.contains('ok')) return;
    unlockAudio();
    if (b.dataset.k === '4') {
      b.classList.add('ok');
      got++;
      d.cur = got; api.save();
      sfx.win(false);
      api.haptic([20, 30, 20]);
      const r = b.getBoundingClientRect();
      fx.emit(r.left + r.width / 2, r.top + r.height / 2, 40, { speed: 5 });
      msg.innerHTML = `Un trèfle à 4 feuilles ! <b>+${PER} jetons</b>`;
      if (got === 1 && d.found.length === 0) whisper('a', 'bien vu, bébé');
      if (got === LUCKY) { liveBar(); return endField(true); }
    } else {
      b.classList.add('no');
      later(() => b.classList.remove('no'), 400);
      left = Math.max(0, left - 2);
      tone(220, 0.15, { type: 'triangle', vol: 0.15, slide: 0.7 });
      api.haptic(30);
      msg.innerHTML = 'Celui-là n\'a que 3 feuilles… <b>−2 s</b>';
    }
    liveBar();
  }

  function startField() {
    const f = FIELDS[d.found.length];
    build(f);
    got = 0; d.cur = 0; api.save();
    left = f.t; playing = true; lastT = performance.now();
    room.classList.add('playing');
    panel.innerHTML = '';
    msg.innerHTML = `Trouve les <b>${LUCKY} trèfles à 4 feuilles</b> !`;
    tone(880, 0.1, { vol: 0.1 });
    liveBar();
    if (d.found.length === 2) whisper('b', 'courage bébou, j\'en ai caché partout');
    raf = requestAnimationFrame(tick);
  }
  function tick(now) {
    if (closed || !playing) return;
    const prevS = Math.ceil(left);
    left -= (now - lastT) / 1000; lastT = now;
    const f = FIELDS[d.found.length];
    bar.style.transform = `scaleX(${Math.max(0, left / f.t)})`;
    room.classList.toggle('hurry', left < 6);
    if (Math.ceil(left) !== prevS) { liveBar(); if (left < 6 && left > 0) tone(1000, 0.04, { vol: 0.06 }); }
    if (left <= 0) return endField(false);
    raf = requestAnimationFrame(tick);
  }

  function endField(all) {
    playing = false;
    cancelAnimationFrame(raf);
    room.classList.remove('playing', 'hurry');
    d.found.push(got); d.cur = null; api.save();
    field.querySelectorAll('.tf-c[data-k="4"]:not(.ok)').forEach((b) => b.classList.add('miss'));
    liveBar();
    if (all) { msg.innerHTML = `<b>Les ${LUCKY} trouvés !</b>`; room.classList.add('flash'); later(() => room.classList.remove('flash'), 600); }
    else { msg.innerHTML = `Temps écoulé : <b>${got} sur ${LUCKY}</b>. Ceux qui manquaient clignotent.`; tone(300, 0.3, { type: 'triangle', vol: 0.2, slide: 0.6 }); }
    if (d.found.length >= FIELDS.length) return later(finish, 1800);
    panel.innerHTML = `<button class="lever tf-next">Pré suivant (${d.found.length + 1} / ${FIELDS.length})</button>`;
    q('.tf-next').onclick = startField;
  }

  function ready() {
    playing = false;
    field.innerHTML = '<div class="tf-ready">🍀</div>';
    bar.style.transform = 'scaleX(1)';
    liveBar();
    msg.innerHTML = d.found.length ? `On reprend : pré ${d.found.length + 1} sur ${FIELDS.length}.` : `Prêt ? Tu as ${FIELDS[0].t} secondes par pré.`;
    panel.innerHTML = `<button class="lever tf-go">${d.found.length ? 'Pré suivant' : 'C\'est parti'}</button>`;
    q('.tf-go').onclick = startField;
  }

  function finish() {
    if (closed) return;
    const n = d.found.reduce((a, b) => a + b, 0);
    if (d.total == null) {
      d.total = n * PER;
      if (d.total) api.credit(d.total, `Jour 21 : salaire, ${n} trèfle${n > 1 ? 's' : ''} à 4 feuilles`, api.n);
      api.save(); api.refresh();
    }
    playing = false;
    liveBar();
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Ton salaire du jour</div>
        <div class="end-total">+${d.total}</div>
        <div class="end-sub">jetons · ${n} trèfle${n > 1 ? 's' : ''} sur ${FIELDS.length * LUCKY} (prés : ${d.found.join(', ')})</div>
        <p>${n === FIELDS.length * LUCKY ? `${DEALER} : « Tous les trèfles ! Avec autant de chance, on va tout gagner au casino, mon chaton. »` : `${DEALER} : « Pas mal, bébou. Garde-en un dans ta poche, ça peut servir. »`}</p>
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
    w.style.setProperty('--y', `${rr.top + 24}px`);
    room.append(w);
    setTimeout(() => w.classList.add('out'), 2000);
    setTimeout(() => w.remove(), 2500);
  }

  function close(fin = false) {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    if (playing) { d.found.push(got); d.cur = null; api.save(); }
    timers.forEach(clearTimeout);
    removeEventListener('hashchange', onHash);
    music.play('lounge');
    fx.destroy();
    room.classList.remove('open');
    document.body.classList.remove('in-room');
    setTimeout(() => room.remove(), 250);
    api.refresh();
    onClose?.(fin && d.total != null);
  }
  const onHash = () => close();
  addEventListener('hashchange', onHash);
  room.addEventListener('pointerdown', unlockAudio, true);
  q('.room-quit').onclick = () => close();
  q('.howto-btn').onclick = () => { if (!playing) showHowTo(room, RULES); };
  q('.room-sound').onclick = (e) => {
    setSound(!sound.on);
    e.target.textContent = sound.on ? '♪ on' : '♪ off';
    document.querySelector('#snd')?.classList.toggle('off', !sound.on);
  };

  if (d.total != null || d.found.length >= FIELDS.length) { field.innerHTML = '<div class="tf-ready">🍀</div>'; finish(); }
  else {
    ready();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
