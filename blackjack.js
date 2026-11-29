// Jour 6 : « Le Speakeasy » — blackjack contre Croupichaton, 3 mains.
// Le paquet de chaque main est tiré et enregistré dès la mise : recharger ne change rien.
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const ROUNDS = 3;
const DEALER = 'Croupichaton';
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'];
const SUITS = ['♠', '♥', '♦', '♣'];
const cv = (c) => (c.r === 1 ? 1 : Math.min(10, c.r));
function score(h) {
  let t = 0, aces = 0;
  h.forEach((c) => { t += cv(c); if (c.r === 1) aces++; });
  const soft = aces > 0 && t + 10 <= 21;
  return { t: soft ? t + 10 : t, soft };
}
const isBJ = (h) => h.length === 2 && score(h).t === 21;
// Chance exacte de dépasser 21 en tirant une carte (paquet infini : 13 valeurs équiprobables).
function bustChance(h) {
  let bust = 0;
  for (let r = 1; r <= 13; r++) if (score([...h, { r, s: 0 }]).t > 21) bust++;
  return bust / 13;
}
const pct = (p) => `${Math.round(p * 100)} %`;

const RULES = {
  title: 'Le blackjack',
  steps: [
    'Cette fois, c\'est <b>toi contre la croupière</b>.',
    'Tu reçois 2 cartes. La croupière aussi, mais une des siennes reste <b>cachée</b>.',
    '<b>Le but : t\'approcher le plus possible de 21, sans dépasser.</b>',
    'Pour compter : les cartes de 2 à 10 valent leur chiffre, les figures (V, D, R) valent 10, l\'As vaut 1 ou 11 (l\'appli choisit ce qui t\'arrange).',
    'À ton tour : <b>« Tirer »</b> pour prendre une carte de plus, ou <b>« Rester »</b> pour garder ta main. Si tu dépasses 21, tu as perdu.',
    'Ensuite la croupière retourne sa carte cachée et tire jusqu\'à avoir au moins 17. <b>Le plus proche de 21 gagne.</b>',
    'Tu joues <b>3 mains</b>, avec une nouvelle mise à chaque fois.',
  ],
  example: '<p>Tu mises <b>10</b>. Tu as 19, la croupière a 18 → tu gagnes, tu reçois <b>20 jetons</b> (tes 10 + 10 de gain).</p><p>Si tu tires et passes à 23 → tu perds tes 10 jetons.</p>',
  extra: '<p><b>Les gains</b> : main gagnée → mise ×2 · <b>Blackjack</b> (un As + une carte qui vaut 10, dès les 2 premières cartes) → mise ×2,5 · égalité → ta mise t\'est rendue.</p><p><b>L\'aide</b> : avant de choisir, l\'appli t\'affiche ton risque de dépasser 21 si tu tires. « 38 % » veut dire que sur 100 tirages, tu dépasserais environ 38 fois.</p>',
};

