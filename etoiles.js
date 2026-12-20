// Jour 23, le salaire : « Les étoiles » — 20 étoiles dans le ciel, il en choisit 3.
// Chaque étoile cache des jetons ; l'une d'elles est l'étoile d'or. Le ciel est tiré et enregistré à l'entrée.
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const DEALER = 'Croupichaton';
const PICKS = 3;
const GOLD = 15;
// 1 étoile d'or (15), 4 à 6, 5 à 4, 10 à 2
const VALUES = [GOLD, 6, 6, 6, 6, 4, 4, 4, 4, 4, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2];
// positions des étoiles dans le ciel (en %)
const POS = [[12, 14], [34, 8], [58, 12], [82, 9], [22, 30], [46, 27], [70, 31], [90, 26], [8, 46], [30, 49], [54, 44], [77, 50],
  [16, 64], [40, 68], [63, 63], [86, 68], [10, 85], [32, 88], [57, 84], [80, 88]];

const RULES = {
  title: 'Les étoiles',
  steps: [
    '<b>20 étoiles</b> brillent dans le ciel. Chacune cache des jetons.',
    `Tu en choisis <b>${PICKS}</b>. Touche une étoile pour la décrocher.`,
    'La plupart cachent <b>2 jetons</b>, certaines <b>4</b> ou <b>6</b>.',
    `Une seule est l'<b>étoile d'or</b> : elle cache <b>${GOLD} jetons</b>.`,
    'À la fin, le ciel te montre où se cachait chaque étoile.',
  ],
  example: `<p>Tu décroches une étoile à 2, une à 6 et l'étoile d'or → 2 + 6 + ${GOLD} = <b>${8 + GOLD} jetons</b>.</p>`,
  extra: `<p>Pas de mise : tu ne peux rien perdre. Dans le ciel : 1 étoile d'or (${GOLD}), 4 étoiles à 6, 5 à 4 et 10 à 2. Tu as environ <b>15 chances sur 100</b> de trouver l'étoile d'or.</p>`,
};

