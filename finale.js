// Le 25 décembre : « La fermeture du casino ».
// Les comptes jour par jour → l'encaissement (enregistré AVANT l'animation) → le montant géant
// → l'enveloppe du tout premier jour, cette fois avec la vraie mise → la lettre de la croupière → « Fin ».
import { CONFIG, DAYS } from './config.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks } from './slot.js';
import { invitationHTML } from './intro.js';

const DEALER = 'Croupichaton';
const LAST = 24;

const LETTER = [
  'Voilà, c\'est la fin, mon chaton.',
  '24 jours de jetons, de mises un peu folles et de cadeaux à ouvrir.',
  'T\'as joué comme un vrai flambeur… et des fois comme un bébé chat, hein.',
  'Le casino ferme ses portes ce soir, mais notre soirée à nous, elle commence bientôt.',
  'Joyeux Noël, bébé.',
];

const fmtEur = (v) => v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
const sgn = (v) => (v > 0 ? `+${v}` : v < 0 ? `−${-v}` : '0');

// ctx : { S, haptic, cash(), onClose(cashed) }
export function openFinale(ctx) {
  const { S } = ctx;
  const replay = !!S.final;
  const ledger = S.ledger.filter((l) => l.amount);
  const perDay = Array.from({ length: LAST }, (_, i) => ledger.filter((l) => l.day === i + 1).reduce((a, l) => a + l.amount, 0));
  const other = ledger.filter((l) => !(l.day >= 1 && l.day <= LAST)).reduce((a, l) => a + l.amount, 0);
  const won = ledger.filter((l) => l.amount > 0).reduce((a, l) => a + l.amount, 0);
  const spent = ledger.filter((l) => l.amount < 0).reduce((a, l) => a - l.amount, 0);
  const bought = Object.values(S.days).filter((d) => d.steps?.caisse?.paid).length;
  const best = perDay.reduce((b, v, i) => (v > perDay[b] ? i : b), 0);
  const pending = Object.keys(DAYS).map(Number).filter((d) => DAYS[d].kind === 'case' && !S.days[d]?.steps?.caisse?.done);
  const balance = () => (S.final ? S.final.balance : S.balance);
  const euros = () => Math.min(balance() / CONFIG.tokensPerEuro, CONFIG.euroCap);

  const room = document.createElement('div');
  room.className = 'room fermeture';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="fn-snow">${Array.from({ length: 36 }, (_, i) => `<i style="--x:${(i * 29) % 100}%;--d:${6 + (i % 7)}s;--t:${-(i * 0.7) % 9}s;--s:${2 + (i % 3)}px"></i>`).join('')}</div>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill">25 décembre</div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="fn-lights">${Array.from({ length: 13 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</div>
    <div class="fn-title">Casino Royal<small>de l'Avent</small></div>
    <div class="fn-stage"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity?.(0.12);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const stage = q('.fn-stage');
  const fx = sparks(q('.room-sparks'));
  let closed = false;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const wait = (ms) => new Promise((res) => later(res, ms));
  const haptic = (p) => ctx.haptic?.(p);

  const tick = (k = 0) => tone(1200 + k * 18, 0.03, { vol: 0.05 });
  const roll = (sec) => { const n = Math.floor(sec * 24); for (let k = 0; k < n; k++) tone(90 + k, 0.05, { type: 'triangle', vol: 0.05 + 0.22 * (k / n), delay: (k / n) ** 0.8 * sec }); };
  const cymbal = () => { tone(70, 0.9, { type: 'sine', vol: 0.6, slide: 0.5 }); for (let k = 0; k < 7; k++) tone(3000 + Math.random() * 3000, 0.7, { type: 'square', vol: 0.02, delay: k * 0.01 }); };
  const chime = () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.12, delay: i * 0.12 }));
  const burst = (x, y, n = 120) => fx.emit(x, y, n, { speed: 10, g: 0.12, life: 85 });

  function whisper(text, y) {
    room.querySelectorAll('.wh').forEach((w) => w.remove());
    const w = document.createElement('div');
    w.className = 'wh right';
    w.textContent = text;
    w.style.setProperty('--y', `${y}px`);
    room.append(w);
    later(() => w.classList.add('out'), 2200);
    later(() => w.remove(), 2700);
  }

  const show = (html, cls = '') => {
    stage.className = `fn-stage ${cls}`;
    stage.innerHTML = html;
    stage.scrollIntoView?.({ block: 'start' });
    room.scrollTop = 0;
  };

  // 1. Le dernier soir
  function intro() {
    show(`
      <div class="fn-card">
        <div class="fn-cap">Dernière nuit au casino</div>
        <p class="fn-say">${DEALER} : « Voilà bébé, c'est le dernier jour. Le casino ferme ses portes ce soir. On fait les comptes ? »</p>
        <button class="lever fn-go">Faire les comptes</button>
      </div>`, 'in');
    q('.fn-go').onclick = () => { unlockAudio(); counts(); };
  }

  // 2. Les comptes, jour par jour
  async function counts() {
    show(`
      <div class="fn-card">
        <div class="fn-cap">Tes 24 jours</div>
        <div class="fn-grid">${perDay.map((v, i) => `<div class="fn-day" data-i="${i}"><span>${i + 1}</span><b>${sgn(v)}</b></div>`).join('')}</div>
        <div class="fn-run"><span>Tes jetons</span><b class="fn-run-n">${other > 0 ? other : 0}</b></div>
        <div class="fn-stats"></div>
        <div class="fn-after"></div>
      </div>`);
    const tiles = [...room.querySelectorAll('.fn-day')];
    const run = q('.fn-run-n');
    let acc = other;
    whisper('je recompte deux fois, je triche pas hein', q('.fn-grid').getBoundingClientRect().top - 30);
    for (let i = 0; i < LAST; i++) {
      await wait(170);
      if (closed) return;
      acc += perDay[i];
      tiles[i].classList.add('lit', perDay[i] > 0 ? 'up' : perDay[i] < 0 ? 'down' : 'zero');
      run.textContent = acc.toLocaleString('fr-FR');
      tick(i);
      if (i % 4 === 3) haptic(8);
    }
    run.textContent = balance().toLocaleString('fr-FR');
    await wait(500);
    if (closed) return;
    tiles[best].classList.add('best');
    q('.fn-stats').innerHTML = `
      <div><b>${won.toLocaleString('fr-FR')}</b><small>jetons gagnés</small></div>
      <div><b>${spent.toLocaleString('fr-FR')}</b><small>jetons dépensés</small></div>
      <div><b>${bought}</b><small>cadeau${bought > 1 ? 'x' : ''} acheté${bought > 1 ? 's' : ''}</small></div>
      <div><b>Jour ${best + 1}</b><small>ton meilleur jour (${sgn(perDay[best])})</small></div>`;
    tone(660, 0.3, { type: 'triangle', vol: 0.14, slide: 1.3 });
    await wait(600);
    if (closed) return;
    const after = q('.fn-after');
    if (replay) {
      after.innerHTML = '<button class="lever fn-go">Revoir l\'encaissement</button>';
      q('.fn-go').onclick = () => reveal();
      return;
    }
    after.innerHTML = `
      <p class="fn-rule">Tes jetons deviennent ta mise pour la soirée au casino : <b>10 jetons = 1 €</b>, ${CONFIG.euroCap} € maximum.
      ${balance()} jetons → <b>${fmtEur(euros())}</b>.</p>
      ${pending.length ? `<p class="fn-warn">Cadeau${pending.length > 1 ? 'x' : ''} pas encore payé${pending.length > 1 ? 's' : ''} : n°${pending.join(', n°')}. Après l'encaissement, ${pending.length > 1 ? 'ils reviennent' : 'il revient'} à la croupière.</p>` : ''}
      <button class="lever fn-go">Encaisser mes jetons</button>`;
    q('.fn-go').onclick = confirm;
  }

  // 3. La confirmation
  function confirm() {
    const box = document.createElement('div');
    box.className = 'room-end';
    box.innerHTML = `
      <div class="end-card fn-confirm">
        <div class="end-cap">Encaisser ?</div>
        <p>C'est définitif : après ça, plus aucune mise et plus aucun achat.</p>
        <button class="lever fn-yes">Encaisser</button>
        <button class="fn-no">Pas encore</button>
      </div>`;
    room.append(box);
    box.querySelector('.fn-no').onclick = () => box.remove();
    box.querySelector('.fn-yes').onclick = () => {
      box.remove();
      if (!S.final) ctx.cash(); // enregistré AVANT l'animation
      reveal();
    };
  }

  // 4. Le montant géant
  async function reveal() {
    const total = euros();
    show(`
      <div class="fn-reveal">
        <div class="fn-cap">Ta mise au casino</div>
        <div class="fn-amount">0,00 €</div>
        <div class="fn-sub">${balance().toLocaleString('fr-FR')} jetons${balance() >= CONFIG.euroCap * CONFIG.tokensPerEuro ? ' · plafond atteint' : ''}</div>
        <div class="fn-after"></div>
      </div>`, 'dark');
    room.classList.add('dim');
    roll(2.6);
    haptic([10, 80, 10, 80, 10, 80, 10, 80, 10]);
    await wait(2700);
    if (closed) return;
    const el = q('.fn-amount');
    const t0 = performance.now(), dur = 1400;
    await new Promise((res) => {
      const step = (t) => {
        const k = Math.min(1, (t - t0) / dur);
        el.textContent = fmtEur(Math.round(total * (1 - (1 - k) ** 3) * 100) / 100);
        if (k < 1 && !closed) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
    if (closed) return;
    el.textContent = fmtEur(total);
    room.classList.remove('dim');
    el.classList.add('pop');
    cymbal();
    haptic([40, 40, 120]);
    room.classList.add('flash'); later(() => room.classList.remove('flash'), 700);
    const r = el.getBoundingClientRect();
    burst(r.left + r.width / 2, r.top + r.height / 2, 160);
    later(() => burst(innerWidth * 0.2, innerHeight * 0.3, 70), 350);
    later(() => burst(innerWidth * 0.8, innerHeight * 0.3, 70), 650);
    await wait(1200);
    if (closed) return;
    q('.fn-after').innerHTML = `<p class="fn-say">${DEALER} : « C'est tout pour toi, mon chaton. »</p><button class="lever fn-go">Ouvrir l'enveloppe</button>`;
    q('.fn-go').onclick = envelope;
  }

  // 5. L'enveloppe du premier jour, cette fois avec la vraie mise
  function envelope() {
    show(`
      <div class="fn-env-wrap">
        <div class="env">
          <div class="env-back"></div>
          <div class="env-card">${invitationHTML(fmtEur(euros()))}</div>
          <div class="env-front"></div>
          <div class="env-flap"></div>
          <button class="seal" aria-label="Briser le sceau"><span>CR</span></button>
        </div>
        <p class="fn-hint">Brise le sceau</p>
      </div>`);
    const env = q('.env');
    q('.seal').onclick = () => {
      if (env.classList.contains('open')) return;
      env.classList.add('open');
      tone(2200, 0.04, { vol: 0.1 }); tone(260, 0.16, { type: 'triangle', vol: 0.35, slide: 0.5 });
      haptic([20, 40, 30]);
      q('.fn-hint').textContent = '';
      later(() => {
        if (closed) return;
        show(`
          <div class="fn-inv">${invitationHTML(fmtEur(euros()))}</div>
          <button class="lever fn-go">Un dernier mot…</button>`, 'in');
        chime();
        const r = q('.inv-amount').getBoundingClientRect();
        burst(r.left + r.width / 2, r.top + r.height / 2, 90);
        q('.fn-go').onclick = letter;
      }, 1500);
    };
  }

  // 6. La lettre
  async function letter() {
    show(`
      <div class="fn-letter">
        ${LETTER.map((l) => `<p>${l}</p>`).join('')}
        <div class="fn-sign">${DEALER}</div>
      </div>
      <button class="lever fn-go">Fermer le casino</button>`);
    const ps = [...room.querySelectorAll('.fn-letter p, .fn-sign')];
    const go = q('.fn-go');
    for (let i = 0; i < ps.length; i++) {
      await wait(i ? 1300 : 300);
      if (closed) return;
      ps[i].classList.add('in');
      tone(1568 - i * 90, 0.4, { type: 'sine', vol: 0.05 });
    }
    await wait(600);
    if (closed) return;
    go.classList.add('in');
    go.onclick = fin;
  }

  // 7. Fin
  async function fin() {
    music.play('lounge');
    show(`
      <div class="fn-fin">
        <div class="fn-fin-word">Fin</div>
        <p>Le Casino Royal de l'Avent ferme ses portes.</p>
        <p class="fn-fin-small">1<sup>er</sup> – 25 décembre ${CONFIG.year}<br>${CONFIG.memberNo ? `membre ${CONFIG.memberNo} · ` : ''}merci d'avoir joué</p>
        <button class="lever fn-go">Quitter le casino</button>
      </div>`, 'fin');
    // les guirlandes s'éteignent une à une
    room.querySelectorAll('.fn-lights i').forEach((l, i) => later(() => { l.classList.add('off'); tone(500 - i * 20, 0.08, { type: 'triangle', vol: 0.05 }); }, 600 + i * 170));
    later(() => room.classList.add('night'), 600 + 13 * 170);
    later(() => { if (!closed) { chime(); burst(innerWidth / 2, innerHeight * 0.35, 120); } }, 900 + 13 * 170);
    q('.fn-go').onclick = () => close();
  }

  function close() {
    if (closed) return;
    closed = true;
    timers.forEach(clearTimeout);
    removeEventListener('hashchange', onHash);
    music.play('lounge');
    fx.destroy();
    room.classList.remove('open');
    document.body.classList.remove('in-room');
    setTimeout(() => room.remove(), 250);
    ctx.onClose?.(!!S.final);
  }
  const onHash = () => close();
  addEventListener('hashchange', onHash);
  room.addEventListener('pointerdown', unlockAudio, true);
  q('.room-quit').onclick = () => close();
  q('.room-sound').onclick = (e) => {
    setSound(!sound.on);
    e.target.textContent = sound.on ? '♪ on' : '♪ off';
    document.querySelector('#snd')?.classList.toggle('off', !sound.on);
  };

  if (replay) counts(); else intro();
}
