// Jour 3 : « La photo mystère », entièrement dans sa salle :
// les questions (réponses secrètes) → le pari sur son score → la révélation,
// puis « Maintenant, ouvre ton cadeau n°3 ».
import { CONFIG } from './config.js';
import { rain } from './app.js';
import { sound, tone, unlockAudio, setSound, music, ac } from './audio.js';

// Questions encodées (la 1re réponse de chaque liste est la bonne ; l'ordre est mélangé à l'affichage).
const DATA = 'W3sicSI6ICJRdWFuZCBhIMOpdMOpIHByaXNlIGNldHRlIHBob3RvID8iLCAiYyI6IFsiRMOpYnV0IGp1aWxsZXQiLCAiRmluIGF2cmlsIiwgIk1pLXNlcHRlbWJyZSIsICJEw6lidXQgZMOpY2VtYnJlIl19LCB7InEiOiAiT8O5IMOpdGlvbnMtbm91cyA/IiwgImMiOiBbIkRhbnMgdW4gamFyZGluIMOgIFRha2FtYXRzdSIsICJEYW5zIHVuIHBhcmMgw6AgS3lvdG8iLCAiRGFucyB1biB0ZW1wbGUgw6AgTmFyYSIsICJEYW5zIHVuIGphcmRpbiDDoCBLYW5hemF3YSJdfSwgeyJxIjogIlF1aSBhIHByaXMgbGEgcGhvdG8gPyIsICJjIjogWyJEZXMgcGFwaXMtbWFtaWVzIGNoaW5vaXMiLCAiVW4gcmV0cmFpdMOpIGphcG9uYWlzIGR1IGNvaW4iLCAiVW4gY291cGxlIGRlIHRvdXJpc3RlcyBmcmFuw6dhaXMiLCAiUGVyc29ubmUgOiByZXRhcmRhdGV1ciBzdXIgdW4gcm9jaGVyIl19LCB7InEiOiAiUXUnZXN0LWNlIHF1ZSBDaGF0b24gdGllbnQgc3VyIHNlcyBnZW5vdXggPyIsICJjIjogWyJVbmUgdmVzdGUgYmxhbmNoZSBldCB1biBwYXJhcGx1aWUiLCAiVW4gc2FjIGRlIGdvw7t0ZXJzIiwgIlVuZSBjYXJ0ZSBkdSBqYXJkaW4iLCAiVW4gw6l2ZW50YWlsIGV0IHVuZSBib3V0ZWlsbGUgZCdlYXUiXX0sIHsicSI6ICJRdWVsIHBvcnRlLWNsw6kgZXN0IGFjY3JvY2jDqSDDoCBzb24gc2FjID8iLCAiYyI6IFsiVW4gTW9mdXNhbmQiLCAiVW4gUGlrYWNodSIsICJVbiBIZWxsbyBLaXR0eSIsICJVbiBLaXJieSJdfV0='
;
const RAW = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(DATA), (c) => c.charCodeAt(0))));
// Tes 4 questions, dans un ordre mélangé : qui a pris la photo · quand · le porte-clé · où.
const QUIZ = [2, 0, 4, 1].map((i) => RAW[i]);
const PHOTO = 'img/d3-photo.jpg';
const PER_GOOD = 5; // salaire par bonne réponse

// La photo est seulement floutée (pas de morceaux cachés) : très floue au départ,
// un peu plus nette à chaque réponse, nette à la fin.
const BLUR = [16, 12, 9, 6, 4]; // en px, selon le nombre de réponses données

export const BETS = [
  { need: 2, mult: 1.5, label: 'Au moins 2 / 4' },
  { need: 3, mult: 2, label: 'Au moins 3 / 4' },
  { need: 4, mult: 3, label: 'Les 4 / 4' },
];

export function photoHTML(level, { sharp = false } = {}) {
  const blur = sharp ? 0 : BLUR[Math.min(level, BLUR.length - 1)];
  return `
    <div class="mphoto ${sharp ? 'sharp' : ''}" style="--blur:${blur}px">
      <div class="mphoto-img" style="background-image:url('${PHOTO}')"></div>
    </div>`;
}

