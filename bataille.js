// Jour 17, la table : « La Bataille » — carte contre carte face à Croupichaton, 5 manches.
// Les cartes sont tirées et enregistrées dès la mise (et dès le choix de la guerre) ; le gain est payé à la révélation.
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const DEALER = 'Croupichaton';
const MANCHES = 5;
const SUITS = ['♠', '♥', '♦', '♣'];
const RN = { 11: 'V', 12: 'D', 13: 'R', 14: 'A' };
const RNAME = { 11: 'Valet', 12: 'Dame', 13: 'Roi', 14: 'As' };
const rankTxt = (r) => RN[r] || String(r);
const rankName = (r) => RNAME[r] || String(r);
const sur100 = (n, tot) => Math.round((n / tot) * 100);

const RULES = {
  title: 'La bataille',
  steps: [
    'Tu choisis ta mise.',
    `${DEALER} te donne <b>une carte</b> et en prend une. L'<b>As</b> est la plus forte, le <b>2</b> la plus faible.`,
    'Ta carte est <b>plus forte</b> → tu gagnes : tu reçois <b>2 fois ta mise</b>.',
    'Sa carte est plus forte → tu perds ta mise.',
    '<b>Même valeur → égalité !</b> Tu choisis : <b>aller à la guerre</b> (tu remets la même mise) ou <b>abandonner</b> (tu récupères la moitié de ta mise).',
    'À la guerre, 3 cartes sont brûlées puis chacun reçoit une nouvelle carte. Si la tienne est <b>plus forte ou égale</b>, tu reçois <b>4 fois ta mise de départ</b>. Sinon, tu perds les deux mises.',
    `Tu as droit à <b>${MANCHES} manches</b>.`,
  ],
  example: '<p>Tu mises <b>10</b>. Tu as un Roi, elle a un 7 → tu reçois <b>20 jetons</b>.</p><p>Égalité, tu pars à la guerre : tu remets 10. Tu gagnes la guerre → tu reçois <b>40 jetons</b> (tu avais misé 20 en tout).</p>',
  extra: '<p><b>Les chances</b> : sur 100 manches, tu gagnes environ <b>47 fois</b>, tu perds environ 47 fois, et il y a environ <b>6 égalités</b>. Dès que ta carte est retournée, tes chances s\'affichent : avec un Roi, tu gagnes environ 86 fois sur 100.</p>',
};

