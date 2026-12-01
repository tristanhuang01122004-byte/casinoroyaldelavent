// Jour 5 : « Le Salon privé » — table de baccarat, 3 manches.
// Toutes les cartes d'une manche sont tirées et payées AVANT l'animation.
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const ROUNDS = 3;
const SIDES = {
  joueur: { label: 'Joueur', mult: 2, pct: '44,6 %', pay: 'mise ×2' },
  banque: { label: 'Banque', mult: 1.95, pct: '45,9 %', pay: 'mise ×1,95' },
  egalite: { label: 'Égalité', mult: 9, pct: '9,5 %', pay: 'mise ×9' },
};
const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'V', 'D', 'R'];
const SUITS = ['♠', '♥', '♦', '♣'];
const val = (c) => (c.r >= 10 ? 0 : c.r); // r : 1..13
const tot = (h) => h.reduce((a, c) => a + val(c), 0) % 10;

const RULES = {
  title: 'Le baccarat',
  steps: [
    'Sur la table, deux mains s\'affrontent : <b>le Joueur</b> et <b>la Banque</b>. Ce ne sont ni toi ni la croupière : ce sont juste deux côtés sur lesquels parier.',
    'Avant la donne, tu paries sur la main qui va gagner : <b>Joueur</b>, <b>Banque</b> ou <b>Égalité</b>.',
    'Chaque main reçoit 2 cartes. Parfois une 3e : la croupière s\'en occupe toute seule, tu n\'as rien à faire.',
    '<b>La main la plus proche de 9 gagne.</b>',
    'Pour compter : l\'As vaut 1, les cartes de 2 à 9 valent leur chiffre, le 10 et les figures valent 0. Si le total dépasse 9, on ne garde que le dernier chiffre : 7 + 8 = 15 → <b>5</b>.',
    'Tu joues <b>3 manches</b>, avec une nouvelle mise à chaque fois.',
  ],
  example: '<p>Tu mises <b>10</b> sur <b>Joueur</b>. Le Joueur a 7, la Banque a 5 → le Joueur gagne, tu reçois <b>20 jetons</b> (tes 10 + 10 de gain).</p><p>Si la Banque avait gagné → tu perds tes 10 jetons.</p>',
  extra: '<p><b>Les gains</b> : Joueur → mise ×2 · Banque → mise ×1,95 · Égalité → mise ×9.</p><p><b>Les chances</b> : Joueur gagne environ 45 fois sur 100, Banque 46 fois sur 100, Égalité 10 fois sur 100.</p><p>S\'il y a égalité et que tu avais parié Joueur ou Banque, <b>ta mise t\'est rendue</b>.</p>',
};

// Règle officielle de la 3e carte (punto banco).
function deal(randInt) {
  const draw = () => ({ r: randInt(13) + 1, s: randInt(4) });
  const p = [draw(), draw()], b = [draw(), draw()];
  const natural = tot(p) >= 8 || tot(b) >= 8;
  let p3 = null;
  if (!natural) {
    if (tot(p) <= 5) { p3 = draw(); p.push(p3); }
    const bt = tot(b);
    let bDraw;
    if (!p3) bDraw = bt <= 5;
    else {
      const v = val(p3);
      bDraw = bt <= 2 || (bt === 3 && v !== 8) || (bt === 4 && v >= 2 && v <= 7) || (bt === 5 && v >= 4 && v <= 7) || (bt === 6 && (v === 6 || v === 7));
    }
    if (bDraw) b.push(draw());
  }
  const tp = tot(p), tb = tot(b);
  return { p, b, natural, winner: tp > tb ? 'joueur' : tb > tp ? 'banque' : 'egalite' };
}
function payout(side, bet, winner) {
  if (winner === 'egalite' && side !== 'egalite') return bet; // mise rendue
  if (side !== winner) return 0;
  return bet + Math.floor(bet * (SIDES[side].mult - 1));
}