const shuffle = (n, randInt) => {
  const a = [...Array(n).keys()];
  for (let i = n - 1; i > 0; i--) { const j = randInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};

export const d3 = {
  steps: () => [
    {
      id: 'mystere',
      title: 'Le salaire · La photo mystère',
      summary: (d) => (d.score == null ? '' : `${d.score} / 4 · +${d.total} jetons`),
      render(el, api) {
        const d = api.data;
        const done = d.phase === 'done';
        el.innerHTML = `
          <div class="mys-teaser">
            <div class="mys-door">?</div>
            <p class="lead">${done ? `Tu as trouvé <b>${d.score} réponse${d.score > 1 ? 's' : ''} sur 4</b>.` : d.phase ? 'La salle t\'attend toujours.' : 'Une salle t\'attend. Une photo s\'y cache.'}</p>
          </div>
          <button class="btn gold block go">${done ? 'Continuer' : d.phase ? 'Retourner dans la salle' : 'Entrer dans la salle'}</button>`;
        el.querySelector('.go').onclick = () => {
          if (done) return api.complete();
          unlockAudio();
          openMystery({ api, onClose: (finished) => (finished ? api.complete() : render(el, api)) });
        };
        const render = (e, a) => this.render(e, a);
      },
    },
    {
      id: 'open',
      title: 'Le cadeau',
      summary: () => 'Cadeau 3 ouvert',
      render(el, api) {
        el.innerHTML = `
          ${photoHTML(4, { sharp: true })}
          <p class="lead center">Maintenant, ouvre ton cadeau n°<b>3</b>.</p>
          <button class="btn gold block">C'est ouvert</button>`;
        el.querySelector('button').onclick = () => { rain(el.querySelector('.mphoto'), 20); api.complete(); };
      },
    },
  ],
};

/* ───────────── La salle mystère : questions → pari → révélation ───────────── */
function openMystery({ api, onClose }) {
  const d = api.data;
  d.order ||= QUIZ.map((q) => shuffle(q.c.length, api.randInt));
  d.answers ||= [];
  d.phase ||= 'quiz';

  const room = document.createElement('div');
  room.className = 'room quiz-room';
  room.innerHTML = `
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="marquee"><div class="marquee-title">La photo mystère</div></div>
    <div class="mys-photo"></div>
    <div class="mys-stage"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.stop();
  const drone = startDrone();
  const q = (s) => room.querySelector(s);
  const stage = q('.mys-stage');
  let closed = false;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const setPhoto = (k, opts) => {
    const ph = q('.mys-photo .mphoto');
    if (ph && !opts) { ph.style.setProperty('--blur', `${BLUR[Math.min(k, BLUR.length - 1)]}px`); return; }
    q('.mys-photo').innerHTML = photoHTML(k, opts);
  };

  function go() {
    if (d.phase === 'quiz') return quiz(false);
    if (d.phase === 'bet') return betting();
    if (d.phase === 'reveal' || d.phase === 'done') return reveal();
  }

  // 1. Les questions (aucune réponse révélée)
  function quiz(flip) {
    const k = d.answers.length;
    if (k >= QUIZ.length) { d.phase = 'bet'; api.save(); return betting(); }
    q('.pot-pill').textContent = `Question ${k + 1} / 4`;
    setPhoto(k);
    const Q = QUIZ[k];
    stage.innerHTML = `
      <div class="qz">
        <div class="qz-q">${Q.q}</div>
        <div class="qz-choices">${d.order[k].map((ci) => `<button class="qz-c" data-c="${ci}">${Q.c[ci]}</button>`).join('')}</div>
        <p class="mys-note">Les réponses resteront secrètes jusqu'à la fin. +${PER_GOOD} jetons par bonne réponse, sans risque.</p>
      </div>`;
    stage.querySelectorAll('.qz-c').forEach((b) => b.onclick = () => {
      if (b.disabled) return;
      stage.querySelectorAll('.qz-c').forEach((x) => { x.disabled = true; });
      b.classList.add('picked');
      d.answers.push(+b.dataset.c);
      d.started = true;
      api.save();
      tone(660, 0.5, { type: 'sine', vol: 0.06 });
      api.haptic(12);
      later(() => quiz(true), 600);
    });
  }

  // 2. Le pari : un écran à part, « La table des paris »
  function betting() {
    room.classList.add('betting');
    q('.pot-pill').textContent = 'La table des paris';
    q('.marquee-title').textContent = 'La table des paris';
    q('.mys-photo').innerHTML = '';
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.level ??= 1;
    d.pick = Math.max(1, Math.min(max, d.pick || 10));
    const b = BETS[d.level];
    stage.innerHTML = `
      <div class="bt">
        <p class="bt-intro">Tes 4 réponses sont scellées.<br>Combien sont justes ?</p>
        <div class="bt-cards">${BETS.map((x, i) => `
          <button class="bt-card ${i === d.level ? 'on' : ''}" data-l="${i}">
            <span class="bt-need">${x.need === 4 ? '4/4' : `${x.need}+`}</span>
            <span class="bt-lab">${x.need === 4 ? 'Sans faute' : `Au moins ${x.need}`}</span>
            <span class="bt-mult">×${String(x.mult).replace('.', ',')}</span>
          </button>`).join('')}
        </div>
        ${max < 1 ? `<p class="mys-note">Pas assez de jetons pour parier.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}` : `
        <div class="bt-stack">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bt-pile"><div class="bt-chips">${'<i></i>'.repeat(Math.min(10, Math.ceil(d.pick / 3)))}</div><b>${d.pick}</b><small>max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="bt-gain">Si tu as raison : <b>+${Math.floor(d.pick * b.mult)} jetons</b><small>mise comprise. Sinon, la mise est perdue.</small></p>
        <button class="lever place">Sceller mon pari</button>`}
        <button class="lever ghost skip2">Ne pas parier</button>
      </div>`;
    stage.querySelectorAll('.bt-card').forEach((x) => x.onclick = () => { d.level = +x.dataset.l; tone(880, 0.2, { type: 'sine', vol: 0.05 }); api.haptic(10); betting(); });
    stage.querySelectorAll('.chip-btn').forEach((x) => x.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +x.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); betting(); });
    stage.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betting(); });
    stage.querySelector('.place')?.addEventListener('click', () => {
      d.bet = d.pick;
      api.debit(d.bet, `Jour 3 : pari « ${b.label} »`, api.n);
      api.refresh();
      tone(140, 0.6, { type: 'triangle', vol: 0.3, slide: 0.6 });
      api.haptic([30, 40, 30]);
      stage.querySelector('.bt').classList.add('sealed');
      later(settle, 900);
    });
    stage.querySelector('.skip2').onclick = () => { d.bet = 0; settle(); };
  }

  // Résultat calculé et payé avant l'animation.
  function settle() {
    d.score = d.answers.filter((x) => x === 0).length;
    d.salary = d.score * PER_GOOD;
    const b = d.bet ? BETS[d.level] : null;
    d.betWon = !!(b && d.score >= b.need);
    d.payout = d.betWon ? Math.floor(d.bet * b.mult) : 0;
    d.total = d.salary + d.payout;
    if (d.salary) api.credit(d.salary, `Jour 3 : salaire, ${d.score} bonne${d.score > 1 ? 's' : ''} réponse${d.score > 1 ? 's' : ''}`, api.n);
    if (d.payout) api.credit(d.payout, `Jour 3 : pari gagné (${b.label})`, api.n);
    d.phase = 'reveal';
    api.save();
    reveal();
  }

  // 3. La révélation, épique
  function reveal() {
    room.classList.remove('betting');
    room.classList.add('revealing');
    q('.marquee-title').textContent = 'La révélation';
    const b = d.bet ? BETS[d.level] : null;
    const instant = d.phase === 'done';
    q('.pot-pill').innerHTML = b ? `Pari : ${b.label}` : 'Sans pari';
    setPhoto(0, { sharp: instant });
    stage.innerHTML = `
      <div class="ep-score"><b class="qs">${instant ? d.score : 0}</b><span>/ 4</span></div>
      <div class="ep-dots">${QUIZ.map((_, i) => `<i data-i="${i}" class="${instant ? (d.answers[i] === 0 ? 'ok' : 'ko') : ''}"></i>`).join('')}</div>
      <div class="rv-bet">${b ? `Pari <b>${b.label}</b> · ${d.bet} → <b>${Math.floor(d.bet * b.mult)}</b><div class="rv-need"></div>` : 'Pas de pari. Juste ton salaire.'}</div>
      <div class="ep-card-zone"></div>`;
    if (instant) return showEnd();
    let good = 0;
    const need = (done) => {
      if (!b) return;
      const missing = b.need - good, left = 4 - done;
      q('.rv-need').textContent = missing <= 0 ? 'Pari gagné.' : missing > left ? 'Pari perdu.' : `Encore ${missing} bonne${missing > 1 ? 's' : ''} réponse${missing > 1 ? 's' : ''}…`;
      q('.rv-bet').classList.toggle('won', missing <= 0);
      q('.rv-bet').classList.toggle('lost', missing > left);
    };
    need(0);
    const zone = q('.ep-card-zone');
    const STEP = 4600;
    QUIZ.forEach((Q, i) => later(() => {
      const ok = d.answers[i] === 0;
      zone.innerHTML = `
        <div class="ep-card">
          <div class="ep-inner">
            <div class="ep-front"><div class="ep-num">Réponse ${i + 1}</div><div class="ep-q">${Q.q}</div><div class="ep-a">${Q.c[d.answers[i]]}</div><div class="ep-wait">…</div></div>
            <div class="ep-back ${ok ? 'ok' : 'ko'}"><div class="ep-mark">${ok ? '✓' : '✗'}</div><div class="ep-a">${Q.c[d.answers[i]]}</div>${ok ? '<div class="ep-verdict">Juste</div>' : `<div class="ep-right">C'était : ${Q.c[0]}</div>`}</div>
          </div>
        </div>`;
      drumroll(2.2);
      api.haptic([8, 60, 8, 60, 8, 60, 8]);
      later(() => {
        zone.querySelector('.ep-card').classList.add('flip');
        room.classList.add(ok ? 'hit-ok' : 'hit-ko');
        later(() => room.classList.remove('hit-ok', 'hit-ko'), 700);
        q(`.ep-dots i[data-i="${i}"]`).classList.add(ok ? 'ok' : 'ko');
        if (ok) {
          good++;
          const sc = q('.qs'); sc.textContent = good; sc.classList.remove('bump'); void sc.offsetWidth; sc.classList.add('bump');
          crash(true);
          [784, 1046, 1318, 1568].forEach((f, j) => tone(f, 1.4, { type: 'sine', vol: 0.06, delay: 0.05 + j * 0.07 }));
          api.haptic([30, 30, 60]);
          setPhoto(good);
        } else {
          crash(false);
          tone(98, 1.4, { type: 'sine', vol: 0.22 });
          api.haptic(80);
        }
        need(i + 1);
        later(() => zone.querySelector('.ep-card')?.classList.add('gone'), 1500);
      }, 2300);
    }, 900 + i * STEP));
    later(() => {
      zone.innerHTML = '';
      setPhoto(4);
      const ph = q('.mys-photo .mphoto');
      ph.classList.add('slow');
      requestAnimationFrame(() => requestAnimationFrame(() => ph.classList.add('sharp')));
      room.classList.add('lit', 'finale');
      crash(true);
      [523, 659, 784, 1046, 1318].forEach((f, j) => tone(f, 3, { type: 'sine', vol: 0.06, delay: j * 0.25 }));
      api.haptic([40, 60, 40, 60, 120]);
      d.phase = 'done';
      api.save();
      api.refresh();
      later(showEnd, 4600);
    }, 900 + 4 * STEP + 300);
  }

  // Roulement de tambour qui monte, puis cymbale.
  function drumroll(sec) {
    if (!sound.on) return;
    const c = ac(); if (!c) return;
    const n = Math.floor(sec * 22);
    for (let k = 0; k < n; k++) {
      const t = (k / n) ** 0.85 * sec;
      tone(95 + k * 0.6, 0.05, { type: 'triangle', vol: 0.05 + 0.2 * (k / n), delay: t });
    }
  }
  function crash(bright) {
    if (!sound.on) return;
    const c = ac(); if (!c) return;
    const len = c.sampleRate * 1.6, buf = c.createBuffer(1, len, c.sampleRate), dd = buf.getChannelData(0);
    for (let k = 0; k < len; k++) dd[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / len, 3);
    const src = c.createBufferSource(); src.buffer = buf;
    const hp = c.createBiquadFilter(); hp.type = bright ? 'highpass' : 'lowpass'; hp.frequency.value = bright ? 4500 : 500;
    const g = c.createGain(); g.gain.value = bright ? 0.22 : 0.4;
    src.connect(hp).connect(g).connect(c.destination); src.start();
    tone(bright ? 65 : 45, 0.6, { type: 'sine', vol: 0.5, slide: 0.5 });
  }

  function showEnd() {
    if (closed || q('.room-end')) return;
    const b = d.bet ? BETS[d.level] : null;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">${d.score} bonne${d.score > 1 ? 's' : ''} réponse${d.score > 1 ? 's' : ''} sur 4</div>
        <div class="end-total">+${d.total}</div>
        <div class="end-sub">jetons reçus${b ? ` (mise de ${d.bet} comprise)` : ''}</div>
        <ul>
          <li><span>Salaire</span><span>${d.score} × ${PER_GOOD}</span><b>+${d.salary}</b></li>
          ${b ? `<li><span>Pari</span><span>${b.label}</span><b>${d.betWon ? '+' + d.payout : '✗'}</b></li>` : ''}
        </ul>
        <p>Maintenant, ouvre ton cadeau n°3.</p>
        <button class="lever end-btn">J'y vais</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = () => close(true);
  }

  function close(finished = false) {
    if (closed) return;
    closed = true;
    timers.forEach(clearTimeout);
    removeEventListener('hashchange', onHash);
    drone.stop();
    music.play('lounge');
    room.classList.remove('open');
    document.body.classList.remove('in-room');
    setTimeout(() => room.remove(), 250);
    api.refresh();
    onClose?.(finished && d.phase === 'done');
  }
  const onHash = () => close();
  addEventListener('hashchange', onHash);
  room.addEventListener('pointerdown', unlockAudio, true);
  q('.room-quit').onclick = () => {
    // Pendant la révélation, on la termine d'abord (le résultat est déjà payé).
    if (d.phase === 'reveal') { d.phase = 'done'; api.save(); }
    close();
  };
  q('.room-sound').onclick = (e) => {
    setSound(!sound.on);
    e.target.textContent = sound.on ? '♪ on' : '♪ off';
    document.querySelector('#snd')?.classList.toggle('off', !sound.on);
    if (!sound.on) drone.stop();
  };
  go();
}

function startDrone() {
  if (!sound.on) return { stop() {} };
  const c = ac(); if (!c) return { stop() {} };
  const out = c.createGain();
  out.gain.setValueAtTime(0.0001, c.currentTime);
  out.gain.exponentialRampToValueAtTime(0.09, c.currentTime + 3);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600;
  lp.connect(out); out.connect(c.destination);
  const lfo = c.createOscillator(); const lg = c.createGain();
  lfo.frequency.value = 0.12; lg.gain.value = 0.03; lfo.connect(lg).connect(out.gain); lfo.start();
  const oscs = [55, 82.4, 110.3, 164.8].map((f, i) => {
    const o = c.createOscillator(); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = (i - 1.5) * 4;
    const g = c.createGain(); g.gain.value = i < 2 ? 0.6 : 0.25; o.connect(g).connect(lp); o.start(); return o;
  });
  return {
    stop() {
      out.gain.cancelScheduledValues(c.currentTime);
      out.gain.setValueAtTime(Math.max(out.gain.value, 0.0001), c.currentTime);
      out.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 1.2);
      setTimeout(() => { [...oscs, lfo].forEach((o) => { try { o.stop(); } catch {} }); out.disconnect(); }, 1500);
    },
  };
}
