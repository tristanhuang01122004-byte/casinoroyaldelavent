// Jour 3 : « La photo mystère ».
// 1. le quiz (les réponses ne sont pas révélées), 2. le pari sur son score,
// 3. la révélation plein écran, 4. « Maintenant, ouvre ton cadeau n°3 ».
import { CONFIG } from './config.js';
import { rain } from './app.js';
import { sound, tone, unlockAudio, setSound, music, ac } from './audio.js';

// Questions encodées (la 1re réponse de chaque liste est la bonne ; l'ordre est mélangé à l'affichage).
const DATA = 'W3sicSI6ICJRdWFuZCBhIMOpdMOpIHByaXNlIGNldHRlIHBob3RvID8iLCAiYyI6IFsiRMOpYnV0IGp1aWxsZXQiLCAiRmluIGF2cmlsIiwgIk1pLXNlcHRlbWJyZSIsICJEw6lidXQgZMOpY2VtYnJlIl19LCB7InEiOiAiT8O5IMOpdGlvbnMtbm91cyA/IiwgImMiOiBbIkRhbnMgdW4gamFyZGluIMOgIFRha2FtYXRzdSIsICJEYW5zIHVuIHBhcmMgw6AgS3lvdG8iLCAiRGFucyB1biB0ZW1wbGUgw6AgTmFyYSIsICJEYW5zIHVuIGphcmRpbiDDoCBLYW5hemF3YSJdfSwgeyJxIjogIlF1aSBhIHByaXMgbGEgcGhvdG8gPyIsICJjIjogWyJEZXMgcGFwaXMtbWFtaWVzIGNoaW5vaXMiLCAiVW4gcmV0cmFpdMOpIGphcG9uYWlzIGR1IGNvaW4iLCAiVW4gY291cGxlIGRlIHRvdXJpc3RlcyBmcmFuw6dhaXMiLCAiUGVyc29ubmUgOiByZXRhcmRhdGV1ciBzdXIgdW4gcm9jaGVyIl19LCB7InEiOiAiUXUnZXN0LWNlIHF1ZSBDaGF0b24gdGllbnQgc3VyIHNlcyBnZW5vdXggPyIsICJjIjogWyJVbmUgdmVzdGUgYmxhbmNoZSBldCB1biBwYXJhcGx1aWUiLCAiVW4gc2FjIGRlIGdvw7t0ZXJzIiwgIlVuZSBjYXJ0ZSBkdSBqYXJkaW4iLCAiVW4gw6l2ZW50YWlsIGV0IHVuZSBib3V0ZWlsbGUgZCdlYXUiXX0sIHsicSI6ICJRdWVsIHBvcnRlLWNsw6kgZXN0IGFjY3JvY2jDqSDDoCBzb24gc2FjID8iLCAiYyI6IFsiVW4gTW9mdXNhbmQiLCAiVW4gUGlrYWNodSIsICJVbiBIZWxsbyBLaXR0eSIsICJVbiBLaXJieSJdfV0=';
const RAW = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(DATA), (c) => c.charCodeAt(0))));
// Ordre mélangé (ni du plus dur au plus facile, ni l'inverse) :
// qui a pris la photo · quand · le porte-clé · où · ce que Chaton tient.
const QUIZ = [2, 0, 4, 1, 3].map((i) => RAW[i]);
const PHOTO = 'img/d3-photo.jpg';
const PER_GOOD = 5; // salaire par bonne réponse

// Morceaux de la photo (grille 3 × 4) : dévoilés au fil des questions.
// 0 1 2 / 3 4 5 / 6 7 8 / 9 10 11 — le porte-clé (7) se dévoile juste après sa question,
// la veste et le parapluie (7, 8, 10) sont visibles pour la dernière question.
const REVEAL = [[5, 2], [3, 0], [1, 6], [7, 4], [10, 8], [11, 9]];
const shown = (k) => REVEAL.slice(0, k + 1).flat();

