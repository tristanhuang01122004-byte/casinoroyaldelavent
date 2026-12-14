// Jour 14 (jour jackpot) : « L'Arène » — course de champions (3 courses), puis le grand coffre
// (code 1901, indice après 5 essais ratés), puis la grande scène jackpot « Double Seven » (+50).
// Le vainqueur de chaque course est tiré et enregistré AVANT l'animation ; payé à l'arrivée.
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';
import { rain } from './app.js';

const DEALER = 'Croupichaton';
const RACES = 3;
const DUR = 9000;
const CODE = '1901';
const JACKPOT = CONFIG.jackpotBonus;
const CHAMPS = [
  { name: 'Le Chevalier', icon: '⚔️', p: 0.28, mult: 3.3 },
  { name: 'La Mage', icon: '🔮', p: 0.22, mult: 4.2 },
  { name: 'L\'Assassin', icon: '🗡️', p: 0.17, mult: 5.5 },
  { name: 'Le Colosse', icon: '🛡️', p: 0.14, mult: 6.6 },
  { name: 'La Tireuse', icon: '🏹', p: 0.11, mult: 8.5 },
  { name: 'Le Barde', icon: '🎻', p: 0.08, mult: 11.5 },
];
// Le quiz du salaire (réponses encodées : le code est public).
const QDATA = 'W3sicSI6ICJRdWVsIGVzdCBsZSBwcml4IGRlIGxhIFJhYmFkb24gPyIsICJyaWdodCI6ICIzIDUwMCBwacOoY2VzIGQnb3IiLCAibnVtIjogMzUwMCwgImtleXMiOiBbIm1pbnAiXX0sIHsicSI6ICJRdWUgZGl0IFZpZWdvIHF1YW5kIGlsIGxhbmNlIHNvbiB1bHRpbWUgPyIsICJyaWdodCI6ICJJU09MREUgISIsICJrZXlzIjogWyJpc29sZGUiLCAiaXNvbGQiLCAicm9zYWxpZSJdfSwgeyJxIjogIlF1ZWwgcGVyc29ubmFnZSBkaXQgwqsgUXVpIHZldXQgZHUgZ3JvZyA/IMK7IiwgInJpZ2h0IjogIkdyYWdhcyIsICJrZXlzIjogWyJncmFnYXMiLCAiZ3JhZ3MiLCAiZ3JhZ2FzcyJdfSwgeyJxIjogIlF1aSBlc3QgbGEgc8WTdXIgZGUgS2F5bGUgPyIsICJyaWdodCI6ICJNb3JnYW5hIiwgImtleXMiOiBbIm1vcmdhbmEiLCAibW9yZ2FuZSIsICJtb3JnYW5uYSIsICJtb3JnYW4iXX0sIHsicSI6ICJRdWVzdGlvbiBkZSBqdW5nbGVyIDogZW4gZMOpYnV0IGRlIHBhcnRpZSwgZGUgcGV0aXRlcyBjcsOpYXR1cmVzIGFwcGFyYWlzc2VudCBkYW5zIGxhIGZvc3NlIGR1IEJhcm9uLiBDb21tZW50IHMnYXBwZWxsZW50LWVsbGVzID8iLCAicmlnaHQiOiAiTGVzIGxhcnZlcyBkdSBOw6lhbnQgKFZvaWRncnVicykiLCAia2V5cyI6IFsibGFydmUiLCAidm9pZGdydWIiLCAiZ3J1YiIsICJ2b2lkZ3J1YnMiXX1d';
const QUIZ = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(QDATA), (c) => c.charCodeAt(0))));
const PER_GOOD = 5;
const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
const words = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter(Boolean);
function lev(a, b) {
  const m = a.length, n = b.length, dp = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[m][n];
}
const sq = (t) => t.replace(/(.)\1+/g, '$1'); // « ISOOOOLDE » → « isolde »
function isRight(Q, ans) {
  if (Q.smk) return true; // pas de mauvaise réponse
  if (Q.num != null && (String(ans).replace(/[\s.]/g, '').match(/\d+/g) || []).map(Number).includes(Q.num)) return true;
  const whole = norm(ans);
  if (!whole || !Q.keys) return false;
  const pieces = [...words(ans), whole];
  return Q.keys.some((k) => whole.includes(k) || sq(whole).includes(sq(k)) || pieces.some((w) => k.length >= 5 && w.length >= 4 && lev(sq(w), sq(k)) <= (k.length >= 8 ? 2 : 1)));
}
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const RULES_QUIZ = {
  title: 'Le salaire',
  steps: [
    `Avant l'arène, Croupichaton te pose <b>${QUIZ.length} questions</b> sur ton jeu préféré.`,
    'Tu <b>tapes ta réponse</b> librement : les fautes de frappe et les accents ne comptent pas.',
    `Chaque bonne réponse te rapporte <b>${PER_GOOD} jetons</b>.`,
    'C\'est <b>sans risque</b> : une mauvaise réponse ne te fait rien perdre.',
  ],
  example: '<p>3 bonnes réponses sur 5 → tu gagnes <b>15 jetons</b>. 5 sur 5 → <b>25 jetons</b>.</p>',
  extra: '<p>Tu ne sais pas ? Tape ce qui te passe par la tête : tu ne perds rien.</p>',
};
const fmt = (m) => `×${m.toLocaleString('fr-FR')}`;
const pct = (p) => `${Math.round(p * 100)} %`;

