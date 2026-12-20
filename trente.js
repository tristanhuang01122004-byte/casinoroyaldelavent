// Jour 24, la table : « Monte-Carlo » — Trente et Quarante, 5 coups.
// Les deux rangées (Noir puis Rouge) sont tirées et enregistrées au moment du pari, puis distribuées carte par carte.
// Le gain est versé après la distribution (paid:false).
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const DEALER = 'Croupichaton';
const COUPS = 5;
const SUITS = ['♠', '♥', '♦', '♣'];
const RN = { 1: 'A', 11: 'V', 12: 'D', 13: 'R' };
const rank = (c) => (c % 13) + 1;
const val = (c) => Math.min(10, rank(c));
const SIDES = { noir: 'Noir', rouge: 'Rouge' };

// distribution du total final (31 à 40) à partir d'un total partiel (paquet supposé infini)
const memo = new Map();
function dist(s) {
  if (s >= 31) return { [s]: 1 };
  if (memo.has(s)) return memo.get(s);
  const out = {};
  for (let v = 1; v <= 10; v++) {
    const p = v === 10 ? 4 / 13 : 1 / 13;
    for (const [k, q] of Object.entries(dist(s + v))) out[k] = (out[k] || 0) + p * q;
  }
  memo.set(s, out);
  return out;
}
// chances (noir gagne, rouge gagne, égalité) selon l'état de la distribution
function odds(nSum, nDone, rSum) {
  const N = nDone ? { [nSum]: 1 } : dist(nSum), R = dist(rSum);
  let n = 0, r = 0, t = 0;
  for (const [a, pa] of Object.entries(N)) for (const [b, pb] of Object.entries(R)) {
    if (+a < +b) n += pa * pb; else if (+b < +a) r += pa * pb; else t += pa * pb;
  }
  return { noir: n, rouge: r, tie: t };
}

const RULES = {
  title: 'Le Trente et Quarante',
  steps: [
    'Tu paries sur une des deux rangées : <b>Noir</b> ou <b>Rouge</b>. (Ce sont juste leurs noms : la couleur des cartes ne compte pas.)',
    'Tu choisis ta mise.',
    `${DEALER} pose des cartes sur la rangée <b>Noir</b> et les additionne : l'As vaut 1, les figures 10, les autres leur chiffre. Elle s'arrête dès que le total <b>dépasse 30</b> (il finit donc entre 31 et 40).`,
    'Puis elle fait pareil pour la rangée <b>Rouge</b>.',
    'La rangée <b>la plus proche de 31</b> gagne. Si c\'est la tienne, ta mise est <b>doublée</b>.',
    'Égalité : ta mise t\'est rendue. Égalité à <b>31 tous les deux</b> : tu perds la moitié de ta mise.',
    `Tu as droit à <b>${COUPS} coups</b>.`,
  ],
  example: '<p>Tu mises <b>10</b> sur Rouge. Noir fait 36, Rouge fait 33 → Rouge est plus proche de 31 → tu reçois <b>20 jetons</b>.</p>',
  extra: '<p><b>Les chances</b>, sur 100 coups : ta rangée gagne environ <b>45 fois</b>, perd environ <b>45 fois</b>, et il y a égalité environ <b>11 fois</b> (dont 2 fois à 31). C\'est l\'un des jeux les plus équilibrés du casino. Pendant la distribution, les chances s\'affichent en direct.</p>',
};

