// Jour 12 : « Le Wagon-bar » — plus ou moins, 3 parties.
// Chaque carte est tirée et enregistrée AVANT d'être retournée ; les gains sont payés à l'encaissement.
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const ROUNDS = 3;
const MAXM = 10;
const RN = { 11: 'V', 12: 'D', 13: 'R', 14: 'A' };
const rankTxt = (r) => RN[r] || String(r);
const SUITS = ['♠', '♥', '♦', '♣'];
// Chances, sans compter les égalités (une égalité ne change rien).
const pHi = (v) => (14 - v) / 12;
const pLo = (v) => (v - 2) / 12;
const factor = (p) => (p <= 0 ? 0 : Math.max(1.05, Math.round((0.96 / p) * 100) / 100));
const fmt = (m) => `×${m.toLocaleString('fr-FR', { maximumFractionDigits: 2 })}`;
const pct = (p) => `${Math.round(p * 100)} %`;

const RULES = {
  title: 'Plus ou moins',
  steps: [
    'Tu choisis ta <b>mise</b>.',
    'Une carte est retournée. Tu dois deviner si la <b>prochaine carte</b> sera <b>plus haute</b> ou <b>plus basse</b>.',
    'L\'ordre des cartes : 2, 3, 4, 5, 6, 7, 8, 9, 10, Valet, Dame, Roi, et l\'<b>As</b>, la plus forte.',
    'Si tu as raison, ton <b>multiplicateur grimpe</b>. Plus c\'était risqué, plus il grimpe.',
    'Si c\'est la <b>même valeur</b>, rien ne change : on retourne la suivante.',
    'Tu peux <b>encaisser quand tu veux</b> : tu reçois ta mise × le multiplicateur. Si tu te trompes avant d\'encaisser, tu perds ta mise.',
    'Une fois par partie, tu peux <b>changer de carte</b> si elle ne te plaît pas (un 7 ou un 8, c\'est dur à deviner).',
    '<b>×10, c\'est le maximum</b> : arrivé là, tu encaisses automatiquement. Tu joues <b>3 parties</b>.',
  ],
  example: '<p>Tu mises <b>10</b>. La carte est un <b>8</b>, tu dis « plus haut » : c\'est une Dame → <b>×1,92</b>. Puis, sur la Dame, tu dis « plus bas » : c\'est un 5 → <b>×2,21</b>.</p><p>Tu encaisses : tu reçois <b>22 jetons</b>. Si tu avais continué et perdu, tu aurais perdu tes 10.</p>',
  extra: '<p><b>Les chances</b> sont affichées sous chaque bouton : « Plus haut : 67 % » veut dire que sur 100 fois, la carte suivante serait plus haute environ 67 fois. Le multiplicateur indiqué à côté, c\'est ce que tu gagnes si tu as raison.</p>',
};

