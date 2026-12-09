// Jour 10 : « La Salle des coffres » — 1. le Trousseau (salaire), 2. la Roue du coffre (table, 3 tours),
// 3. le coffre s'ouvre avec le code 1901 (19 janvier), puis « ouvre ton cadeau n°10 ».
import { CONFIG } from './config.js';
import { rain } from './app.js';
import { sound, tone, unlockAudio, setSound, music } from './audio.js';
import { sparks, sfx } from './slot.js';
import { showHowTo } from './howto.js';

const LOCKS = 3, KEYS = 5, SPINS = 3;
const PAY_TRY = [10, 7, 5, 3, 1];           // jetons selon l'essai où le cadenas s'ouvre
const CODE = '1901';                        // 19 janvier
const KEY_COLORS = ['#e0b04a', '#c0c7d1', '#d9824a', '#8fc9a4', '#b48ad9'];
// Roue : chaque part a sa taille (= sa chance).
const WEDGES = [
  [0, 7], [1, 5], [0.5, 5], [0, 7], [2, 3.5], [0.5, 5], [0, 7], [1.5, 5], [10, 2], [0, 7],
  [1, 5], [0.5, 5], [3, 3.5], [0, 7], [1.5, 5], [0.5, 5], [20, 0.5], [0, 7], [2, 3.5], [1, 5],
];
const CHANCES = [[20, 0.5], [10, 2], [3, 3.5], [2, 7], [1.5, 10], [1, 15], [0.5, 20], [0, 42]];
const fmtM = (m) => `×${String(m).replace('.', ',')}`;

const RULES_KEYS = {
  title: 'Le Trousseau',
  steps: [
    'Tu as un trousseau de <b>5 clés</b> et <b>3 cadenas</b> à ouvrir, l\'un après l\'autre.',
    'Pour chaque cadenas, <b>une seule clé est la bonne</b>. Touche une clé pour l\'essayer.',
    'Si elle ne tourne pas, essaie-en une autre. Une clé qui a ouvert un cadenas quitte le trousseau.',
    '<b>Moins tu fais d\'essais, plus tu gagnes</b> : 1er essai = 10 jetons, 2e = 7, 3e = 5, 4e = 3, 5e = 1.',
    'C\'est ton salaire : <b>aucun risque</b>, tu ne peux rien perdre.',
  ],
  example: '<p>Le 1er cadenas s\'ouvre au 2e essai → <b>+7 jetons</b>.</p><p>Si les 3 cadenas s\'ouvrent du premier coup → <b>+30 jetons</b>.</p>',
};
const RULES_WHEEL = {
  title: 'La Roue du coffre',
  steps: [
    'C\'est facultatif : tu peux jouer ou passer.',
    'Tu choisis ta mise, puis tu fais tourner la roue.',
    'Elle s\'arrête sur un <b>multiplicateur</b> : tu reçois <b>ta mise × ce chiffre</b>.',
    '×0 = tu perds ta mise · ×1 = tu la récupères · ×20 = le jackpot.',
    'Plus une part est grande sur la roue, plus elle a de chances de sortir.',
    'Tu as <b>3 tours</b>, avec une mise à chaque fois.',
  ],
  example: '<p>Tu mises <b>10</b>. La roue s\'arrête sur <b>×2</b> → tu reçois <b>20 jetons</b>. Sur <b>×0</b> → tu perds tes 10.</p>',
  extra: `<p><b>Les chances</b> : ${CHANCES.map(([m, p]) => `${fmtM(m)} → ${String(p).replace('.', ',')} %`).join(' · ')}.</p><p>« ×0 → 42 % » veut dire que sur 100 tours, la roue s'arrête sur ×0 environ 42 fois.</p>`,
};