export const BETS = [
  { need: 3, mult: 1.5, label: 'Au moins 3 / 5' },
  { need: 4, mult: 2, label: 'Au moins 4 / 5' },
  { need: 5, mult: 3, label: 'Les 5 / 5' },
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
const scoreOf = (answers) => answers.filter((x) => x === 0).length;

export const d3 = {
  steps: () => [
    {
      id: 'quiz',
      title: 'Le salaire · La photo mystère',
      summary: (d) => `${(d.answers || []).length} / 5 répondues`,
      render(el, api) {
        const d = api.data;
        d.order ||= QUIZ.map((q) => shuffle(q.c.length, api.randInt));
        d.answers ||= [];
        const draw = (flipNew) => {
          const k = d.answers.length;
          if (k >= QUIZ.length) return api.complete();
          const q = QUIZ[k];
          el.innerHTML = `
            <p class="lead">${k === 0 ? 'Une photo se cache derrière ces cartes. Chaque réponse en dévoile un morceau.' : `Question ${k + 1} sur 5`}</p>
            ${photoHTML(shown(k))}
            <div class="qz">
              <div class="qz-num">Question ${k + 1} / 5</div>
              <div class="qz-q">${q.q}</div>
              <div class="qz-choices">${d.order[k].map((ci) => `<button class="qz-c" data-c="${ci}">${q.c[ci]}</button>`).join('')}</div>
              <p class="muted">Les réponses seront révélées à la fin. Sans risque : +${PER_GOOD} jetons par bonne réponse.</p>
            </div>`;
          if (flipNew) el.querySelectorAll(REVEAL[k].map((i) => `.mphoto-grid i[data-i="${i}"]`).join(',')).forEach((t) => t.classList.add('flip'));
          el.querySelectorAll('.qz-c').forEach((b) => b.onclick = () => {
            if (b.disabled) return;
            el.querySelectorAll('.qz-c').forEach((x) => { x.disabled = true; });
            b.classList.add('picked');
            d.answers.push(+b.dataset.c);
            d.started = true;
            api.save();
            tone(880, 0.07, { type: 'triangle', vol: 0.1 });
            api.haptic(15);
            setTimeout(() => draw(true), 450);
          });
        };
        draw(false);
      },
    },
    {
      id: 'bet',
      title: 'La table · Le pari de la croupière',
      optional: true,
      summary: (d) => (d.skipped ? 'Passé' : `${d.bet} jetons sur « ${BETS[d.level].label} »`),
      render(el, api) {
        const d = api.data;
        const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
        d.pick = Math.max(1, Math.min(max, d.pick || 10));
        d.level ??= 1;
        const draw = () => {
          const b = BETS[d.level];
          el.innerHTML = `
            <p class="lead">Tu as répondu aux 5 questions. Combien de bonnes réponses ? Parie sur toi-même.</p>
            <div class="bet-levels">${BETS.map((x, i) => `
              <button class="bl ${i === d.level ? 'on' : ''}" data-l="${i}"><b>${x.label}</b><span>mise ×${String(x.mult).replace('.', ',')}</span></button>`).join('')}
            </div>
            ${max < 1 ? `<p class="warn">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="btn gold block test-add">+100 jetons (test)</button>' : ''}` : `
            <div class="bet-inline">
              <button class="chip-btn" data-v="-5">−5</button>
              <button class="chip-btn" data-v="-1">−1</button>
              <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
              <button class="chip-btn" data-v="1">+1</button>
              <button class="chip-btn" data-v="5">+5</button>
            </div>
            <p class="bet-sum">Si tu as raison : <b>+${Math.floor(d.pick * b.mult)} jetons</b> (ta mise de ${d.pick} comprise).<br>Sinon, ta mise est perdue.</p>
            <button class="btn gold block place">Je parie ${d.pick} jetons</button>`}
            <button class="btn ghost block skip2">Je ne parie pas</button>`;
          el.querySelectorAll('.bl').forEach((x) => x.onclick = () => { d.level = +x.dataset.l; draw(); });
          el.querySelectorAll('.chip-btn').forEach((x) => x.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +x.dataset.v)); draw(); });
          el.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); location.reload(); });
          el.querySelector('.place')?.addEventListener('click', () => {
            d.bet = d.pick;
            api.debit(d.bet, `Jour 3 : pari « ${b.label} »`, api.n);
            api.haptic([20, 30, 20]);
            api.complete({ bet: d.bet, level: d.level });
          });
          el.querySelector('.skip2').onclick = () => api.complete({ skipped: true });
        };
        draw();
      },
    },
    {
      id: 'reveal',
      title: 'La révélation',
      summary: (d) => `${d.score} / 5 · +${d.total} jetons`,
      render(el, api) {
        const S = api.state();
        const quiz = S.days[api.n].steps.quiz;
        const bet = S.days[api.n].steps.bet;
        const d = api.data;
        // Résultat calculé et payé avant l'animation.
        if (d.score == null) {
          d.score = scoreOf(quiz.answers);
          d.salary = d.score * PER_GOOD;
          d.betWon = !!(bet && !bet.skipped && d.score >= BETS[bet.level].need);
          d.payout = d.betWon ? Math.floor(bet.bet * BETS[bet.level].mult) : 0;
          d.total = d.salary + d.payout;
          if (d.salary) api.credit(d.salary, `Jour 3 : salaire, ${d.score} bonne${d.score > 1 ? 's' : ''} réponse${d.score > 1 ? 's' : ''}`, api.n);
          if (d.payout) api.credit(d.payout, `Jour 3 : pari gagné (${BETS[bet.level].label})`, api.n);
          api.save();
        }
        el.innerHTML = `
          <p class="lead">Le moment de vérité : les réponses se retournent une par une.</p>
          <button class="btn gold block go">Lancer la révélation</button>`;
        el.querySelector('.go').onclick = () => { unlockAudio(); openReveal({ api, quiz, bet, res: d, onClose: () => api.complete() }); };
      },
    },
    {
      id: 'open',
      title: 'Le cadeau',
      summary: () => 'Cadeau 3 ouvert',
      render(el, api) {
        el.innerHTML = `
          ${photoHTML(shown(5), { sharp: true })}
          <p class="lead center">Maintenant, ouvre ton cadeau n°<b>3</b>.</p>
          <button class="btn gold block">C'est ouvert</button>`;
        el.querySelector('button').onclick = () => { rain(el.querySelector('.mphoto'), 20); api.complete(); };
      },
    },
  ],
};