const RULES = {
  title: 'La course de champions',
  steps: [
    '<b>Six champions</b> s\'affrontent dans une course à travers l\'arène.',
    'Avant le départ, tu choisis <b>ton champion</b> et ta <b>mise</b>.',
    'Chaque champion a ses chances : le <b>favori</b> gagne plus souvent mais rapporte moins ; les <b>outsiders</b> gagnent rarement mais rapportent gros.',
    'Pendant la course, ses <b>chances de gagner</b> bougent en direct selon sa place.',
    'Si ton champion franchit la ligne <b>en premier</b>, tu gagnes ta mise × son multiplicateur. Sinon, tu perds ta mise.',
    'Il y a <b>3 courses</b>, avec une nouvelle mise à chaque fois.',
  ],
  example: '<p>Tu mises <b>10</b> sur La Mage (×4,2). Elle gagne → tu reçois <b>42 jetons</b>.</p><p>Tu mises 10 sur Le Barde (×11,5) et il gagne → tu reçois <b>115 jetons</b>. S\'il perd → tu perds tes 10.</p>',
  extra: '<p><b>Les chances</b> : Le Chevalier, le favori, a 28 % : sur 100 courses, il en gagne environ 28. Le Barde, l\'outsider, a 8 % : environ 8 courses sur 100. Elles sont écrites à côté de chaque champion.</p>',
};

