// Jour 11 : « Le Cercle » — Texas Hold'em en tête-à-tête contre Croupichaton.
// Il pose une cave, Croupichaton pose la même ; 5 mains ; il repart avec son tas.
// Chaque main : le paquet est mélangé et enregistré dès la donne ; chaque action est sauvegardée.
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const HANDS = 5;
const DEALER = 'Croupichaton';
const RN = { 11: 'V', 12: 'D', 13: 'R', 14: 'A' };
const rankTxt = (r) => RN[r] || String(r);
const SUITS = ['♠', '♥', '♦', '♣'];
const PLUR = { 14: 'As', 13: 'Rois', 12: 'Dames', 11: 'Valets' };
const plur = (r) => PLUR[r] || `${r}`;
const ONE = { 14: 'As', 13: 'Roi', 12: 'Dame', 11: 'Valet' };
const one = (r) => ONE[r] || `${r}`;

/* ───────────── Évaluation des mains (5 à 7 cartes) ───────────── */
export function evalHand(cards) {
  const desc = [...cards].sort((a, b) => b.r - a.r);
  const byR = new Map();
  desc.forEach((c) => { if (!byR.has(c.r)) byR.set(c.r, []); byR.get(c.r).push(c); });
  const bySuit = [[], [], [], []];
  desc.forEach((c) => bySuit[c.s].push(c));
  const straightIn = (cs) => {
    const m = new Map();
    cs.forEach((c) => { if (!m.has(c.r)) m.set(c.r, c); });
    if (m.has(14)) m.set(1, m.get(14));
    for (let hi = 14; hi >= 5; hi--) {
      const seq = [];
      for (let k = 0; k < 5 && m.has(hi - k); k++) seq.push(m.get(hi - k));
      if (seq.length === 5) return { hi, cards: seq };
    }
    return null;
  };
  const mk = (cat, tb, best, name) => {
    let score = cat;
    for (let i = 0; i < 5; i++) score = score * 15 + (tb[i] || 0);
    return { cat, score, best, name };
  };
  const others = (excl, n) => desc.filter((c) => !excl.includes(c)).slice(0, n);
  const fl = bySuit.find((a) => a.length >= 5);
  if (fl) {
    const sf = straightIn(fl);
    if (sf) return mk(8, [sf.hi], sf.cards, sf.hi === 14 ? 'Une quinte flush royale' : 'Une quinte flush');
  }
  const groups = [...byR.values()].sort((a, b) => b.length - a.length || b[0].r - a[0].r);
  const g0 = groups[0], g1 = groups[1];
  if (g0.length === 4) { const k = others(g0, 1); return mk(7, [g0[0].r, k[0]?.r], [...g0, ...k], `Un carré de ${plur(g0[0].r)}`); }
  if (g0.length === 3 && g1 && g1.length >= 2) return mk(6, [g0[0].r, g1[0].r], [...g0, ...g1.slice(0, 2)], `Un full (${plur(g0[0].r)} par ${plur(g1[0].r)})`);
  if (fl) { const f = fl.slice(0, 5); return mk(5, f.map((c) => c.r), f, 'Une couleur'); }
  const st = straightIn(desc);
  if (st) return mk(4, [st.hi], st.cards, 'Une quinte');
  if (g0.length === 3) { const k = others(g0, 2); return mk(3, [g0[0].r, ...k.map((c) => c.r)], [...g0, ...k], `Un brelan de ${plur(g0[0].r)}`); }
  if (g0.length === 2 && g1 && g1.length === 2) { const k = others([...g0, ...g1], 1); return mk(2, [g0[0].r, g1[0].r, k[0]?.r], [...g0, ...g1, ...k], `Deux paires (${plur(g0[0].r)} et ${plur(g1[0].r)})`); }
  if (g0.length === 2) { const k = others(g0, 3); return mk(1, [g0[0].r, ...k.map((c) => c.r)], [...g0, ...k], `Une paire de ${plur(g0[0].r)}`); }
  const top = desc.slice(0, 5);
  return mk(0, top.map((c) => c.r), top, `Une carte haute (${one(top[0].r)})`);
}

const key = (c) => c.r * 4 + c.s;
function fullDeck() { const out = []; for (let r = 2; r <= 14; r++) for (let s = 0; s < 4; s++) out.push({ r, s }); return out; }
// Chances de gagner (égalité = moitié) contre une main inconnue, ou contre une main connue.
function equity(hole, board, opp = null, iters = 500) {
  const used = new Set([...hole, ...board, ...(opp || [])].map(key));
  const rest = fullDeck().filter((c) => !used.has(key(c)));
  const need = 5 - board.length;
  let w = 0;
  for (let i = 0; i < iters; i++) {
    const take = need + (opp ? 0 : 2);
    for (let j = 0; j < take; j++) { const k = j + Math.floor(Math.random() * (rest.length - j)); [rest[j], rest[k]] = [rest[k], rest[j]]; }
    const o = opp || [rest[0], rest[1]];
    const b = [...board, ...rest.slice(opp ? 0 : 2, (opp ? 0 : 2) + need)];
    const a = evalHand([...hole, ...b]).score, z = evalHand([...o, ...b]).score;
    w += a > z ? 1 : a === z ? 0.5 : 0;
  }
  return w / iters;
}
const lc = (t) => t[0].toLowerCase() + t.slice(1);
const pct = (p) => `${Math.round(p * 100)} %`;