/* ───────────── La révélation, plein écran ───────────── */
function openReveal({ api, quiz, bet, res, onClose }) {
  const room = document.createElement('div');
  room.className = 'room quiz-room';
  const b = bet && !bet.skipped ? BETS[bet.level] : null;
  room.innerHTML = `
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill">Score : <b class="qs">0</b> / 5</div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="marquee"><div class="bulbs">${'<i></i>'.repeat(15)}</div><div class="marquee-title">La révélation</div><div class="bulbs">${'<i></i>'.repeat(15)}</div></div>
    <div class="rv-photo">${photoHTML(shown(4))}</div>
    <ol class="rv-list">${QUIZ.map((q, i) => `
      <li data-i="${i}"><div class="rv-q">${q.q}</div><div class="rv-a">${q.c[quiz.answers[i]]}</div><span class="rv-mark">?</span></li>`).join('')}
    </ol>
    <div class="rv-bet">${b ? `Ton pari : <b>${b.label}</b> · mise ${bet.bet} → <b>${Math.floor(bet.bet * b.mult)}</b><div class="rv-need"></div>` : 'Pas de pari aujourd\'hui. Juste ton salaire.'}</div>
    <div class="room-msg"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  // Ambiance mystère : pas de musique de jeu, une nappe grave et lente.
  music.stop();
  const drone = startDrone();
  const q = (s) => room.querySelector(s);
  const fx = { emit() {}, destroy() {} };
  let closed = false, good = 0;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));

  const need = () => {
    if (!b) return;
    const left = 5 - Number(room.dataset.done || 0);
    const missing = b.need - good;
    q('.rv-need').textContent = missing <= 0 ? 'Pari gagné !' : missing > left ? 'Pari perdu…' : `Il te faut encore ${missing} bonne${missing > 1 ? 's' : ''} réponse${missing > 1 ? 's' : ''}.`;
    q('.rv-bet').classList.toggle('won', missing <= 0);
    q('.rv-bet').classList.toggle('lost', missing > left);
  };
  need();

  const flipOne = (i) => {
    const li = room.querySelector(`.rv-list li[data-i="${i}"]`);
    li.classList.add('cur');
    li.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    tone(330, 0.9, { type: 'sine', vol: 0.05, slide: 1.02 });
    later(() => {
      const ok = quiz.answers[i] === 0;
      li.classList.remove('cur');
      li.classList.add(ok ? 'ok' : 'ko');
      li.querySelector('.rv-mark').textContent = ok ? '✓' : '✗';
      if (!ok) li.querySelector('.rv-a').insertAdjacentHTML('afterend', `<div class="rv-right">Bonne réponse : ${QUIZ[i].c[0]}</div>`);
      if (ok) { good++; q('.qs').textContent = good; [1318, 1976].forEach((f, j) => tone(f, 1.6, { type: 'sine', vol: 0.07, delay: j * 0.12 })); api.haptic(15); }
      else { tone(110, 1.2, { type: 'sine', vol: 0.18 }); api.haptic(30); }
      room.dataset.done = i + 1;
      need();
    }, 1900);
  };
  QUIZ.forEach((_, i) => later(() => flipOne(i), 1200 + i * 3200));

  later(() => {
    // Final : la photo complète et nette.
    // Final : la photo se dévoile lentement, en entier et nette.
    q('.rv-photo').innerHTML = photoHTML(shown(5));
    q('.rv-photo .mphoto').classList.add('slow');
    requestAnimationFrame(() => requestAnimationFrame(() => q('.rv-photo .mphoto').classList.add('sharp')));
    room.classList.add('lit');
    [523, 659, 784, 1046].forEach((f, j) => tone(f, 2.4, { type: 'sine', vol: 0.05, delay: j * 0.35 }));
    api.refresh();
    later(showEnd, 4200);
  }, 1200 + 5 * 3200 + 600);

  function showEnd() {
    if (closed) return;
    const end = document.createElement('div');
    end.className = 'room-end';
    end.innerHTML = `
      <div class="end-card">
        <div class="end-cap">${res.score} bonne${res.score > 1 ? 's' : ''} réponse${res.score > 1 ? 's' : ''} sur 5</div>
        <div class="end-total">+${res.total}</div>
        <div class="end-sub">jetons reçus${b ? ` (mise de ${bet.bet} comprise)` : ''}</div>
        <ul>
          <li><span>Salaire</span><span>${res.score} × ${PER_GOOD}</span><b>+${res.salary}</b></li>
          ${b ? `<li><span>Pari</span><span>${b.label}</span><b>${res.betWon ? '+' + res.payout : '✗'}</b></li>` : ''}
        </ul>
        <p>Maintenant, ouvre ton cadeau n°3.</p>
        <button class="lever end-btn">J'y vais</button>
      </div>`;
    room.append(end);
    end.querySelector('.end-btn').onclick = close;
  }

  function close() {
    if (closed) return;
    closed = true;
    timers.forEach(clearTimeout);
    removeEventListener('hashchange', close);
    drone.stop();
    music.play('lounge');
    fx.destroy();
    room.classList.remove('open');
    document.body.classList.remove('in-room');
    setTimeout(() => room.remove(), 250);
    api.refresh();
    onClose?.();
  }
  addEventListener('hashchange', close);
  room.addEventListener('pointerdown', unlockAudio, true);
  q('.room-quit').onclick = close;
  q('.room-sound').onclick = (e) => {
    setSound(!sound.on);
    e.target.textContent = sound.on ? '♪ on' : '♪ off';
    document.querySelector('#snd')?.classList.toggle('off', !sound.on);
  };
}

// Nappe grave et lente (deux notes qui respirent), pour l'ambiance mystère.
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