export const d14 = {
  steps: () => [
    {
      id: 'arene',
      title: 'L\'Arène',
      summary: (d) => { const t = (d.salary || 0) + (d.net ?? 0) + (d.bonus ? JACKPOT : 0); return `${t >= 0 ? '+' : ''}${t} jetons`; },
      // Sur la page du jour : une case par partie (les parties pas encore atteintes restent cachées).
      parts: (d) => {
        const ph = ['quiz', 'race', 'vault', 'jackpot', 'done'].indexOf(d.phase || 'quiz');
        const sg = (v) => `${v >= 0 ? '+' : ''}${v} jetons`;
        return [
          { title: 'Le salaire · Le quiz', done: ph > 0, summary: sg(d.salary || 0) },
          { title: 'La table · La course', done: ph > 1, reached: ph >= 1, summary: sg(d.net ?? 0) },
          { title: 'Le grand coffre', done: ph > 3, reached: ph >= 2, summary: d.bonus ? `+${JACKPOT} jetons` : '' },
        ];
      },
      render(el, api) {
        const d = api.data;
        const draw = () => {
          const done = d.phase === 'done';
          el.innerHTML = `
            <div class="ar-teaser">
              <div class="ar-mini">⚔️</div>
              <p class="lead">${done ? 'L\'arène est fermée pour aujourd\'hui.' : d.phase ? 'L\'arène t\'attend toujours.' : 'Jour <b>jackpot</b> ! Une arène t\'attend… et quelque chose de très bien gardé.'}</p>
            </div>
            <button class="btn gold block go">${done ? 'Continuer' : d.phase ? 'Retourner dans l\'arène' : 'Entrer dans l\'Arène'}</button>`;
          el.querySelector('.go').onclick = () => {
            if (done) return api.complete();
            unlockAudio();
            openArene({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
          };
        };
        draw();
      },
    },
    {
      id: 'open',
      title: 'Le cadeau',
      summary: () => 'Cadeau 14 ouvert',
      render(el, api) {
        el.innerHTML = `
          <div class="kq-note">
            <p>Tu as ouvert le grand coffre, mon chaton.</p>
            <p>Mais le vrai trésor du jour t'attend dans ton <b>cadeau n°14</b>.</p>
            <p>Ouvre-le maintenant… et file t'en servir, champion.</p>
            <div class="kq-sign">— ${DEALER}</div>
          </div>
          <button class="btn gold block">C'est ouvert</button>`;
        el.querySelector('button').onclick = () => { rain(el.querySelector('.kq-note'), 18); api.complete(); };
      },
    },
  ],
};

function openArene({ api, onClose }) {
  const d = api.data;
  d.races ||= [];
  d.phase ||= 'quiz';
  d.qa ||= [];
  const room = document.createElement('div');
  room.className = 'room arene';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill ar-step"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="ar-title"><i>🔥</i>L'Arène<i>🔥</i></div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="ar-stage"></div>
    <div class="ar-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.35);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const stage = q('.ar-stage'), panel = q('.ar-panel');
  let closed = false, busy = false;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const recount = () => { d.net = d.races.reduce((a, r) => a + (r.ret || 0) - (r.bet || 0), 0); };
  const step = (t) => { q('.ar-step').innerHTML = t; };
  const header = () => step(`Course <b>${Math.min(d.races.length + 1, RACES)}</b> / ${RACES}`);

  function go() {
    if (d.phase === 'quiz') return quiz();
    if (d.phase === 'race') return d.races.length >= RACES ? raceEnd() : betScreen();
    if (d.phase === 'vault') return vault();
    if (d.phase === 'jackpot') return jackpot();
    return vault(true);
  }

  /* ── 0. Le salaire : le quiz ── */
  function quiz() {
    const i = d.qa.length;
    if (i >= QUIZ.length) return quizEnd();
    const Q = QUIZ[i];
    step(`Le salaire · <b>${i + 1}</b> / ${QUIZ.length}`);
    stage.innerHTML = `
      <div class="ar-q">
        <div class="ar-cap">Le salaire · question ${i + 1} sur ${QUIZ.length}</div>
        <div class="ar-dots">${QUIZ.map((_, k) => `<i class="${k < i ? (d.qa[k].ok ? 'ok' : 'ko') : k === i ? 'cur' : ''}"></i>`).join('')}</div>
        <p class="ar-qq">${Q.q}</p>
      </div>`;
    if (Q.smk) return smk(Q);
    panel.innerHTML = `
      <div class="ar-box">
        <input class="input ar-in" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Ta réponse…">
        <button class="lever ar-val">Valider</button>
        <p class="ar-note">Bonne réponse : <b>+${PER_GOOD} jetons</b>. Mauvaise : tu ne perds rien.</p>
      </div>`;
    const inp = panel.querySelector('.ar-in');
    const send = () => {
      const a = inp.value.trim();
      if (!a) { inp.classList.add('shake'); later(() => inp.classList.remove('shake'), 400); return; }
      validate(Q, a);
    };
    panel.querySelector('.ar-val').onclick = send;
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
  }
  function smk(Q) {
    const pick = { Smash: null, Marry: null, Kill: null };
    const draw = () => {
      panel.innerHTML = `
        <div class="ar-box">
          ${Object.keys(pick).map((row) => `<div class="ar-smk"><b>${row}</b>${Q.smk.map((n) => `<button class="ar-sc ${pick[row] === n ? 'on' : ''}" data-r="${row}" data-n="${n}">${n}</button>`).join('')}</div>`).join('')}
          <button class="lever ar-val" ${Object.values(pick).every(Boolean) ? '' : 'disabled'}>Valider</button>
          <p class="ar-note">Un nom par ligne. Ici, pas de mauvaise réponse : <b>+${PER_GOOD} jetons</b>.</p>
        </div>`;
      panel.querySelectorAll('.ar-sc').forEach((b) => b.onclick = () => {
        const { r, n } = b.dataset;
        Object.keys(pick).forEach((k) => { if (pick[k] === n) pick[k] = null; });
        pick[r] = n; tone(1000, 0.04, { vol: 0.05 }); draw();
      });
      panel.querySelector('.ar-val').onclick = () => validate(Q, Object.entries(pick).map(([k, v]) => `${k} ${v}`).join(', '));
    };
    draw();
  }
  function payQ() {
    d.qa.forEach((x, k) => { if (x.paid === false) { x.paid = true; if (x.ok) api.credit(PER_GOOD, `Jour 14 : salaire, question ${k + 1}`, api.n); } });
    d.salary = d.qa.filter((x) => x.ok).length * PER_GOOD;
    api.save();
  }
  async function validate(Q, a) {
    if (busy) return;
    busy = true;
    const ok = isRight(Q, a);
    d.qa.push({ a, ok, paid: false });
    api.save();
    panel.innerHTML = `<div class="ar-box ar-wait">« ${esc(a)} »… ${DEALER} vérifie</div>`;
    for (let k = 0; k < 10; k++) tone(90 + Math.random() * 30, 0.06, { type: 'triangle', vol: 0.11, delay: k * 0.09 });
    await wait(1200);
    if (closed) return;
    payQ(); api.refresh();
    const card = document.createElement('div');
    card.className = `ar-verdict ${ok ? 'ok' : 'ko'}`;
    card.innerHTML = Q.smk ? `<b>C'est noté.</b><span>${esc(a)}<br>${DEALER} juge en silence… +${PER_GOOD} jetons</span>`
      : ok ? `<b>${Q.okMsg || 'Bonne réponse !'}</b><span>+${PER_GOOD} jetons</span>` : `<b>Raté…</b><span>La réponse : ${Q.right}</span>`;
    stage.querySelector('.ar-q').append(card);
    stage.querySelector('.ar-dots i.cur')?.classList.add(ok ? 'ok' : 'ko');
    if (ok) { sfx.win(false); api.haptic([20, 30, 20]); const rr = card.getBoundingClientRect(); fx.emit(rr.left + rr.width / 2, rr.top + rr.height / 2, 50, { speed: 6 }); }
    else { sfx.lose(); api.haptic([50, 40, 50]); }
    const last = d.qa.length >= QUIZ.length;
    panel.innerHTML = `<div class="ar-box"><button class="lever nxq">${last ? 'Voir ton salaire' : 'Question suivante'}</button></div>`;
    busy = false;
    panel.querySelector('.nxq').onclick = () => quiz();
  }
  function quizEnd() {
    payQ();
    const good = d.qa.filter((x) => x.ok).length;
    step('Ton salaire');
    stage.innerHTML = `
      <div class="ar-end">
        <div class="ar-cap">Ton salaire</div>
        <div class="ar-total">+${d.salary}</div>
        <div class="ar-note">${good} bonne${good > 1 ? 's' : ''} réponse${good > 1 ? 's' : ''} sur ${QUIZ.length}</div>
        <p class="ar-word">${DEALER} : « ${good === QUIZ.length ? 'Sans faute… t\'es vraiment mon champion, bébé.' : good >= 3 ? 'Pas mal du tout, mon chaton.' : 'C\'est pas grave bébou, l\'arène t\'attend.'} »</p>
      </div>`;
    panel.innerHTML = '<div class="ar-box"><button class="lever to-race">Entrer dans l\'arène</button></div>';
    panel.querySelector('.to-race').onclick = () => {
      d.phase = 'race'; api.save(); betScreen();
      if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
    };
  }

  /* ── 1. La table des paris ── */
  function betScreen() {
    header();
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    d.champ ??= 0;
    stage.innerHTML = `
      <div class="ar-cap">La table des paris · choisis ton champion</div>
      <div class="ar-list">${CHAMPS.map((c, i) => `
        <button class="ar-ch ${d.champ === i ? 'on' : ''}" data-i="${i}">
          <span class="ar-ic">${c.icon}</span><span class="ar-nm">${c.name}${i === 0 ? ' <em>favori</em>' : i === 5 ? ' <em>outsider</em>' : ''}</span>
          <span class="ar-pc">${pct(c.p)}</span><b class="ar-mu">${fmt(c.mult)}</b>
        </button>`).join('')}</div>`;
    const c = CHAMPS[d.champ];
    panel.innerHTML = max < 1 ? `
      <div class="ar-box"><p class="ar-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Passer les courses</button></div>` : `
      <div class="ar-box">
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="ar-note">Si ${c.name} gagne : <b>${Math.floor(d.pick * c.mult)} jetons</b>. Sinon, tu perds ${d.pick}.</p>
        <button class="lever start">Départ !</button>
      </div>`;
    stage.querySelectorAll('.ar-ch').forEach((b) => b.onclick = () => { d.champ = +b.dataset.i; tone(1100 + d.champ * 60, 0.05, { vol: 0.05 }); betScreen(); });
    panel.querySelectorAll('.chip-btn').forEach((b) => b.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +b.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); betScreen(); });
    panel.querySelector('.start')?.addEventListener('click', start);
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betScreen(); });
    panel.querySelector('.stop')?.addEventListener('click', () => { while (d.races.length < RACES) d.races.push({ skipped: true, bet: 0, ret: 0 }); recount(); api.save(); raceEnd(); });
  }

  function drawWinner() {
    // tirage pondéré par les chances (sur 100)
    const n = api.randInt(100);
    let acc = 0;
    for (let i = 0; i < CHAMPS.length; i++) { acc += Math.round(CHAMPS[i].p * 100); if (n < acc) return i; }
    return 0;
  }
  function start() {
    if (busy) return;
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    if (max < 1) return betScreen();
    unlockAudio();
    const bet = Math.max(1, Math.min(max, d.pick));
    const champ = d.champ;
    const winner = drawWinner();
    const r = { bet, champ, winner, ret: winner === champ ? Math.floor(bet * CHAMPS[champ].mult) : 0, paid: false };
    d.races.push(r);
    d.started = true;
    api.debit(bet, `Jour 14 : course ${d.races.length}, ${bet} sur ${CHAMPS[champ].name}`, api.n);
    recount(); api.save(); api.refresh();
    race(r);
  }

  /* ── La course ── */
  function race(r) {
    busy = true;
    step(`Course <b>${d.races.length}</b> / ${RACES}`);
    const N = CHAMPS.length;
    // profils de vitesse (cosmétiques) : le vainqueur, tiré avant, arrive en premier
    const SEG = 9;
    const prof = CHAMPS.map(() => {
      const w = Array.from({ length: SEG }, () => 0.35 + Math.random() * 1.3);
      const tot = w.reduce((a, b) => a + b, 0);
      let c = 0;
      return [0, ...w.map((x) => (c += x / tot))];
    });
    const others = CHAMPS.map((_, i) => i).filter((i) => i !== r.winner).sort(() => Math.random() - 0.5);
    const dist = [];
    dist[r.winner] = 1;
    others.forEach((i, k) => { dist[i] = k === 0 ? 0.965 + Math.random() * 0.02 : 0.82 + Math.random() * 0.12; });
    const at = (i, t) => { const s = Math.min(SEG - 1e-9, t * SEG), k = Math.floor(s), f = s - k; return dist[i] * (prof[i][k] + (prof[i][k + 1] - prof[i][k]) * f); };
    stage.innerHTML = `
      <div class="ar-cap">Ton champion : <b>${CHAMPS[r.champ].icon} ${CHAMPS[r.champ].name}</b> · ${r.bet} misés → ${Math.floor(r.bet * CHAMPS[r.champ].mult)}</div>
      <div class="ar-track">${CHAMPS.map((c, i) => `
        <div class="ar-lane ${i === r.champ ? 'mine' : ''}" data-i="${i}">
          <div class="ar-run"><span class="ar-ru">${c.icon}</span></div>
          <span class="ar-lp">${pct(c.p)}</span>
        </div>`).join('')}<div class="ar-finish"></div></div>`;
    panel.innerHTML = `<div class="ar-box ar-live"><span>Chances de ton champion</span><b class="ar-mine">${pct(CHAMPS[r.champ].p)}</b><i></i></div>`;
    const runs = [...stage.querySelectorAll('.ar-run')], lps = [...stage.querySelectorAll('.ar-lp')], lanes = [...stage.querySelectorAll('.ar-lane')];
    const mineEl = panel.querySelector('.ar-mine'), bar = panel.querySelector('.ar-live i');
    // compte à rebours
    const go = q('.ar-cap');
    let t0 = 0, lastTick = 0, lastLead = -1;
    [3, 2, 1].forEach((n, k) => later(() => { go.innerHTML = `<span class="ar-count">${n}</span>`; tone(600, 0.12, { type: 'square', vol: 0.08 }); }, k * 700));
    later(() => {
      go.innerHTML = `<span class="ar-count go">Partez !</span>`;
      tone(1200, 0.3, { type: 'square', vol: 0.1 }); api.haptic(40);
      t0 = performance.now();
      requestAnimationFrame(frame);
      later(() => whisper(['allez, allez bébé !', 'ton champion a besoin de toi, mon chaton', 'je regarde que toi, pas la course', 'ça se joue à rien bébou…']), 3500);
    }, 2100);
    function frame(now) {
      if (closed) return;
      const t = Math.min(1, (now - t0) / DUR);
      const xs = CHAMPS.map((_, i) => at(i, t));
      xs.forEach((x, i) => { runs[i].style.setProperty('--x', x.toFixed(4)); });
      // chances en direct : plus la fin approche, plus l'avance compte
      const k = 4 + 30 * t * t;
      const best = Math.max(...xs);
      const e = xs.map((x, i) => Math.exp(k * (x - best)) * (0.5 + CHAMPS[i].p));
      const tot = e.reduce((a, b) => a + b, 0);
      const ch = e.map((v) => v / tot);
      if (now - lastTick > 180) {
        lastTick = now;
        ch.forEach((c, i) => { lps[i].textContent = pct(c); });
        mineEl.textContent = pct(ch[r.champ]);
        mineEl.className = `ar-mine ${ch[r.champ] >= 0.5 ? 'hi' : ch[r.champ] >= 0.2 ? 'mid' : 'lo'}`;
        bar.style.width = `${ch[r.champ] * 100}%`;
        tone(140 + 60 * t, 0.03, { type: 'triangle', vol: 0.03 + 0.05 * t });
      }
      const lead = xs.indexOf(best);
      if (lead !== lastLead) { lanes.forEach((l, i) => l.classList.toggle('lead', i === lead)); if (lastLead >= 0 && t > 0.15) tone(lead === r.champ ? 1400 : 500, 0.08, { vol: 0.07 }); lastLead = lead; }
      if (t < 1) requestAnimationFrame(frame);
      else finish(r);
    }
  }

  function pay(r) {
    if (r.paid !== false) return;
    r.paid = true;
    if (r.ret) api.credit(r.ret, `Jour 14 : ${CHAMPS[r.champ].name} gagne la course`, api.n);
    api.save();
  }
  function finish(r) {
    pay(r); api.refresh();
    const lanes = [...stage.querySelectorAll('.ar-lane')];
    lanes.forEach((l, i) => l.classList.toggle('win', i === r.winner));
    stage.querySelectorAll('.ar-lp').forEach((l, i) => { l.textContent = i === r.winner ? '1er' : ''; });
    const won = r.winner === r.champ;
    const w = CHAMPS[r.winner];
    stage.querySelector('.ar-cap').innerHTML = `<b>${w.icon} ${w.name}</b> gagne la course !`;
    if (won) {
      sfx.win(CHAMPS[r.champ].mult >= 6);
      api.haptic([25, 40, 25]);
      const rr = lanes[r.winner].getBoundingClientRect();
      fx.emit(rr.right - 30, rr.top + rr.height / 2, CHAMPS[r.champ].mult >= 6 ? 160 : 80, { speed: 8 });
      room.classList.add('flash'); later(() => room.classList.remove('flash'), 700);
    } else { sfx.lose(); api.haptic([60, 40, 60]); }
    const more = d.races.length < RACES;
    panel.innerHTML = `
      <div class="ar-box">
        <p class="ar-res">${won ? `Ton champion gagne ! Tu reçois <b>${r.ret} jetons</b> (+${r.ret - r.bet}).` : `${CHAMPS[r.champ].name} n'a pas gagné : tu perds ta mise de <b>${r.bet}</b>.`}</p>
        <button class="lever nxt">${more ? `Course suivante (${d.races.length + 1} / ${RACES})` : 'Voir le bilan'}</button>
      </div>`;
    later(() => { busy = false; }, 300);
    panel.querySelector('.nxt').onclick = () => { if (!busy) (more ? betScreen() : raceEnd()); };
  }

  function raceEnd() {
    step('Bilan des courses');
    recount(); api.save();
    const wins = d.races.filter((r) => r.ret).length;
    stage.innerHTML = `
      <div class="ar-end">
        <div class="ar-cap">Bilan des 3 courses</div>
        <div class="ar-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <ul>${d.races.map((r, i) => `<li><span>Course ${i + 1}</span><span>${r.skipped ? '—' : `${CHAMPS[r.champ].icon} ${r.ret ? 'gagné' : 'perdu'}`}</span><b>${r.skipped ? '' : `${r.ret - r.bet >= 0 ? '+' : ''}${r.ret - r.bet}`}</b></li>`).join('')}</ul>
        <p class="ar-word">${wins ? `${DEALER} : « Bravo mon champion ♥ »` : `${DEALER} : « C'est toi mon champion de toute façon, bébé. »`}</p>
      </div>`;
    panel.innerHTML = `<div class="ar-box"><p class="ar-note">Au fond de l'arène, une lourde porte vient de s'éclairer…</p><button class="lever to-vault">Aller voir</button></div>`;
    panel.querySelector('.to-vault').onclick = () => { d.phase = 'vault'; api.save(); vault(); };
  }

  /* ── 2. Le grand coffre : code 1901 ── */
  function vault(already) {
    step('Le grand coffre');
    room.classList.add('vaulting');
    stage.innerHTML = `
      <div class="vt-final ar-vault">
        <div class="vt-door"><div class="vt-door-in"><div class="vt-dial"><span>${already ? CODE.split('').join(' ') : '_ _ _ _'}</span></div><i class="vt-h"></i></div></div>
        <p class="ar-note vt-code-msg">${already ? 'Le grand coffre est ouvert.' : 'Le grand coffre. Il ne s\'ouvre qu\'avec <b>un code à 4 chiffres</b>… à toi de le trouver.'}</p>
      </div>`;
    panel.innerHTML = `<button class="lever vt-compose">${already ? 'Sortir de l\'arène' : 'Entrer le code'}</button>`;
    if (already) { stage.querySelector('.vt-door').classList.add('open'); panel.querySelector('.vt-compose').onclick = () => close(true); return; }
    panel.querySelector('.vt-compose').onclick = () => {
      let typed = '';
      d.codeTries ||= 0;
      panel.innerHTML = `
        <div class="vt-pad">
          <p class="vt-hint" ${d.codeTries >= 5 ? '' : 'hidden'}>Indice : une date à ne pas oublier.</p>
          <div class="vt-keys-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '✓'].map((k) => `<button class="vt-pk" data-k="${k}">${k}</button>`).join('')}</div>
        </div>`;
      const pad = panel.querySelector('.vt-pad');
      const dial = stage.querySelector('.vt-dial span');
      const show = () => { dial.textContent = (typed + '____').slice(0, 4).split('').join(' '); };
      show();
      pad.querySelectorAll('.vt-pk').forEach((b) => b.onclick = () => {
        const k = b.dataset.k;
        if (k === '⌫') { typed = typed.slice(0, -1); tone(500, 0.04, { vol: 0.05 }); return show(); }
        if (k === '✓') return check();
        if (typed.length >= 4) return;
        typed += k;
        tone(700 + typed.length * 120, 0.06, { type: 'square', vol: 0.07 }); api.haptic(10);
        stage.querySelector('.vt-dial').classList.remove('spin'); void stage.offsetWidth; stage.querySelector('.vt-dial').classList.add('spin');
        show();
        if (typed.length === 4) later(check, 350);
      });
      function check() {
        if (typed.length < 4) return;
        if (typed !== CODE) {
          d.codeTries++; api.save();
          tone(110, 0.4, { type: 'square', vol: 0.15 }); api.haptic([60, 40, 60]);
          stage.querySelector('.vt-door').classList.remove('shake'); void stage.offsetWidth; stage.querySelector('.vt-door').classList.add('shake');
          stage.querySelector('.vt-code-msg').innerHTML = `<b>${typed.split('').join(' ')}</b> : mauvais code. Le coffre reste fermé.`;
          if (d.codeTries >= 5) pad.querySelector('.vt-hint').hidden = false;
          typed = ''; later(show, 700);
          return;
        }
        pad.querySelectorAll('.vt-pk').forEach((x) => { x.disabled = true; });
        stage.querySelector('.vt-code-msg').innerHTML = '<b>1 9 0 1</b>… le 19 janvier.';
        tone(120, 0.6, { type: 'sawtooth', vol: 0.15, slide: 0.6 });
        api.haptic([30, 60, 30, 60, 120]);
        d.phase = 'jackpot'; api.save();
        later(() => {
          stage.querySelector('.vt-door').classList.add('open');
          room.classList.add('flash'); later(() => room.classList.remove('flash'), 800);
          const r = stage.querySelector('.vt-door').getBoundingClientRect();
          for (let k = 0; k < 4; k++) later(() => fx.emit(r.left + r.width / 2, r.top + r.height / 2, 90, { speed: 9 }), k * 200);
          stage.querySelector('.vt-code-msg').innerHTML = 'Le coffre s\'ouvre… et il en sort une lumière dorée.';
          later(jackpot, 2200);
        }, 1600);
      }
    };
  }

  /* ── 3. La grande scène jackpot : « Double Seven » (7 + 7 = 14) ── */
  function jackpot() {
    if (closed) return;
    step('Jour jackpot');
    if (!d.bonus) { d.bonus = true; api.credit(JACKPOT, 'Jour 14 : bonus jackpot du grand coffre', api.n); api.save(); }
    stage.innerHTML = ''; panel.innerHTML = '';
    music.stop();
    const sc = document.createElement('div');
    sc.className = 'l7 l14';
    sc.innerHTML = `
      <div class="l7-rays"></div>
      <div class="l7-frame"></div>
      <div class="l7-top">Le 14 décembre… 7 + 7</div>
      <div class="l7-sevens"><span>7</span><span class="plus">+</span><span>7</span></div>
      <div class="l7-title"><b>DOUBLE</b><b>SEVEN</b></div>
      <div class="l7-num">+<span>0</span></div>
      <div class="l7-sub">jetons sortis du grand coffre</div>
      <button class="lever l7-go">Continuer</button>`;
    room.append(sc);
    const cymbal = () => { tone(70, 0.7, { type: 'sine', vol: 0.6, slide: 0.5 }); for (let k = 0; k < 6; k++) tone(3000 + Math.random() * 3000, 0.5, { type: 'square', vol: 0.02, delay: k * 0.01 }); };
    const roll = (sec) => { const n = Math.floor(sec * 24); for (let k = 0; k < n; k++) tone(90 + k, 0.05, { type: 'triangle', vol: 0.05 + 0.22 * (k / n), delay: (k / n) ** 0.8 * sec }); };
    const burstAt = (x, y, n = 110) => fx.emit(x, y, n, { speed: 10, g: 0.12, life: 80 });
    const W = innerWidth, H = innerHeight;
    later(() => { sc.classList.add('dark'); roll(2.2); api.haptic([10, 80, 10, 80, 10, 80, 10]); }, 100);
    [0, 1, 2].forEach((i) => later(() => {
      sc.querySelectorAll('.l7-sevens span')[i].classList.add('in');
      cymbal(); api.haptic(70);
      room.classList.add('shake'); later(() => room.classList.remove('shake'), 400);
      burstAt(W * (0.25 + i * 0.25), H * 0.36, 60);
    }, 2400 + i * 900));
    later(() => {
      sc.classList.add('lit');
      room.classList.add('flash'); later(() => room.classList.remove('flash'), 900);
      sfx.win(true);
      api.haptic([60, 50, 60, 50, 200]);
      for (let k = 0; k < 10; k++) later(() => burstAt(W * (0.1 + Math.random() * 0.8), H * (0.12 + Math.random() * 0.4)), k * 230);
      let f = 0;
      const fountain = setInterval(() => {
        fx.emit(0, H, 12, { angle: -Math.PI / 3, spread: 0.5, speed: 15, g: 0.22, life: 75 });
        fx.emit(W, H, 12, { angle: (-2 * Math.PI) / 3, spread: 0.5, speed: 15, g: 0.22, life: 75 });
        if (++f > 45 || closed) clearInterval(fountain);
      }, 60);
    }, 2400 + 3 * 900 + 200);
    later(() => {
      sc.classList.add('count');
      const el = sc.querySelector('.l7-num span');
      const t0 = performance.now();
      const stepN = (t) => {
        const k = Math.min(1, (t - t0) / 1800);
        const v = Math.round(JACKPOT * (1 - Math.pow(1 - k, 3)));
        if (el.textContent !== String(v)) { el.textContent = v; tone(700 + v * 14, 0.04, { type: 'triangle', vol: 0.06 }); }
        if (k < 1) requestAnimationFrame(stepN);
        else { cymbal(); api.haptic([40, 40, 120]); rain(sc.querySelector('.l7-num'), 16); later(() => sc.classList.add('done'), 900); }
      };
      requestAnimationFrame(stepN);
    }, 2400 + 3 * 900 + 1500);
    sc.querySelector('.l7-go').onclick = () => {
      d.phase = 'done'; api.save();
      sc.classList.add('out');
      music.play('room');
      setTimeout(() => sc.remove(), 500);
      vault(true);
    };
  }

  let side = 0;
  function whisper(list) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.ar-live')?.getBoundingClientRect();
    if (!rr) return;
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = list[Math.floor(Math.random() * list.length)];
    w.style.setProperty('--y', `${rr.bottom + 26}px`);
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
    onClose?.(finished && d.phase === 'done');
  }
  const onHash = () => close();
  addEventListener('hashchange', onHash);
  room.addEventListener('pointerdown', unlockAudio, true);
  q('.room-quit').onclick = () => { if (q('.l7')) return; close(); };
  q('.howto-btn').onclick = () => { if (!busy) showHowTo(room, d.phase === 'quiz' ? RULES_QUIZ : RULES); };
  q('.room-sound').onclick = (e) => {
    setSound(!sound.on);
    e.target.textContent = sound.on ? '♪ on' : '♪ off';
    document.querySelector('#snd')?.classList.toggle('off', !sound.on);
  };

  // Reprise : une course interrompue est payée à la réouverture.
  payQ();
  d.races.forEach(pay);
  recount();
  go();
  if (d.phase === 'quiz' && !d.quizRulesSeen) showHowTo(room, { ...RULES_QUIZ, button: 'C\'est parti' }, () => { d.quizRulesSeen = true; api.save(); });
  else if (d.phase === 'race' && !d.races.length && !d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
}
