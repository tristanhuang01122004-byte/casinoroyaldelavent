// Jour 17, le salaire : « Le Chalet » — jeu de mémoire, 8 paires, 14 essais, 3 jetons par paire.
// Les cartes sont mélangées une fois (ordre enregistré) ; chaque essai est enregistré ; le salaire est versé à la fin.
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const DEALER = 'Croupichaton';
const PAIRS = 8;
const TRIES = 14;
const PER = 3;
// Photos : img/d17/1.jpg … 8.jpg. Tant qu'elles ne sont pas là (PHOTOS = 0), des dessins les remplacent.
const PHOTOS = 8;
const DRAW = ['🐱', '♥', '🎲', '🃏', '⭐', '🍀', '💎', '🔔'];
const face = (k) => (PHOTOS ? `<img src="img/d17/${k + 1}.jpg" alt="" draggable="false">` : `<span>${DRAW[k]}</span>`);

const RULES = {
  title: 'Le jeu des paires',
  steps: [
    '<b>16 cartes</b> sont posées face cachée : ce sont <b>8 paires</b> d\'images identiques.',
    'Touche <b>2 cartes</b> pour les retourner.',
    'Si les deux images sont <b>pareilles</b>, tu gagnes la paire : elle reste visible.',
    'Sinon, elles se retournent. <b>Retiens bien où elles sont !</b>',
    `Tu as droit à <b>${TRIES} essais</b> (un essai = 2 cartes retournées).`,
    `Chaque paire trouvée = <b>${PER} jetons</b>. Les 8 paires = <b>${PAIRS * PER} jetons</b>, c'est le maximum.`,
  ],
  example: `<p>Tu trouves <b>5 paires</b> pendant tes ${TRIES} essais → tu reçois <b>${5 * PER} jetons</b>.</p>`,
  extra: '<p>Ici, pas de mise et pas de hasard : c\'est <b>ta mémoire</b> qui compte. Tu ne peux rien perdre.</p>',
};

