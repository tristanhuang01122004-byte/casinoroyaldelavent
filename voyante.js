// Jour 22, la table : « La Voyante » — tirage de 3 cartes de tarot (passé, présent, avenir), 3 tirages.
// Le paquet de 22 arcanes est mélangé et enregistré à la mise ; la carte à la position touchée est celle du paquet.
// Les effets se multiplient ; le gain est calculé et enregistré au 3e choix, puis versé après la révélation.
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const DEALER = 'Croupichaton';
const ROUNDS = 3;
const SLOTS = ['Le passé', 'Le présent', 'L\'avenir'];
// retour moyen ≈ 95 % (calculé sur tous les tirages possibles)
const ARC = [
  { n: '0', name: 'Le Mat', ico: '🃏', m: 0.5, say: 'Un peu fou… comme toi.' },
  { n: 'I', name: 'Le Bateleur', ico: '🎩', m: 1, say: 'Tu as plus d\'un tour dans ton sac.' },
  { n: 'II', name: 'La Papesse', ico: '📜', m: 0.5, say: 'Elle garde ses secrets… et tes jetons.' },
  { n: 'III', name: 'L\'Impératrice', ico: '👑', m: 1.5, say: 'Une femme puissante veille sur toi.' },
  { n: 'IV', name: 'L\'Empereur', ico: '🦅', m: 0.5, say: 'Trop sérieux, tout ça.' },
  { n: 'V', name: 'Le Pape', ico: '🔑', m: 0.5, say: 'Sois sage, bébou.' },
  { n: 'VI', name: 'Les Amoureux', ico: '💞', m: 4, say: 'Les Amoureux… ça, c\'est nous.' },
  { n: 'VII', name: 'Le Chariot', ico: '🐎', m: 1, say: 'Ça avance, ça avance…' },
  { n: 'VIII', name: 'La Justice', ico: '⚖️', m: 0.5, say: 'La justice est aveugle. Désolée.' },
  { n: 'IX', name: 'L\'Ermite', ico: '🏮', m: 0.5, say: 'Tu te sens seul, mon chaton ?' },
  { n: 'X', name: 'La Roue de Fortune', ico: '🎡', m: 2, say: 'La chance tourne !' },
  { n: 'XI', name: 'La Force', ico: '🦁', m: 1.5, say: 'T\'es fort, toi.' },
  { n: 'XII', name: 'Le Pendu', ico: '🙃', m: 0.5, say: 'La tête à l\'envers…' },
  { n: 'XIII', name: 'La Mort', ico: '💀', m: 0, say: 'Oups… tout s\'efface.' },
  { n: 'XIV', name: 'La Tempérance', ico: '🏺', m: 1, say: 'Du calme. Rien ne bouge.' },
  { n: 'XV', name: 'Le Diable', ico: '😈', m: 0.5, say: 'Tentation…' },
  { n: 'XVI', name: 'La Maison Dieu', ico: '⚡', m: 0.5, say: 'Ça s\'écroule un peu.' },
  { n: 'XVII', name: 'L\'Étoile', ico: '⭐', m: 2, say: 'T\'as une bonne étoile, bébé.' },
  { n: 'XVIII', name: 'La Lune', ico: '🌙', m: 0.5, say: 'Méfie-toi de la lune…' },
  { n: 'XIX', name: 'Le Soleil', ico: '☀️', m: 2, say: 'Grand soleil !' },
  { n: 'XX', name: 'Le Jugement', ico: '📯', m: 0.5, say: 'Le verdict tombe…' },
  { n: 'XXI', name: 'Le Monde', ico: '🌍', m: 1, say: 'Le monde t\'appartient… presque.' },
];
const fmtM = (m) => (m === 0 ? '×0' : m < 1 ? `÷${Math.round(1 / m)}` : `×${String(m).replace('.', ',')}`);
const fmtP = (m) => (m > 0 && m < 1 && Number.isInteger(1 / m) ? `÷${1 / m}` : `×${(Math.round(m * 100) / 100).toLocaleString('fr-FR')}`);

