// Jour 20, la table : « L'Hippodrome » — 6 chevaux, pari « gagnant », 3 courses.
// Les cotes sont tirées à l'arrivée au guichet ; l'arrivée complète est tirée et enregistrée au départ,
// puis la course est jouée en animation. Le gain est versé à l'arrivée (paid:false).
import { CONFIG } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const DEALER = 'Croupichaton';
const RACES = 3;
const HORSES = [
  { name: 'Puff Turbo Violet', silk: '#8e44ff' },
  { name: 'Aatrox', silk: '#c0182c' },
  { name: 'Petit Chaton', silk: '#ff6fae' },
  { name: 'All-In', silk: '#1f9e5a' },
  { name: 'David', silk: '#f2c400' },
  { name: 'Shinpei', silk: '#2d7fe0' },
];
// cotes possibles et chances réelles (proportionnelles à 1/cote, retour ≈ 94,5 %)
const ODDS = [3, 4, 6, 8, 10, 12];
const SUM = ODDS.reduce((a, m) => a + 1 / m, 0);
const PROB = ODDS.map((m) => 1 / m / SUM);
const PCT = PROB.map((p) => Math.round(p * 100));
const T = 10; // secondes jusqu'à l'arrivée du gagnant

const RULES = {
  title: 'Les courses de chevaux',
  steps: [
    '<b>6 chevaux</b> courent. Chacun a une <b>cote</b> : ×3, ×4, ×6… S\'il arrive <b>premier</b>, ta mise est multipliée par sa cote.',
    'Le <b>favori</b> (×3) gagne souvent mais rapporte peu. L\'<b>outsider</b> (×12) gagne rarement mais rapporte gros.',
    'Au guichet, tu choisis <b>ton cheval</b> et <b>ta mise</b>.',
    'La course dure une dizaine de secondes. À côté de chaque cheval, ses <b>chances de gagner</b> changent en direct.',
    'Ton cheval arrive <b>premier</b> → tu reçois ta mise × sa cote. Sinon → tu perds ta mise.',
    `Les cotes changent à chaque course. Tu as droit à <b>${RACES} courses</b>.`,
  ],
  example: '<p>Tu mises <b>10</b> sur un cheval à <b>×4</b>. Il gagne → tu reçois <b>40 jetons</b>.</p><p>Il arrive 2e → tu perds tes 10.</p>',
  extra: `<p><b>Les chances</b>, sur 100 courses : un cheval à ×3 gagne environ <b>${PCT[0]} fois</b>, à ×4 <b>${PCT[1]} fois</b>, à ×6 <b>${PCT[2]} fois</b>, à ×8 <b>${PCT[3]} fois</b>, à ×10 <b>${PCT[4]} fois</b> et à ×12 <b>${PCT[5]} fois</b>.</p>`,
};