export const d17s = {
  title: 'Le jeu des paires',
  summary: (d) => (d.total == null ? '' : `${d.found?.length || 0} / ${PAIRS} paires · +${d.total} jetons`),
  render(el, api) {
    const d = api.data;
    const draw = () => {
      const over = d.total != null;
      el.innerHTML = `
        <div class="mp-teaser">
          <div class="mp-mini"><i></i><i></i><i></i></div>
          <p class="lead">${over ? `Tu as trouvé <b>${d.found.length} paire${d.found.length > 1 ? 's' : ''}</b> : <b>+${d.total} jetons</b>.`
            : d.tries ? `Essai ${d.tries} sur ${TRIES} : le feu brûle encore.`
            : 'Un chalet sous la neige, un feu de cheminée, et seize cartes posées sur un tapis…'}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.tries ? 'Retourner au chalet' : 'Entrer au chalet'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openChalet({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function openChalet({ api, onClose }) {
  const d = api.data;
  if (!d.order) {
    const deck = [...Array(PAIRS).keys()].flatMap((k) => [k, k]);
    for (let i = deck.length - 1; i > 0; i--) { const j = api.randInt(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    d.order = deck; d.found = []; d.tries = 0;
    api.save();
  }
  const room = document.createElement('div');
  room.className = 'room chalet';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="mp-snow">${Array.from({ length: 18 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${6 + (i % 5)}s;--l:${-(i * 0.7)}s"></i>`).join('')}</div>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill mp-count"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="mp-title">Le Chalet</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="mp-live"></div>
    <div class="mp-grid">${d.order.map((k, i) => `<button class="mp-card" data-i="${i}"><div class="mp-in"><div class="mp-back"></div><div class="mp-front">${face(k)}</div></div></button>`).join('')}</div>
    <div class="mp-msg" aria-live="polite"></div>
    <div class="mp-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.2);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const cards = [...room.querySelectorAll('.mp-card')];
  const msg = q('.mp-msg'), panel = q('.mp-panel');
  let closed = false, busy = false, first = null;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  d.whispers ||= [];

  const live = () => {
    q('.mp-count').innerHTML = `Essai <b>${Math.min(d.tries + (d.total == null ? 1 : 0), TRIES)}</b> / ${TRIES}`;
    q('.mp-live').innerHTML = `<span>Paires <b>${d.found.length} / ${PAIRS}</b></span><span>Essais restants <b>${TRIES - d.tries}</b></span><span>Salaire <b>+${d.found.length * PER}</b></span>`;
  };
  const paint = () => cards.forEach((c, i) => {
    const got = d.found.includes(d.order[i]);
    c.classList.toggle('up', got);
    c.classList.toggle('got', got);
  });
  paint(); live();

  async function flip(i) {
    if (busy || closed || d.total != null) return;
    const c = cards[i];
    if (c.classList.contains('up')) return;
    unlockAudio();
    c.classList.add('up');
    tone(700, 0.05, { vol: 0.06 });
    if (first == null) { first = i; msg.innerHTML = 'Et la deuxième ?'; return; }
    busy = true;
    const a = first; first = null;
    const ok = d.order[a] === d.order[i];
    d.tries++;
    if (ok) d.found.push(d.order[i]);
    api.save();
    live();
    await wait(650);
    if (closed) return;
    if (ok) {
      cards[a].classList.add('got', 'pop'); c.classList.add('got', 'pop');
      later(() => { cards[a].classList.remove('pop'); c.classList.remove('pop'); }, 1300);
      msg.innerHTML = `Une paire ! <b>+${PER} jetons</b>`;
      sfx.win(false);
      api.haptic([20, 30, 20]);
      const r = c.getBoundingClientRect();
      fx.emit(r.left + r.width / 2, r.top + r.height / 2, 40, { speed: 5 });
      if (d.found.length === 1) whisper('a', ['bien vu bébé !', 'tu te souviens de tout, mon chaton']);
      if (d.found.length === 4) whisper('b', ['la moitié déjà, bébou !', 't\'es trop fort, bébé']);
    } else {
      msg.innerHTML = 'Pas pareilles… retiens-les bien.';
      tone(260, 0.2, { type: 'triangle', vol: 0.12, slide: 0.7 });
      await wait(700);
      if (closed) return;
      cards[a].classList.remove('up'); c.classList.remove('up');
      if (TRIES - d.tries === 3) whisper('c', ['concentre-toi bébou…', 'plus que trois essais, bébé']);
    }
    if (d.found.length === PAIRS || d.tries >= TRIES) { await wait(900); return finish(); }
    busy = false;
  }
  cards.forEach((c, i) => c.addEventListener('click', () => flip(i)));

  function finish() {
    if (closed) return;
    if (d.total == null) {
      d.total = d.found.length * PER;
      if (d.total) api.credit(d.total, `Jour 17 : salaire, ${d.found.length} paire${d.found.length > 1 ? 's' : ''} trouvée${d.found.length > 1 ? 's' : ''}`, api.n);
      api.save(); api.refresh();
    }
    live();
    // on montre tout
    cards.forEach((c) => c.classList.add('up'));
    const all = d.found.length === PAIRS;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Ton salaire du jour</div>
        <div class="end-total">+${d.total}</div>
        <div class="end-sub">jetons · ${d.found.length} paire${d.found.length > 1 ? 's' : ''} sur ${PAIRS} en ${d.tries} essais</div>
        <p>${all ? `${DEALER} : « Huit paires sur huit… t'as une mémoire d'éléphant, mon chaton. »` : `${DEALER} : « Bien joué bébé, chaque paire compte. »`}</p>
        <button class="lever end-btn">Continuer</button>
      </div>`;
    later(() => { if (!closed) room.append(end); }, 2600);
    if (all) { room.classList.add('flash'); later(() => room.classList.remove('flash'), 700); sfx.win(true); }
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(id, list) {
    if (closed || d.whispers.includes(id)) return;
    d.whispers.push(id); api.save();
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.mp-grid').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = list[Math.floor(Math.random() * list.length)];
    w.style.setProperty('--y', `${rr.bottom - 10}px`);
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
    onClose?.(finished && d.total != null);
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

  if (d.total != null || d.found.length === PAIRS || d.tries >= TRIES) finish();
  else {
    msg.innerHTML = d.tries ? 'On reprend : touche une carte.' : 'Touche une carte pour la retourner.';
    panel.innerHTML = '';
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
