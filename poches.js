// Jour 21, la table : « Vide tes poches » — quitte ou double porte-bonheur, 3 séries de 5 poches max.
// À chaque poche : 1 chance sur 2 (tirée et enregistrée au moment du choix). Le gain est payé à l'encaissement.
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const DEALER = 'Croupichaton';
const SERIES = 3;
const STEPS = 5;
// multiplicateur après k porte-bonheur : 0,95 × 2^k
const MULT = [1, 1.9, 3.8, 7.6, 15.2, 30.4];
const CHARMS = ['🍀', '🐞', '7️⃣', '🌈', '⭐', '🪙'];
const fmt = (m) => `×${m.toLocaleString('fr-FR')}`;
const pct = (k) => Math.round(100 / 2 ** k);

const RULES = {
  title: 'Vide tes poches',
  steps: [
    'Tu choisis ta mise.',
    `${DEALER} te tend une veste avec <b>2 poches</b>. Dans l'une, il y a un <b>porte-bonheur</b>. L'autre est <b>trouée</b>.`,
    '<b>Touche une poche</b> pour la vider.',
    '<b>Porte-bonheur</b> → ton gain double presque : ×1,9, puis ×3,8, ×7,6, ×15,2 et ×30,4 à la 5e poche.',
    '<b>Poche trouée</b> → la série s\'arrête et tu perds ta mise.',
    'Après chaque porte-bonheur, tu choisis : <b>vider une autre poche</b> ou <b>encaisser</b>. 5 poches, c\'est le maximum : tu encaisses automatiquement.',
    `Tu as droit à <b>${SERIES} séries</b>.`,
  ],
  example: '<p>Tu mises <b>10</b>. Porte-bonheur, porte-bonheur : tu es à ×3,8. Tu encaisses → tu reçois <b>38 jetons</b>.</p><p>Si tu continues et que la poche est trouée → tu perds tes 10.</p>',
  extra: '<p><b>Les chances</b> : à chaque poche, c\'est <b>1 chance sur 2</b> (50 %). Trouver 2 porte-bonheur d\'affilée : 25 fois sur 100. Les 5 d\'affilée : environ <b>3 fois sur 100</b>.</p>',
};

