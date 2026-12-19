// Jour 18 : « Le Comptoir » — le 421, 3 parties de 3 lancers.
// Chaque lancer est tiré et enregistré avant l'animation ; le gain est payé quand il s'arrête.
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const DEALER = 'Croupichaton';
const PARTIES = 3;
const THROWS = 3;
const PAY = { first: 10, '421': 3, '111': 3, brelan: 1 };
const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] };

function cat(d) {
  const s = [...d].sort((a, b) => a - b).join('');
  if (s === '124') return '421';
  if (s === '111') return '111';
  if (d[0] === d[1] && d[1] === d[2]) return 'brelan';
  return 'rien';
}
const multFor = (d, nThrows) => { const c = cat(d); return c === '421' && nThrows === 1 ? PAY.first : (PAY[c] || 0); };
const catName = (d, nThrows) => {
  const c = cat(d);
  if (c === '421') return nThrows === 1 ? '4-2-1 du premier coup' : '4-2-1';
  if (c === '111') return 'trois As';
  if (c === 'brelan') return `brelan de ${d[0]}`;
  return 'rien';
};
const show = (d) => [...d].sort((a, b) => b - a).join('-');
const fmtM = (m) => (m === 1 ? 'mise rendue' : `×${m}`);

const RULES = {
  title: 'Le 421',
  steps: [
    'Tu choisis ta mise.',
    'Tu lances <b>3 dés</b> avec le gobelet. Tu as droit à <b>3 lancers</b>.',
    'Entre deux lancers, <b>touche les dés que tu veux garder</b> : seuls les autres sont relancés.',
    'Tu peux <b>t\'arrêter quand tu veux</b>. C\'est ta combinaison finale qui compte.',
    '<b>4-2-1 du premier coup → ×10</b>. 4-2-1 → ×3. Trois As (1-1-1) → ×3. Brelan (3 dés pareils) → mise rendue. Sinon, tu perds ta mise.',
    `Tu as droit à <b>${PARTIES} parties</b>. ×10 c'est le maximum.`,
  ],
  example: '<p>Tu mises <b>10</b>. 1er lancer : 4-2-6. Tu gardes le 4 et le 2, tu relances le 6… qui fait 1 : <b>4-2-1 !</b> Tu reçois <b>30 jetons</b>.</p><p>Tu t\'arrêtes sur 5-5-5 → tu récupères tes 10. Sur 3-5-6 → tu perds tes 10.</p>',
  extra: '<p><b>Les chances</b> : 4-2-1 du premier coup, c\'est <b>1 chance sur 36</b> (3 %). En jouant bien tes 3 lancers, tu finis avec un 4-2-1 environ <b>23 fois sur 100</b>. Avant chaque lancer, tes chances s\'affichent en direct.</p>',
};