export const d10 = {
  steps: () => [
    {
      id: 'coffres',
      title: 'Le salaire · La Salle des coffres',
      summary: (d) => `+${(d.salary || 0) + (d.net || 0)} jetons`,
      render(el, api) {
        const d = api.data;
        const draw = () => {
          const done = d.phase === 'done';
          el.innerHTML = `
            <div class="vt-teaser"><div class="vt-door-mini"><i></i></div>
              <p class="lead">${done ? 'La salle des coffres est fermée pour aujourd\'hui.' : d.phase ? 'Les coffres t\'attendent toujours.' : 'Des clés, des cadenas, une roue… et un coffre qui ne s\'ouvre qu\'avec le bon code.'}</p></div>
            <button class="btn gold block go">${done ? 'Continuer' : d.phase ? 'Retourner aux coffres' : 'Entrer dans la salle des coffres'}</button>`;
          el.querySelector('.go').onclick = () => {
            if (done) return api.complete();
            unlockAudio();
            openVault({ api, onClose: (fin) => (fin ? api.complete() : draw()) });
          };
        };
        draw();
      },
    },
    {
      id: 'open',
      title: 'Le cadeau',
      summary: () => 'Cadeau 10 ouvert',
      render(el, api) {
        el.innerHTML = `<div class="vt-teaser"><div class="vt-door-mini open"><i></i></div>
          <p class="lead center">Tu as trouvé la bonne clé…<br>Maintenant, ouvre ton cadeau n°<b>10</b>.</p></div>
          <button class="btn gold block">C'est ouvert</button>`;
        el.querySelector('button').onclick = () => { rain(el.querySelector('.vt-door-mini'), 18); api.complete(); };
      },
    },
  ],
};

const keySVG = (c) => `<svg viewBox="0 0 24 60"><circle cx="12" cy="11" r="9" fill="none" stroke="${c}" stroke-width="5"/><rect x="9.5" y="19" width="5" height="36" rx="2" fill="${c}"/><rect x="14" y="42" width="7" height="4" fill="${c}"/><rect x="14" y="49" width="5" height="4" fill="${c}"/></svg>`;
const lockSVG = (open) => `<svg viewBox="0 0 60 70"><path d="M15 32 V20 a15 15 0 0 1 30 0 ${open ? 'V12' : 'V32'}" fill="none" stroke="#c0c7d1" stroke-width="7" ${open ? 'transform="translate(0 -10)"' : ''}/><rect x="6" y="30" width="48" height="36" rx="6" fill="#d9a441" stroke="#7a5414" stroke-width="2"/><circle cx="30" cy="45" r="5" fill="#3a2706"/><rect x="28" y="47" width="4" height="10" fill="#3a2706"/></svg>`;