export const d20 = {
  title: 'Les courses',
  summary: (d) => (d.skipped ? 'Passé' : `${(d.net ?? 0) >= 0 ? '+' : ''}${d.net ?? 0} jetons`),
  render(el, api) {
    const d = api.data;
    d.rounds ||= [];
    const draw = () => {
      const done = d.rounds.filter((r) => r.paid !== false).length;
      const over = done >= RACES;
      el.innerHTML = `
        <div class="hp-teaser">
          <div class="pn-mini">🏇</div>
          <p class="lead">${over ? `Bilan des 3 courses : <b>${d.net >= 0 ? '+' : ''}${d.net} jetons</b>.`
            : d.rounds.length ? `Course ${Math.min(done + 1, RACES)} sur ${RACES} : les chevaux t'attendent.`
            : 'Les tribunes sont pleines, les chevaux piaffent dans les stalles… <b>3 courses.</b>'}</p>
        </div>
        <button class="btn gold block go">${over ? 'Continuer' : d.rounds.length ? 'Retourner aux tribunes' : 'Entrer à l\'hippodrome'}</button>`;
      el.querySelector('.go').onclick = () => {
        if (over) return api.complete();
        unlockAudio();
        openHippo({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
      };
    };
    draw();
  },
};

// position d'un cheval : vitesse 1 + deux ondulations, normalisée pour arriver à x=1 au temps fin
const F = (s, t) => t + s.reduce((a, [amp, w, ph]) => a + (amp / w) * (Math.cos(ph) - Math.cos(w * t + ph)), 0);
// à l'instant T (arrivée du gagnant), chaque cheval est exactement à T / fin : l'ordre affiché = l'arrivée tirée
const posAt = (r, i, t) => (F(r.waves[i], t) / F(r.waves[i], T)) * (T / r.fin[i]);

function openHippo({ api, onClose }) {
  const d = api.data;
  d.rounds ||= [];
  d.whispers ||= [];
  const room = document.createElement('div');
  room.className = 'room hippo';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="hp-flags">${Array.from({ length: 14 }, (_, i) => `<i style="--c:${HORSES[i % 6].silk}"></i>`).join('')}</div>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill hp-round"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="hp-title">L'Hippodrome</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="hp-track">${HORSES.map((h, i) => `
      <div class="hp-lane" data-i="${i}">
        <div class="hp-id"><b class="hp-num" style="--c:${h.silk}">${i + 1}</b><span class="hp-name">${h.name}</span></div>
        <div class="hp-run"><span class="hp-horse">🏇</span><i class="hp-finish"></i></div>
        <span class="hp-pct"></span>
      </div>`).join('')}</div>
    <div class="hp-live"></div>
    <div class="pn-msg hp-msg" aria-live="polite"></div>
    <div class="pn-panel hp-panel"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const panel = q('.hp-panel'), msg = q('.hp-msg'), live = q('.hp-live');
  const lanes = [...room.querySelectorAll('.hp-lane')];
  let closed = false, busy = false, raf = 0;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const finished = () => d.rounds.filter((r) => r.paid !== false).length;
  const recount = () => { d.net = d.rounds.reduce((a, r) => a + (r.ret || 0) - (r.bet || 0), 0); };
  const header = (n) => { q('.hp-round').innerHTML = `Course <b>${Math.max(1, Math.min(n, RACES))}</b> / ${RACES}`; };
  const odds = (r, i) => ODDS[r.odds[i]];

  function setPos(xs) {
    const w = lanes[0].querySelector('.hp-run').clientWidth - 34;
    lanes.forEach((l, i) => { l.querySelector('.hp-horse').style.transform = `translateX(${Math.max(0, Math.min(1.04, xs[i])) * w}px) scaleX(-1)`; });
  }
  function setPct(ps) { lanes.forEach((l, i) => { l.querySelector('.hp-pct').textContent = `${Math.round(ps[i] * 100)} %`; }); }
  function resetTrack() {
    lanes.forEach((l) => l.classList.remove('mine', 'win', 'p2', 'p3'));
    setPos(HORSES.map(() => 0));
  }

  // ── Le guichet des paris (écran à part) ──
  function betScreen() {
    room.classList.add('betting');
    room.classList.remove('racing');
    header(finished() + 1);
    live.innerHTML = '';
    if (!d.next) {
      const perm = [...ODDS.keys()];
      for (let i = perm.length - 1; i > 0; i--) { const j = api.randInt(i + 1); [perm[i], perm[j]] = [perm[j], perm[i]]; }
      d.next = perm; api.save();
    }
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    if (d.horse == null) d.horse = d.next.indexOf(0);
    const last = [...d.rounds].reverse().find((r) => !r.skipped);
    msg.innerHTML = last ? (last.ret ? `Course précédente : gagnée ! <b>+${last.ret - last.bet}</b>` : `Course précédente : ${HORSES[last.order[0]].name} a gagné…`) : 'Choisis ton cheval : s\'il arrive premier, tu gagnes ta mise × sa cote.';
    const byOdds = HORSES.map((h, i) => i).sort((a, b) => d.next[a] - d.next[b]);
    panel.innerHTML = max < 1 ? `
      <div class="pn-bet"><p class="pn-note">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}<button class="lever ghost stop">Arrêter là</button></div>` : `
      <div class="pn-bet hp-bet">
        <div class="pn-cap">Le guichet des paris · course ${finished() + 1} sur ${RACES}</div>
        <div class="hp-list">${byOdds.map((i) => `
          <button class="hp-pick ${d.horse === i ? 'on' : ''}" data-i="${i}">
            <b class="hp-num" style="--c:${HORSES[i].silk}">${i + 1}</b>
            <span class="hp-pn">${HORSES[i].name}${d.next[i] === 0 ? ' <small>favori</small>' : d.next[i] === 5 ? ' <small>outsider</small>' : ''}</span>
            <span class="hp-odd">×${ODDS[d.next[i]]}<small>${PCT[d.next[i]]} fois sur 100</small></span>
          </button>`).join('')}</div>
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="pn-note">Si <b>${HORSES[d.horse].name}</b> gagne → tu reçois <b>${d.pick * ODDS[d.next[d.horse]]} jetons</b>. Sinon, tu perds ${d.pick}.</p>
        <button class="lever go-start">Valider mon pari</button>
      </div>`;
    panel.querySelectorAll('.hp-pick').forEach((b) => b.onclick = () => { d.horse = +b.dataset.i; tone(900, 0.04, { vol: 0.05 }); api.save(); betScreen(); });
    panel.querySelectorAll('.chip-btn').forEach((b) => b.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +b.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); betScreen(); });
    panel.querySelector('.go-start')?.addEventListener('click', start);
    panel.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betScreen(); });
    panel.querySelector('.stop')?.addEventListener('click', finishAll);
  }

  function drawFinish(perm) {
    const left = [...HORSES.keys()];
    const order = [];
    while (left.length > 1) {
      const tot = left.reduce((a, i) => a + PROB[perm[i]], 0);
      let x = (api.randInt(100000) / 100000) * tot, k = 0;
      while (k < left.length - 1 && (x -= PROB[perm[left[k]]]) >= 0) k++;
      order.push(left.splice(k, 1)[0]);
    }
    order.push(left[0]);
    return order;
  }

  function start() {
    if (busy) return;
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    if (max < 1) return betScreen();
    unlockAudio();
    const bet = Math.max(1, Math.min(max, d.pick));
    const perm = d.next;
    const order = drawFinish(perm);
    const photo = api.randInt(4) === 0;
    // temps d'arrivée de chacun, ondulations de course (purement visuelles)
    const fin = [], gap = [0, photo ? 0.05 : 0.5 + Math.random() * 0.6];
    for (let k = 2; k < 6; k++) gap.push(gap[k - 1] + 0.35 + Math.random() * 0.7);
    order.forEach((h, k) => { fin[h] = T + gap[k]; });
    const waves = HORSES.map(() => [0, 1].map(() => [0.08 + Math.random() * 0.22, 0.35 + Math.random() * 0.9, Math.random() * 6.28]));
    const win = order[0] === d.horse;
    const r = { bet, horse: d.horse, odds: perm, order, photo, fin, waves, ret: win ? bet * ODDS[perm[d.horse]] : 0, paid: false };
    d.rounds.push(r);
    d.next = null; d.horse = null;
    d.started = true;
    api.debit(bet, `Jour 20 : courses, course ${d.rounds.length} : ${bet} sur ${HORSES[r.horse].name} (×${odds(r, r.horse)})`, api.n);
    recount(); api.save(); api.refresh();
    race(r);
  }

  // ── La course ──
  async function race(r) {
    busy = true;
    room.classList.remove('betting');
    room.classList.add('racing');
    header(d.rounds.indexOf(r) + 1);
    panel.innerHTML = '';
    resetTrack();
    lanes[r.horse].classList.add('mine');
    setPct(r.odds.map((o) => PROB[o]));
    live.innerHTML = `Ton pari : <b>${r.bet}</b> sur <b>${HORSES[r.horse].name}</b> (×${odds(r, r.horse)}) → <b>${r.bet * odds(r, r.horse)}</b> s'il gagne`;
    msg.innerHTML = 'Les chevaux entrent dans les stalles…';
    [392, 523, 659, 784, 659, 784].forEach((f, j) => tone(f, j === 5 ? 0.5 : 0.16, { type: 'square', vol: 0.12, delay: j * 0.17 }));
    await wait(1500);
    if (closed) return;
    msg.innerHTML = '<b>Et c\'est parti !</b>';
    tone(1800, 0.08, { vol: 0.12 });
    api.haptic(30);
    music.intensity(0.8);
    if (!d.whispers.includes(d.rounds.indexOf(r))) {
      d.whispers.push(d.rounds.indexOf(r)); api.save();
      const pool = ['Petit Chaton a bien mangé ce matin', 'tu paries sur qui, bébé ?', 'allez, allez, allez !', 'il court plus vite que toi, bébou', 'regarde pas que le favori, bébé'];
      later(() => whisper(pool[(d.rounds.indexOf(r) * 2 + Math.floor(Math.random() * 2)) % pool.length]), 2500);
    }
    const end = T + 0.3; // on fige l'image juste après l'arrivée du gagnant
    let t = 0, prev = performance.now(), lead = -1, lastCall = 0, hoof = 0, called = { last: false, photo: false };
    await new Promise((res) => {
      const step = (now) => {
        if (closed) return res();
        const real = Math.min(0.05, (now - prev) / 1000);
        prev = now;
        const slow = r.photo && t > T - 0.9 && t < T + 0.1;
        t += real * (slow ? 0.28 : 1);
        const xs = HORSES.map((h, i) => posAt(r, i, t));
        setPos(xs);
        // chances en direct
        if (t < T) {
          const f = (t / T) ** 2, top = Math.max(...xs);
          const w = xs.map((x, i) => Math.pow(PROB[r.odds[i]], 1 - f) * Math.exp(f * 70 * (x - top)));
          const s = w.reduce((a, b) => a + b, 0);
          setPct(w.map((v) => v / s));
        } else setPct(HORSES.map((h, i) => (i === r.order[0] ? 1 : 0)));
        // commentaire
        const ld = xs.indexOf(Math.max(...xs));
        if (t < T && ld !== lead && now - lastCall > 1300) {
          const first = lead < 0;
          lead = ld; lastCall = now;
          msg.innerHTML = first ? `<b>${HORSES[ld].name}</b> prend le meilleur départ !` : `<b>${HORSES[ld].name}</b> passe en tête !`;
        }
        if (!called.last && t > T - 3) { called.last = true; msg.innerHTML = '<b>Dernière ligne droite !</b>'; tone(660, 0.1, { vol: 0.1 }); }
        if (r.photo && !called.photo && t > T - 0.9) { called.photo = true; msg.innerHTML = '<b>Ils sont au coude à coude…</b>'; room.classList.add('slowmo'); }
        if (t < T + 1 && now - hoof > 130) { hoof = now; tone(70 + Math.random() * 40, 0.04, { type: 'triangle', vol: 0.12 }); }
        if (t >= end) return res();
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    });
    if (closed) return;
    room.classList.remove('slowmo');
    if (r.photo) {
      msg.innerHTML = '<b>PHOTO-FINISH !</b>';
      room.classList.add('flash'); later(() => room.classList.remove('flash'), 500);
      tone(2400, 0.05, { vol: 0.2 });
      for (let j = 0; j < 12; j++) tone(110 + j * 6, 0.06, { type: 'triangle', vol: 0.12, delay: j * 0.1 });
      await wait(1700);
      if (closed) return;
    }
    result(r);
  }

  function pay(r) {
    if (r.paid !== false) return;
    r.paid = true;
    if (r.ret) api.credit(r.ret, `Jour 20 : courses, ${HORSES[r.horse].name} gagne (×${odds(r, r.horse)})`, api.n);
    recount(); api.save();
  }

  function result(r) {
    const won = !!r.ret;
    pay(r); api.refresh();
    music.intensity(0.3);
    const [a, b, c] = r.order;
    lanes[a].classList.add('win'); lanes[b].classList.add('p2'); lanes[c].classList.add('p3');
    setPct(HORSES.map((h, i) => (i === a ? 1 : 0)));
    live.innerHTML = `<div class="hp-podium"><span>🥇 ${HORSES[a].name}</span><span>🥈 ${HORSES[b].name}</span><span>🥉 ${HORSES[c].name}</span></div>`;
    if (won) {
      msg.innerHTML = `<b>${HORSES[r.horse].name} gagne !</b> Tu reçois <b>${r.ret} jetons</b> (+${r.ret - r.bet}).`;
      sfx.win(odds(r, r.horse) >= 8);
      api.haptic([25, 40, 25, 40, 60]);
      const lr = lanes[a].getBoundingClientRect();
      fx.emit(lr.right - 40, lr.top + lr.height / 2, odds(r, r.horse) >= 8 ? 180 : 90, { speed: 7 });
      room.classList.add('flash'); later(() => room.classList.remove('flash'), 700);
    } else {
      const k = r.order.indexOf(r.horse) + 1;
      msg.innerHTML = `${HORSES[a].name} gagne. ${HORSES[r.horse].name} finit ${k === 2 ? '<b>2e</b>, juste derrière…' : `${k}e`}. Tu perds ta mise de ${r.bet}.`;
      sfx.lose();
      api.haptic([60, 40, 60]);
    }
    later(next, 900);
  }

  function next() {
    if (closed) return;
    busy = false;
    const more = finished() < RACES;
    panel.innerHTML = `<div class="pn-bet"><button class="lever ${more ? 'nxt' : 'end'}">${more ? `Course suivante (${finished() + 1} / ${RACES})` : 'Voir le bilan'}</button></div>`;
    panel.querySelector('.nxt')?.addEventListener('click', betScreen);
    panel.querySelector('.end')?.addEventListener('click', showEnd);
  }

  function finishAll() {
    while (d.rounds.length < RACES) d.rounds.push({ skipped: true, bet: 0, ret: 0 });
    recount(); api.save(); showEnd();
  }
  function showEnd() {
    if (closed || q('.room-end')) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">Bilan des courses</div>
        <div class="end-total">${d.net > 0 ? '+' : ''}${d.net}</div>
        <div class="end-sub">jetons sur les 3 courses</div>
        <ul>${d.rounds.map((r, i) => `<li><span>Course ${i + 1}</span><span>${r.skipped ? '—' : `${HORSES[r.horse].name} ${r.ret ? '1er' : `${r.order.indexOf(r.horse) + 1}e`}`}</span><b>${r.skipped ? '' : `${r.ret - r.bet >= 0 ? '+' : ''}${r.ret - r.bet}`}</b></li>`).join('')}</ul>
        <p>${d.net > 0 ? `${DEALER} : « T'as l'œil pour les chevaux, mon chaton. Tu m'emmènes aux courses ? »` : `${DEALER} : « Les chevaux, c'est pas ton truc bébou. Petit Chaton t'aurait fait gagner, hein. »`}</p>
        <button class="lever end-btn">Quitter l'hippodrome</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  let side = 0;
  function whisper(text) {
    if (closed) return;
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const rr = q('.hp-track').getBoundingClientRect();
    const w = document.createElement('div');
    w.className = `wh ${side++ % 2 ? 'left' : 'right'}`;
    w.textContent = text;
    w.style.setProperty('--y', `${rr.bottom + 20}px`);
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
    onClose?.(fin && finished() >= RACES);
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

  // Reprise : une course tirée mais pas encore vue est rejouée (même arrivée)
  const unpaid = d.rounds.find((r) => r.paid === false);
  requestAnimationFrame(() => {
    if (closed) return;
    if (unpaid) race(unpaid);
    else if (finished() >= RACES) { room.classList.add('racing'); header(RACES); showEnd(); }
    else {
      betScreen();
      if (!d.rulesSeen) showHowTo(room, { ...RULES, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
    }
  });
}