export const d23s = {
  title: 'Les étoiles',
  summary: (d) => (d.total == null ? '' : `+${d.total} jetons${d.gold ? ' · étoile d\'or' : ''}`),
  render(el, api) {
    const d = api.data;
    const draw = () => {
      const over = d.total != null;
      const n = (d.picks || []).length;
      el.innerHTML = `
        <div class="et-teaser">
          <div class="pn-mini">⭐</div>
          <p class="lead">${over ? `Tes 3 étoiles : <b>+${d.total} jetons</b>${d.gold ? ', avec l\'étoile d\'or !' : '.'}`
            : n ? `Encore ${PICKS - n} étoile${PICKS - n > 1 ? 's' : ''} à décrocher.`
            : 'La nuit est tombée, le ciel est plein d\'étoiles… et l\'une d\'elles est en or.'}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : n ? 'Retourner sous les étoiles' : 'Lever les yeux'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openCiel({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

export function skyDeco() {
  return `<div class="et-sky">${Array.from({ length: 50 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--y:${(i * 61) % 100}%;--d:${1.5 + (i % 5) * 0.6}s;--s:${1 + (i % 3)}px"></i>`).join('')}</div><div class="et-moon"></div>`;
}

function openCiel({ api, onClose }) {
  const d = api.data;
  if (!d.layout) {
    const v = VALUES.slice();
    for (let i = v.length - 1; i > 0; i--) { const j = api.randInt(i + 1); [v[i], v[j]] = [v[j], v[i]]; }
    d.layout = v; d.picks = [];
    api.save();
  }
  d.picks ||= [];
  const room = document.createElement('div');
  room.className = 'room ciel';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    ${skyDeco()}
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill et-count"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="et-title">Les Étoiles</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="et-live"></div>
    <div class="et-field">${POS.map(([x, y], i) => `<button class="et-star" data-i="${i}" style="left:${x}%;top:${y}%;--t:${(i % 7) * 0.3}s"><span class="et-shape">★</span><b class="et-val"></b></button>`).join('')}</div>
    <div class="pn-msg et-msg" aria-live="polite"></div>
    <div class="pn-panel et-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.15);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const msg = q('.et-msg'), panel = q('.et-panel');
  const stars = [...room.querySelectorAll('.et-star')];
  let closed = false, busy = false;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const sum = () => d.picks.reduce((a, i) => a + d.layout[i], 0);
  const goldIn = () => d.picks.some((i) => d.layout[i] === GOLD);

  const live = () => {
    q('.et-count').innerHTML = `Étoile <b>${Math.min(d.picks.length + 1, PICKS)}</b> / ${PICKS}`;
    const left = VALUES.length - d.picks.length;
    const goldChance = goldIn() ? null : left;
    q('.et-live').innerHTML = `<span>Étoiles <b>${d.picks.length} / ${PICKS}</b></span><span>Salaire <b>+${sum()}</b></span><span>${goldChance == null ? 'Étoile d\'or <b>trouvée !</b>' : d.picks.length >= PICKS ? 'Étoile d\'or <b>pas cette fois</b>' : `Étoile d'or <b>1 chance sur ${left}</b>`}</span>`;
  };
  const paint = (all = false) => stars.forEach((s, i) => {
    const picked = d.picks.includes(i);
    const v = d.layout[i];
    s.classList.toggle('picked', picked);
    s.classList.toggle('gold', (picked || all) && v === GOLD);
    s.classList.toggle('shown', all && !picked);
    s.querySelector('.et-val').textContent = picked || all ? (v === GOLD ? `${v}` : `${v}`) : '';
  });
  paint(); live();

  async function pick(i) {
    if (busy || closed || d.total != null || d.picks.includes(i) || d.picks.length >= PICKS) return;
    unlockAudio();
    busy = true;
    d.picks.push(i);
    api.save();
    const s = stars[i], v = d.layout[i];
    s.classList.add('pulling');
    msg.innerHTML = 'Tu décroches l\'étoile…';
    for (let j = 0; j < 7; j++) tone(900 + j * 120, 0.05, { vol: 0.06, delay: j * 0.08 });
    if (d.picks.length === 1) whisper('a', 'celle-là brille plus, non ?');
    await wait(900);
    if (closed) return;
    s.classList.remove('pulling');
    paint(); live();
    const r = s.getBoundingClientRect();
    if (v === GOLD) {
      msg.innerHTML = `<b>L'étoile d'or !</b> +${GOLD} jetons`;
      sfx.win(true);
      api.haptic([30, 40, 30, 40, 80]);
      fx.emit(r.left + r.width / 2, r.top + r.height / 2, 200, { speed: 8 });
      room.classList.add('flash'); later(() => room.classList.remove('flash'), 700);
    } else {
      msg.innerHTML = `Une étoile à <b>${v} jetons</b>.`;
      tone(660 + v * 60, 0.25, { type: 'sine', vol: 0.15, slide: 1.3 });
      api.haptic(20);
      fx.emit(r.left + r.width / 2, r.top + r.height / 2, 10 + v * 5, { speed: 4 });
    }
    await wait(700);
    busy = false;
    if (d.picks.length >= PICKS) finish();
    else if (d.picks.length === 2) whisper('b', 'la dernière, bébé… choisis bien');
  }
  stars.forEach((s, i) => s.addEventListener('click', () => pick(i)));

  async function finish() {
    if (closed) return;
    if (d.total == null) {
      d.total = sum(); d.gold = goldIn();
      api.credit(d.total, `Jour 23 : salaire, 3 étoiles${d.gold ? ' dont l\'étoile d\'or' : ''}`, api.n);
      api.save(); api.refresh();
    }
    live();
    msg.innerHTML = d.gold ? '' : 'Voilà où se cachait l\'étoile d\'or…';
    await wait(500);
    if (closed) return;
    paint(true);
    await wait(d.gold ? 600 : 1600);
    if (closed) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Ton salaire du jour</div>
        <div class="end-total">+${d.total}</div>
        <div class="end-sub">jetons · ${d.picks.map((i) => d.layout[i]).join(' + ')}</div>
        <p>${d.gold ? `${DEALER} : « L'étoile d'or… t'as vraiment de la chance, mon chaton. »` : `${DEALER} : « Pas d'étoile d'or, bébou. Elle était juste à côté, hein. »`}</p>
        <button class="lever end-btn">Continuer</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(id, text) {
    d.whispers ||= [];
    if (closed || d.whispers.includes(id)) return;
    d.whispers.push(id); api.save();
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.et-field').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = text;
    w.style.setProperty('--y', `${rr.bottom + 30}px`);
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
    onClose?.(fin && d.total != null);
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

  if (d.total != null || d.picks.length >= PICKS) finish();
  else {
    msg.innerHTML = d.picks.length ? `Encore ${PICKS - d.picks.length} étoile${PICKS - d.picks.length > 1 ? 's' : ''} à décrocher.` : 'Touche une étoile pour la décrocher.';
    panel.innerHTML = '';
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
