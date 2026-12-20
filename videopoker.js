// Jour 20, la table : « Le Lounge » — vidéo poker (valets ou mieux), 5 mains.
// Le paquet est mélangé et enregistré à la donne ; les cartes de remplacement sont les suivantes du paquet.
// Le résultat est calculé et enregistré au tirage, puis révélé carte par carte ; le gain est versé à la fin (paid:false).
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';
import { evalHand } from './poker.js';

const DEALER = 'Croupichaton';
const HANDS = 5;
const RN = { 11: 'V', 12: 'D', 13: 'R', 14: 'A' };
const SUITS = ['♠', '♥', '♦', '♣'];
const card = (i) => ({ r: (i % 13) + 2, s: Math.floor(i / 13) });
const PAY = [
  { k: 'royal', name: 'Quinte flush royale', m: 250 },
  { k: 'sf', name: 'Quinte flush', m: 50 },
  { k: 'quads', name: 'Carré', m: 25 },
  { k: 'full', name: 'Full', m: 8 },
  { k: 'flush', name: 'Couleur', m: 5 },
  { k: 'straight', name: 'Suite', m: 4 },
  { k: 'trips', name: 'Brelan', m: 3 },
  { k: 'two', name: 'Deux paires', m: 2 },
  { k: 'jacks', name: 'Paire de valets ou mieux', m: 1 },
];
const PM = Object.fromEntries(PAY.map((p) => [p.k, p]));
function classify(idx) {
  const e = evalHand(idx.map(card));
  switch (e.cat) {
    case 8: return e.best[0].r === 14 ? 'royal' : 'sf';
    case 7: return 'quads';
    case 6: return 'full';
    case 5: return 'flush';
    case 4: return 'straight';
    case 3: return 'trips';
    case 2: return 'two';
    case 1: return e.best[0].r >= 11 ? 'jacks' : null;
    default: return null;
  }
}

const RULES = {
  title: 'Le vidéo poker',
  steps: [
    'Tu choisis ta mise.',
    'La machine te donne <b>5 cartes</b>.',
    '<b>Touche les cartes que tu veux garder</b> : elles s\'allument « GARDÉE ». Tu peux en garder 0, 1, 2… ou les 5.',
    'Appuie sur <b>« Tirer »</b> : les cartes que tu n\'as pas gardées sont remplacées. Tu n\'as droit qu\'à <b>un seul</b> tirage.',
    'Ta main finale est comparée au <b>tableau des gains</b> en haut. Ta mise est multipliée par le chiffre de ta main.',
    'Une paire de valets, de dames, de rois ou d\'as : <b>ta mise t\'est rendue</b>. Une paire plus petite ne gagne rien.',
    `Tu as droit à <b>${HANDS} mains</b>.`,
  ],
  example: '<p>Tu mises <b>10</b>. Tu as deux 8 : tu les gardes et tu tires 3 cartes. Un troisième 8 arrive : <b>brelan ×3</b> → tu reçois <b>30 jetons</b>.</p>',
  extra: '<p><b>Les chances</b>, sur 100 mains bien jouées : rien du tout environ <b>55 fois</b>, une paire de valets ou mieux <b>21 fois</b>, deux paires <b>13 fois</b>, un brelan <b>7 fois</b>, une suite, une couleur ou un full <b>1 fois</b> chacun. Le carré, c\'est environ 1 main sur 400.</p><p>Pendant que tu choisis tes cartes, la machine t\'affiche tes chances de gagner si tu tires avec ce choix.</p>',
};