const RULES = {
  title: 'La Voyante',
  steps: [
    'Tu choisis ta mise.',
    `<b>22 cartes de tarot</b> sont étalées face cachée. Tu en choisis <b>3</b>, une par une : le passé, le présent et l'avenir.`,
    'Chaque carte change ton gain : <b>×4</b>, <b>×2</b>, <b>×1,5</b>, <b>×1</b> (rien ne change) ou <b>÷2</b>. Et <b>la Mort</b> efface tout.',
    'Les 3 cartes se <b>multiplient</b> entre elles. Ton gain = ta mise × les 3 cartes.',
    'Le maximum : les Amoureux, puis deux cartes ×2 → <b>×16</b>.',
    `Tu as droit à <b>${ROUNDS} tirages</b>.`,
  ],
  example: '<p>Tu mises <b>10</b>. Le Soleil ×2, la Force ×1,5, la Lune ÷2 → 2 × 1,5 ÷ 2 = <b>×1,5</b> → tu reçois <b>15 jetons</b>.</p><p>Si la Mort sort, tu perds tes 10.</p>',
  extra: '<p><b>Le paquet</b> : les Amoureux ×4 ; le Soleil, l\'Étoile et la Roue ×2 ; l\'Impératrice et la Force ×1,5 ; 4 cartes ×1 ; 11 cartes ÷2 ; la Mort ×0.</p><p><b>Les chances</b> : sur 100 tirages, tu repars avec plus que ta mise environ <b>21 fois</b>, la Mort sort environ <b>14 fois</b>, et le reste du temps tu récupères une partie de ta mise. Pendant le tirage, tes chances s\'affichent en direct.</p>',
};