const RULES = {
  title: 'Le poker (Texas Hold\'em)',
  steps: [
    'C\'est <b>toi contre Croupichaton</b>, au Texas Hold\'em, le poker le plus joué au monde.',
    'Avant de t\'asseoir, tu choisis ta <b>cave</b> : les jetons que tu poses sur la table. Croupichaton pose la même somme en face.',
    'À chaque main, tu reçois <b>2 cartes rien qu\'à toi</b>. Elle aussi, mais tu ne vois pas les siennes.',
    'Au milieu, <b>5 cartes communes</b> se retournent en 3 temps : 3 cartes, puis 1, puis 1. Elles servent à vous deux.',
    'Ta main, ce sont <b>les 5 meilleures cartes</b> parmi tes 2 cartes et les 5 du milieu. L\'appli te dit toujours ce que tu as (bouton « Les mains » pour le classement).',
    'Avant chaque retournement, vous parlez chacun votre tour :<br>• <b>Parole</b> : tu ne mets rien de plus.<br>• <b>Miser / Relancer</b> : tu mets des jetons au pot ; l\'autre doit suivre ou abandonner.<br>• <b>Suivre</b> : tu mets autant que l\'autre.<br>• <b>Se coucher</b> : tu abandonnes la main (et ce que tu as déjà mis).<br>• <b>Tapis</b> : tu mets tout ton tas.',
    'Le <b>pot</b> va à la meilleure main à la fin… ou à celui qui reste si l\'autre se couche. On peut donc gagner avec une mauvaise main en <b>bluffant</b> !',
    'Pour qu\'il y ait toujours quelque chose à gagner, chacun met d\'office un petit peu au pot au début de la main : ce sont les <b>blindes</b>.',
    'Tu joues <b>5 mains</b>. Tu peux quitter la table entre deux mains. <b>Tu repars avec tous les jetons devant toi.</b>',
  ],
  example: '<p>Tu poses une cave de <b>20</b>. Tu gagnes un pot où Croupichaton avait mis 8 → tu as <b>28</b> devant toi. Si tu quittes la table avec 28, tu repars avec <b>28 jetons</b> : +8.</p><p>Le maximum : tu lui prends toute sa cave → tu repars avec <b>le double</b> (40). Le pire : tu perds toute ta cave.</p>',
  extra: '<p><b>Tes chances</b> : « 62 % » veut dire que si cette main allait jusqu\'au bout 100 fois contre des cartes au hasard, tu gagnerais environ 62 fois. Ça bouge à chaque carte retournée.</p><p>Le classement des mains est toujours sous le bouton <b>« Les mains »</b>.</p>',
};

const RANKING = [
  ['Quinte flush royale', '10 V D R A de la même couleur', [[10, 1], [11, 1], [12, 1], [13, 1], [14, 1]]],
  ['Quinte flush', '5 cartes qui se suivent, même couleur', [[5, 0], [6, 0], [7, 0], [8, 0], [9, 0]]],
  ['Carré', '4 cartes pareilles', [[9, 0], [9, 1], [9, 2], [9, 3], [4, 0]]],
  ['Full', 'un brelan + une paire', [[13, 0], [13, 1], [13, 2], [6, 2], [6, 3]]],
  ['Couleur', '5 cartes de la même couleur (♥ ♥ ♥ ♥ ♥)', [[2, 2], [7, 2], [9, 2], [11, 2], [14, 2]]],
  ['Quinte', '5 cartes qui se suivent', [[4, 0], [5, 2], [6, 1], [7, 3], [8, 0]]],
  ['Brelan', '3 cartes pareilles', [[12, 0], [12, 1], [12, 3], [3, 2], [8, 0]]],
  ['Deux paires', '2 + 2 cartes pareilles', [[11, 0], [11, 2], [4, 1], [4, 3], [13, 0]]],
  ['Une paire', '2 cartes pareilles', [[10, 1], [10, 3], [2, 0], [6, 2], [14, 0]]],
  ['Carte haute', 'rien de tout ça : la plus haute carte compte', [[14, 3], [11, 1], [8, 0], [5, 2], [3, 0]]],
];