export const d24 = {
  title: 'Le Trente et Quarante',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const draw = () => {
      const done = d.rounds.filter((r) => r.paid !== false).length;
      const over = done >= COUPS;
      el.innerHTML = `
        <div class="tq-teaser">
          <div class="pn-mini">♠️♥️</div>
          <p class="lead">${over ? `Bilan des 5 coups : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : d.rounds.length ? `Coup ${Math.min(done + 1, COUPS)} sur ${COUPS} : la table t'attend.`
            : 'Un salon doré de Monte-Carlo, un sapin qui brille, et une table de Trente et Quarante… <b>5 coups.</b>'}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.rounds.length ? 'Retourner à Monte-Carlo' : 'Entrer à Monte-Carlo'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openMC({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function openMC({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  d.whispers ||= [];
  const room = document.createElement('div');
  room.className = 'room montecarlo';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="tq-garland">${Array.from({ length: 16 }, (_, i) => `<i style="--c:${['#ffd65a', '#ff5a6a', '#7ad0ff', '#9aff9a'][i % 4]};--t:${(i % 4) * 0.4}s"></i>`).join('')}</div>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill tq-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="tq-title">Monte-Carlo<small>Trente et Quarante</small></div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="tq-table">
      <div class="tq-row" data-s="noir"><div class="tq-lab"><b>Noir</b><span class="tq-sum">–</span></div><div class="tq-cards"></div></div>
      <div class="tq-row" data-s="rouge"><div class="tq-lab"><b>Rouge</b><span class="tq-sum">–</span></div><div class="tq-cards"></div></div>
    </div>
    <div class="tq-live"></div>
    <div class="pn-msg tq-msg" aria-live="polite"></div>
    <div class="pn-panel tq-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.tq-panel'), msg = q('.tq-msg'), live = q('.tq-live');
  const rowEl = (s) => q(`.tq-row[data-s="${s}"]`);
  let closed = false, busy = false;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const finished = () => d.rounds.filter((r) => r.paid !== false).length;
  const recount = () => { d.net = d.rounds.reduce((a, r) => a + (r.ret || 0) - (r.bet || 0), 0); };
  const header = (n) => { q('.tq-round').innerHTML = `Coup <b>${Math.max(1, Math.min(n, COUPS))}</b> / ${COUPS}`; };
  const cardHTML = (c) => `<div class="tq-card ${[1, 2].includes(Math.floor(c / 13)) ? 'red' : ''}"><b>${RN[rank(c)] || rank(c)}</b><i>${SUITS[Math.floor(c / 13)]}</i></div>`;
  const clearRows = () => ['noir', 'rouge'].forEach((s) => { rowEl(s).querySelector('.tq-cards').innerHTML = ''; rowEl(s).querySelector('.tq-sum').textContent = '–'; rowEl(s).classList.remove('mine', 'win', 'lose'); });

  function showOdds(r, nSum, nDone, rSum) {
    const o = odds(nSum, nDone, rSum);
    const mine = o[r.side], other = o[r.side === 'noir' ? 'rouge' : 'noir'];
    live.innerHTML = `<span>${SIDES[r.side]} gagne <b>${Math.round(mine * 100)} %</b></span><span>${SIDES[r.side === 'noir' ? 'rouge' : 'noir']} gagne <b>${Math.round(other * 100)} %</b></span><span>Égalité <b>${Math.round(o.tie * 100)} %</b></span>`;
  }

  // ── La table des paris (écran à part) ──
  function betScreen() {
    room.classList.add('betting');
    header(finished() + 1);
    clearRows();
    live.innerHTML = '';
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    d.side ||= 'rouge';
    const last = [...d.rounds].reverse().find((r) => !r.skipped);
    msg.innerHTML = last ? `Coup précédent : Noir ${last.tn}, Rouge ${last.tr}. ${last.ret > last.bet ? `Gagné ! <b>+${last.ret - last.bet}</b>` : last.ret === last.bet ? 'Égalité, mise rendue.' : 'Perdu…'}` : 'Noir ou Rouge : la rangée la plus proche de 31 gagne.';
    panel.innerHTML = max < 1 ? `
      <div class="pn-bet tq-bet"><p class="pn-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button></div>` : `
      <div class="pn-bet tq-bet">
        <div class="pn-cap">La table des paris · coup ${finished() + 1} sur ${COUPS}</div>
        <div class="tq-sides">${Object.entries(SIDES).map(([k, n]) => `<button class="tq-side ${k} ${d.side === k ? 'on' : ''}" data-k="${k}"><b>${n}</b><small>×2 · 45 fois sur 100</small></button>`).join('')}</div>
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="pn-note">Si <b>${SIDES[d.side]}</b> gagne → tu reçois <b>${d.pick * 2} jetons</b>. Égalité → mise rendue (à 31 partout : la moitié).</p>
        <button class="lever go-start">Les jeux sont faits</button>
      </div>`;
    panel.querySelectorAll('.tq-side').forEach((b) => b.onclick = () => { d.side = b.dataset.k; tone(900, 0.04, { vol: 0.05 }); betScreen(); });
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
    const row = () => { const cs = []; let s = 0; while (s <= 30) { const c = api.randInt(52); cs.push(c); s += val(c); } return [cs, s]; };
    const [noir, tn] = row();
    const [rouge, tr] = row();
    const side = d.side;
    const mine = side === 'noir' ? tn : tr, other = side === 'noir' ? tr : tn;
    const res = mine < other ? 'win' : mine > other ? 'lose' : tn === 31 ? 'half' : 'push';
    const ret = res === 'win' ? bet * 2 : res === 'push' ? bet : res === 'half' ? Math.ceil(bet / 2) : 0;
    const r = { bet, side, noir, rouge, tn, tr, res, ret, paid: false };
    d.rounds.push(r);
    d.started = true;
    api.debit(bet, `Jour 24 : Monte-Carlo, coup ${d.rounds.length} : ${bet} sur ${SIDES[side]}`, api.n);
    recount(); api.save(); api.refresh();
    deal(r);
  }

  async function deal(r) {
    busy = true;
    room.classList.remove('betting');
    header(d.rounds.indexOf(r) + 1);
    panel.innerHTML = '';
    clearRows();
    rowEl(r.side).classList.add('mine');
    msg.innerHTML = `Ton pari : <b>${r.bet}</b> sur <b>${SIDES[r.side]}</b>.`;
    const idx = d.rounds.indexOf(r);
    if (!d.whispers.includes(idx)) {
      d.whispers.push(idx); api.save();
      later(() => whisper(['rouge ou noir, bébou ?', 'à Monte-Carlo, on mise avec classe', 'trente et un, ça porte malheur hein', 'je distribue doucement, promis', 'dernier coup avant Noël, mon chaton'][idx % 5]), 600);
    }
    showOdds(r, 0, false, 0);
    await wait(900);
    for (const s of ['noir', 'rouge']) {
      const cards = r[s];
      let sum = 0;
      msg.innerHTML = `La rangée <b>${SIDES[s]}</b>…`;
      for (const c of cards) {
        if (closed) return;
        const tense = sum >= 22;
        if (tense) for (let j = 0; j < 5; j++) tone(120 + j * 8, 0.05, { type: 'triangle', vol: 0.08, delay: j * 0.08 });
        await wait(tense ? 700 : 450);
        if (closed) return;
        rowEl(s).querySelector('.tq-cards').insertAdjacentHTML('beforeend', cardHTML(c));
        sum += val(c);
        rowEl(s).querySelector('.tq-sum').textContent = sum;
        tone(1100 + sum * 10, 0.05, { vol: 0.07 });
        api.haptic(8);
        if (s === 'noir') showOdds(r, sum, sum > 30, 0);
        else showOdds(r, r.tn, true, sum);
      }
      rowEl(s).querySelector('.tq-sum').classList.add('pop');
      later(() => rowEl(s)?.querySelector('.tq-sum')?.classList.remove('pop'), 600);
      msg.innerHTML = `${SIDES[s]} : <b>${sum}</b>${sum === 31 ? ' — trente et un !' : ''}`;
      tone(sum === 31 ? 1320 : 700, 0.2, { type: 'sine', vol: 0.14 });
      await wait(1000);
    }
    if (closed) return;
    result(r);
  }

  function pay(r) {
    if (r.paid !== false) return;
    r.paid = true;
    if (r.ret) api.credit(r.ret, `Jour 24 : Monte-Carlo, coup ${d.rounds.indexOf(r) + 1} (Noir ${r.tn}, Rouge ${r.tr})`, api.n);
    recount(); api.save();
  }

  async function result(r) {
    pay(r); api.refresh();
    ['noir', 'rouge'].forEach((s) => { rowEl(s).querySelector('.tq-cards').innerHTML = r[s].map(cardHTML).join(''); rowEl(s).querySelector('.tq-sum').textContent = s === 'noir' ? r.tn : r.tr; });
    const winner = r.tn < r.tr ? 'noir' : r.tr < r.tn ? 'rouge' : null;
    if (winner) { rowEl(winner).classList.add('win'); rowEl(winner === 'noir' ? 'rouge' : 'noir').classList.add('lose'); }
    live.innerHTML = '';
    if (r.res === 'win') {
      msg.innerHTML = `<b>${SIDES[r.side]} gagne !</b> ${r.tn} contre ${r.tr} : tu reçois <b>${r.ret} jetons</b> (+${r.ret - r.bet}).`;
      sfx.win(false);
      api.haptic([25, 40, 25]);
      const rr = rowEl(r.side).getBoundingClientRect();
      fx.emit(rr.left + rr.width / 2, rr.top + rr.height / 2, 90, { speed: 6 });
    } else if (r.res === 'push') {
      msg.innerHTML = `Égalité à <b>${r.tn}</b> : ta mise de ${r.bet} t'est rendue.`;
      tone(600, 0.2, { vol: 0.1 });
    } else if (r.res === 'half') {
      msg.innerHTML = `<b>Trente et un partout !</b> Tu récupères la moitié : ${r.ret} jetons.`;
      sfx.lose();
    } else {
      msg.innerHTML = `${SIDES[winner]} gagne, ${r.tn} contre ${r.tr}. Tu perds ta mise de ${r.bet}.`;
      sfx.lose();
      api.haptic([60, 40, 60]);
    }
    await wait(800);
    busy = false;
    next();
  }

  function next() {
    if (closed) return;
    const more = finished() < COUPS;
    panel.innerHTML = `<div class="pn-bet tq-bet"><button class="lever ${more ? 'nxt' : 'end'}">${more ? `Coup suivant (${finished() + 1} / ${COUPS})` : 'Voir le bilan'}</button></div>`;
    panel.querySelector('.nxt')?.addEventListener('click', betScreen);
    panel.querySelector('.end')?.addEventListener('click', showEnd);
  }

  function finishAll() {
    while (d.rounds.length < COUPS) d.rounds.push({ skipped: true, bet: 0, ret: 0 });
    recount(); api.save(); showEnd();
  }
  function showEnd() {
    if (closed || q('.room-end')) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan de Monte-Carlo</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 5 coups</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Coup ${i + 1}</span><span>${r.skipped ? '—' : `${SIDES[r.side]} · ${r.tn}/${r.tr}`}</span><b>${r.skipped ? '' : `${r.ret - r.bet >= 0 ? '+' : ''}${r.ret - r.bet}`}</b></li>`).join('')}</ul>
        <p>${d.net > 0 ? `${DEALER} : « Monte-Carlo est à tes pieds, mon chaton. Joyeux réveillon. »` : `${DEALER} : « Le casino gagne toujours, bébou… sauf demain, peut-être. »`}</p>
        <button class="lever end-btn">Quitter Monte-Carlo</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(text) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.tq-table').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = text;
    w.style.setProperty('--y', `${rr.bottom + 60}px`);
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
    onClose?.(fin && finished() >= COUPS);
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

  // Reprise : un coup tiré mais pas encore vu est redistribué (mêmes cartes)
  const unpaid = d.rounds.find((r) => r.paid === false);
  if (unpaid) deal(unpaid);
  else if (finished() >= COUPS) { header(COUPS); showEnd(); }
  else {
    betScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