export const d21 = {
  title: 'Vide tes poches',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const draw = () => {
      const done = d.rounds.filter((r) => r.over && r.paid !== false).length;
      const over = done >= SERIES;
      el.innerHTML = `
        <div class="vt-teaser">
          <div class="pn-mini">🍀</div>
          <p class="lead">${over ? `Bilan des 3 séries : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : d.rounds.length ? `Série ${Math.min(done + 1, SERIES)} sur ${SERIES} : il reste des poches à vider.`
            : `Un trèfle, une coccinelle, un 7… ${DEALER} a caché des porte-bonheur. <b>3 séries.</b>`}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.rounds.length ? 'Retourner à la table' : 'Entrer dans le salon porte-bonheur'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openPoches({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function openPoches({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  const room = document.createElement('div');
  room.className = 'room lucky';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="vt-deco">${Array.from({ length: 14 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--y:${(i * 53) % 100}%;--r:${i * 47}deg">${['🍀', '🐞', '⭐', '🍀', '7'][i % 5]}</i>`).join('')}</div>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill vt-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="vt-title">Vide tes poches</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="pn-ladder vt-ladder">${MULT.slice(1).map((m, i) => `<span data-i="${i + 1}">${fmt(m)}</span>`).join('')}</div>
    <div class="vt-coat">
      <div class="vt-collar"></div>
      <button class="vt-pocket l" data-s="0"><span class="vt-out"></span></button>
      <button class="vt-pocket r" data-s="1"><span class="vt-out"></span></button>
      <div class="vt-buttons"><i></i><i></i><i></i></div>
    </div>
    <div class="vt-live"></div>
    <div class="pn-msg vt-msg" aria-live="polite"></div>
    <div class="pn-panel vt-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.vt-panel'), msg = q('.vt-msg'), live = q('.vt-live');
  const pockets = [...room.querySelectorAll('.vt-pocket')];
  let closed = false, busy = false;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const finished = () => d.rounds.filter((r) => r.over && r.paid !== false).length;
  const cur = () => d.rounds.find((r) => !r.over && !r.skipped);
  const hits = (r) => r.picks.filter((p) => p.hit).length;
  const recount = () => { d.net = d.rounds.reduce((a, r) => a + (r.ret || 0) - (r.bet || 0), 0); };
  const header = (n) => { q('.vt-round').innerHTML = `Série <b>${Math.max(1, Math.min(n, SERIES))}</b> / ${SERIES}`; };
  const ladder = (k) => room.querySelectorAll('.vt-ladder span').forEach((s) => { s.classList.toggle('done', +s.dataset.i <= k); s.classList.toggle('next', +s.dataset.i === k + 1); });
  const resetCoat = () => pockets.forEach((p) => { p.className = `vt-pocket ${p.dataset.s === '0' ? 'l' : 'r'}`; p.querySelector('.vt-out').textContent = ''; });

  // ── La table des paris (écran à part) ──
  function betScreen() {
    room.classList.add('betting');
    room.classList.remove('picking');
    header(finished() + 1);
    ladder(0); resetCoat();
    live.innerHTML = '';
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    const last = [...d.rounds].reverse().find((r) => r.over && !r.skipped);
    msg.innerHTML = last ? (last.ret ? `Série précédente : encaissée ! <b>+${last.ret - last.bet}</b>` : 'Série précédente : poche trouée…') : 'Trouve les porte-bonheur… et encaisse avant la poche trouée.';
    panel.innerHTML = max < 1 ? `
      <div class="pn-bet vt-bet"><p class="pn-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button></div>` : `
      <div class="pn-bet vt-bet">
        <div class="pn-cap">La table des paris · série ${finished() + 1} sur ${SERIES}</div>
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="pn-note">Chaque porte-bonheur fait monter ton gain (1 → <b>${Math.floor(d.pick * MULT[1])}</b>, 5 → <b>${Math.floor(d.pick * MULT[5])}</b>). Une poche trouée : tu perds ${d.pick}.</p>
        <button class="lever go-start">Prendre la veste</button>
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
    const r = { bet, picks: [], ret: 0, over: false };
    d.rounds.push(r);
    d.started = true;
    api.debit(bet, `Jour 21 : vide tes poches, série ${d.rounds.length} : mise de ${bet}`, api.n);
    recount(); api.save(); api.refresh();
    choose(r);
  }

  function choose(r) {
    const k = hits(r);
    room.classList.remove('betting');
    room.classList.add('picking');
    header(d.rounds.indexOf(r) + 1);
    ladder(k); resetCoat();
    live.innerHTML = `<span>Poche ${k + 1} sur ${STEPS} · porte-bonheur <b>1 chance sur 2</b> (50 %)</span><span>${k ? `Gain actuel : <b>${fmt(MULT[k])} → ${Math.floor(r.bet * MULT[k])}</b> · ` : ''}si porte-bonheur : <b>${fmt(MULT[k + 1])} → ${Math.floor(r.bet * MULT[k + 1])}</b></span>`;
    msg.innerHTML = 'Quelle poche tu vides ? <b>Gauche</b> ou <b>droite</b> ?';
    panel.innerHTML = k ? `<div class="pn-bet vt-bet"><button class="lever ghost cash">Encaisser ${Math.floor(r.bet * MULT[k])} jetons</button></div>` : '';
    panel.querySelector('.cash')?.addEventListener('click', () => cashOut(r));
  }

  async function empty(s) {
    const r = cur();
    if (!r || busy || !room.classList.contains('picking')) return;
    busy = true;
    room.classList.remove('picking');
    const hit = api.randInt(2) === 0;
    const charm = CHARMS[api.randInt(CHARMS.length)];
    r.picks.push({ s, hit, charm });
    const k = hits(r);
    if (!hit) { r.over = true; r.ret = 0; }
    else if (k >= STEPS) { r.over = true; r.ret = Math.floor(r.bet * MULT[k]); r.paid = false; }
    recount(); api.save();
    panel.innerHTML = '';
    const p = pockets[s], other = pockets[1 - s];
    p.classList.add('shake');
    msg.innerHTML = 'Tu fouilles…';
    if (r.picks.length === 1 && !r.whispered) { r.whispered = true; api.save(); whisper(['vide tout, bébé', 'je cache bien, hein ?', 'à gauche… ou pas, bébou'][d.rounds.indexOf(r) % 3]); }
    const roll = k >= 3 || (!hit && hits(r) >= 2) ? 14 : 9;
    for (let j = 0; j < roll; j++) tone(120 + j * 7, 0.06, { type: 'triangle', vol: 0.1, delay: j * 0.09 });
    await wait(roll * 90 + 200);
    if (closed) return;
    p.classList.remove('shake');
    p.classList.add('open', hit ? 'win' : 'hole');
    p.querySelector('.vt-out').textContent = hit ? charm : '🕳️';
    other.classList.add('dim');
    other.querySelector('.vt-out').textContent = hit ? '' : charm;
    if (!hit) other.classList.add('open', 'ghost');
    if (hit) {
      tone(880, 0.3, { type: 'sine', vol: 0.2, slide: 1.5 });
      api.haptic([20, 30, 20]);
      const rr = p.getBoundingClientRect();
      fx.emit(rr.left + rr.width / 2, rr.top + rr.height / 2, k >= 3 ? 120 : 50, { speed: 6 });
      msg.innerHTML = `Un porte-bonheur ! ${charm} Tu es à <b>${fmt(MULT[k])}</b>.`;
      ladder(k);
      await wait(1100);
      if (closed) return;
      busy = false;
      if (r.over) return cashOut(r, true);
      return choose(r);
    }
    msg.innerHTML = `<b>Poche trouée !</b> Le porte-bonheur était dans l'autre. Tu perds ta mise de ${r.bet}.`;
    live.innerHTML = '';
    sfx.lose();
    api.haptic([60, 40, 60]);
    later(() => { if (!closed) next(); }, 1300);
  }
  pockets.forEach((p) => p.addEventListener('click', () => empty(+p.dataset.s)));

  function pay(r) {
    if (r.paid !== false) return;
    r.paid = true;
    if (r.ret) api.credit(r.ret, `Jour 21 : vide tes poches, ${hits(r)} porte-bonheur (${fmt(MULT[hits(r)])})`, api.n);
    recount(); api.save();
  }

  async function cashOut(r, auto = false) {
    if (busy) return;
    busy = true;
    const k = hits(r);
    if (!r.over) { r.over = true; r.ret = Math.floor(r.bet * MULT[k]); r.paid = false; recount(); api.save(); }
    room.classList.remove('picking');
    panel.innerHTML = '';
    msg.innerHTML = auto ? '<b>5 porte-bonheur sur 5 !</b>' : 'Tu ranges tes porte-bonheur…';
    await wait(auto ? 400 : 700);
    if (closed) return;
    pay(r); api.refresh();
    live.innerHTML = `<div class="pn-big"><small>${k} porte-bonheur · ${fmt(MULT[k])}</small><b>+${r.ret}</b></div>`;
    msg.innerHTML = `Tu reçois <b>${r.ret} jetons</b> (+${r.ret - r.bet}).`;
    sfx.win(k >= 3);
    api.haptic([25, 40, 25]);
    const c = q('.vt-coat').getBoundingClientRect();
    fx.emit(c.left + c.width / 2, c.top + c.height / 2, k >= 3 ? 170 : 70, { speed: 7 });
    if (k >= 3) { room.classList.add('flash'); later(() => room.classList.remove('flash'), 700); }
    await wait(800);
    busy = false;
    next();
  }

  function next() {
    if (closed) return;
    busy = false;
    const more = finished() < SERIES;
    panel.innerHTML = `<div class="pn-bet vt-bet"><button class="lever ${more ? 'nxt' : 'end'}">${more ? `Série suivante (${finished() + 1} / ${SERIES})` : 'Voir le bilan'}</button></div>`;
    panel.querySelector('.nxt')?.addEventListener('click', betScreen);
    panel.querySelector('.end')?.addEventListener('click', showEnd);
  }

  function finishAll() {
    while (d.rounds.length < SERIES) d.rounds.push({ skipped: true, over: true, picks: [], bet: 0, ret: 0 });
    recount(); api.save(); showEnd();
  }
  function showEnd() {
    if (closed || q('.room-end')) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan des poches</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 3 séries</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Série ${i + 1}</span><span>${r.skipped ? '—' : `${r.picks.filter((p) => p.hit).map((p) => p.charm).join('') || '🕳️'}${r.ret ? ' encaissé' : ''}`}</span><b>${r.skipped ? '' : `${r.ret - r.bet >= 0 ? '+' : ''}${r.ret - r.bet}`}</b></li>`).join('')}</ul>
        <p>${d.net > 0 ? `${DEALER} : « T'as vidé mes poches, mon chaton. Je vais devoir tout recacher. »` : `${DEALER} : « Que des trous, bébou… Je te prête un trèfle pour demain ? »`}</p>
        <button class="lever end-btn">Quitter le salon</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(text) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.vt-coat').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = text;
    w.style.setProperty('--y', `${rr.top + 20}px`);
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
    onClose?.(fin && finished() >= SERIES);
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
  if (unpaid) { header(d.rounds.indexOf(unpaid) + 1); room.classList.remove('betting'); ladder(hits(unpaid)); cashOut(unpaid, hits(unpaid) >= STEPS); }
  else if (open) choose(open);
  else if (finished() >= SERIES) { header(SERIES); showEnd(); }
  else {
    betScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