export const d20v = {
  title: 'Le vidéo poker',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const draw = () => {
      const done = d.rounds.filter((r) => r.drawn && r.paid !== false).length;
      const over = done >= HANDS;
      el.innerHTML = `
        <div class="vp-teaser">
          <div class="pn-mini">🃏</div>
          <p class="lead">${over ? `Bilan des 5 mains : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : d.rounds.length ? `Main ${Math.min(done + 1, HANDS)} sur ${HANDS} : la machine clignote encore.`
            : 'Des néons roses, une moquette à motifs, et une machine qui clignote rien que pour toi… <b>5 mains.</b>'}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.rounds.length ? 'Retourner au lounge' : 'Entrer au lounge'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openLounge({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function openLounge({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  const room = document.createElement('div');
  room.className = 'room vegas';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill vp-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="vp-title">Vidéo <span>Poker</span></div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="vp-machine">
      <div class="vp-pay">${PAY.map((p) => `<div data-k="${p.k}"><span>${p.name}</span><b>×${p.m}</b></div>`).join('')}</div>
      <div class="vp-hand">${[0, 1, 2, 3, 4].map((i) => `<button class="vp-card" data-i="${i}"><div class="vp-in"><div class="vp-back"></div><div class="vp-front"></div></div><span class="vp-hold">GARDÉE</span></button>`).join('')}</div>
      <div class="vp-live"></div>
    </div>
    <div class="pn-msg vp-msg" aria-live="polite"></div>
    <div class="pn-panel vp-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.35);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.vp-panel'), msg = q('.vp-msg'), live = q('.vp-live');
  const cards = [...room.querySelectorAll('.vp-card')];
  let closed = false, busy = false;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const finished = () => d.rounds.filter((r) => r.drawn && r.paid !== false).length;
  const cur = () => d.rounds.find((r) => !r.drawn && !r.skipped);
  const recount = () => { d.net = d.rounds.reduce((a, r) => a + (r.ret || 0) - (r.bet || 0), 0); };
  const header = (n) => { q('.vp-round').innerHTML = `Main <b>${Math.max(1, Math.min(n, HANDS))}</b> / ${HANDS}`; };
  const light = (k) => room.querySelectorAll('.vp-pay div').forEach((el) => el.classList.toggle('on', el.dataset.k === k));

  function face(c, i) {
    const el = cards[i];
    const { r, s } = card(c);
    el.querySelector('.vp-front').innerHTML = `<b>${RN[r] || r}</b><i>${SUITS[s]}</i><em>${SUITS[s]}</em>`;
    el.querySelector('.vp-front').classList.toggle('red', s === 1 || s === 2);
  }
  const hand = (r) => r.hand || r.deck.slice(0, 5);

  // ── La table des paris (écran à part) ──
  function betScreen() {
    room.classList.add('betting');
    header(finished() + 1);
    light(null);
    live.innerHTML = '';
    cards.forEach((c) => c.classList.remove('up', 'held', 'win'));
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    const last = [...d.rounds].reverse().find((r) => r.drawn && !r.skipped);
    msg.innerHTML = last ? (last.ret ? `Main précédente : ${PM[last.k].name} ! <b>+${last.ret - last.bet}</b>` : 'Main précédente : rien cette fois…') : 'Garde les bonnes cartes, remplace les autres.';
    panel.innerHTML = max < 1 ? `
      <div class="pn-bet vp-bet"><p class="pn-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button></div>` : `
      <div class="pn-bet vp-bet">
        <div class="pn-cap">La table des paris · main ${finished() + 1} sur ${HANDS}</div>
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="pn-note">Ta mise est multipliée selon ta main finale : brelan → <b>${d.pick * 3}</b>, full → <b>${d.pick * 8}</b>. Rien → tu perds ${d.pick}.</p>
        <button class="lever go-start">Distribuer</button>
      </div>`;
    panel.querySelectorAll('.chip-btn').forEach((b) => b.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +b.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); betScreen(); });
    panel.querySelector('.go-start')?.addEventListener('click', start);
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betScreen(); });
    panel.querySelector('.stop')?.addEventListener('click', finishAll);
  }

  async function start() {
    if (busy) return;
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    if (max < 1) return betScreen();
    unlockAudio();
    busy = true;
    const bet = Math.max(1, Math.min(max, d.pick));
    const deck = [...Array(52).keys()];
    for (let i = 51; i > 0; i--) { const j = api.randInt(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const r = { bet, deck, held: [false, false, false, false, false], drawn: false, ret: 0 };
    d.rounds.push(r);
    d.started = true;
    api.debit(bet, `Jour 20 : vidéo poker, main ${d.rounds.length} : mise de ${bet}`, api.n);
    recount(); api.save(); api.refresh();
    room.classList.remove('betting');
    panel.innerHTML = '';
    msg.innerHTML = 'La machine distribue…';
    for (let i = 0; i < 5; i++) {
      face(deck[i], i);
      await wait(180);
      if (closed) return;
      cards[i].classList.add('up');
      tone(900 + i * 80, 0.05, { vol: 0.07 });
    }
    if (d.rounds.length - 1 < 5) whisperOnce(d.rounds.length - 1);
    busy = false;
    choose(r);
  }

  // ── Choisir les cartes à garder ──
  function choose(r) {
    room.classList.remove('betting');
    header(d.rounds.indexOf(r) + 1);
    const h = hand(r);
    h.forEach((c, i) => { face(c, i); cards[i].classList.add('up'); cards[i].classList.toggle('held', r.held[i]); });
    const k = classify(h);
    light(k);
    msg.innerHTML = k ? `Tu as déjà : <b>${PM[k].name}</b> (×${PM[k].m}). Touche les cartes à <b>garder</b>.` : 'Touche les cartes que tu veux <b>garder</b>, puis tire.';
    odds(r);
    const n = r.held.filter((x) => !x).length;
    panel.innerHTML = `<div class="pn-bet vp-bet"><button class="lever go-draw">${n ? `Tirer ${n} carte${n > 1 ? 's' : ''}` : 'Garder ma main'}</button></div>`;
    panel.querySelector('.go-draw').onclick = () => drawCards(r);
  }
  cards.forEach((c, i) => c.addEventListener('click', () => {
    const r = cur();
    if (!r || busy || room.classList.contains('betting')) return;
    r.held[i] = !r.held[i];
    api.save();
    tone(r.held[i] ? 1300 : 700, 0.05, { vol: 0.07 });
    api.haptic(10);
    choose(r);
  }));

  // chances de gagner si on tire avec ce choix (simulation, affichage seulement)
  function odds(r) {
    const h = hand(r), keep = h.filter((c, i) => r.held[i]);
    const rest = [...Array(52).keys()].filter((c) => !h.includes(c));
    const need = 5 - keep.length;
    let win = 0, big = 0;
    const N = need ? 1500 : 1;
    for (let t = 0; t < N; t++) {
      const pool = rest.slice();
      const draw = [];
      for (let j = 0; j < need; j++) draw.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      const k = classify([...keep, ...draw]);
      if (k) win++;
      if (k && PM[k].m >= 3) big++;
    }
    const pw = Math.round((win / N) * 100), pb = Math.round((big / N) * 100);
    live.innerHTML = `Si tu tires comme ça : tu gagnes quelque chose <b>${pw} fois sur 100</b> · brelan ou mieux <b>${pb} fois sur 100</b>`;
  }

  async function drawCards(r) {
    if (busy || r.drawn) return;
    busy = true;
    const h = r.deck.slice(0, 5);
    let n = 5;
    r.hand = h.map((c, i) => (r.held[i] ? c : r.deck[n++]));
    r.k = classify(r.hand);
    r.ret = r.k ? r.bet * PM[r.k].m : 0;
    r.drawn = true;
    r.paid = false;
    recount(); api.save();
    await reveal(r, h);
  }

  async function reveal(r, before) {
    busy = true;
    panel.innerHTML = '';
    light(null);
    live.innerHTML = '';
    const swap = [0, 1, 2, 3, 4].filter((i) => !r.held[i]);
    if (before) {
      before.forEach((c, i) => { face(c, i); cards[i].classList.add('up'); cards[i].classList.toggle('held', r.held[i]); });
      swap.forEach((i) => cards[i].classList.remove('up'));
      msg.innerHTML = swap.length ? 'Nouvelles cartes…' : 'Tu gardes tout !';
      await wait(500);
    } else {
      r.hand.forEach((c, i) => { face(c, i); cards[i].classList.toggle('held', r.held[i]); cards[i].classList.toggle('up', r.held[i]); });
      await wait(300);
    }
    for (const [j, i] of swap.entries()) {
      if (closed) return;
      face(r.hand[i], i);
      const lastOne = j === swap.length - 1 && swap.length > 1;
      if (lastOne) { msg.innerHTML = 'Et la dernière…'; for (let t = 0; t < 8; t++) tone(110 + t * 8, 0.06, { type: 'triangle', vol: 0.1, delay: t * 0.09 }); await wait(900); }
      if (closed) return;
      cards[i].classList.add('up');
      tone(1000 + j * 90, 0.06, { vol: 0.08 });
      api.haptic(12);
      await wait(lastOne ? 300 : 520);
    }
    if (closed) return;
    pay(r);
    api.refresh();
    light(r.k);
    cards.forEach((c) => c.classList.remove('held'));
    if (r.k) {
      const best = evalHand(r.hand.map(card)).best.map((c) => (c.s * 13) + c.r - 2);
      const used = r.k === 'jacks' ? best.slice(0, 2) : r.k === 'two' ? best.slice(0, 4) : r.k === 'trips' ? best.slice(0, 3) : r.k === 'quads' ? best.slice(0, 4) : best;
      r.hand.forEach((c, i) => cards[i].classList.toggle('win', used.includes(c)));
      msg.innerHTML = `<b>${PM[r.k].name} !</b> ×${PM[r.k].m} → tu reçois <b>${r.ret} jetons</b>${r.ret > r.bet ? ` (+${r.ret - r.bet})` : ' (mise rendue)'}.`;
      const big = PM[r.k].m >= 5;
      sfx.win(big);
      api.haptic(big ? [30, 40, 30, 40, 80] : [25, 40, 25]);
      const g = q('.vp-hand').getBoundingClientRect();
      fx.emit(g.left + g.width / 2, g.top + g.height / 2, big ? 180 : PM[r.k].m >= 3 ? 90 : 30, { speed: big ? 8 : 5 });
      if (big) { room.classList.add('flash'); later(() => room.classList.remove('flash'), 700); }
    } else {
      msg.innerHTML = `Rien cette fois… Tu perds ta mise de ${r.bet}.`;
      sfx.lose();
      api.haptic([60, 40, 60]);
    }
    await wait(700);
    busy = false;
    next();
  }

  function pay(r) {
    if (r.paid !== false) return;
    r.paid = true;
    if (r.ret) api.credit(r.ret, `Jour 20 : vidéo poker, ${PM[r.k].name.toLowerCase()} (×${PM[r.k].m})`, api.n);
    recount(); api.save();
  }

  function next() {
    if (closed) return;
    const more = finished() < HANDS;
    panel.innerHTML = `<div class="pn-bet vp-bet"><button class="lever ${more ? 'nxt' : 'end'}">${more ? `Main suivante (${finished() + 1} / ${HANDS})` : 'Voir le bilan'}</button></div>`;
    panel.querySelector('.nxt')?.addEventListener('click', betScreen);
    panel.querySelector('.end')?.addEventListener('click', showEnd);
  }

  function finishAll() {
    while (d.rounds.length < HANDS) d.rounds.push({ skipped: true, drawn: true, bet: 0, ret: 0 });
    recount(); api.save(); showEnd();
  }
  function showEnd() {
    if (closed || q('.room-end')) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan du lounge</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 5 mains</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Main ${i + 1}</span><span>${r.skipped ? '—' : r.k ? PM[r.k].name : 'rien'}</span><b>${r.skipped ? '' : `${r.ret - r.bet >= 0 ? '+' : ''}${r.ret - r.bet}`}</b></li>`).join('')}</ul>
        <p>${d.net > 0 ? `${DEALER} : « T'as battu la machine, mon chaton. Elle va bouder toute la soirée. »` : `${DEALER} : « La machine t'a eu, bébou. Elle a appris avec moi. »`}</p>
        <button class="lever end-btn">Quitter le lounge</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisperOnce(i) {
    d.whispers ||= [];
    if (closed || d.whispers.includes(i)) return;
    d.whispers.push(i); api.save();
    const pool = ['garde les valets, moi je dis rien', 'c\'est moi qui ai mélangé, hein', 'allez, une couleur bébé', 'tu réfléchis trop, bébou', 'tire, mon chaton'];
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.vp-machine').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = pool[i % pool.length];
    w.style.setProperty('--y', `${rr.bottom + 200}px`);
    room.append(w);
    setTimeout(() => w.classList.add('out'), 2200);
    setTimeout(() => w.remove(), 2700);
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
    onClose?.(fin && finished() >= HANDS);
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
  const unpaid = d.rounds.find((r) => r.drawn && r.paid === false);
  const open = cur();
  if (unpaid) { header(d.rounds.indexOf(unpaid) + 1); reveal(unpaid, null); }
  else if (open) choose(open);
  else if (finished() >= HANDS) { header(HANDS); showEnd(); }
  else {
    betScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