export const d5 = {
  title: 'Le baccarat',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const over = d.rounds.length >= ROUNDS;
    const draw = () => {
      el.innerHTML = `
        <div class="bc-teaser">
          <div class="bc-mini"><span>A<i>♠</i></span><span class="red">9<i>♥</i></span></div>
          <p class="lead">${over ? `Bilan des 3 manches : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : d.rounds.length ? `Manche ${d.rounds.length + 1} sur ${ROUNDS} : le salon t'attend.`
            : 'Un salon privé t\'attend, avec une table de cartes. Tu paries sur la main qui sera la plus proche de 9. <b>3 manches.</b>'}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.rounds.length ? 'Retourner au salon' : 'Entrer dans le salon privé'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (d.rounds.length >= ROUNDS) return api.complete();
        unlockAudio();
        openSalon({ api, onClose: (done) => (done ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function cardHTML(c, i) {
  const red = c.s === 1 || c.s === 2;
  return `<div class="bcard" style="--i:${i}"><div class="bc-in">
    <div class="bc-back"></div>
    <div class="bc-front ${red ? 'red' : ''}"><span class="bc-r">${RANKS[c.r - 1]}</span><span class="bc-s">${SUITS[c.s]}</span><span class="bc-v">= ${val(c)}</span></div>
  </div></div>`;
}

/* ───────────── La salle ───────────── */
function openSalon({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  const room = document.createElement('div');
  room.className = 'room salon';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill sl-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="sl-title">Le Salon privé</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="sl-table">
      <div class="sl-hand" data-h="joueur"><div class="sl-name">Joueur</div><div class="sl-cards"></div><div class="sl-tot"></div></div>
      <div class="sl-vs">contre</div>
      <div class="sl-hand" data-h="banque"><div class="sl-name">Banque</div><div class="sl-cards"></div><div class="sl-tot"></div></div>
    </div>
    <div class="sl-msg" aria-live="polite"></div>
    <div class="sl-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.sl-panel'), msg = q('.sl-msg');
  let closed = false, busy = false;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const recount = () => { d.net = d.rounds.reduce((a, r) => a + r.ret - r.bet, 0); };
  const header = (n) => { q('.sl-round').innerHTML = `Manche <b>${n}</b> / ${ROUNDS}`; };

  function clearTable() {
    room.querySelectorAll('.sl-cards').forEach((c) => { c.innerHTML = ''; });
    room.querySelectorAll('.sl-tot').forEach((t) => { t.textContent = ''; t.className = 'sl-tot'; });
    room.querySelectorAll('.sl-hand').forEach((h) => h.classList.remove('win', 'lose', 'bet'));
  }

  // ── Écran de mise (à part) ──
  function betScreen() {
    header(d.rounds.length + 1);
    clearTable();
    room.classList.add('betting');
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    d.side ||= 'joueur';
    const last = d.rounds[d.rounds.length - 1];
    msg.innerHTML = last ? `Manche précédente : ${last.winner === 'egalite' ? 'égalité' : `${SIDES[last.winner].label} a gagné`} (${tot(last.p)} contre ${tot(last.b)}).` : 'Choisis ta mise, puis la main qui va gagner.';
    panel.innerHTML = `
      <div class="sl-bet">
        ${max < 1 ? `<p class="sl-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button>` : `
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <div class="sl-sides">${Object.entries(SIDES).map(([k, s]) => `
          <button class="sl-side ${d.side === k ? 'on' : ''}" data-s="${k}">
            <b>${s.label}</b><span>${s.pay}</span><small>${s.pct} de chances</small>
          </button>`).join('')}
        </div>
        <p class="sl-note">Si tu as raison : <b>${payout(d.side, d.pick, d.side)} jetons</b> (ta mise comprise).${d.side !== 'egalite' ? ' En cas d\'égalité, ta mise t\'est rendue.' : ''}</p>
        <button class="lever go-deal">Distribuer les cartes</button>`}
      </div>`;
    panel.querySelectorAll('.chip-btn').forEach((b) => b.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +b.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); betScreen(); });
    panel.querySelectorAll('.sl-side').forEach((b) => b.onclick = () => { d.side = b.dataset.s; tone(880, 0.08, { type: 'triangle', vol: 0.06 }); betScreen(); });
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betScreen(); });
    panel.querySelector('.stop')?.addEventListener('click', finishAll);
    panel.querySelector('.go-deal')?.addEventListener('click', () => { unlockAudio(); play(); });
  }

  // ── Une manche ──
  function play() {
    if (busy) return;
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    if (max < 1) return betScreen();
    busy = true;
    const bet = Math.max(1, Math.min(max, d.pick));
    const res = deal(api.randInt);
    const ret = payout(d.side, bet, res.winner);
    const r = { bet, side: d.side, ...res, ret, paid: false };
    d.rounds.push(r);
    d.started = true;
    api.debit(bet, `Jour 5 : baccarat, manche ${d.rounds.length} : ${bet} sur ${SIDES[r.side].label}`, api.n);
    recount();
    api.save();
    animate(r);
  }

  function animate(r) {
    room.classList.remove('betting');
    clearTable();
    q(`.sl-hand[data-h="${r.side === 'egalite' ? 'none' : r.side}"]`)?.classList.add('bet');
    panel.innerHTML = `<div class="sl-yourbet">Ton pari : <b>${r.bet}</b> sur <b>${SIDES[r.side].label}</b> · ${SIDES[r.side].pct} de chances</div>`;
    msg.textContent = 'La croupière distribue…';
    api.refresh();
    const P = q('.sl-hand[data-h="joueur"] .sl-cards'), B = q('.sl-hand[data-h="banque"] .sl-cards');
    const put = (zone, c, i) => { zone.insertAdjacentHTML('beforeend', cardHTML(c, i)); tone(700, 0.06, { type: 'triangle', vol: 0.06, slide: 0.6 }); return zone.lastElementChild; };
    const flip = (el) => { el.classList.add('up'); tone(1300, 0.05, { vol: 0.07 }); api.haptic(10); };
    const showTot = (who, h, final) => {
      const t = q(`.sl-hand[data-h="${who}"] .sl-tot`);
      const sum = h.reduce((a, c) => a + val(c), 0);
      t.innerHTML = `${sum >= 10 ? `<small>${sum} → </small>` : ''}<b>${sum % 10}</b>`;
      t.classList.add('show');
      if (final) t.classList.add('final');
    };
    let t = 300;
    const cards = [];
    later(() => cards.push(put(P, r.p[0], 0)), t); t += 450;
    later(() => cards.push(put(B, r.b[0], 0)), t); t += 450;
    later(() => cards.push(put(P, r.p[1], 1)), t); t += 450;
    later(() => cards.push(put(B, r.b[1], 1)), t); t += 900;
    later(() => { msg.textContent = 'Les cartes du Joueur…'; flip(cards[0]); }, t); t += 900;
    later(() => { flip(cards[2]); showTot('joueur', r.p.slice(0, 2)); }, t); t += 1300;
    later(() => { msg.textContent = 'Les cartes de la Banque…'; flip(cards[1]); }, t); t += 900;
    later(() => { flip(cards[3]); showTot('banque', r.b.slice(0, 2)); }, t); t += 1300;
    later(() => whisper(['ça se joue à rien…', 'allez…', 'proche de 9…', 'la croupière sourit…']), 1200);
    if (r.natural) later(() => { msg.innerHTML = 'Un 8 ou un 9 d\'entrée : <b>personne ne tire</b>.'; }, t), t += 1400;
    if (r.p.length === 3) {
      later(() => { msg.innerHTML = `Le Joueur a ${tot(r.p.slice(0, 2))} : il tire une <b>3e carte</b>…`; drumroll(1.3); }, t); t += 400;
      later(() => { const c = put(P, r.p[2], 2); later(() => { flip(c); showTot('joueur', r.p); }, 1000); }, t); t += 2100;
    }
    if (r.b.length === 3) {
      later(() => { msg.innerHTML = 'La Banque tire une <b>3e carte</b>…'; drumroll(1.3); }, t); t += 400;
      later(() => { const c = put(B, r.b[2], 2); later(() => { flip(c); showTot('banque', r.b); }, 1000); }, t); t += 2100;
    }
    later(() => result(r), t + 300);
  }

  function pay(r) {
    if (r.paid !== false) return;
    r.paid = true;
    if (r.ret) api.credit(r.ret, `Jour 5 : baccarat, manche ${d.rounds.indexOf(r) + 1} : ${r.ret === r.bet && r.winner === 'egalite' && r.side !== 'egalite' ? 'mise rendue (égalité)' : 'gagné'}`, api.n);
    api.save();
  }
  function result(r) {
    pay(r);
    const tp = tot(r.p), tb = tot(r.b);
    showFinal('joueur', tp, r.winner); showFinal('banque', tb, r.winner);
    const won = r.side === r.winner;
    const pushed = r.winner === 'egalite' && r.side !== 'egalite';
    msg.innerHTML = `${r.winner === 'egalite' ? `<b>Égalité</b> ${tp} partout` : `<b>${SIDES[r.winner].label}</b> gagne, ${Math.max(tp, tb)} contre ${Math.min(tp, tb)}`}.`
      + (won ? ` Tu reçois <b>${r.ret} jetons</b>.` : pushed ? ' Ta mise t\'est rendue.' : ' Ta mise est perdue.');
    if (won) {
      sfx.win(r.side === 'egalite');
      api.haptic([25, 40, 25]);
      const rr = q(`.sl-hand[data-h="${r.winner}"]`)?.getBoundingClientRect() || q('.sl-table').getBoundingClientRect();
      fx.emit(rr.left + rr.width / 2, rr.top + rr.height / 2, r.side === 'egalite' ? 140 : 70, { speed: 8 });
    } else if (!pushed) { sfx.lose(); api.haptic([60, 40, 60]); }
    api.refresh();
    busy = false;
    const next = d.rounds.length < ROUNDS;
    panel.innerHTML = `<button class="lever ${next ? 'next' : 'end'}">${next ? `Manche suivante (${d.rounds.length + 1} / ${ROUNDS})` : 'Voir le bilan'}</button>`;
    panel.querySelector('.next')?.addEventListener('click', betScreen);
    panel.querySelector('.end')?.addEventListener('click', showEnd);
  }
  function showFinal(who, v, winner) {
    const h = q(`.sl-hand[data-h="${who}"]`);
    h.classList.add(winner === who || winner === 'egalite' ? 'win' : 'lose');
    h.querySelector('.sl-tot').classList.add('final');
  }

  function finishAll() { while (d.rounds.length < ROUNDS) d.rounds.push({ bet: 0, ret: 0, skipped: true, p: [], b: [] }); recount(); api.save(); showEnd(); }

  function showEnd() {
    if (closed || q('.room-end')) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan du salon</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 3 manches</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Manche ${i + 1}</span><span>${r.skipped ? '—' : `${SIDES[r.side].label} · ${tot(r.p)} / ${tot(r.b)}`}</span><b>${r.skipped ? '' : `${r.ret - r.bet >= 0 ? '+' : ''}${r.ret - r.bet}`}</b></li>`).join('')}</ul>
        <button class="lever end-btn">Sortir du salon</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(list) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const r = q('.sl-table').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = list[Math.floor(Math.random() * list.length)];
    w.style.setProperty('--y', `${r.top - 6}px`);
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
    onClose?.(finished && d.rounds.length >= ROUNDS);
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

  d.rounds.forEach(pay); // une manche interrompue est payée à la réouverture
  if (d.rounds.length >= ROUNDS) { header(ROUNDS); showEnd(); }
  else {
    betScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