export const d17 = {
  title: 'La bataille',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const draw = () => {
      const done = d.rounds.filter((r) => r.state === 'done').length;
      const over = done >= MANCHES;
      el.innerHTML = `
        <div class="ba-teaser">
          <div class="ba-mini"><span>R<i>♠</i></span><span class="red">R<i>♥</i></span></div>
          <p class="lead">${over ? `Bilan des 5 manches : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : d.rounds.length ? `Manche ${Math.min(done + 1, MANCHES)} sur ${MANCHES} : ${DEALER} t'attend de pied ferme.`
            : `Une salle d'armes, deux étendards, et ${DEALER} qui t'attend, un paquet de cartes à la main… <b>5 manches.</b>`}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.rounds.length ? 'Retourner au combat' : 'Entrer dans la salle d\'armes'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openArmes({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function cardHTML(c, cls = '') {
  const red = c && (c.s === 1 || c.s === 2);
  return `<div class="bcard ba-card ${cls}"><div class="bc-in"><div class="bc-back"></div>
    <div class="bc-front ${red ? 'red' : ''}">${c ? `<span class="bc-r">${rankTxt(c.r)}</span><span class="bc-s">${SUITS[c.s]}</span>` : ''}</div></div></div>`;
}

function openArmes({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  const room = document.createElement('div');
  room.className = 'room bataille';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="ba-banner l"><i>♠</i></div><div class="ba-banner r"><i>♥</i></div>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill ba-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="ba-title">La Bataille</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="ba-field">
      <div class="ba-side"><div class="ba-who">${DEALER}</div><div class="ba-slot chaton"></div></div>
      <div class="ba-burn"></div>
      <div class="ba-side"><div class="ba-slot moi"></div><div class="ba-who">Toi</div></div>
    </div>
    <div class="ba-live"></div>
    <div class="ba-msg" aria-live="polite"></div>
    <div class="ba-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.ba-panel'), msg = q('.ba-msg'), live = q('.ba-live');
  const slotC = q('.ba-slot.chaton'), slotT = q('.ba-slot.moi'), burn = q('.ba-burn');
  let closed = false, busy = false;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const done = () => d.rounds.filter((r) => r.state === 'done').length;
  const recount = () => { d.net = d.rounds.reduce((a, r) => a + (r.ret || 0) - (r.bet || 0) - (r.war ? r.bet : 0), 0); };
  const header = (n) => { q('.ba-round').innerHTML = `Manche <b>${Math.max(1, Math.min(n, MANCHES))}</b> / ${MANCHES}`; };
  const drawCards = (n, used = []) => {
    const out = [];
    const taken = new Set(used.map((c) => c.r * 4 + c.s));
    while (out.length < n) { const k = api.randInt(52); if (taken.has(k)) continue; taken.add(k); out.push({ r: 2 + Math.floor(k / 4), s: k % 4 }); }
    return out;
  };
  const oddsFor = (t, used) => {
    // chances que la carte de Chaton soit plus faible / égale / plus forte, parmi les cartes restantes
    let lo = 0, eq = 0, hi = 0;
    for (let k = 0; k < 52; k++) {
      const c = { r: 2 + Math.floor(k / 4), s: k % 4 };
      if (used.some((u) => u.r === c.r && u.s === c.s)) continue;
      if (c.r < t.r) lo++; else if (c.r === t.r) eq++; else hi++;
    }
    return { lo, eq, hi, tot: lo + eq + hi };
  };

  // ── Écran de mise (à part) ──
  function betScreen() {
    header(done() + 1);
    slotC.innerHTML = ''; slotT.innerHTML = ''; burn.innerHTML = '';
    live.innerHTML = '';
    room.classList.remove('war');
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    const last = [...d.rounds].reverse().find((r) => r.state === 'done');
    msg.innerHTML = last ? (last.ret > (last.war ? 2 : 1) * last.bet ? `Manche précédente : gagnée ! <b>+${last.ret - last.bet * (last.war ? 2 : 1)}</b>` : last.ret ? 'Manche précédente : abandon, moitié récupérée.' : 'Manche précédente : perdue…') : 'Carte contre carte. La plus forte gagne.';
    panel.innerHTML = max < 1 ? `
      <div class="ba-bet"><p class="ba-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button></div>` : `
      <div class="ba-bet">
        <div class="ba-cap">La table des paris · manche ${done() + 1} sur ${MANCHES}</div>
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="ba-note">Ta carte est plus forte : tu reçois <b>${d.pick * 2} jetons</b>. Plus faible : tu perds ${d.pick}. Égalité : la guerre !</p>
        <button class="lever go-deal">Distribuer</button>
      </div>`;
    panel.querySelectorAll('.chip-btn').forEach((b) => b.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +b.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); betScreen(); });
    panel.querySelector('.go-deal')?.addEventListener('click', start);
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betScreen(); });
    panel.querySelector('.stop')?.addEventListener('click', finishAll);
  }

  function start() {
    if (busy) return;
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    if (max < 1) return betScreen();
    unlockAudio();
    const bet = Math.max(1, Math.min(max, d.pick));
    const [t, c] = drawCards(2);
    const r = { bet, t, c, state: t.r === c.r ? 'tie' : 'reveal', ret: 0 };
    if (r.state === 'reveal') { r.ret = t.r > c.r ? bet * 2 : 0; r.paid = false; }
    d.rounds.push(r);
    d.started = true;
    api.debit(bet, `Jour 17 : bataille, manche ${d.rounds.length} : mise de ${bet}`, api.n);
    recount(); api.save(); api.refresh();
    duel(r);
  }

  // ── Révélation : ta carte d'abord, puis la sienne ──
  async function reveal(t, c, used, label) {
    slotT.innerHTML = cardHTML(t);
    slotC.innerHTML = cardHTML(c);
    tone(500, 0.06, { vol: 0.06 }); tone(560, 0.06, { vol: 0.06, delay: 0.15 });
    await wait(700);
    if (closed) return false;
    slotT.querySelector('.bcard').classList.add('up');
    tone(900, 0.08, { vol: 0.07 });
    await wait(600);
    if (closed) return false;
    const o = oddsFor(t, used);
    live.innerHTML = `<span>${label} : <b>${rankName(t.r)}</b></span><span>Tu gagnes <b>${sur100(o.lo + (label === 'Ta carte de guerre' ? o.eq : 0), o.tot)} fois sur 100</b>${label === 'Ta carte de guerre' ? '' : ` · égalité ${sur100(o.eq, o.tot)} fois sur 100`}</span>`;
    msg.innerHTML = `${DEALER} retourne sa carte…`;
    for (let i = 0; i < 22; i++) tone(90 + Math.random() * 30, 0.06, { type: 'triangle', vol: 0.11, delay: i * 0.09 });
    await wait(2200);
    if (closed) return false;
    slotC.querySelector('.bcard').classList.add('up', 'slam');
    tone(1200, 0.5, { type: 'sawtooth', vol: 0.06, slide: 0.3 });
    await wait(650);
    return !closed;
  }

  async function duel(r) {
    busy = true;
    header(d.rounds.indexOf(r) + 1);
    panel.innerHTML = '';
    burn.innerHTML = '';
    room.classList.remove('war');
    if (!r.whispered) { r.whispered = true; later(() => whisper(['que le meilleur gagne, mon chaton', 'montre-moi ce que t\'as, bébé', 'j\'ai une bonne carte… je crois', 'à l\'attaque bébou !']), 900); }
    if (!(await reveal(r.t, r.c, [r.t], 'Ta carte'))) return;
    if (r.t.r === r.c.r) return tie(r);
    end(r, r.t.r > r.c.r);
  }

  async function tie(r) {
    busy = false;
    room.classList.add('war');
    msg.innerHTML = '<b>Égalité !</b> On part à la guerre, bébé ?';
    [392, 392, 523].forEach((f, i) => tone(f, 0.2, { type: 'square', vol: 0.12, delay: i * 0.18 }));
    api.haptic([30, 40, 30]);
    const can = api.balance() >= r.bet;
    panel.innerHTML = `
      <div class="ba-bet">
        <p class="ba-note">À la guerre, tu remets <b>${r.bet}</b>. Ta carte plus forte ou égale : tu reçois <b>${r.bet * 4} jetons</b>. Sinon tu perds tout. Abandon : tu récupères <b>${Math.ceil(r.bet / 2)}</b>.</p>
        <button class="lever go-war" ${can ? '' : 'disabled'}>⚔ À la guerre ! (+${r.bet})</button>
        ${can ? '' : `<p class="ba-note">Il te manque des jetons pour la guerre.</p>${api.isTest() ? '<button class="lever ghost test-add">+100 jetons (test)</button>' : ''}`}
        <button class="lever ghost give">Abandonner (récupérer ${Math.ceil(r.bet / 2)})</button>
      </div>`;
    panel.querySelector('.go-war').onclick = () => goWar(r);
    panel.querySelector('.give').onclick = () => giveUp(r);
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); tie(r); });
  }

  async function goWar(r) {
    if (busy || r.state !== 'tie') return;
    busy = true;
    const [b1, b2, b3, t2, c2] = drawCards(5, [r.t, r.c]);
    r.war = { burn: [b1, b2, b3], t: t2, c: c2 };
    r.state = 'reveal';
    r.ret = t2.r >= c2.r ? r.bet * 4 : 0;
    r.paid = false;
    api.debit(r.bet, `Jour 17 : bataille, manche ${d.rounds.indexOf(r) + 1} : la guerre (+${r.bet})`, api.n);
    recount(); api.save(); api.refresh();
    warScene(r);
  }

  async function warScene(r) {
    busy = true;
    header(d.rounds.indexOf(r) + 1);
    room.classList.add('war');
    panel.innerHTML = '';
    slotT.innerHTML = cardHTML(r.t, 'up'); slotC.innerHTML = cardHTML(r.c, 'up');
    live.innerHTML = '';
    msg.innerHTML = '⚔ <b>La guerre !</b> Trois cartes brûlées…';
    sfx.lever();
    burn.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      await wait(450);
      if (closed) return;
      burn.insertAdjacentHTML('beforeend', '<i></i>');
      tone(200 - i * 30, 0.15, { type: 'sawtooth', vol: 0.1 });
    }
    await wait(600);
    if (closed) return;
    if (!(await reveal(r.war.t, r.war.c, [r.t, r.c, ...r.war.burn, r.war.t], 'Ta carte de guerre'))) return;
    end(r, r.war.t.r >= r.war.c.r);
  }

  function giveUp(r) {
    if (busy || r.state !== 'tie') return;
    r.state = 'reveal';
    r.ret = Math.ceil(r.bet / 2);
    r.gaveUp = true;
    r.paid = false;
    recount(); api.save();
    end(r, false);
  }

  function pay(r) {
    if (r.paid !== false) return;
    r.paid = true;
    r.state = 'done';
    if (r.ret) api.credit(r.ret, r.gaveUp ? 'Jour 17 : bataille, abandon (moitié rendue)' : `Jour 17 : bataille gagnée${r.war ? ' à la guerre' : ''}`, api.n);
    recount(); api.save();
  }

  async function end(r, win) {
    pay(r); api.refresh();
    const box = q('.ba-field').getBoundingClientRect();
    const staked = r.bet * (r.war ? 2 : 1);
    if (r.gaveUp) {
      msg.innerHTML = `Tu abandonnes : tu récupères <b>${r.ret}</b>.`;
      tone(300, 0.3, { type: 'triangle', vol: 0.15, slide: 0.8 });
    } else if (win) {
      msg.innerHTML = `${r.war ? '<b>Guerre gagnée !</b>' : '<b>Gagné !</b>'} Tu reçois <b>${r.ret} jetons</b> (+${r.ret - staked}).`;
      live.innerHTML = `<div class="ba-big"><b>+${r.ret}</b><small>jetons</small></div>`;
      slotT.querySelector('.bcard')?.classList.add('win');
      sfx.win(!!r.war);
      api.haptic([25, 40, 25]);
      tone(140, 0.4, { type: 'triangle', vol: 0.25 });
      fx.emit(box.left + box.width / 2, box.bottom - 40, r.war ? 160 : 70, { speed: 7 });
      if (r.war) { room.classList.add('flash'); later(() => room.classList.remove('flash'), 700); }
    } else {
      msg.innerHTML = `Sa carte est plus forte. Tu perds <b>${staked}</b>.`;
      slotC.querySelector('.bcard')?.classList.add('win');
      sfx.lose();
      api.haptic([60, 40, 60]);
    }
    await wait(1000);
    if (closed) return;
    busy = false;
    const more = done() < MANCHES;
    panel.innerHTML = `<div class="ba-bet"><button class="lever ${more ? 'nxt' : 'end'}">${more ? `Manche suivante (${done() + 1} / ${MANCHES})` : 'Voir le bilan'}</button></div>`;
    panel.querySelector('.nxt')?.addEventListener('click', betScreen);
    panel.querySelector('.end')?.addEventListener('click', showEnd);
  }

  function finishAll() {
    while (d.rounds.length < MANCHES) d.rounds.push({ skipped: true, state: 'done', bet: 0, ret: 0 });
    recount(); api.save(); showEnd();
  }
  function showEnd() {
    if (closed || q('.room-end')) return;
    const res = (r) => (r.skipped ? '—' : r.gaveUp ? 'abandon' : r.war ? (r.ret ? 'guerre gagnée' : 'guerre perdue') : `${rankName(r.t.r)} contre ${rankName(r.c.r)}`);
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan de la bataille</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 5 manches</div>
        <ul>${d.rounds.map((r, i) => { const v = r.ret - r.bet * (r.war ? 2 : 1); return `<li><span>Manche ${i + 1}</span><span>${res(r)}</span><b>${r.skipped ? '' : `${v >= 0 ? '+' : ''}${v}`}</b></li>`; }).join('')}</ul>
        <p>${d.net > 0 ? `${DEALER} baisse les armes : « Tu as gagné la guerre… et mon cœur, mon chaton. »` : `${DEALER} baisse les armes : « Viens dans mes bras bébé, on signe la paix. »`}</p>
        <button class="lever end-btn">Quitter la salle d'armes</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(list) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.ba-field').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = list[Math.floor(Math.random() * list.length)];
    w.style.setProperty('--y', `${rr.top + rr.height / 2}px`);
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
    onClose?.(finished && done() >= MANCHES);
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
  const open = d.rounds.find((r) => r.state !== 'done');
  if (open?.state === 'tie') { header(d.rounds.indexOf(open) + 1); slotT.innerHTML = cardHTML(open.t, 'up'); slotC.innerHTML = cardHTML(open.c, 'up'); tie(open); }
  else if (open?.gaveUp) { header(d.rounds.indexOf(open) + 1); slotT.innerHTML = cardHTML(open.t, 'up'); slotC.innerHTML = cardHTML(open.c, 'up'); end(open, false); }
  else if (open) (open.war ? warScene(open) : duel(open));
  else if (done() >= MANCHES) showEnd();
  else {
    betScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