/* ───────────── La salle ───────────── */
function openVault({ api, onClose }) {
  const d = api.data;
  const room = document.createElement('div');
  room.className = 'room vault';
  room.innerHTML = `
    <canvas class="room-sparks"></canvas>
    <div class="room-bar">
      <button class="room-quit">‹ Sortir</button>
      <div class="pot-pill vt-step"></div>
      <button class="room-sound">${sound.on ? '♪ on' : '♪ off'}</button>
    </div>
    <div class="vt-title">La Salle des coffres</div>
    <button class="howto-btn">Règles du jeu</button>
    <div class="vt-stage"></div>`;
  document.body.append(room);
  document.body.classList.add('in-room');
  requestAnimationFrame(() => room.classList.add('open'));
  music.intensity(0.3);
  music.play('room');
  const q = (s) => room.querySelector(s);
  const fx = sparks(q('.room-sparks'));
  const stage = q('.vt-stage');
  let closed = false, busy = false, rules = RULES_KEYS;
  const timers = [];
  const later = (f, ms) => timers.push(setTimeout(f, ms));
  const step = (t) => { q('.vt-step').textContent = t; };
  const clank = (ok) => { if (ok) { tone(180, 0.18, { type: 'square', vol: 0.18, slide: 0.5 }); tone(1200, 0.08, { vol: 0.08, delay: 0.12 }); } else { [0, 0.07, 0.14].forEach((t) => tone(900 + Math.random() * 200, 0.04, { type: 'square', vol: 0.06, delay: t })); } };

  function go() {
    if (!d.phase || d.phase === 'keys') return keys();
    if (d.phase === 'wheel') return wheelBet();
    if (d.phase === 'vault') return vault();
    return vault(true);
  }

  // ── 1. Le Trousseau ──
  function keys() {
    d.phase = 'keys';
    rules = RULES_KEYS;
    // Tirage des bonnes clés, enregistré dès l'arrivée.
    if (!d.answer) {
      const pool = [0, 1, 2, 3, 4];
      d.answer = Array.from({ length: LOCKS }, () => pool.splice(api.randInt(pool.length), 1)[0]);
      d.tries = [];
      d.opened = 0;
      d.salary = 0;
      d.started = true;
      api.save();
    }
    const L = d.opened;
    if (L >= LOCKS) return keysDone();
    step(`Cadenas ${L + 1} / ${LOCKS}`);
    const tried = d.tries[L] || [];
    const used = d.answer.slice(0, L);
    stage.innerHTML = `
      <div class="vt-locks">${Array.from({ length: LOCKS }, (_, i) => `<div class="vt-lock ${i < L ? 'open' : i === L ? 'cur' : ''}">${lockSVG(i < L)}<small>${i < L ? `+${PAY_TRY[Math.min(4, (d.tries[i] || []).length)]}` : i === L ? 'à ouvrir' : ''}</small></div>`).join('')}</div>
      <p class="vt-msg">${tried.length ? `Essai n°${tried.length + 1} : si cette clé est la bonne, tu gagnes <b>${PAY_TRY[tried.length]} jetons</b>.` : `Choisis une clé. Du premier coup : <b>${PAY_TRY[0]} jetons</b>.`}</p>
      <div class="vt-keys">${Array.from({ length: KEYS }, (_, k) => used.includes(k) ? '' : `<button class="vt-key ${tried.includes(k) ? 'no' : ''}" data-k="${k}" ${tried.includes(k) ? 'disabled' : ''}>${keySVG(KEY_COLORS[k])}<small>${tried.includes(k) ? '✗' : `Clé ${k + 1}`}</small></button>`).join('')}</div>
      <p class="vt-salary">Salaire gagné : <b>${d.salary}</b> jetons</p>`;
    stage.querySelectorAll('.vt-key:not([disabled])').forEach((b) => b.onclick = () => tryKey(+b.dataset.k, b));
  }
  function tryKey(k, btn) {
    if (busy) return;
    busy = true;
    const L = d.opened;
    const tried = (d.tries[L] ||= []);
    const ok = d.answer[L] === k;
    btn.classList.add('turning');
    tone(400, 0.25, { type: 'triangle', vol: 0.06, slide: 1.3 });
    later(() => {
      clank(ok);
      if (ok) {
        const pay = PAY_TRY[Math.min(4, tried.length)];
        d.salary += pay; d.opened++;
        api.credit(pay, `Jour 10 : cadenas ${L + 1} ouvert (essai n°${tried.length + 1})`, api.n);
        api.save();
        api.haptic([20, 40, 20]);
        stage.querySelector('.vt-lock.cur')?.classList.add('pop');
        const r = stage.querySelector('.vt-lock.cur')?.getBoundingClientRect();
        if (r) fx.emit(r.left + r.width / 2, r.top + r.height / 2, 50, { speed: 7 });
        api.refresh();
        later(() => { busy = false; keys(); }, 1100);
      } else {
        tried.push(k); api.save();
        btn.classList.remove('turning'); btn.classList.add('shake');
        api.haptic(50);
        later(() => { busy = false; keys(); }, 600);
      }
    }, 750);
  }
  function keysDone() {
    step('Trousseau terminé');
    stage.innerHTML = `
      <div class="vt-done">
        <div class="vt-locks">${Array.from({ length: LOCKS }, () => `<div class="vt-lock open">${lockSVG(true)}</div>`).join('')}</div>
        <p class="vt-msg">Les 3 cadenas sont ouverts. Ton salaire : <b>+${d.salary} jetons</b>.</p>
        <button class="lever vt-next">Continuer</button>
      </div>`;
    q('.vt-next').onclick = () => {
      d.phase = 'wheel'; d.spins ||= []; api.save();
      wheelBet();
      if (!d.wheelRules) showHowTo(room, { ...RULES_WHEEL, button: 'J\'ai compris' }, () => { d.wheelRules = true; api.save(); });
    };
  }

  // ── 2. La Roue du coffre ──
  function wheelSVG() {
    let a = 0, out = '';
    const tot = WEDGES.reduce((s, w) => s + w[1], 0);
    WEDGES.forEach(([m, size]) => {
      const a0 = a, a1 = a + (size / tot) * 360; a = a1;
      const p = (deg, r) => { const t = (deg - 90) * Math.PI / 180; return `${(100 + r * Math.cos(t)).toFixed(2)} ${(100 + r * Math.sin(t)).toFixed(2)}`; };
      const col = m === 20 ? '#ffd23f' : m === 10 ? '#e0563a' : m >= 2 ? '#3f8fd9' : m >= 1 ? '#5aa56a' : m > 0 ? '#7a8496' : '#2a2f38';
      out += `<path d="M100 100 L ${p(a0, 92)} A 92 92 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${p(a1, 92)} Z" fill="${col}" stroke="#c9ced8" stroke-width=".8"/>`;
      const mid = (a0 + a1) / 2;
      const [tx, ty] = p(mid, 70).split(' ');
      if (size >= 2) out += `<text x="${tx}" y="${ty}" transform="rotate(${mid} ${tx} ${ty})" text-anchor="middle" dominant-baseline="central" font-size="${size >= 5 ? 11 : 9}" font-weight="900" fill="${m === 20 ? '#2a1a00' : '#fff'}">${m === 0 ? '0' : String(m).replace('.', ',')}</text>`;
      else out += `<text x="${tx}" y="${ty}" transform="rotate(${mid} ${tx} ${ty})" text-anchor="middle" dominant-baseline="central" font-size="8" fill="#2a1a00">★</text>`;
    });
    return `<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="98" fill="#555c68" stroke="#c9ced8" stroke-width="3"/>${out}
      <circle cx="100" cy="100" r="30" fill="#3a3f48" stroke="#c9ced8" stroke-width="3"/>${Array.from({ length: 12 }, (_, i) => `<line x1="100" y1="74" x2="100" y2="80" stroke="#c9ced8" stroke-width="2" transform="rotate(${i * 30} 100 100)"/>`).join('')}
      <circle cx="100" cy="100" r="8" fill="#c9ced8"/></svg>`;
  }
  let wheelAngle = 0;
  function wheelBet() {
    rules = RULES_WHEEL;
    d.spins ||= [];
    if (d.spins.length >= SPINS) { d.phase = 'vault'; api.save(); return vault(); }
    step(`Roue · tour ${d.spins.length + 1} / ${SPINS}`);
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    const last = d.spins[d.spins.length - 1];
    stage.innerHTML = `
      <div class="vt-wheel-wrap"><div class="vt-wheel" style="transform:rotate(${wheelAngle}deg)">${wheelSVG()}</div><div class="vt-pointer">▼</div><div class="vt-res"></div></div>
      <p class="vt-msg">${last ? `Tour précédent : <b>${fmtM(last.m)}</b> (${last.ret - last.bet >= 0 ? '+' : ''}${last.ret - last.bet}).` : 'Mise, puis fais tourner la roue. Facultatif.'}</p>
      <div class="vt-bet">
        ${max < 1 ? `<p class="vt-msg">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}` : `
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <div class="vt-chances">${CHANCES.map(([m, p]) => `<span><b>${fmtM(m)}</b>${String(p).replace('.', ',')} %</span>`).join('')}</div>
        <button class="lever spin">Faire tourner (${d.pick} jetons)</button>`}
        <button class="lever ghost skip">${d.spins.length ? 'Arrêter la roue' : 'Passer la roue'}</button>
      </div>`;
    stage.querySelectorAll('.chip-btn').forEach((b) => b.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +b.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); wheelBet(); });
    stage.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); wheelBet(); });
    stage.querySelector('.spin')?.addEventListener('click', spin);
    stage.querySelector('.skip').onclick = () => { d.phase = 'vault'; api.save(); vault(); };
  }
  function spin() {
    if (busy) return;
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    if (max < 1) return wheelBet();
    busy = true;
    const bet = Math.max(1, Math.min(max, d.pick));
    // Tirage pondéré par la taille des parts.
    const tot = WEDGES.reduce((s, w) => s + w[1], 0);
    let u = api.rand() * tot, idx = 0;
    while (u >= WEDGES[idx][1]) { u -= WEDGES[idx][1]; idx++; }
    const m = WEDGES[idx][0];
    const r = { bet, idx, m, ret: Math.floor(bet * m), paid: false };
    d.spins.push(r);
    api.debit(bet, `Jour 10 : roue du coffre, tour ${d.spins.length} : mise de ${bet}`, api.n);
    api.save(); api.refresh();
    stage.querySelector('.vt-bet').innerHTML = `<div class="vt-msg">Mise : <b>${bet}</b> · la roue tourne…</div>`;
    // Angle de la part (centre + petit décalage) amené sous le pointeur.
    let start = 0; for (let i = 0; i < idx; i++) start += WEDGES[i][1];
    const center = ((start + WEDGES[idx][1] * (0.2 + 0.6 * api.rand())) / tot) * 360;
    const target = Math.ceil(wheelAngle / 360) * 360 + 6 * 360 + (360 - center);
    const wh = stage.querySelector('.vt-wheel');
    const t0 = performance.now(), DUR = 6500, from = wheelAngle;
    let lastTick = 0, lastA = from;
    const frame = (now) => {
      if (closed) return;
      const k = Math.min(1, (now - t0) / DUR);
      const e = 1 - Math.pow(1 - k, 4);
      const a = from + (target - from) * e;
      wh.style.transform = `rotate(${a}deg)`;
      if (a - lastA > 18 && now - lastTick > 40) { lastA = a; lastTick = now; tone(1500, 0.02, { vol: 0.03 + 0.05 * k }); }
      if (k < 1) requestAnimationFrame(frame); else { wheelAngle = target % 360; land(r); }
    };
    requestAnimationFrame(frame);
  }
  function land(r) {
    if (r.paid === false) { r.paid = true; if (r.ret) api.credit(r.ret, `Jour 10 : roue du coffre, ${fmtM(r.m)}`, api.n); }
    d.net = d.spins.reduce((a, s) => a + s.ret - s.bet, 0);
    api.save(); api.refresh();
    const res = stage.querySelector('.vt-res');
    res.innerHTML = `<b>${fmtM(r.m)}</b>`; res.className = `vt-res show ${r.m >= 10 ? 'big' : ''}`;
    const profit = r.ret - r.bet;
    stage.querySelector('.vt-msg').innerHTML = `La roue s'arrête sur <b>${fmtM(r.m)}</b> ! ${r.ret ? `Tu reçois <b>${r.ret} jetons</b> (${profit >= 0 ? '+' : ''}${profit}).` : 'Ta mise est perdue.'}`;
    const wr = stage.querySelector('.vt-wheel-wrap').getBoundingClientRect();
    if (r.m >= 2) { sfx.win(r.m >= 10); api.haptic([25, 40, 25]); fx.emit(wr.left + wr.width / 2, wr.top + wr.height / 2, r.m >= 10 ? 180 : 80, { speed: 9 }); if (r.m >= 10) { room.classList.add('flash'); later(() => room.classList.remove('flash'), 700); } }
    else if (r.m === 0) { sfx.lose(); api.haptic([60, 40, 60]); }
    else tone(880, 0.15, { type: 'triangle', vol: 0.1 });
    busy = false;
    stage.querySelector('.vt-bet').innerHTML = `<button class="lever next">${d.spins.length < SPINS ? `Tour suivant (${d.spins.length + 1} / ${SPINS})` : 'Aller au coffre'}</button>`;
    stage.querySelector('.next').onclick = wheelBet;
  }

  // ── 3. Le coffre : code 1901 ──
  function vault(already) {
    d.phase = 'vault'; api.save();
    step('Le grand coffre');
    stage.innerHTML = `
      <div class="vt-final">
        <div class="vt-door"><div class="vt-door-in"><div class="vt-dial"><span>${already ? CODE.split('').join(' ') : '_ _ _ _'}</span></div><i class="vt-h"></i></div></div>
        <p class="vt-msg vt-code-msg">${already ? 'Le coffre est ouvert.' : 'Un dernier coffre. Il ne s\'ouvre qu\'avec <b>un code à 4 chiffres</b>… à toi de le trouver.'}</p>
        <button class="lever vt-compose">${already ? 'Sortir de la salle' : 'Entrer le code'}</button>
      </div>`;
    if (already) { stage.querySelector('.vt-door').classList.add('open'); q('.vt-compose').onclick = () => close(true); return; }
    // Il tape lui-même le code, avec des indices de plus en plus clairs.
    const HINTS = [
      'Indice : une date à 4 chiffres (le jour, puis le mois).',
      'Indice : le jour où tout a commencé entre vous.',
      'Indice : un jour de janvier…',
      'Dernier indice : le <b>19</b> janvier → <b>19</b> puis <b>01</b>.',
    ];
    q('.vt-compose').onclick = () => {
      let typed = '';
      d.codeTries ||= 0;
      const pad = document.createElement('div');
      pad.className = 'vt-pad';
      pad.innerHTML = `
        <p class="vt-hint">${HINTS[Math.min(d.codeTries, HINTS.length - 1)]}</p>
        <div class="vt-keys-pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, '✓'].map((k) => `<button class="vt-pk" data-k="${k}">${k}</button>`).join('')}</div>`;
      q('.vt-compose').replaceWith(pad);
      const dial = stage.querySelector('.vt-dial span');
      const show = () => { dial.textContent = (typed + '____').slice(0, 4).split('').join(' '); };
      show();
      pad.querySelectorAll('.vt-pk').forEach((b) => b.onclick = () => {
        const k = b.dataset.k;
        if (k === '⌫') { typed = typed.slice(0, -1); tone(500, 0.04, { vol: 0.05 }); return show(); }
        if (k === '✓') return check();
        if (typed.length >= 4) return;
        typed += k;
        tone(700 + typed.length * 120, 0.06, { type: 'square', vol: 0.07 }); api.haptic(10);
        stage.querySelector('.vt-dial').classList.remove('spin'); void stage.offsetWidth; stage.querySelector('.vt-dial').classList.add('spin');
        show();
        if (typed.length === 4) later(check, 350);
      });
      function check() {
        if (typed.length < 4) return;
        if (typed !== CODE) {
          d.codeTries++; api.save();
          tone(110, 0.4, { type: 'square', vol: 0.15 }); api.haptic([60, 40, 60]);
          stage.querySelector('.vt-door').classList.remove('shake'); void stage.offsetWidth; stage.querySelector('.vt-door').classList.add('shake');
          stage.querySelector('.vt-code-msg').innerHTML = `<b>${typed.split('').join(' ')}</b> : mauvais code. Le coffre reste fermé.`;
          pad.querySelector('.vt-hint').innerHTML = HINTS[Math.min(d.codeTries, HINTS.length - 1)];
          typed = ''; later(show, 700);
          return;
        }
        pad.querySelectorAll('.vt-pk').forEach((x) => { x.disabled = true; });
        stage.querySelector('.vt-code-msg').innerHTML = '<b>1 9 0 1</b>… le 19 janvier.';
        tone(120, 0.6, { type: 'sawtooth', vol: 0.15, slide: 0.6 });
        api.haptic([30, 60, 30, 60, 120]);
        later(() => {
          stage.querySelector('.vt-door').classList.add('open');
          sfx.win(true);
          room.classList.add('flash'); later(() => room.classList.remove('flash'), 800);
          const r = stage.querySelector('.vt-door').getBoundingClientRect();
          for (let k = 0; k < 5; k++) later(() => fx.emit(r.left + r.width / 2, r.top + r.height / 2, 90, { speed: 9 }), k * 220);
          stage.querySelector('.vt-code-msg').innerHTML = 'Le coffre s\'ouvre… Tu as trouvé la bonne clé.';
          d.phase = 'done'; api.save();
          pad.innerHTML = '<button class="lever vt-out">Sortir de la salle</button>';
          pad.querySelector('.vt-out').onclick = () => close(true);
        }, 1600);
      }
    };
  }

  function close(finished = false) {
    if (closed) return;
    (d.spins || []).forEach((r) => { if (r.paid === false) { r.paid = true; if (r.ret) api.credit(r.ret, `Jour 10 : roue du coffre, ${fmtM(r.m)}`, api.n); } });
    d.net = (d.spins || []).reduce((a, s) => a + s.ret - s.bet, 0);
    api.save();
    closed = true;
    timers.forEach(clearTimeout);
    removeEventListener('hashchange', onHash);
    music.play('lounge');
    fx.destroy();
    room.classList.remove('open');
    document.body.classList.remove('in-room');
    setTimeout(() => room.remove(), 250);
    api.refresh();
    onClose?.(finished && d.phase === 'done');
  }
  const onHash = () => close();
  addEventListener('hashchange', onHash);
  room.addEventListener('pointerdown', unlockAudio, true);
  q('.room-quit').onclick = () => { if (!busy) close(); };
  q('.howto-btn').onclick = () => { if (!busy) showHowTo(room, rules); };
  q('.room-sound').onclick = (e) => {
    setSound(!sound.on);
    e.target.textContent = sound.on ? '♪ on' : '♪ off';
    document.querySelector('#snd')?.classList.toggle('off', !sound.on);
  };
  (d.spins || []).forEach((r) => { if (r.paid === false) { r.paid = true; if (r.ret) api.credit(r.ret, `Jour 10 : roue du coffre, ${fmtM(r.m)}`, api.n); api.save(); } });
  go();
  if (!d.rulesSeen && (!d.phase || d.phase === 'keys')) showHowTo(room, { ...RULES_KEYS, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
}