export const d6 = {
  title: 'Le blackjack',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const draw = () => {
      const over = d.rounds.length >= ROUNDS && d.rounds.every((r) => r.state === 'done');
      const n = d.rounds.filter((r) => r.state === 'done').length;
      el.innerHTML = `
        <div class="bc-teaser">
          <div class="bc-mini"><span>A<i>♠</i></span><span class="red">R<i>♥</i></span></div>
          <p class="lead">${over ? `Bilan des 3 mains : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : n || d.rounds.length ? `Main ${Math.min(n + 1, ROUNDS)} sur ${ROUNDS} : ${DEALER} t'attend.`
            : `Un bar clandestin t'attend. Face à ${DEALER}, approche-toi de 21 sans dépasser. <b>3 mains.</b>`}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.rounds.length ? 'Retourner au bar' : 'Entrer au Speakeasy'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openSpeakeasy({ api, onClose: (done) => (done ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function cardHTML(c, i, hidden = false) {
  const red = c.s === 1 || c.s === 2;
  return `<div class="bcard ${hidden ? '' : 'up'}" style="--i:${i}"><div class="bc-in">
    <div class="bc-back"></div>
    <div class="bc-front ${red ? 'red' : ''}"><span class="bc-r">${RANKS[c.r - 1]}</span><span class="bc-s">${SUITS[c.s]}</span><span class="bc-v">= ${c.r === 1 ? '1/11' : cv(c)}</span></div>
  </div></div>`;
}

/* ───────────── La salle ───────────── */
function openSpeakeasy({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  const room = document.createElement('div');
  room.className = 'room speak';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill sk-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="sk-title">Le Speakeasy</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="sk-table">
      <div class="sk-hand" data-h="d"><div class="sk-name">${DEALER}</div><div class="sk-cards"></div><div class="sk-tot"></div></div>
      <div class="sk-line">Blackjack paie ×2,5 · la croupière tire jusqu'à 17</div>
      <div class="sk-hand" data-h="p"><div class="sk-tot"></div><div class="sk-cards"></div><div class="sk-name">Toi</div></div>
    </div>
    <div class="sk-msg" aria-live="polite"></div>
    <div class="sk-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.sk-panel'), msg = q('.sk-msg');
  const PZ = q('.sk-hand[data-h="p"] .sk-cards'), DZ = q('.sk-hand[data-h="d"] .sk-cards');
  let closed = false, busy = false;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const cur = () => d.rounds.find((r) => r.state !== 'done');
  const recount = () => { d.net = d.rounds.filter((r) => r.state === 'done').reduce((a, r) => a + r.ret - r.bet, 0); };
  const header = () => { q('.sk-round').innerHTML = `Main <b>${Math.min(d.rounds.filter((r) => r.state === 'done').length + 1, ROUNDS)}</b> / ${ROUNDS}`; };
  const next = (r) => r.shoe[r.idx++];

  function showTot(who, h, hidden) {
    const t = q(`.sk-hand[data-h="${who}"] .sk-tot`);
    if (!h.length) { t.innerHTML = ''; return; }
    const s = score(hidden ? h.slice(0, 1) : h);
    t.innerHTML = `<b>${s.t}</b>${s.soft ? '<small>(As = 11)</small>' : ''}${hidden ? '<small>+ ?</small>' : ''}`;
    t.classList.toggle('bust', s.t > 21);
  }
  function renderHands(r, hideHole) {
    PZ.innerHTML = r.p.map((c, i) => cardHTML(c, i)).join('');
    DZ.innerHTML = r.d.map((c, i) => cardHTML(c, i, hideHole && i === 1)).join('');
    showTot('p', r.p); showTot('d', r.d, hideHole);
  }
  function clearTable() {
    PZ.innerHTML = ''; DZ.innerHTML = '';
    room.querySelectorAll('.sk-tot').forEach((t) => { t.innerHTML = ''; t.className = 'sk-tot'; });
    room.querySelectorAll('.sk-hand').forEach((h) => h.classList.remove('win', 'lose'));
  }
  const addCard = (zone, c, i, hidden) => { zone.insertAdjacentHTML('beforeend', cardHTML(c, i, true)); const el = zone.lastElementChild; tone(700, 0.06, { type: 'triangle', vol: 0.06, slide: 0.6 }); if (!hidden) later(() => { el.classList.add('up'); tone(1300, 0.05, { vol: 0.06 }); }, 380); return el; };

  // ── Écran de mise ──
  function betScreen() {
    header();
    clearTable();
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    const last = [...d.rounds].reverse().find((r) => r.state === 'done' && !r.skipped);
    msg.innerHTML = last ? `Main précédente : ${last.outcome}` : 'Choisis ta mise, puis on distribue.';
    panel.innerHTML = `
      <div class="sk-bet">
        ${max < 1 ? `<p class="sk-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button>` : `
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="sk-note">Si tu gagnes : <b>${d.pick * 2} jetons</b> (ta mise comprise) · avec un Blackjack : <b>${Math.floor(d.pick * 2.5)}</b>.</p>
        <button class="lever go-deal">Distribuer</button>`}
      </div>`;
    panel.querySelectorAll('.chip-btn').forEach((b) => b.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +b.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); betScreen(); });
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betScreen(); });
    panel.querySelector('.stop')?.addEventListener('click', finishAll);
    panel.querySelector('.go-deal')?.addEventListener('click', () => { unlockAudio(); start(); });
  }

  function start() {
    if (busy) return;
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    if (max < 1) return betScreen();
    busy = true;
    const bet = Math.max(1, Math.min(max, d.pick));
    // Le paquet de la main est tiré maintenant et enregistré.
    const shoe = Array.from({ length: 14 }, () => ({ r: api.randInt(13) + 1, s: api.randInt(4) }));
    const r = { bet, shoe, idx: 0, p: [], d: [], state: 'player', ret: 0 };
    d.rounds.push(r);
    d.started = true;
    api.debit(bet, `Jour 6 : blackjack, main ${d.rounds.length} : mise de ${bet}`, api.n);
    api.save(); api.refresh();
    clearTable();
    panel.innerHTML = `<div class="sk-yourbet">Ta mise : <b>${bet}</b></div>`;
    msg.textContent = `${DEALER} distribue…`;
    r.p.push(next(r)); r.d.push(next(r)); r.p.push(next(r)); r.d.push(next(r));
    api.save();
    later(() => addCard(PZ, r.p[0], 0), 200);
    later(() => addCard(DZ, r.d[0], 0), 650);
    later(() => { addCard(PZ, r.p[1], 1); later(() => showTot('p', r.p), 420); }, 1100);
    later(() => { addCard(DZ, r.d[1], 1, true); showTot('d', r.d, true); }, 1550);
    later(() => { busy = false; afterDeal(r); }, 2300);
    later(() => whisper(['respire…', 'tu le sens ?', 'la croupière t\'observe…', 'pas trop vite…']), 2600);
  }

  function afterDeal(r) {
    if (isBJ(r.p) || isBJ(r.d)) return dealerTurn(r, true);
    playerTurn(r);
  }

  function playerTurn(r) {
    busy = false;
    const s = score(r.p);
    if (s.t > 21) return dealerTurn(r);
    if (s.t === 21) { msg.innerHTML = '<b>21 !</b> Tu restes automatiquement.'; return later(() => dealerTurn(r), 900); }
    const risk = bustChance(r.p);
    msg.innerHTML = `Tu as <b>${s.t}</b>. ${DEALER} montre <b>${score(r.d.slice(0, 1)).t}</b>. Tu tires ou tu restes ?`;
    panel.innerHTML = `
      <div class="sk-risk"><span>Si tu tires, risque de dépasser 21 :</span><b class="${risk >= 0.5 ? 'hi' : risk >= 0.3 ? 'mid' : 'lo'}">${pct(risk)}</b><i style="--w:${risk * 100}%"></i></div>
      <div class="call-row">
        <button class="lever hit">Tirer</button>
        <button class="lever stand">Rester</button>
      </div>`;
    panel.querySelector('.hit').onclick = () => {
      if (busy) return;
      busy = true;
      const c = next(r); r.p.push(c); api.save();
      addCard(PZ, c, r.p.length - 1);
      later(() => {
        showTot('p', r.p);
        const t = score(r.p).t;
        if (t > 21) { msg.innerHTML = `<b>${t}</b> : tu as dépassé 21…`; tone(110, 0.8, { type: 'sine', vol: 0.2 }); api.haptic(60); later(() => dealerTurn(r), 1100); }
        else playerTurn(r);
      }, 450);
    };
    panel.querySelector('.stand').onclick = () => { if (!busy) { busy = true; dealerTurn(r); } };
  }

  function dealerTurn(r, natural = false) {
    busy = true;
    r.state = 'dealer'; api.save();
    panel.innerHTML = '';
    const pt = score(r.p).t;
    msg.innerHTML = `${DEALER} retourne sa carte cachée…`;
    drumroll(1.1);
    const hole = DZ.children[1];
    later(() => { hole?.classList.add('up'); tone(1300, 0.06, { vol: 0.08 }); showTot('d', r.d); }, 1200);
    let t = 2100;
    const mustDraw = !natural && pt <= 21;
    const step = () => {
      if (mustDraw && score(r.d).t < 17) {
        const c = next(r); r.d.push(c); api.save();
        later(() => { msg.innerHTML = `${DEALER} a ${score(r.d.slice(0, -1)).t} : elle tire…`; addCard(DZ, c, r.d.length - 1); later(() => showTot('d', r.d), 430); }, t);
        t += 1300;
        step();
      }
    };
    step();
    later(() => settle(r), t + 300);
  }

  function settle(r) {
    const p = score(r.p).t, dd = score(r.d).t;
    const pBJ = isBJ(r.p), dBJ = isBJ(r.d);
    let ret = 0, outcome, win = false, push = false;
    if (p > 21) outcome = `tu as dépassé 21 (${p}).`;
    else if (pBJ && !dBJ) { ret = r.bet + Math.floor(r.bet * 1.5); win = true; outcome = 'Blackjack !'; }
    else if (dBJ && !pBJ) outcome = `${DEALER} a un Blackjack.`;
    else if (pBJ && dBJ) { ret = r.bet; push = true; outcome = 'deux Blackjacks : égalité.'; }
    else if (dd > 21) { ret = r.bet * 2; win = true; outcome = `${DEALER} dépasse 21 (${dd}).`; }
    else if (p > dd) { ret = r.bet * 2; win = true; outcome = `${p} contre ${dd} : tu gagnes.`; }
    else if (p < dd) outcome = `${p} contre ${dd} : ${DEALER} gagne.`;
    else { ret = r.bet; push = true; outcome = `${p} partout : égalité.`; }
    r.ret = ret; r.outcome = outcome; r.state = 'done';
    if (ret) api.credit(ret, `Jour 6 : blackjack, main ${d.rounds.length} : ${win ? (pBJ ? 'blackjack' : 'gagnée') : 'mise rendue'}`, api.n);
    recount(); api.save(); api.refresh();
    q('.sk-hand[data-h="p"]').classList.add(win ? 'win' : push ? 'push' : 'lose');
    q('.sk-hand[data-h="d"]').classList.add(win ? 'lose' : push ? 'push' : 'win');
    msg.innerHTML = `${outcome.charAt(0).toUpperCase() + outcome.slice(1)} ${win ? `Tu reçois <b>${ret} jetons</b>.` : push ? 'Ta mise t\'est rendue.' : 'Ta mise est perdue.'}`;
    if (win) { sfx.win(pBJ); api.haptic([25, 40, 25]); const rr = q('.sk-hand[data-h="p"]').getBoundingClientRect(); fx.emit(rr.left + rr.width / 2, rr.top + rr.height / 2, pBJ ? 140 : 70, { speed: 8 }); }
    else if (!push) { sfx.lose(); api.haptic([60, 40, 60]); }
    busy = false;
    const more = d.rounds.length < ROUNDS;
    panel.innerHTML = `<button class="lever ${more ? 'next' : 'end'}">${more ? `Main suivante (${d.rounds.length + 1} / ${ROUNDS})` : 'Voir le bilan'}</button>`;
    panel.querySelector('.next')?.addEventListener('click', betScreen);
    panel.querySelector('.end')?.addEventListener('click', showEnd);
  }

  function finishAll() { while (d.rounds.length < ROUNDS) d.rounds.push({ bet: 0, ret: 0, state: 'done', skipped: true, p: [], d: [] }); recount(); api.save(); showEnd(); }

  function showEnd() {
    if (closed || q('.room-end')) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan du Speakeasy</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 3 mains</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Main ${i + 1}</span><span>${r.skipped ? '—' : `${score(r.p).t} contre ${score(r.d).t}`}</span><b>${r.skipped ? '' : `${r.ret - r.bet >= 0 ? '+' : ''}${r.ret - r.bet}`}</b></li>`).join('')}</ul>
        <button class="lever end-btn">Sortir du Speakeasy</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(list) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.sk-table').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = list[Math.floor(Math.random() * list.length)];
    w.style.setProperty('--y', `${rr.top - 6}px`);
    room.append(w);
    setTimeout(() => w.classList.add('out'), 2000);
    setTimeout(() => w.remove(), 2500);
  }
  function drumroll(sec) {
    const n = Math.floor(sec * 22);
    for (let k = 0; k < n; k++) tone(95 + k * 0.6, 0.05, { type: 'triangle', vol: 0.05 + 0.18 * (k / n), delay: (k / n) ** 0.85 * sec });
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
    onClose?.(finished && d.rounds.length >= ROUNDS && d.rounds.every((r) => r.state === 'done'));
  }
  const onHash = () => close();
  addEventListener('hashchange', onHash);
  room.addEventListener('pointerdown', unlockAudio, true);
  q('.room-quit').onclick = () => close();
  q('.howto-btn').onclick = () => showHowTo(room, RULES);
  q('.room-sound').onclick = (e) => {
    setSound(!sound.on);
    e.target.textContent = sound.on ? '♪ on' : '♪ off';
    document.querySelector('#snd')?.classList.toggle('off', !sound.on);
  };

  // Reprise : une main en cours reprend exactement où elle en était.
  const r0 = cur();
  if (d.rounds.length >= ROUNDS && !r0) { header(); showEnd(); }
  else if (r0) {
    header();
    renderHands(r0, r0.state === 'player');
    if (r0.state === 'player') playerTurn(r0); else { renderHands(r0, false); dealerTurn(r0, isBJ(r0.p) || isBJ(r0.d)); }
  } else {
    betScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
