// Jour 23, la table : « La pluie d'étoiles filantes » — il parie sur le nombre d'étoiles filantes en 10 secondes.
// Le nombre (loi de Poisson, 5 en moyenne) et les instants sont tirés et enregistrés avant l'animation ; le gain est versé à la fin.
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';
import { skyDeco } from './etoiles.js';

const DEALER = 'Croupichaton';
const NIGHTS = 3;
const T = 10;
const L = 5;
const BETS = [
  { k: 'peu', name: 'Peu', range: '0 à 3', lo: 0, hi: 3, m: 3.5 },
  { k: 'moyen', name: 'Moyen', range: '4 à 6', lo: 4, hi: 6, m: 1.9 },
  { k: 'beaucoup', name: 'Beaucoup', range: '7 ou plus', lo: 7, hi: 99, m: 4 },
];
const fact = (n) => (n < 2 ? 1 : n * fact(n - 1));
const pois = (mu, j) => Math.exp(-mu) * mu ** j / fact(j);
// probabilité que le total final tombe dans la tranche, sachant k déjà vues et mu encore attendues
function pIn(b, k, mu) {
  let p = 0;
  for (let j = 0; j <= 40; j++) { const n = k + j; if (n >= b.lo && n <= b.hi) p += pois(mu, j); }
  return p;
}
const PCT = BETS.map((b) => Math.round(pIn(b, 0, L) * 100));
const fmt = (m) => `×${m.toLocaleString('fr-FR')}`;

const RULES = {
  title: 'La pluie d\'étoiles filantes',
  steps: [
    'Pendant <b>10 secondes</b>, des étoiles filantes traversent le ciel. En moyenne, il en passe <b>5</b>.',
    `Avant que ça commence, tu paries sur leur nombre : <b>Peu</b> (0 à 3, ${fmt(BETS[0].m)}), <b>Moyen</b> (4 à 6, ${fmt(BETS[1].m)}) ou <b>Beaucoup</b> (7 ou plus, ${fmt(BETS[2].m)}).`,
    'Tu choisis ta mise.',
    'On compte ensemble les étoiles filantes. Tes chances changent en direct.',
    'Le total tombe dans ta tranche → ta mise est multipliée. Sinon → tu perds ta mise.',
    `Tu as droit à <b>${NIGHTS} nuits</b>.`,
  ],
  example: '<p>Tu mises <b>10</b> sur « Moyen ». Il passe 5 étoiles filantes → tu reçois <b>19 jetons</b>.</p><p>S\'il en passe 8 → tu perds tes 10.</p>',
  extra: `<p><b>Les chances</b>, sur 100 nuits : « Peu » arrive environ <b>${PCT[0]} fois</b>, « Moyen » <b>${PCT[1]} fois</b>, « Beaucoup » <b>${PCT[2]} fois</b>. Moins c'est probable, plus ça rapporte.</p>`,
};