export const d22 = {
  title: 'La Voyante',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const draw = () => {
      const done = d.rounds.filter((r) => r.over && r.paid !== false).length;
      const over = done >= ROUNDS;
      el.innerHTML = `
        <div class="vy-teaser">
          <div class="pn-mini">🔮</div>
          <p class="lead">${over ? `Bilan des 3 tirages : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : d.rounds.length ? `Tirage ${Math.min(done + 1, ROUNDS)} sur ${ROUNDS} : la boule de cristal brille encore.`
            : `Un rideau de velours, une boule de cristal, et ${DEALER} qui bat les cartes… <b>3 tirages.</b>`}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.rounds.length ? 'Retourner chez la voyante' : 'Entrer chez la voyante'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openVoyante({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

// chances exactes, d'après les cartes encore dans le paquet
function chances(left, mult, need) {
  if (!need) return { win: mult > 1 ? 1 : 0, death: mult === 0 ? 1 : 0 };
  let win = 0, death = 0, tot = 0;
  const rec = (pool, m, k) => {
    if (!k) { tot++; if (m > 1) win++; if (m === 0) death++; return; }
    pool.forEach((c, i) => rec(pool.filter((x, j) => j !== i), m * ARC[c].m, k - 1));
  };
  rec(left, mult, need);
  return { win: win / tot, death: death / tot };
}

function openVoyante({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  d.whispers ||= [];
  const room = document.createElement('div');
  room.className = 'room voyante';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="vy-stars">${Array.from({ length: 26 }, (_, i) => `<i style="--x:${(i * 41) % 100}%;--y:${(i * 23) % 62}%;--d:${2 + (i % 4)}s"></i>`).join('')}</div>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill vy-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="vy-title">La Voyante</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="vy-ball"><div class="vy-glass"><b class="vy-mult">×1</b><small class="vy-gain"></small></div><div class="vy-foot"></div></div>
    <div class="vy-spread">${SLOTS.map((s, i) => `<div class="vy-slot" data-i="${i}"><div class="vy-sc"></div><span>${s}</span></div>`).join('')}</div>
    <div class="vy-fan"></div>
    <div class="vy-live"></div>
    <div class="pn-msg vy-msg" aria-live="polite"></div>
    <div class="pn-panel vy-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.2);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.vy-panel'), msg = q('.vy-msg'), live = q('.vy-live'), fan = q('.vy-fan');
  const slots = [...room.querySelectorAll('.vy-slot')];
  let closed = false, busy = false;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const finished = () => d.rounds.filter((r) => r.over && r.paid !== false).length;
  const cur = () => d.rounds.find((r) => !r.over && !r.skipped);
  const recount = () => { d.net = d.rounds.reduce((a, r) => a + (r.ret || 0) - (r.bet || 0), 0); };
  const header = (n) => { q('.vy-round').innerHTML = `Tirage <b>${Math.max(1, Math.min(n, ROUNDS))}</b> / ${ROUNDS}`; };
  const multOf = (r) => r.picks.reduce((m, p) => m * ARC[r.deck[p]].m, 1);

  const cardFace = (c, big = false) => {
    const a = ARC[c];
    return `<div class="vy-face ${a.m === 0 ? 'death' : a.m > 1 ? 'good' : a.m < 1 ? 'bad' : ''} ${big ? 'big' : ''}"><em>${a.n}</em><i>${a.ico}</i><b>${a.name}</b><u>${fmtM(a.m)}</u></div>`;
  };
  function ball(r) {
    const m = r ? multOf(r) : 1;
    q('.vy-mult').textContent = r && r.picks.length ? fmtP(m) : '×1';
    const g = r ? Math.floor(r.bet * m) : 0;
    q('.vy-gain').textContent = r ? `${g} jeton${g > 1 ? 's' : ''}` : '';
    q('.vy-ball').classList.toggle('dead', !!r && m === 0);
  }
  function paintSpread(r) {
    slots.forEach((s, i) => {
      const p = r?.picks[i];
      s.querySelector('.vy-sc').innerHTML = p != null ? cardFace(r.deck[p]) : '';
      s.classList.toggle('filled', p != null);
    });
  }
  function paintFan(r) {
    fan.innerHTML = Array.from({ length: 22 }, (_, i) => {
      const row = i < 11 ? 0 : 1, k = i % 11, ang = (k - 5) * 5;
      return `<button class="vy-back ${r?.picks.includes(i) ? 'gone' : ''}" data-i="${i}" style="--k:${k};--a:${ang}deg;--row:${row}"></button>`;
    }).join('');
    fan.querySelectorAll('.vy-back').forEach((b) => b.addEventListener('click', () => pick(+b.dataset.i)));
  }
  function odds(r) {
    const left = r.deck.filter((c, i) => !r.picks.includes(i));
    const ch = chances(left, multOf(r), 3 - r.picks.length);
    live.innerHTML = `Chances de repartir gagnant : <b>${Math.round(ch.win * 100)} %</b> · que la Mort sorte : <b>${Math.round(ch.death * 100)} %</b>`;
  }

  // ── La table des paris (écran à part) ──
  function betScreen() {
    room.classList.add('betting');
    header(finished() + 1);
    ball(null); paintSpread(null);
    fan.innerHTML = '';
    live.innerHTML = '';
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    const last = [...d.rounds].reverse().find((r) => r.over && !r.skipped);
    msg.innerHTML = last ? (last.ret > last.bet ? `Tirage précédent : ${fmtP(last.mult)} ! <b>+${last.ret - last.bet}</b>` : `Tirage précédent : ${fmtP(last.mult)}…`) : 'Trois cartes vont décider de ton avenir…';
    panel.innerHTML = max < 1 ? `
      <div class="pn-bet vy-bet"><p class="pn-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button></div>` : `
      <div class="pn-bet vy-bet">
        <div class="pn-cap">La table des paris · tirage ${finished() + 1} sur ${ROUNDS}</div>
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="pn-note">Tes 3 cartes multiplient ta mise : ×2 → <b>${d.pick * 2}</b>, ×16 → <b>${d.pick * 16}</b>. La Mort → tu perds ${d.pick}.</p>
        <button class="lever go-start">Consulter les cartes</button>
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
    const deck = [...ARC.keys()];
    for (let i = deck.length - 1; i > 0; i--) { const j = api.randInt(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const r = { bet, deck, picks: [], over: false, ret: 0 };
    d.rounds.push(r);
    d.started = true;
    api.debit(bet, `Jour 22 : la voyante, tirage ${d.rounds.length} : mise de ${bet}`, api.n);
    recount(); api.save(); api.refresh();
    const n = d.rounds.length - 1;
    if (!d.whispers.includes(n)) {
      d.whispers.push(n); api.save();
      later(() => { if (!q('.vy-reveal')) whisper(['concentre-toi, bébé…', 'je vois… je vois…', 'choisis avec ton cœur, bébou'][n % 3]); }, 600);
    }
    choose(r);
  }

  function choose(r) {
    room.classList.remove('betting');
    header(d.rounds.indexOf(r) + 1);
    ball(r); paintSpread(r); paintFan(r); odds(r);
    panel.innerHTML = '';
    msg.innerHTML = `Choisis une carte pour <b>${SLOTS[r.picks.length].toLowerCase()}</b>.`;
    slots.forEach((s, i) => s.classList.toggle('next', i === r.picks.length));
  }

  async function pick(i) {
    const r = cur();
    if (!r || busy || r.picks.includes(i) || room.classList.contains('betting')) return;
    busy = true;
    r.picks.push(i);
    const last = r.picks.length === 3;
    if (last) { r.mult = multOf(r); r.ret = Math.floor(r.bet * r.mult); r.over = true; r.paid = false; recount(); }
    api.save();
    fan.querySelector(`[data-i="${i}"]`)?.classList.add('gone');
    await reveal(r, r.picks.length - 1);
    if (closed) return;
    if (last) return result(r);
    busy = false;
    choose(r);
  }

  async function reveal(r, k) {
    const c = r.deck[r.picks[k]], a = ARC[c];
    slots.forEach((s) => s.classList.remove('next'));
    live.innerHTML = '';
    msg.innerHTML = k === 2 ? 'L\'avenir… retiens ton souffle.' : `${SLOTS[k]}…`;
    const ov = document.createElement('div');
    ov.className = 'vy-reveal';
    ov.innerHTML = `<div class="vy-flip"><div class="vy-fb"></div><div class="vy-ff">${cardFace(c, true)}</div></div><p class="vy-say"></p>`;
    room.append(ov);
    const roll = k === 2 ? 16 : 9;
    for (let j = 0; j < roll; j++) tone(100 + j * 6, 0.06, { type: 'triangle', vol: 0.1, delay: j * 0.09 });
    await wait(roll * 90 + 250);
    if (closed) return;
    ov.classList.add('turn');
    tone(a.m === 0 ? 140 : a.m > 1 ? 880 : a.m < 1 ? 300 : 520, 0.35, { type: a.m === 0 ? 'sawtooth' : 'sine', vol: 0.2, slide: a.m === 0 ? 0.4 : a.m > 1 ? 1.5 : 0.8 });
    if (a.m > 1) {
      const rr = ov.querySelector('.vy-flip').getBoundingClientRect();
      fx.emit(rr.left + rr.width / 2, rr.top + rr.height / 2, a.m >= 4 ? 200 : 60, { speed: a.m >= 4 ? 8 : 5 });
      api.haptic(a.m >= 4 ? [30, 40, 30, 40, 80] : [20, 30, 20]);
      if (a.m >= 4) { room.classList.add('flash'); later(() => room.classList.remove('flash'), 700); }
    } else if (a.m === 0) { api.haptic([80, 50, 80]); room.classList.add('dark'); later(() => room.classList.remove('dark'), 900); }
    else api.haptic(15);
    await wait(500);
    ov.querySelector('.vy-say').textContent = `${DEALER} : « ${a.say} »`;
    await wait(1700);
    if (closed) return;
    ov.classList.add('out');
    await wait(300);
    ov.remove();
    paintSpread(r); ball(r);
  }

  function pay(r) {
    if (r.paid !== false) return;
    r.paid = true;
    if (r.ret) api.credit(r.ret, `Jour 22 : la voyante, tirage ${d.rounds.indexOf(r) + 1} (${fmtP(r.mult)})`, api.n);
    recount(); api.save();
  }

  async function result(r) {
    busy = true;
    pay(r); api.refresh();
    paintSpread(r); ball(r);
    fan.innerHTML = '';
    slots.forEach((s) => s.classList.remove('next'));
    live.innerHTML = '';
    if (r.ret > r.bet) {
      msg.innerHTML = `${fmtP(r.mult)} : tu reçois <b>${r.ret} jetons</b> (+${r.ret - r.bet}) !`;
      sfx.win(r.mult >= 4);
    } else if (r.mult === 0) {
      msg.innerHTML = `La Mort est passée… tu perds ta mise de ${r.bet}.`;
      sfx.lose();
    } else {
      msg.innerHTML = `${fmtP(r.mult)} : tu récupères <b>${r.ret}</b> sur ${r.bet}.`;
      if (r.ret < r.bet) sfx.lose();
    }
    await wait(700);
    busy = false;
    next();
  }

  function next() {
    if (closed) return;
    const more = finished() < ROUNDS;
    panel.innerHTML = `<div class="pn-bet vy-bet"><button class="lever ${more ? 'nxt' : 'end'}">${more ? `Tirage suivant (${finished() + 1} / ${ROUNDS})` : 'Voir le bilan'}</button></div>`;
    panel.querySelector('.nxt')?.addEventListener('click', betScreen);
    panel.querySelector('.end')?.addEventListener('click', showEnd);
  }

  function finishAll() {
    while (d.rounds.length < ROUNDS) d.rounds.push({ skipped: true, over: true, picks: [], bet: 0, ret: 0 });
    recount(); api.save(); showEnd();
  }
  function showEnd() {
    if (closed || q('.room-end')) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan chez la voyante</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 3 tirages</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Tirage ${i + 1}</span><span>${r.skipped ? '—' : r.picks.map((p) => ARC[r.deck[p]].ico).join(' ')} ${r.skipped ? '' : fmtP(r.mult)}</span><b>${r.skipped ? '' : `${r.ret - r.bet >= 0 ? '+' : ''}${r.ret - r.bet}`}</b></li>`).join('')}</ul>
        <p>${d.net > 0 ? `${DEALER} : « Je l'avais vu dans ma boule, mon chaton : t'es né sous une bonne étoile. »` : `${DEALER} : « Les cartes ont parlé, bébou. Faut jamais contrarier les cartes. »`}</p>
        <button class="lever end-btn">Quitter la voyante</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(text) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.vy-ball').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = text;
    w.style.setProperty('--y', `${rr.top + rr.height / 2}px`);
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
    onClose?.(fin && finished() >= ROUNDS);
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
  if (unpaid) { header(d.rounds.indexOf(unpaid) + 1); room.classList.remove('betting'); result(unpaid); }
  else if (open) choose(open);
  else if (finished() >= ROUNDS) { header(ROUNDS); showEnd(); }
  else {
    betScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
