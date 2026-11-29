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

// Morceaux de la photo (grille 3 × 4) : 0 1 2 / 3 4 5 / 6 7 8 / 9 10 11.
// Au départ, un tiers est déjà visible (le paysage). Les visages arrivent après la 2e question,
// le porte-clé (7) seulement après sa question.
const REVEAL = [[2, 5, 0, 3], [1, 6, 8], [4, 11], [7, 10], [9]];
const shown = (k) => REVEAL.slice(0, k + 1).flat();

export const BETS = [
  { need: 2, mult: 1.5, label: 'Au moins 2 / 4' },
  { need: 3, mult: 2, label: 'Au moins 3 / 4' },
  { need: 4, mult: 3, label: 'Les 4 / 4' },
];

export function photoHTML(open, { sharp = false } = {}) {
  return `
    <div class="mphoto ${sharp ? 'sharp' : ''}">
      <div class="mphoto-img" style="background-image:url('${PHOTO}')"></div>
      <div class="mphoto-grid">${Array.from({ length: 12 }, (_, i) => `<i class="${open.includes(i) ? 'open' : ''}" data-i="${i}"></i>`).join('')}</div>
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
          ${photoHTML(shown(4), { sharp: true })}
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
  const setPhoto = (k, opts) => { q('.mys-photo').innerHTML = photoHTML(shown(k), opts); };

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
    if (flip) room.querySelectorAll(REVEAL[k].map((i) => `.mphoto-grid i[data-i="${i}"]`).join(',')).forEach((t) => t.classList.add('flip'));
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

  // 2. Le pari sur son propre score
  function betting() {
    q('.pot-pill').textContent = 'Le pari';
    setPhoto(3);
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.level ??= 1;
    d.pick = Math.max(1, Math.min(max, d.pick || 10));
    const b = BETS[d.level];
    stage.innerHTML = `
      <div class="qz">
        <div class="qz-q">Combien de bonnes réponses ?</div>
        <p class="mys-note">Parie sur toi-même… ou garde tes jetons.</p>
        <div class="bet-levels">${BETS.map((x, i) => `<button class="bl ${i === d.level ? 'on' : ''}" data-l="${i}"><b>${x.label}</b><span>×${String(x.mult).replace('.', ',')}</span></button>`).join('')}</div>
        ${max < 1 ? `<p class="mys-note">Pas assez de jetons pour parier.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}` : `
        <div class="bet-inline">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <p class="mys-note">Si tu as raison : <b>+${Math.floor(d.pick * b.mult)}</b> (mise comprise). Sinon, la mise est perdue.</p>
        <button class="lever place">Parier ${d.pick} jetons</button>`}
        <button class="lever ghost skip2">Ne pas parier</button>
      </div>`;
    stage.querySelectorAll('.bl').forEach((x) => x.onclick = () => { d.level = +x.dataset.l; tone(880, 0.2, { type: 'sine', vol: 0.04 }); betting(); });
    stage.querySelectorAll('.chip-btn').forEach((x) => x.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +x.dataset.v)); betting(); });
    stage.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); betting(); });
    stage.querySelector('.place')?.addEventListener('click', () => {
      d.bet = d.pick;
      api.debit(d.bet, `Jour 3 : pari « ${b.label} »`, api.n);
      api.refresh();
      settle();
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

  // 3. La révélation
  function reveal() {
    const b = d.bet ? BETS[d.level] : null;
    const instant = d.phase === 'done';
    q('.pot-pill').innerHTML = `Score : <b class="qs">${instant ? d.score : 0}</b> / 4`;
    setPhoto(3, { sharp: instant });
    stage.innerHTML = `
      <ol class="rv-list">${QUIZ.map((Q, i) => `
        <li data-i="${i}" class="${instant ? (d.answers[i] === 0 ? 'ok' : 'ko') : ''}"><div class="rv-q">${Q.q}</div><div class="rv-a">${Q.c[d.answers[i]]}</div>
        ${instant && d.answers[i] !== 0 ? `<div class="rv-right">Bonne réponse : ${Q.c[0]}</div>` : ''}<span class="rv-mark">${instant ? (d.answers[i] === 0 ? '✓' : '✗') : '?'}</span></li>`).join('')}
      </ol>
      <div class="rv-bet">${b ? `Ton pari : <b>${b.label}</b> · mise ${d.bet} → <b>${Math.floor(d.bet * b.mult)}</b><div class="rv-need"></div>` : 'Pas de pari. Juste ton salaire.'}</div>`;
    if (instant) return showEnd();
    let good = 0;
    const need = (done) => {
      if (!b) return;
      const missing = b.need - good, left = 4 - done;
      q('.rv-need').textContent = missing <= 0 ? 'Pari gagné.' : missing > left ? 'Pari perdu.' : `Il te faut encore ${missing} bonne${missing > 1 ? 's' : ''} réponse${missing > 1 ? 's' : ''}.`;
      q('.rv-bet').classList.toggle('won', missing <= 0);
      q('.rv-bet').classList.toggle('lost', missing > left);
    };
    need(0);
    QUIZ.forEach((Q, i) => later(() => {
      const li = stage.querySelector(`li[data-i="${i}"]`);
      li.classList.add('cur');
      tone(330, 0.9, { type: 'sine', vol: 0.05, slide: 1.02 });
      later(() => {
        const ok = d.answers[i] === 0;
        li.classList.remove('cur');
        li.classList.add(ok ? 'ok' : 'ko');
        li.querySelector('.rv-mark').textContent = ok ? '✓' : '✗';
        if (!ok) li.querySelector('.rv-a').insertAdjacentHTML('afterend', `<div class="rv-right">Bonne réponse : ${Q.c[0]}</div>`);
        if (ok) { good++; q('.qs').textContent = good; [1318, 1976].forEach((f, j) => tone(f, 1.6, { type: 'sine', vol: 0.07, delay: j * 0.12 })); api.haptic(15); }
        else { tone(110, 1.2, { type: 'sine', vol: 0.18 }); api.haptic(30); }
        need(i + 1);
      }, 1900);
    }, 1200 + i * 3200));
    later(() => {
      setPhoto(3);
      const ph = q('.mys-photo .mphoto');
      ph.classList.add('slow');
      ph.querySelectorAll('.mphoto-grid i').forEach((t) => t.classList.add('open'));
      requestAnimationFrame(() => requestAnimationFrame(() => ph.classList.add('sharp')));
      room.classList.add('lit');
      [523, 659, 784, 1046].forEach((f, j) => tone(f, 2.4, { type: 'sine', vol: 0.05, delay: j * 0.35 }));
      d.phase = 'done';
      api.save();
      api.refresh();
      later(showEnd, 4200);
    }, 1200 + 4 * 3200 + 600);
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