export const d23 = {
  title: 'Les étoiles filantes',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const draw = () => {
      const done = d.rounds.filter((r) => r.paid !== false).length;
      const over = done >= NIGHTS;
      el.innerHTML = `
        <div class="et-teaser">
          <div class="pn-mini">🌠</div>
          <p class="lead">${over ? `Bilan des 3 nuits : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : d.rounds.length ? `Nuit ${Math.min(done + 1, NIGHTS)} sur ${NIGHTS} : le ciel n'a pas fini.`
            : 'Allongés dans l\'herbe, les yeux vers le ciel… combien d\'étoiles filantes ce soir ? <b>3 nuits.</b>'}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.rounds.length ? 'Retourner sous le ciel' : 'Regarder le ciel'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openFilantes({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

function openFilantes({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  d.whispers ||= [];
  const room = document.createElement('div');
  room.className = 'room ciel filantes';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    ${skyDeco()}
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill ef-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="et-title">Étoiles filantes</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="ef-sky"><div class="ef-count"><b>0</b><small>étoile filante</small></div><div class="ef-clock"><i></i></div></div>
    <div class="ef-live"></div>
    <div class="pn-msg ef-msg" aria-live="polite"></div>
    <div class="pn-panel ef-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.15);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.ef-panel'), msg = q('.ef-msg'), live = q('.ef-live'), sky = q('.ef-sky');
  let closed = false, busy = false, raf = 0;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const finished = () => d.rounds.filter((r) => r.paid !== false).length;
  const recount = () => { d.net = d.rounds.reduce((a, r) => a + (r.ret || 0) - (r.bet || 0), 0); };
  const header = (n) => { q('.ef-round').innerHTML = `Nuit <b>${Math.max(1, Math.min(n, NIGHTS))}</b> / ${NIGHTS}`; };
  const setCount = (n) => { q('.ef-count b').textContent = n; q('.ef-count small').textContent = `étoile${n > 1 ? 's' : ''} filante${n > 1 ? 's' : ''}`; };

  function showOdds(r, k, t) {
    const mu = L * Math.max(0, 1 - t / T);
    live.innerHTML = BETS.map((b, i) => `<span class="${r && r.b === i ? 'mine' : ''}">${b.name} <small>${b.range}</small><b>${Math.round(pIn(b, k, mu) * 100)} %</b></span>`).join('');
  }

  // ── La table des paris (écran à part) ──
  function betScreen() {
    room.classList.add('betting');
    header(finished() + 1);
    setCount(0);
    q('.ef-clock i').style.transform = 'scaleX(1)';
    live.innerHTML = '';
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    if (d.b == null) d.b = 1;
    const last = [...d.rounds].reverse().find((r) => !r.skipped);
    msg.innerHTML = last ? (last.ret ? `Nuit précédente : ${last.n} étoile${last.n > 1 ? 's' : ''}, gagné ! <b>+${last.ret - last.bet}</b>` : `Nuit précédente : ${last.n} étoile${last.n > 1 ? 's' : ''}… perdu.`) : 'Combien d\'étoiles filantes en 10 secondes ?';
    panel.innerHTML = max < 1 ? `
      <div class="pn-bet ef-bet"><p class="pn-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button></div>` : `
      <div class="pn-bet ef-bet">
        <div class="pn-cap">La table des paris · nuit ${finished() + 1} sur ${NIGHTS}</div>
        <div class="ef-choices">${BETS.map((b, i) => `<button class="ef-choice ${d.b === i ? 'on' : ''}" data-i="${i}"><b>${b.name}</b><small>${b.range}</small><span>${fmt(b.m)}</span><em>${PCT[i]} fois sur 100</em></button>`).join('')}</div>
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="pn-note">S'il passe <b>${BETS[d.b].range}</b> étoiles filantes → tu reçois <b>${Math.floor(d.pick * BETS[d.b].m)} jetons</b>. Sinon, tu perds ${d.pick}.</p>
        <button class="lever go-start">Faire un vœu et regarder</button>
      </div>`;
    panel.querySelectorAll('.ef-choice').forEach((b) => b.onclick = () => { d.b = +b.dataset.i; tone(900, 0.04, { vol: 0.05 }); betScreen(); });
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
    // tirage du nombre d'étoiles filantes (loi de Poisson de moyenne 5)
    const u = api.randInt(1000000) / 1000000;
    let n = 0, acc = pois(L, 0);
    while (u >= acc && n < 30) { n++; acc += pois(L, n); }
    const times = Array.from({ length: n }, () => 0.4 + Math.random() * (T - 0.8)).sort((a, b) => a - b);
    const shapes = times.map(() => [Math.random(), Math.random(), Math.random() < 0.5 ? 1 : -1]);
    const b = BETS[d.b];
    const win = n >= b.lo && n <= b.hi;
    const r = { bet, b: d.b, n, times, shapes, ret: win ? Math.floor(bet * b.m) : 0, paid: false };
    d.rounds.push(r);
    d.started = true;
    api.debit(bet, `Jour 23 : étoiles filantes, nuit ${d.rounds.length} : ${bet} sur « ${b.name} »`, api.n);
    recount(); api.save(); api.refresh();
    night(r);
  }

  function shoot(sh) {
    const s = document.createElement('i');
    s.className = 'ef-shoot';
    const [x, y, dir] = sh;
    s.style.left = `${10 + x * 70}%`;
    s.style.top = `${5 + y * 45}%`;
    s.style.setProperty('--dir', dir);
    sky.append(s);
    setTimeout(() => s.remove(), 1300);
  }

  async function night(r) {
    busy = true;
    room.classList.remove('betting');
    header(d.rounds.indexOf(r) + 1);
    panel.innerHTML = '';
    setCount(0);
    showOdds(r, 0, 0);
    const b = BETS[r.b];
    msg.innerHTML = `Ton pari : <b>${r.bet}</b> sur « ${b.name} » (${b.range}). Fais un vœu…`;
    const idx = d.rounds.indexOf(r);
    if (!d.whispers.includes(idx)) { d.whispers.push(idx); api.save(); later(() => whisper(['fais un vœu, bébé', 'compte bien, bébou', 'regarde là-haut, mon chaton'][idx % 3]), 1500); }
    await wait(1200);
    if (closed) return;
    msg.innerHTML = 'Regarde le ciel…';
    const t0 = performance.now();
    let k = 0, lastOdds = 0;
    await new Promise((res) => {
      const step = (now) => {
        if (closed) return res();
        const t = (now - t0) / 1000;
        while (k < r.times.length && r.times[k] <= t) {
          shoot(r.shapes[k]);
          k++;
          setCount(k);
          q('.ef-count').classList.remove('bump'); void q('.ef-count').offsetWidth; q('.ef-count').classList.add('bump');
          tone(1400 + k * 60, 0.25, { type: 'sine', vol: 0.12, slide: 0.5 });
          api.haptic(15);
          showOdds(r, k, t); lastOdds = t;
        }
        q('.ef-clock i').style.transform = `scaleX(${Math.max(0, 1 - t / T)})`;
        if (t - lastOdds > 0.5) { showOdds(r, k, t); lastOdds = t; }
        if (t > T - 2 && !room.classList.contains('hurry')) { room.classList.add('hurry'); msg.innerHTML = 'Les dernières secondes…'; }
        if (t >= T) return res();
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    });
    if (closed) return;
    room.classList.remove('hurry');
    showOdds(r, r.n, T);
    result(r);
  }

  function pay(r) {
    if (r.paid !== false) return;
    r.paid = true;
    if (r.ret) api.credit(r.ret, `Jour 23 : étoiles filantes, ${r.n} étoile${r.n > 1 ? 's' : ''} (« ${BETS[r.b].name} » ${fmt(BETS[r.b].m)})`, api.n);
    recount(); api.save();
  }

  async function result(r) {
    pay(r); api.refresh();
    setCount(r.n);
    const b = BETS[r.b];
    if (r.ret) {
      msg.innerHTML = `<b>${r.n} étoile${r.n > 1 ? 's' : ''} filante${r.n > 1 ? 's' : ''} !</b> C'est « ${b.name} » : tu reçois <b>${r.ret} jetons</b> (+${r.ret - r.bet}).`;
      sfx.win(b.m >= 3);
      api.haptic([25, 40, 25, 40, 60]);
      const c = q('.ef-count').getBoundingClientRect();
      fx.emit(c.left + c.width / 2, c.top + c.height / 2, b.m >= 3 ? 160 : 80, { speed: 7 });
      room.classList.add('flash'); later(() => room.classList.remove('flash'), 700);
    } else {
      msg.innerHTML = `${r.n} étoile${r.n > 1 ? 's' : ''} filante${r.n > 1 ? 's' : ''}… ce n'est pas « ${b.name} ». Tu perds ta mise de ${r.bet}.`;
      sfx.lose();
      api.haptic([60, 40, 60]);
    }
    await wait(800);
    busy = false;
    next();
  }

  function next() {
    if (closed) return;
    const more = finished() < NIGHTS;
    panel.innerHTML = `<div class="pn-bet ef-bet"><button class="lever ${more ? 'nxt' : 'end'}">${more ? `Nuit suivante (${finished() + 1} / ${NIGHTS})` : 'Voir le bilan'}</button></div>`;
    panel.querySelector('.nxt')?.addEventListener('click', betScreen);
    panel.querySelector('.end')?.addEventListener('click', showEnd);
  }

  function finishAll() {
    while (d.rounds.length < NIGHTS) d.rounds.push({ skipped: true, bet: 0, ret: 0 });
    recount(); api.save(); showEnd();
  }
  function showEnd() {
    if (closed || q('.room-end')) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan des nuits</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 3 nuits</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Nuit ${i + 1}</span><span>${r.skipped ? '—' : `${r.n} 🌠 · « ${BETS[r.b].name} »`}</span><b>${r.skipped ? '' : `${r.ret - r.bet >= 0 ? '+' : ''}${r.ret - r.bet}`}</b></li>`).join('')}</ul>
        <p>${d.net > 0 ? `${DEALER} : « T'as compté les étoiles mieux que moi, mon chaton. »` : `${DEALER} : « Le ciel t'a fait des misères, bébou. Fais un vœu pour demain. »`}</p>
        <button class="lever end-btn">Rentrer</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(text) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = sky.getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = text;
    w.style.setProperty('--y', `${rr.bottom - 20}px`);
    room.append(w);
    setTimeout(() => w.classList.add('out'), 2000);
    setTimeout(() => w.remove(), 2500);
  }

  function close(fin = false) {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout);
    removeEventListener('hashchange', onHash);
    music.play('lounge');
    fx.destroy();
    room.classList.remove('open');
    document.body.classList.remove('in-room');
    setTimeout(() => room.remove(), 250);
    api.refresh();
    onClose?.(fin && finished() >= NIGHTS);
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

  // Reprise : une nuit tirée mais pas encore vue est rejouée (mêmes étoiles)
  const unpaid = d.rounds.find((r) => r.paid === false);
  if (unpaid) night(unpaid);
  else if (finished() >= NIGHTS) { header(NIGHTS); showEnd(); }
  else {
    betScreen();
    if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
  }
}