export const d18 = {
  title: 'Le 421',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const draw = () => {
      const done = d.rounds.filter((r) => r.done && r.paid !== false).length;
      const over = done >= PARTIES;
      el.innerHTML = `
        <div class="qd-teaser">
          <div class="qd-mini">${dieHTML(4)}${dieHTML(2)}${dieHTML(1)}</div>
          <p class="lead">${over ? `Bilan des 3 parties : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : d.rounds.length ? `Partie ${Math.min(done + 1, PARTIES)} sur ${PARTIES} : le gobelet t'attend sur le zinc.`
            : `Un vieux bistrot, un comptoir en zinc, une ardoise, et ${DEALER} derrière le bar… <b>3 parties.</b>`}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.rounds.length ? 'Retourner au comptoir' : 'Pousser la porte du bistrot'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openComptoir({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function dieHTML(v, cls = '') {
  return `<span class="qd-die ${cls}" data-v="${v}">${Array.from({ length: 9 }, (_, i) => `<i class="${PIPS[v]?.includes(i + 1) ? 'on' : ''}"></i>`).join('')}</span>`;
}

function openComptoir({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  const room = document.createElement('div');
  room.className = 'room comptoir';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="qd-lamps"><i></i><i></i><i></i></div>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill qd-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="qd-title">Le Comptoir</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="qd-slate">
      <div data-k="first"><span>4-2-1 du 1er coup</span><b>×10</b></div>
      <div data-k="421"><span>4-2-1</span><b>×3</b></div>
      <div data-k="111"><span>Trois As</span><b>×3</b></div>
      <div data-k="brelan"><span>Brelan</span><b>mise rendue</b></div>
    </div>
    <div class="qd-piste"><div class="qd-dice"></div><div class="qd-cup"></div></div>
    <div class="qd-live"></div>
    <div class="qd-msg" aria-live="polite"></div>
    <div class="qd-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.qd-panel'), msg = q('.qd-msg'), live = q('.qd-live'), diceEl = q('.qd-dice'), cup = q('.qd-cup');
  let closed = false, busy = false;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const finished = () => d.rounds.filter((r) => r.done && r.paid !== false).length;
  const cur = () => d.rounds.find((r) => !r.done && !r.skipped);
  const recount = () => { d.net = d.rounds.reduce((a, r) => a + (r.ret || 0) - (r.bet || 0), 0); };
  const header = (n) => { q('.qd-round').innerHTML = `Partie <b>${Math.max(1, Math.min(n, PARTIES))}</b> / ${PARTIES}`; };
  const slate = (k) => room.querySelectorAll('.qd-slate > div').forEach((x) => x.classList.toggle('hit', x.dataset.k === k));
  const slateKey = (dv, n) => { const c = cat(dv); return c === '421' && n === 1 ? 'first' : c === 'rien' ? '' : c; };

  // chances du prochain lancer, selon les dés gardés
  function odds(dv, held) {
    const free = [0, 1, 2].filter((i) => !held[i]);
    let n421 = 0, win = 0, tot = 0;
    const rec = (k, arr) => {
      if (k === free.length) { tot++; const c = cat(arr); if (c === '421') n421++; if (c !== 'rien') win++; return; }
      for (let v = 1; v <= 6; v++) { const a = [...arr]; a[free[k]] = v; rec(k + 1, a); }
    };
    rec(0, [...dv]);
    return { p421: n421 / tot, pwin: win / tot };
  }
  const pc = (p) => (p > 0 && p < 0.01 ? 'moins de 1 %' : `${Math.round(p * 100)} %`);

  // ── Écran de mise (à part) ──
  function betScreen() {
    header(finished() + 1);
    slate('');
    cup.className = 'qd-cup';
    diceEl.innerHTML = '';
    live.innerHTML = '';
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    const last = [...d.rounds].reverse().find((r) => r.done && !r.skipped);
    msg.innerHTML = last ? (last.ret > last.bet ? `Partie précédente : gagnée ! <b>+${last.ret - last.bet}</b>` : last.ret ? 'Partie précédente : mise rendue.' : 'Partie précédente : perdue…') : 'Trois dés, trois lancers. Vise le 4-2-1.';
    panel.innerHTML = max < 1 ? `
      <div class="qd-bet"><p class="qd-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button></div>` : `
      <div class="qd-bet">
        <div class="qd-cap">La table des paris · partie ${finished() + 1} sur ${PARTIES}</div>
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="qd-note">4-2-1 du premier coup : <b>${d.pick * 10} jetons</b>. 4-2-1 ou trois As : <b>${d.pick * 3}</b>. Brelan : mise rendue. Sinon tu perds ${d.pick}.</p>
        <button class="lever go-roll">Prendre le gobelet</button>
      </div>`;
    panel.querySelectorAll('.chip-btn').forEach((b) => b.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +b.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); betScreen(); });
    panel.querySelector('.go-roll')?.addEventListener('click', start);
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betScreen(); });
    panel.querySelector('.stop')?.addEventListener('click', finishAll);
  }

  function start() {
    if (busy) return;
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    if (max < 1) return betScreen();
    unlockAudio();
    const bet = Math.max(1, Math.min(max, d.pick));
    const r = { bet, throws: [], held: [false, false, false], ret: 0 };
    d.rounds.push(r);
    d.started = true;
    api.debit(bet, `Jour 18 : 421, partie ${d.rounds.length} : mise de ${bet}`, api.n);
    recount(); api.save(); api.refresh();
    roll(r);
  }

  // ── Un lancer ──
  async function roll(r) {
    if (busy) return;
    busy = true;
    const prev = r.throws.at(-1);
    const held = prev ? r.held : [false, false, false];
    const dv = [0, 1, 2].map((i) => (prev && held[i] ? prev[i] : 1 + api.randInt(6)));
    r.throws.push(dv);
    r.heldAt = [...(r.heldAt || []), [...held]];
    r.held = [false, false, false];
    const n = r.throws.length;
    if (n >= THROWS || (n === 1 && cat(dv) === '421')) { r.done = true; r.mult = multFor(dv, n); r.ret = Math.floor(r.bet * r.mult); r.paid = false; }
    recount(); api.save();
    await animateThrow(r, held);
    if (closed) return;
    busy = false;
    if (r.done) return reveal(r);
    choose(r);
  }

  async function animateThrow(r, held) {
    const n = r.throws.length, dv = r.throws[n - 1], prev = r.throws[n - 2];
    header(d.rounds.indexOf(r) + 1);
    panel.innerHTML = '';
    slate('');
    // les dés gardés restent sur la piste, les autres partent dans le gobelet
    diceEl.innerHTML = [0, 1, 2].map((i) => (prev && held[i] ? dieHTML(prev[i], 'kept') : '<span class="qd-die ghost"></span>')).join('');
    msg.innerHTML = n === 1 ? `${DEALER} te tend le gobelet…` : `Lancer ${n} sur ${THROWS}…`;
    if (n === 2 && !r.whispered) { r.whispered = true; later(() => whisper(['allez, secoue bébé', 'garde le 4, je dis ça je dis rien', 't\'as les mains qui tremblent ou quoi ?', 'je regarde pas, promis']), 300); }
    cup.className = 'qd-cup shake';
    for (let i = 0; i < 14; i++) tone(700 + Math.random() * 500, 0.03, { type: 'square', vol: 0.05, delay: i * 0.1 });
    api.haptic([10, 40, 10, 40, 10]);
    await wait(1500);
    if (closed) return;
    cup.className = 'qd-cup slam';
    tone(90, 0.25, { type: 'triangle', vol: 0.3 });
    api.haptic(40);
    await wait(500);
    if (closed) return;
    cup.className = 'qd-cup lift';
    msg.innerHTML = 'Le gobelet se soulève…';
    for (let i = 0; i < 3; i++) {
      if (prev && held[i]) continue;
      await wait(420);
      if (closed) return;
      const slot = diceEl.children[i];
      slot.outerHTML = dieHTML(dv[i], 'land');
      tone(500 + dv[i] * 90, 0.07, { vol: 0.08 });
    }
    await wait(500);
  }

  function paintChoice(r) {
    const dv = r.throws.at(-1);
    diceEl.innerHTML = dv.map((v, i) => dieHTML(v, r.held[i] ? 'held' : '')).join('');
    diceEl.querySelectorAll('.qd-die').forEach((el, i) => el.onclick = () => {
      if (busy) return;
      r.held[i] = !r.held[i];
      tone(r.held[i] ? 900 : 600, 0.05, { vol: 0.06 });
      api.save();
      choose(r);
    });
  }

  function choose(r) {
    const n = r.throws.length, dv = r.throws.at(-1), left = THROWS - n;
    header(d.rounds.indexOf(r) + 1);
    paintChoice(r);
    const m = multFor(dv, n);
    slate(slateKey(dv, n));
    const o = odds(dv, r.held);
    const allHeld = r.held.every(Boolean);
    live.innerHTML = `<span>Tu as : <b>${show(dv)}</b> · ${catName(dv, n)}${m ? ` → <b>${fmtM(m)}</b>` : ''}</span>
      <span>${allHeld ? 'Tu gardes tout : rien à relancer.' : `Si tu relances : 4-2-1 → <b>${pc(o.p421)}</b> · gagnant → <b>${pc(o.pwin)}</b>`}</span>`;
    msg.innerHTML = 'Touche les dés à <b>garder</b>, puis relance.';
    panel.innerHTML = `
      <div class="qd-bet">
        <button class="lever go-again" ${allHeld ? 'disabled' : ''}>Relancer ${3 - r.held.filter(Boolean).length} dé${3 - r.held.filter(Boolean).length > 1 ? 's' : ''} (${left} lancer${left > 1 ? 's' : ''} restant${left > 1 ? 's' : ''})</button>
        <button class="lever ghost go-stop">Je m'arrête : ${m ? `${Math.floor(r.bet * m)} jetons` : 'je perds ma mise'}</button>
      </div>`;
    panel.querySelector('.go-again').onclick = () => roll(r);
    panel.querySelector('.go-stop').onclick = () => stop(r);
  }

  function stop(r) {
    if (busy || r.done) return;
    const n = r.throws.length, dv = r.throws.at(-1);
    r.done = true; r.mult = multFor(dv, n); r.ret = Math.floor(r.bet * r.mult); r.paid = false;
    recount(); api.save();
    reveal(r);
  }

  function pay(r) {
    if (r.paid !== false) return;
    r.paid = true;
    if (r.ret) api.credit(r.ret, `Jour 18 : 421, ${catName(r.throws.at(-1), r.throws.length)} (${fmtM(r.mult)})`, api.n);
    recount(); api.save();
  }

  async function reveal(r) {
    busy = true;
    header(d.rounds.indexOf(r) + 1);
    const n = r.throws.length, dv = r.throws.at(-1);
    diceEl.innerHTML = dv.map((v) => dieHTML(v)).join('');
    panel.innerHTML = '';
    live.innerHTML = '';
    msg.innerHTML = 'Et ça donne…';
    for (let i = 0; i < 12; i++) tone(90 + Math.random() * 30, 0.06, { type: 'triangle', vol: 0.11, delay: i * 0.08 });
    await wait(1100);
    if (closed) return;
    pay(r); api.refresh();
    slate(slateKey(dv, n));
    const box = q('.qd-piste').getBoundingClientRect();
    if (r.mult > 1) {
      diceEl.classList.add('win');
      live.innerHTML = `<div class="qd-big"><small>${catName(dv, n)} · ${fmtM(r.mult)}</small><b>+${r.ret}</b></div>`;
      msg.innerHTML = `Tu reçois <b>${r.ret} jetons</b> (+${r.ret - r.bet}).`;
      sfx.win(r.mult >= 10);
      api.haptic([25, 40, 25]);
      tone(140, 0.4, { type: 'triangle', vol: 0.25 });
      fx.emit(box.left + box.width / 2, box.top + box.height / 2, r.mult >= 10 ? 180 : 80, { speed: 7 });
      if (r.mult >= 3) { room.classList.add('flash'); later(() => room.classList.remove('flash'), 700); }
    } else if (r.mult === 1) {
      msg.innerHTML = `${catName(dv, n)} : tu récupères ta mise de <b>${r.bet}</b>.`;
      tone(600, 0.2, { vol: 0.1 });
    } else {
      msg.innerHTML = `${show(dv)} : rien. Tu perds ta mise de <b>${r.bet}</b>.`;
      sfx.lose();
      api.haptic([60, 40, 60]);
    }
    await wait(1000);
    diceEl.classList.remove('win');
    if (closed) return;
    busy = false;
    const more = finished() < PARTIES;
    panel.innerHTML = `<div class="qd-bet"><button class="lever ${more ? 'nxt' : 'end'}">${more ? `Partie suivante (${finished() + 1} / ${PARTIES})` : 'Voir le bilan'}</button></div>`;
    panel.querySelector('.nxt')?.addEventListener('click', betScreen);
    panel.querySelector('.end')?.addEventListener('click', showEnd);
  }

  function finishAll() {
    while (d.rounds.length < PARTIES) d.rounds.push({ skipped: true, done: true, bet: 0, ret: 0 });
    recount(); api.save(); showEnd();
  }
  function showEnd() {
    if (closed || q('.room-end')) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan du comptoir</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 3 parties</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Partie ${i + 1}</span><span>${r.skipped ? '—' : show(r.throws.at(-1))}</span><b>${r.skipped ? '' : `${r.ret - r.bet >= 0 ? '+' : ''}${r.ret - r.bet}`}</b></li>`).join('')}</ul>
        <p>${d.net > 0 ? `${DEALER} essuie le comptoir : « Bon… t'as dévalisé mon comptoir, mon chaton. »` : `${DEALER} essuie le comptoir : « Les dés, c'est pas ton truc, bébou. Heureusement t'as d'autres talents. »`}</p>
        <button class="lever end-btn">Quitter le bistrot</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(list) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.qd-piste').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = list[Math.floor(Math.random() * list.length)];
    w.style.setProperty('--y', `${rr.top + 4}px`);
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
    onClose?.(fin && finished() >= PARTIES);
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
  const unpaid = d.rounds.find((r) => r.done && r.paid === false);
  const open = cur();
  if (unpaid) reveal(unpaid);
  else if (open && open.throws.length) choose(open);
  else if (open) roll(open);
  else if (finished() >= PARTIES) showEnd();
  else {
    betScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