export const d12 = {
  title: 'Plus ou moins',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const draw = () => {
      const fin = d.rounds.filter((r) => r.state !== 'play').length;
      const over = fin >= ROUNDS;
      el.innerHTML = `
        <div class="hl-teaser">
          <div class="hl-mini"><span>7<i>♣</i></span><b>?</b></div>
          <p class="lead">${over ? `Bilan des 3 parties : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : d.rounds.length ? `Partie ${Math.min(fin + 1, ROUNDS)} sur ${ROUNDS} : le train t'attend.`
            : 'Un train de nuit, un wagon-bar, une croupière et un paquet de cartes. <b>3 parties.</b>'}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.rounds.length ? 'Remonter dans le train' : 'Monter à bord'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openWagon({ api, onClose: (done) => (done ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function cardHTML(c, cls = 'up') {
  const red = c.s === 1 || c.s === 2;
  return `<div class="bcard ${cls}"><div class="bc-in"><div class="bc-back"></div>
    <div class="bc-front ${red ? 'red' : ''}"><span class="bc-r">${rankTxt(c.r)}</span><span class="bc-s">${SUITS[c.s]}</span></div></div></div>`;
}

function openWagon({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  const room = document.createElement('div');
  room.className = 'room wagon';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill hl-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="hl-window"><div class="hl-night"><i></i><i></i><i></i><i></i><i></i><i></i></div><div class="hl-title">Le Wagon-bar</div></div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="hl-stage"></div>
    <div class="hl-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const stage = q('.hl-stage'), panel = q('.hl-panel');
  let closed = false, busy = false;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const cur = () => d.rounds.find((r) => r.state === 'play');
  const fin = () => d.rounds.filter((r) => r.state !== 'play').length;
  const recount = () => { d.net = d.rounds.reduce((a, r) => a + (r.state === 'cashed' ? r.ret : 0) - r.bet, 0); };
  const header = () => { q('.hl-round').innerHTML = `Partie <b>${Math.min(fin() + 1, ROUNDS)}</b> / ${ROUNDS}`; };
  const draw1 = () => ({ r: 2 + api.randInt(13), s: api.randInt(4) });

  // ── Écran de mise ──
  function betScreen() {
    header();
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    const last = [...d.rounds].reverse().find((r) => r.state !== 'play');
    stage.innerHTML = `
      <div class="hl-felt hl-intro">
        <div class="hl-cap">La table des paris</div>
        <p>Devine si la carte suivante est <b>plus haute</b> ou <b>plus basse</b>. Chaque bonne réponse fait grimper ton multiplicateur ; <b>encaisse</b> avant de te tromper.</p>
        ${last ? `<p class="hl-last">Partie précédente : ${last.state === 'cashed' ? `encaissé à <b>${fmt(last.mult)}</b> (+${last.ret - last.bet})` : `perdue (−${last.bet})`}</p>` : ''}
      </div>`;
    panel.innerHTML = max < 1 ? `
      <div class="hl-box"><p class="hl-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button></div>` : `
      <div class="hl-box">
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="hl-note">Au maximum (×10) : <b>${d.pick * MAXM} jetons</b>. Si tu te trompes : tu perds ${d.pick}.</p>
        <button class="lever deal">Retourner la première carte</button>
      </div>`;
    panel.querySelectorAll('.chip-btn').forEach((b) => b.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +b.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); betScreen(); });
    panel.querySelector('.deal')?.addEventListener('click', start);
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betScreen(); });
    panel.querySelector('.stop')?.addEventListener('click', finishAll);
  }
  function start() {
    if (busy) return;
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    if (max < 1) return betScreen();
    unlockAudio();
    const bet = Math.max(1, Math.min(max, d.pick));
    const r = { bet, cards: [draw1()], mult: 1, state: 'play', swap: false, wins: 0 };
    d.rounds.push(r);
    d.started = true;
    api.debit(bet, `Jour 12 : plus ou moins, partie ${d.rounds.length} : mise de ${bet}`, api.n);
    recount(); api.save(); api.refresh();
    table(r, true);
  }

  // ── La table ──
  function table(r, fresh = false) {
    header();
    const c = r.cards[r.cards.length - 1];
    const hist = r.cards.slice(0, -1).slice(-6);
    stage.innerHTML = `
      <div class="hl-felt">
        <div class="hl-hist">${hist.map((h) => `<span class="${h.s === 1 || h.s === 2 ? 'red' : ''}">${rankTxt(h.r)}${SUITS[h.s]}</span>`).join('') || '<em>Première carte</em>'}</div>
        <div class="hl-cards">
          <div class="hl-slot cur">${cardHTML(c, fresh ? '' : 'up')}</div>
          <div class="hl-slot next"><div class="bcard hl-deck"><div class="bc-in"><div class="bc-back"></div></div></div></div>
        </div>
        <div class="hl-mult"><span>Ta mise <b>${r.bet}</b></span><span class="hl-m">${fmt(r.mult)}</span><span>= <b class="hl-val">${Math.floor(r.bet * r.mult)}</b> jetons</span></div>
      </div>`;
    if (fresh) later(() => { stage.querySelector('.hl-slot.cur .bcard')?.classList.add('up'); tone(1300, 0.05, { vol: 0.06 }); }, 350);
    choices(r);
  }
  function choices(r) {
    busy = false;
    const v = r.cards[r.cards.length - 1].r;
    const ph = pHi(v), pl = pLo(v);
    const fh = factor(ph), fl = factor(pl);
    const nh = Math.min(MAXM, Math.round(r.mult * fh * 100) / 100), nl = Math.min(MAXM, Math.round(r.mult * fl * 100) / 100);
    panel.innerHTML = `
      <div class="hl-box">
        <div class="hl-choices">
          <button class="hl-c hi" data-g="hi" ${ph <= 0 ? 'disabled' : ''}><b>▲ Plus haut</b><span class="hl-p">${pct(ph)}</span><small>${ph <= 0 ? 'impossible' : `→ ${fmt(nh)}`}</small><i style="width:${ph * 100}%"></i></button>
          <button class="hl-c lo" data-g="lo" ${pl <= 0 ? 'disabled' : ''}><b>▼ Plus bas</b><span class="hl-p">${pct(pl)}</span><small>${pl <= 0 ? 'impossible' : `→ ${fmt(nl)}`}</small><i style="width:${pl * 100}%"></i></button>
        </div>
        <div class="row-btns">
          <button class="lever ghost swap" ${r.swap ? 'disabled' : ''}>Changer de carte<small>${r.swap ? 'déjà utilisé' : '1 fois par partie'}</small></button>
          <button class="lever cash" ${r.wins ? '' : 'disabled'}>Encaisser<small>${r.wins ? `${Math.floor(r.bet * r.mult)} jetons` : 'après 1 bonne réponse'}</small></button>
        </div>
      </div>`;
    panel.querySelectorAll('.hl-c').forEach((b) => b.onclick = () => guess(r, b.dataset.g));
    panel.querySelector('.swap').onclick = () => swap(r);
    panel.querySelector('.cash').onclick = () => cash(r);
  }

  async function swap(r) {
    if (busy || r.swap) return;
    busy = true;
    r.swap = true;
    r.cards[r.cards.length - 1] = draw1();
    api.save();
    const el = stage.querySelector('.hl-slot.cur .bcard');
    el.classList.remove('up');
    tone(500, 0.1, { type: 'triangle', vol: 0.06 });
    await wait(500);
    table(r, true);
  }

  async function guess(r, g) {
    if (busy) return;
    busy = true;
    unlockAudio();
    const prev = r.cards[r.cards.length - 1];
    const next = draw1();
    const ok = g === 'hi' ? next.r > prev.r : next.r < prev.r;
    const tie = next.r === prev.r;
    const f = factor(g === 'hi' ? pHi(prev.r) : pLo(prev.r));
    // résultat enregistré avant l'animation
    r.cards.push(next);
    r.last = { g, tie, ok };
    if (tie) { /* rien ne change */ }
    else if (ok) { r.mult = Math.min(MAXM, Math.round(r.mult * f * 100) / 100); r.wins++; }
    else { r.state = 'lost'; r.ret = 0; }
    const auto = r.state === 'play' && r.mult >= MAXM;
    if (auto) { r.state = 'cashed'; r.ret = Math.floor(r.bet * r.mult); r.paid = false; }
    recount(); api.save();

    panel.querySelectorAll('button').forEach((b) => (b.disabled = true));
    panel.querySelector(`.hl-c[data-g="${g}"]`)?.classList.add('picked');
    // suspense : plus le multiplicateur est haut, plus c'est long
    const slot = stage.querySelector('.hl-slot.next');
    slot.innerHTML = cardHTML(next, '');
    const el = slot.querySelector('.bcard');
    el.classList.add('hl-hover');
    const n = 6 + Math.min(10, r.wins * 2);
    for (let i = 0; i < n; i++) tone(90 + Math.random() * 30, 0.06, { type: 'triangle', vol: 0.1, delay: i * 0.09 });
    if (r.wins >= 2 && Math.random() < 0.5 && !r.whispered) { r.whispered = true; whisper(['tchou tchou… accroche-toi bébé', 'plus haut ou plus bas, bébou ?', 'le train ralentit… ton cœur aussi ?', 'encaisse, mon chaton !', 'je crois en toi bébé']); }
    await wait(900 + n * 90);
    if (closed) return;
    el.classList.remove('hl-hover');
    el.classList.add('up');
    tone(1300, 0.06, { vol: 0.08 });
    await wait(600);
    if (tie) {
      flash('Égalité : rien ne change', 'tie');
      tone(600, 0.15, { vol: 0.06 });
    } else if (ok) {
      flash(fmt(r.mult), 'ok');
      const m = stage.querySelector('.hl-m'); if (m) { m.textContent = fmt(r.mult); m.classList.add('bump'); }
      const vv = stage.querySelector('.hl-val'); if (vv) vv.textContent = Math.floor(r.bet * r.mult);
      sfx.win(r.mult >= 4);
      api.haptic([20, 30, 20]);
      const rr = el.getBoundingClientRect();
      fx.emit(rr.left + rr.width / 2, rr.top + rr.height / 2, 30 + r.wins * 15, { speed: 6 });
    } else {
      flash('Perdu', 'ko');
      sfx.lose();
      api.haptic([60, 40, 60]);
      room.classList.add('shake'); later(() => room.classList.remove('shake'), 500);
    }
    await wait(1200);
    if (closed) return;
    if (r.state === 'lost') return roundOver(r);
    if (auto) return cash(r, true);
    // la nouvelle carte devient la carte de référence
    table(r);
  }
  function flash(t, k) {
    stage.querySelector('.hl-flash')?.remove();
    stage.querySelector('.hl-felt')?.insertAdjacentHTML('beforeend', `<div class="hl-flash ${k}">${t}</div>`);
  }

  function pay(r) {
    if (r.state !== 'cashed' || r.paid !== false) return;
    r.paid = true;
    api.credit(r.ret, `Jour 12 : plus ou moins, encaissé à ${fmt(r.mult)}`, api.n);
    api.save();
  }
  function cash(r, auto = false) {
    if (!auto && (busy || !r.wins)) return;
    busy = true;
    if (r.state === 'play') { r.state = 'cashed'; r.ret = Math.floor(r.bet * r.mult); r.paid = false; }
    recount(); api.save();
    pay(r);
    api.refresh();
    flash(`${auto ? '×10 ! ' : ''}+${r.ret}`, 'ok');
    tone(1046, 0.3, { vol: 0.08 }); tone(1318, 0.4, { vol: 0.08, delay: 0.12 });
    if (auto) { sfx.win(true); room.classList.add('flash'); later(() => room.classList.remove('flash'), 700); }
    later(() => roundOver(r), 900);
  }
  function roundOver(r) {
    if (closed) return;
    busy = false;
    header();
    const more = fin() < ROUNDS;
    panel.innerHTML = `
      <div class="hl-box">
        <p class="hl-res">${r.state === 'cashed' ? `Tu encaisses à <b>${fmt(r.mult)}</b> : tu reçois <b>${r.ret} jetons</b> (+${r.ret - r.bet}).` : `Raté : tu perds ta mise de <b>${r.bet}</b>${r.wins ? ` (tu étais à ${fmt(r.mult)}…)` : ''}.`}</p>
        <button class="lever ${more ? 'nxt' : 'end'}">${more ? `Partie suivante (${fin() + 1} / ${ROUNDS})` : 'Voir le bilan'}</button>
      </div>`;
    panel.querySelector('.nxt')?.addEventListener('click', betScreen);
    panel.querySelector('.end')?.addEventListener('click', showEnd);
  }

  function finishAll() {
    while (d.rounds.length < ROUNDS) d.rounds.push({ bet: 0, cards: [], mult: 1, state: 'skipped', ret: 0 });
    recount(); api.save(); showEnd();
  }
  function showEnd() {
    if (closed || q('.room-end')) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Terminus</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 3 parties</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Partie ${i + 1}</span><span>${r.state === 'skipped' ? '—' : r.state === 'cashed' ? `encaissé ${fmt(r.mult)}` : 'perdue'}</span><b>${r.state === 'skipped' ? '' : `${r.ret - r.bet >= 0 ? '+' : ''}${r.ret - r.bet}`}</b></li>`).join('')}</ul>
        <button class="lever end-btn">Descendre du train</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(list) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.hl-cards')?.getBoundingClientRect();
    if (!rr) return;
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = list[Math.floor(Math.random() * list.length)];
    w.style.setProperty('--y', `${rr.top - 6}px`);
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
    onClose?.(finished && fin() >= ROUNDS);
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
  d.rounds.forEach(pay);
  const r = cur();
  if (r) table(r);
  else if (fin() >= ROUNDS) { header(); showEnd(); }
  else {
    betScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