export const d11 = {
  title: 'Le poker',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    const draw = () => {
      const over = !!d.cashed;
      el.innerHTML = `
        <div class="po-teaser">
          <div class="po-mini"><span>A<i>♠</i></span><span class="red">A<i>♥</i></span></div>
          <p class="lead">${over ? `Tu as quitté la table : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : d.cave ? `Ta place t'attend : main ${Math.min((d.hands?.length || 0) + 1, HANDS)} sur ${HANDS}.`
            : `Un club très privé t'ouvre ses portes. Ce soir, c'est toi contre ${DEALER}. <b>5 mains.</b>`}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.cave ? 'Retourner à la table' : 'Entrer au Cercle'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (d.cashed) return api.complete();
        unlockAudio();
        openCercle({ api, onClose: (done) => (done ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function cardHTML(c, cls = '') {
  if (!c) return `<div class="bcard po-slot ${cls}"></div>`;
  const red = c.s === 1 || c.s === 2;
  return `<div class="bcard ${cls}" data-k="${key(c)}"><div class="bc-in">
    <div class="bc-back"></div>
    <div class="bc-front ${red ? 'red' : ''}"><span class="bc-r">${rankTxt(c.r)}</span><span class="bc-s">${SUITS[c.s]}</span></div>
  </div></div>`;
}
const miniCard = ([r, s]) => `<span class="po-mc ${s === 1 || s === 2 ? 'red' : ''}">${rankTxt(r)}${SUITS[s]}</span>`;

/* ───────────── La salle ───────────── */
function openCercle({ api, onClose }) {
  const d = api.data;
  d.hands ||= [];
  const room = document.createElement('div');
  room.className = 'room cercle';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill po-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="po-title"><span>♠</span> Le Cercle <span>♥</span></div>
    <div class="po-help"><button class="howto-btn">Règles du jeu</button><button class="howto-btn po-rank-btn">Les mains</button></div>
    <div class="po-stage"></div>
    <div class="po-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.25);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const stage = q('.po-stage'), panel = q('.po-panel');
  let closed = false, busy = false, whispered = -1;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const header = () => { q('.po-round').innerHTML = d.cashed ? `${d.hands.length} main${d.hands.length > 1 ? 's' : ''} jouée${d.hands.length > 1 ? 's' : ''}` : d.cave ? `Main <b>${Math.min(d.hands.length + (d.h && d.h.over ? 0 : 1), HANDS)}</b> / ${HANDS}` : 'L\'entrée'; };
  const recount = () => { d.net = d.cave ? (d.stacks?.[0] ?? 0) - d.cave : 0; };

  /* ── 1. La cave (écran de mise à part) ── */
  function caveScreen() {
    header();
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    const opts = [10, 20, 30, 40, 50].filter((v) => v <= max);
    if (max >= 4 && !opts.length) opts.push(max);
    d.pick = opts.includes(d.pick) ? d.pick : opts[Math.min(1, opts.length - 1)];
    stage.innerHTML = `
      <div class="po-door">
        <div class="po-door-cap">La table des paris</div>
        <p>Choisis ta <b>cave</b> : les jetons que tu poses sur la table. ${DEALER} pose la même somme en face. Tu repars avec ce qu'il y a devant toi à la fin.</p>
      </div>`;
    panel.innerHTML = !opts.length ? `
      <div class="po-box"><p class="po-note">Il faut au moins 8 jetons pour s'asseoir à cette table.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Passer</button></div>` : `
      <div class="po-box">
        <div class="po-caves">${opts.map((v) => `<button class="po-cave ${v === d.pick ? 'on' : ''}" data-v="${v}"><b>${v}</b><small>jetons</small></button>`).join('')}</div>
        <p class="po-note">Cave de <b>${d.pick}</b> : au pire tu perds ${d.pick}, au mieux tu repars avec <b>${d.pick * 2}</b>. Blindes (mise obligatoire à chaque main) : ${blinds(d.pick).join(' et ')}.</p>
        <button class="lever sit">M'asseoir à la table</button>
      </div>`;
    panel.querySelectorAll('.po-cave').forEach((b) => b.onclick = () => { d.pick = +b.dataset.v; tone(1200, 0.04, { vol: 0.05 }); caveScreen(); });
    panel.querySelector('.sit')?.addEventListener('click', sit);
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); caveScreen(); });
    panel.querySelector('.stop')?.addEventListener('click', () => { d.skipped = true; d.cashed = true; d.net = 0; api.save(); close(true); });
  }
  const blinds = (cave) => { const sb = Math.max(1, Math.round(cave / 20)); return [sb, sb * 2]; };
  function sit() {
    if (d.cave) return;
    d.cave = d.pick;
    d.blinds = blinds(d.cave);
    d.stacks = [d.cave, d.cave];
    d.started = true;
    api.debit(d.cave, `Jour 11 : poker, cave de ${d.cave} posée sur la table`, api.n);
    recount(); api.save(); api.refresh();
    sfx.chips?.();
    tone(300, 0.15, { type: 'triangle', vol: 0.12 });
    newHand();
  }

  /* ── 2. Une main ── */
  function newHand() {
    const deck = fullDeck();
    for (let i = deck.length - 1; i > 0; i--) { const j = api.randInt(i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const n = d.hands.length;
    const btn = n % 2 === 0 ? 1 : 0; // le donneur (petite blinde) alterne ; Croupichaton commence
    const h = { n, deck: deck.slice(0, 9), btn, street: 0, pot: 0, c: [0, 0], acted: [false, false], toAct: btn, over: false, last: ['', ''] };
    h.p = [h.deck[0], h.deck[2]]; h.o = [h.deck[1], h.deck[3]]; h.board = h.deck.slice(4, 9);
    const [sb, bb] = d.blinds;
    post(h, btn, Math.min(sb, d.stacks[btn]));
    post(h, 1 - btn, Math.min(bb, d.stacks[1 - btn]));
    h.last[btn] = `Petite blinde ${h.c[btn]}`; h.last[1 - btn] = `Grosse blinde ${h.c[1 - btn]}`;
    d.h = h;
    api.save();
    drawTable(true);
    dealAnim().then(() => flow());
  }
  function post(h, p, amt) { d.stacks[p] -= amt; h.c[p] += amt; }
  const potTotal = (h) => h.pot + h.c[0] + h.c[1];
  const shown = (h) => [0, 3, 4, 5, 5][h.street];

  function apply(h, p, type, total = 0) {
    const toCall = h.c[1 - p] - h.c[p];
    if (type === 'fold') { h.last[p] = 'Se couche'; return endHand(h, 1 - p, 'fold'); }
    if (type === 'check') { h.acted[p] = true; h.last[p] = 'Parole'; }
    if (type === 'call') { const a = Math.min(toCall, d.stacks[p]); post(h, p, a); h.acted[p] = true; h.last[p] = d.stacks[p] === 0 ? `Tapis (${h.c[p]})` : `Suit ${a}`; }
    if (type === 'raise') {
      const cap = h.c[1 - p] + d.stacks[1 - p]; // on ne mise pas plus que ce que l'autre peut suivre
      const tgt = Math.min(total, h.c[p] + d.stacks[p], Math.max(cap, h.c[1 - p]));
      const wasBet = h.c[1 - p] === 0 && h.street > 0;
      post(h, p, tgt - h.c[p]);
      h.acted = [false, false]; h.acted[p] = true;
      h.last[p] = d.stacks[p] === 0 ? `Tapis (${h.c[p]})` : wasBet ? `Mise ${h.c[p]}` : `Relance à ${h.c[p]}`;
    }
    api.save();
    return advance(h, p);
  }
  function roundDone(h) {
    const ok = (p) => h.acted[p] || d.stacks[p] === 0;
    if (!ok(0) || !ok(1)) return false;
    return h.c[0] === h.c[1] || (h.c[0] < h.c[1] && d.stacks[0] === 0) || (h.c[1] < h.c[0] && d.stacks[1] === 0);
  }
  function advance(h, p) {
    if (!roundDone(h)) {
      h.toAct = 1 - p;
      if (d.stacks[h.toAct] === 0 && h.c[h.toAct] >= h.c[p]) { h.acted[h.toAct] = true; return advance(h, h.toAct); }
      api.save();
      return 'continue';
    }
    // fin du tour d'enchères : on rend l'excédent non suivi
    const hi = h.c[0] > h.c[1] ? 0 : 1, diff = Math.abs(h.c[0] - h.c[1]);
    if (diff) { d.stacks[hi] += diff; h.c[hi] -= diff; }
    h.pot += h.c[0] + h.c[1]; h.c = [0, 0];
    h.acted = [false, false];
    h.street++;
    h.toAct = 1 - h.btn;
    if (h.street >= 4) return showdown(h);
    if (d.stacks[0] === 0 || d.stacks[1] === 0) { h.allin = true; }
    api.save();
    return 'street';
  }
  function showdown(h) {
    const a = evalHand([...h.p, ...h.board]), b = evalHand([...h.o, ...h.board]);
    return endHand(h, a.score > b.score ? 0 : a.score < b.score ? 1 : -1, 'show');
  }
  function endHand(h, winner, how) {
    const pot = potTotal(h);
    h.pot = pot; h.c = [0, 0];
    if (winner === -1) { const half = Math.floor(pot / 2); d.stacks[0] += half; d.stacks[1] += pot - half; }
    else d.stacks[winner] += pot;
    h.over = true; h.winner = winner; h.how = how;
    if (how === 'show') { h.street = 4; h.na = evalHand([...h.p, ...h.board]); h.nb = evalHand([...h.o, ...h.board]); }
    d.hands.push({ n: h.n, winner, how, pot, stack: d.stacks[0], name: h.na?.name || '' });
    recount(); api.save();
    return 'end';
  }

  /* ── Affichage de la table ── */
  function drawTable(fresh = false) {
    const h = d.h;
    header();
    const sh = shown(h);
    const showO = h.over && h.how === 'show';
    stage.innerHTML = `
      <div class="po-table">
        <div class="po-seat opp ${h.over ? (h.winner === 1 ? 'win' : h.winner === 0 ? 'lose' : '') : ''}">
          <div class="po-who"><b>${DEALER}</b>${h.btn === 1 ? '<i class="po-btn">D</i>' : ''}<span class="po-stack">${d.stacks[1]}</span></div>
          <div class="po-cards">${h.o.map((c) => cardHTML(c, showO ? 'up' : '')).join('')}</div>
          <div class="po-bub">${h.last[1]}</div>
          ${showO ? `<div class="po-hname">${h.nb.name}</div>` : ''}
        </div>
        <div class="po-mid">
          <div class="po-board">${h.board.map((c, i) => (i < sh ? cardHTML(c, fresh ? '' : 'up') : cardHTML(null))).join('')}</div>
          <div class="po-pot">Pot : <b>${potTotal(h)}</b>${h.c[0] || h.c[1] ? `<small>(toi ${h.c[0]} · elle ${h.c[1]} ce tour-ci)</small>` : ''}</div>
        </div>
        <div class="po-seat me ${h.over ? (h.winner === 0 ? 'win' : h.winner === 1 ? 'lose' : '') : ''}">
          <div class="po-bub">${h.last[0]}</div>
          <div class="po-cards">${h.p.map((c) => cardHTML(c, fresh ? '' : 'up')).join('')}</div>
          <div class="po-who"><b>Toi</b>${h.btn === 0 ? '<i class="po-btn">D</i>' : ''}<span class="po-stack">${d.stacks[0]}</span></div>
        </div>
      </div>
      <div class="po-info">
        <div class="po-hand">Tu as : <b class="po-myname">${evalHand([...h.p, ...h.board.slice(0, sh)]).name}</b></div>
        <div class="po-odds"><span>Tes chances de gagner la main</span><b class="po-eq">…</b><i></i></div>
      </div>`;
    if (!fresh) odds();
    if (h.over && h.how === 'show') highlight(h);
  }
  function odds(final) {
    const h = d.h, el = q('.po-eq');
    if (!el) return;
    let e;
    if (h.over) e = h.winner === 0 ? 1 : h.winner === 1 ? 0 : 0.5;
    else if (h.allin || final) e = equity(h.p, h.board.slice(0, shown(h)), h.o, 1500);
    else e = equity(h.p, h.board.slice(0, shown(h)), null, 600);
    el.textContent = pct(e);
    el.className = `po-eq ${e >= 0.6 ? 'hi' : e >= 0.4 ? 'mid' : 'lo'}`;
    q('.po-odds i').style.width = `${Math.round(e * 100)}%`;
    q('.po-odds span').textContent = h.allin && !h.over ? 'Tes chances (cartes de Chaton dévoilées)' : 'Tes chances de gagner la main';
    q('.po-odds').classList.remove('bump'); void q('.po-odds').offsetWidth; q('.po-odds').classList.add('bump');
  }
  function highlight(h) {
    const w = h.winner === 1 ? h.nb : h.na;
    const keys = new Set(w.best.map(key));
    stage.querySelectorAll('.po-board .bcard, .po-seat' + (h.winner === 1 ? '.opp' : '.me') + ' .bcard').forEach((el) => {
      if (keys.has(+el.dataset.k)) el.classList.add('best');
    });
  }
  const flip = (el) => { el.classList.add('up'); tone(1300, 0.05, { vol: 0.06 }); };
  async function dealAnim() {
    busy = true;
    const mine = stage.querySelectorAll('.po-seat.me .bcard');
    for (const el of stage.querySelectorAll('.po-seat .bcard')) { el.style.visibility = 'hidden'; }
    const order = [stage.querySelectorAll('.po-seat.opp .bcard')[0], mine[0], stage.querySelectorAll('.po-seat.opp .bcard')[1], mine[1]];
    for (const el of order) { await wait(260); el.style.visibility = ''; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; tone(700, 0.06, { type: 'triangle', vol: 0.06, slide: 0.6 }); }
    await wait(450);
    mine.forEach(flip);
    await wait(500);
    odds();
    busy = false;
  }
  async function streetAnim(slow) {
    busy = true;
    const h = d.h, sh = shown(h);
    const slots = stage.querySelectorAll('.po-board > div');
    const label = ['', 'Le flop', 'Le tournant', 'La rivière'][h.street] || '';
    say(label, true);
    for (let i = 0; i < sh; i++) {
      if (!slots[i].classList.contains('po-slot')) continue;
      await wait(slow ? 1400 : 420);
      if (slow && i === sh - 1 && sh >= 4) { drum(); await wait(900); }
      slots[i].outerHTML = cardHTML(h.board[i]);
      const el = stage.querySelectorAll('.po-board > div')[i];
      tone(700, 0.06, { type: 'triangle', vol: 0.06, slide: 0.6 });
      await wait(380);
      flip(el);
    }
    await wait(450);
    stage.querySelectorAll('.po-bub').forEach((b) => (b.textContent = ''));
    h.last = ['', ''];
    q('.po-myname').textContent = evalHand([...h.p, ...h.board.slice(0, sh)]).name;
    q('.po-pot b').textContent = potTotal(h);
    odds();
    if (whispered !== h.n && h.street === 1 && Math.random() < 0.7) { whispered = h.n; later(() => whisper(['poker face, bébé…', 'je bluffe peut-être… ou pas', 't\'as une bonne main, bébou ?', 'regarde-moi dans les yeux, mon chaton', 'respire, bébé…', 'devine ce que je cache…']), 600); }
    busy = false;
  }
  function drum() { for (let i = 0; i < 10; i++) tone(90 + Math.random() * 30, 0.06, { type: 'triangle', vol: 0.12, delay: i * 0.08 }); }
  function say(t, big = false) {
    const m = q('.po-say');
    if (m) m.remove();
    if (!t) return;
    const el = document.createElement('div');
    el.className = `po-say ${big ? 'big' : ''}`;
    el.textContent = t;
    stage.querySelector('.po-mid')?.append(el);
    later(() => el.remove(), 1500);
  }

  /* ── Le déroulé : à qui de parler ── */
  async function flow() {
    if (closed) return;
    const h = d.h;
    if (h.over) return handEnd();
    if (h.allin) return runout();
    if (d.stacks[h.toAct] === 0) { h.acted[h.toAct] = true; return after(advance(h, h.toAct)); }
    if (h.toAct === 1) {
      panel.innerHTML = `<div class="po-box po-wait">${DEALER} réfléchit<span class="po-dots"><i></i><i></i><i></i></span></div>`;
      busy = true;
      await wait(1100 + Math.random() * 900);
      if (closed) return;
      const [type, total] = chatonDecides(h);
      const res = apply(h, 1, type, total);
      bubble(1, h.last[1], type);
      return after(res);
    }
    playerPanel();
  }
  async function after(res) {
    const h = d.h;
    q('.po-pot b').textContent = potTotal(h);
    q('.po-seat.me .po-stack').textContent = d.stacks[0];
    q('.po-seat.opp .po-stack').textContent = d.stacks[1];
    const sm = q('.po-pot small');
    if (sm) sm.remove();
    if (h.c[0] || h.c[1]) q('.po-pot').insertAdjacentHTML('beforeend', `<small>(toi ${h.c[0]} · elle ${h.c[1]} ce tour-ci)</small>`);
    if (res === 'end') { await wait(700); return handEnd(); }
    if (res === 'street') {
      await wait(800);
      if (h.allin) return runout();
      await streetAnim(false);
    }
    flow();
  }
  function bubble(p, t, type) {
    const b = q(`.po-seat.${p ? 'opp' : 'me'} .po-bub`);
    if (b) { b.textContent = t; b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop'); }
    if (type === 'raise') { tone(250, 0.12, { type: 'triangle', vol: 0.12 }); tone(900, 0.05, { vol: 0.06, delay: 0.08 }); api.haptic(15); }
    else if (type === 'fold') tone(300, 0.25, { type: 'sine', vol: 0.08, slide: 0.5 });
    else tone(700, 0.05, { vol: 0.05 });
  }

  function playerPanel() {
    const h = d.h;
    busy = false;
    const toCall = h.c[1] - h.c[0];
    const pot = potTotal(h);
    const myMax = h.c[0] + d.stacks[0];
    const cap = Math.min(myMax, h.c[1] + d.stacks[1]);
    const minR = Math.min(cap, h.c[1] + Math.max(d.blinds[1], toCall));
    const opts = [];
    const add = (lbl, tgt) => { tgt = Math.round(tgt); if (tgt >= minR && tgt <= cap && tgt > h.c[1] && !opts.some((o) => o[1] === tgt)) opts.push([lbl, tgt]); };
    if (toCall === 0) { add('½ pot', h.c[1] + Math.max(d.blinds[1], pot / 2)); add('Pot', h.c[1] + Math.max(d.blinds[1], pot)); }
    else { add('Petite', minR); add('Pot', h.c[1] + toCall + pot); }
    if (cap > h.c[1]) add('Tapis', cap);
    const canRaise = d.stacks[0] > toCall && opts.length && d.stacks[1] > 0;
    const verb = toCall === 0 && h.street > 0 ? 'Miser' : 'Relancer';
    panel.innerHTML = `
      <div class="po-box">
        <p class="po-note">${toCall > 0 ? `${DEALER} a mis <b>${toCall}</b> de plus que toi. À toi de parler.` : 'À toi de parler.'}</p>
        <div class="row-btns">
          ${toCall > 0 ? '<button class="lever ghost po-a" data-t="fold">Se coucher<small>j\'abandonne</small></button>' : ''}
          ${toCall > 0 ? `<button class="lever po-a" data-t="call">Suivre ${Math.min(toCall, d.stacks[0])}<small>${toCall >= d.stacks[0] ? 'c\'est ton tapis' : 'j\'égalise'}</small></button>` : '<button class="lever po-a" data-t="check">Parole<small>je ne mise rien</small></button>'}
        </div>
        ${canRaise ? `<div class="po-raise"><span>${verb} :</span>${opts.map(([l, t]) => `<button class="po-r ${l === 'Tapis' ? 'allin' : ''}" data-v="${t}"><b>${l === 'Tapis' ? 'Tapis' : t - h.c[0]}</b><small>${l === 'Tapis' ? `${t - h.c[0]} jetons` : l}</small></button>`).join('')}</div>` : ''}
      </div>`;
    panel.querySelectorAll('.po-a').forEach((b) => b.onclick = () => act(b.dataset.t));
    panel.querySelectorAll('.po-r').forEach((b) => b.onclick = () => act('raise', +b.dataset.v));
  }
  function act(type, total) {
    if (busy) return;
    busy = true;
    unlockAudio();
    const h = d.h;
    const res = apply(h, 0, type, total);
    bubble(0, h.last[0], type);
    panel.innerHTML = '';
    after(res);
  }

  // Croupichaton : elle joue selon ses chances, avec un peu de bluff.
  function chatonDecides(h) {
    const toCall = h.c[0] - h.c[1];
    const pot = potTotal(h);
    const board = h.board.slice(0, shown(h));
    let e = equity(h.o, board, null, 400);
    if (h.street === 0) e = e * 0.9 + 0.05;
    const r = Math.random();
    const cap = Math.min(h.c[1] + d.stacks[1], h.c[0] + d.stacks[0]);
    const canRaise = d.stacks[1] > toCall && d.stacks[0] > 0 && cap > h.c[0];
    const raiseTo = (f) => Math.min(cap, Math.max(h.c[0] + d.blinds[1], Math.round(h.c[0] + toCall + pot * f)));
    if (toCall === 0) {
      if (canRaise && e > 0.78) return ['raise', r < 0.08 ? cap : raiseTo(r < 0.6 ? 0.6 : 0.9)];
      if (canRaise && e > 0.6 && r < 0.65) return ['raise', raiseTo(0.5)];
      if (canRaise && e < 0.42 && r < 0.14) return ['raise', raiseTo(0.6)]; // bluff
      return ['check'];
    }
    const adj = e - 0.06 * Math.min(2, toCall / Math.max(1, pot - toCall));
    const need = toCall / (pot + toCall);
    if (canRaise && adj > 0.8 && r < 0.6) return ['raise', r < 0.1 ? cap : raiseTo(0.9)];
    if (canRaise && adj > 0.66 && r < 0.22) return ['raise', raiseTo(0.8)];
    if (adj >= need - 0.03 || r < 0.08) return ['call'];
    return ['fold'];
  }

  async function runout() {
    busy = true;
    const h = d.h;
    panel.innerHTML = `<div class="po-box po-wait">Tapis ! On retourne toutes les cartes…</div>`;
    // on dévoile les cartes de Croupichaton
    const oc = stage.querySelectorAll('.po-seat.opp .bcard');
    await wait(700); drum(); await wait(900);
    oc.forEach(flip);
    api.haptic([20, 30, 20]);
    await wait(600);
    odds(true);
    for (;;) {
      await streetAnim(true);
      if (closed) return;
      await wait(500);
      if (h.street >= 3) break;
      h.street++;
      api.save();
    }
    const res = showdown(h);
    after(res);
  }

  async function handEnd() {
    const h = d.h;
    busy = true;
    if (h.how === 'show') {
      const oc = stage.querySelectorAll('.po-seat.opp .bcard');
      if (oc[0] && !oc[0].classList.contains('up')) { drum(); await wait(1000); oc.forEach(flip); await wait(600); }
      drawTable(false);
      stage.querySelectorAll('.po-board .bcard, .po-seat .bcard').forEach((el) => el.classList.add('up'));
    } else {
      drawTable(false);
    }
    const won = h.winner === 0, split = h.winner === -1;
    const txt = h.how === 'fold'
      ? (won ? `${DEALER} se couche : tu ramasses le pot de <b>${h.pot}</b> !` : `Tu te couches : ${DEALER} ramasse le pot.`)
      : split ? `Égalité : vous partagez le pot de <b>${h.pot}</b>.`
      : won ? `Tu as <b>${lc(h.na.name)}</b>, ${DEALER} a ${lc(h.nb.name)} : tu gagnes le pot de <b>${h.pot}</b> !` : `${DEALER} a <b>${lc(h.nb.name)}</b>, toi ${lc(h.na.name)} : elle gagne le pot de ${h.pot}.`;
    if (won) {
      sfx.win(h.pot >= d.cave);
      api.haptic([25, 40, 25]);
      const rr = q('.po-seat.me').getBoundingClientRect();
      fx.emit(rr.left + rr.width / 2, rr.top + rr.height / 2, h.pot >= d.cave ? 140 : 60, { speed: 7 });
    } else if (!split) { if (h.how === 'show') sfx.lose(); api.haptic([60, 40, 60]); }
    const last = d.hands.length >= HANDS || d.stacks[0] === 0 || d.stacks[1] === 0;
    const reason = d.stacks[0] === 0 ? 'Tu n\'as plus de jetons devant toi.' : d.stacks[1] === 0 ? `${DEALER} n'a plus rien : tu l'as ruinée !` : '';
    panel.innerHTML = `
      <div class="po-box">
        <p class="po-res">${txt}</p>
        ${reason ? `<p class="po-note">${reason}</p>` : ''}
        ${last ? '<button class="lever po-end">Voir le bilan</button>' : `
        <div class="row-btns"><button class="lever ghost po-leave">Quitter la table<small>avec ${d.stacks[0]} jetons</small></button><button class="lever po-next">Main suivante<small>${d.hands.length + 1} / ${HANDS}</small></button></div>`}
      </div>`;
    panel.querySelector('.po-next')?.addEventListener('click', () => { if (!busy) newHand(); });
    panel.querySelector('.po-leave')?.addEventListener('click', () => cashOut());
    panel.querySelector('.po-end')?.addEventListener('click', () => cashOut());
    later(() => { busy = false; }, 400);
  }

  /* ── 3. On quitte la table : il repart avec son tas ── */
  function cashOut() {
    if (!d.cashed) {
      d.cashed = true;
      d.h = null;
      recount();
      if (d.stacks[0] > 0) api.credit(d.stacks[0], `Jour 11 : poker, tu quittes la table avec ${d.stacks[0]} jetons`, api.n);
      api.save(); api.refresh();
    }
    showEnd();
  }
  function showEnd() {
    if (closed || q('.room-end')) return;
    header();
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan du Cercle</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons (cave de ${d.cave}, tu repars avec ${d.stacks[0]})</div>
        <ul>${d.hands.map((x, i) => { const v = x.stack - (i ? d.hands[i - 1].stack : d.cave); return `<li><span>Main ${x.n + 1}</span><span>${x.how === 'fold' ? (x.winner === 0 ? 'elle se couche' : 'tu te couches') : x.winner === -1 ? 'égalité' : x.winner === 0 ? 'gagnée' : 'perdue'}</span><b>${v > 0 ? '+' : ''}${v}</b></li>`; }).join('')}</ul>
        <p>${d.net > 0 ? `${DEALER} range ses cartes : « Bien joué bébé… mais je veux ma revanche. »` : d.net < 0 ? `${DEALER} empile ses jetons : « Viens dans mes bras bébé, c'est que du poker. »` : `${DEALER} : « Égalité… on est faits pour s'entendre, mon chaton. »`}</p>
        <button class="lever end-btn">Quitter le Cercle</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  function rankingSheet() {
    const ov = document.createElement('div');
    ov.className = 'howto-ov';
    ov.innerHTML = `
      <div class="howto-card po-ranks">
        <div class="howto-cap">Du plus fort au plus faible</div>
        <h3>Les mains du poker</h3>
        <ol>${RANKING.map(([t, s, cs]) => `<li><div><b>${t}</b><small>${s}</small></div><div class="po-mcs">${cs.map(miniCard).join('')}</div></li>`).join('')}</ol>
        <p class="po-note">Si vous avez la même chose, c'est la carte la plus haute qui gagne. L'As est la plus forte.</p>
        <button class="lever howto-ok">Compris</button>
      </div>`;
    room.append(ov);
    ov.querySelector('.howto-ok').onclick = () => ov.remove();
  }

  let side = 0;
  function whisper(list) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.po-mid')?.getBoundingClientRect();
    if (!rr) return;
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = list[Math.floor(Math.random() * list.length)];
    w.style.setProperty('--y', `${rr.top - 4}px`);
    room.append(w);
    setTimeout(() => w.classList.add('out'), 2200);
    setTimeout(() => w.remove(), 2700);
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
    onClose?.(finished && !!d.cashed);
  }
  const onHash = () => close();
  addEventListener('hashchange', onHash);
  room.addEventListener('pointerdown', unlockAudio, true);
  q('.room-quit').onclick = () => close();
  q('.howto-btn').onclick = () => showHowTo(room, RULES);
  q('.po-rank-btn').onclick = rankingSheet;
  q('.room-sound').onclick = (e) => {
    setSound(!sound.on);
    e.target.textContent = sound.on ? '♪ on' : '♪ off';
    document.querySelector('#snd')?.classList.toggle('off', !sound.on);
  };

  // Reprise : là où il s'était arrêté.
  if (d.cashed) showEnd();
  else if (!d.cave) {
    caveScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je m\'assois' }, () => { d.rulesSeen = true; api.save(); });
  } else if (!d.h) newHand();
  else {
    drawTable(false);
    const h = d.h;
    if (h.over) handEnd();
    else if (h.allin) { const res = showdown(h); after(res); }
    else flow();
  }
}
