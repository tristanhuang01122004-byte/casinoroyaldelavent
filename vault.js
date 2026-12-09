// Jour 10 : « La Salle des coffres » — 1. le Trousseau (salaire), 2. le Fan-Tan (table chinoise, 3 parties),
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
const FT_ONE = 3.8, FT_TWO = 1.9;        // un chiffre / deux chiffres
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
const RULES_FT = {
  title: 'Le Fan-Tan',
  steps: [
    'C\'est un vieux jeu des casinos de Macao. Facultatif : tu peux jouer ou passer.',
    'La croupière recouvre une poignée de <b>perles de jade</b> sous un bol. Personne ne sait combien il y en a.',
    'Tu paries sur <b>1, 2, 3 ou 4</b>. Tu peux choisir <b>un seul chiffre</b> ou <b>deux chiffres</b>.',
    'Elle soulève le bol et retire les perles <b>4 par 4</b>, jusqu\'à ce qu\'il en reste <b>1, 2, 3 ou 4</b>.',
    'Si ce qui reste est un de tes chiffres, tu gagnes.',
    'Tu as <b>3 parties</b>, avec une mise à chaque fois.',
  ],
  example: '<p>Il y a 23 perles. On en retire 4, 4, 4, 4, 4… il en reste <b>3</b>.</p><p>Tu avais misé <b>10 sur le 3</b> → tu reçois <b>38 jetons</b>. Tu avais misé 10 sur <b>« 3 ou 4 »</b> → tu reçois <b>19 jetons</b>.</p>',
  extra: '<p><b>Les gains</b> : un seul chiffre → mise ×3,8 · deux chiffres → mise ×1,9.</p><p><b>Les chances</b> : un chiffre → 25 % (environ 1 partie sur 4) · deux chiffres → 50 % (1 partie sur 2).</p>',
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
              <p class="lead">${done ? 'La salle des coffres est fermée pour aujourd\'hui.' : d.phase ? 'Les coffres t\'attendent toujours.' : 'Des clés, des cadenas… et une table venue de Macao.'}</p></div>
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
    if (d.phase === 'wheel') return ftBet();
    return finish();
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
      ftBet();
      if (!d.ftRules) showHowTo(room, { ...RULES_FT, button: 'J\'ai compris' }, () => { d.ftRules = true; api.save(); });
    };
  }

  // ── 2. Le Fan-Tan ──
  const ftLabel = (r) => `Jour 10 : Fan-Tan, il reste ${r.rest}`;
  function ftBet() {
    rules = RULES_FT;
    d.spins ||= [];
    room.classList.add('fantan');
    q('.vt-title').textContent = '福 Le Fan-Tan 福';
    if (d.spins.length >= SPINS) return finish();
    step(`Fan-Tan · partie ${d.spins.length + 1} / ${SPINS}`);
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    d.pick = Math.max(1, Math.min(max, d.pick || 5));
    d.nums ||= [];
    const last = d.spins[d.spins.length - 1];
    const mult = d.nums.length === 2 ? FT_TWO : FT_ONE;
    stage.innerHTML = `
      <div class="ft-table"><div class="ft-bowl"></div><div class="ft-beads"></div></div>
      <p class="vt-msg">${last ? `Partie précédente : il restait <b>${last.rest}</b> (${last.ret - last.bet >= 0 ? '+' : ''}${last.ret - last.bet}).` : 'Choisis 1 ou 2 chiffres, ta mise, puis on soulève le bol.'}</p>
      <div class="vt-bet ft-bet">
        <div class="ft-nums">${[1, 2, 3, 4].map((n) => `<button class="ft-n ${d.nums.includes(n) ? 'on' : ''}" data-n="${n}">${n}</button>`).join('')}</div>
        <p class="ft-sum">${!d.nums.length ? 'Touche 1 ou 2 chiffres.' : d.nums.length === 1 ? `Un chiffre : <b>×3,8</b> · 25 % de chances` : `Deux chiffres : <b>×1,9</b> · 50 % de chances`}</p>
        ${max < 1 ? `<p class="vt-msg">Pas assez de jetons pour miser.</p>${api.isTest() ? '<button class="lever test-add">+100 jetons (test)</button>' : ''}` : `
        <div class="bet-row">
          <button class="chip-btn" data-v="-5">−5</button><button class="chip-btn" data-v="-1">−1</button>
          <div class="bet-val"><b>${d.pick}</b><small>mise · max ${max}</small></div>
          <button class="chip-btn" data-v="1">+1</button><button class="chip-btn" data-v="5">+5</button>
        </div>
        <button class="lever spin" ${d.nums.length ? '' : 'disabled'}>${d.nums.length ? `Soulever le bol · si tu gagnes : ${Math.floor(d.pick * mult)} jetons` : 'Choisis tes chiffres'}</button>`}
        <button class="lever ghost skip">${d.spins.length ? 'Arrêter le Fan-Tan' : 'Passer le Fan-Tan'}</button>
      </div>`;
    stage.querySelectorAll('.ft-n').forEach((b) => b.onclick = () => {
      const n = +b.dataset.n;
      if (d.nums.includes(n)) d.nums = d.nums.filter((x) => x !== n);
      else d.nums = [...d.nums, n].slice(-2);
      tone(880, 0.06, { type: 'triangle', vol: 0.07 }); ftBet();
    });
    stage.querySelectorAll('.chip-btn').forEach((b) => b.onclick = () => { d.pick = Math.min(max, Math.max(1, d.pick + +b.dataset.v)); tone(1200, 0.04, { vol: 0.05 }); ftBet(); });
    stage.querySelector('.test-add')?.addEventListener('click', () => { api.credit(100, 'Test : jetons ajoutés'); api.refresh(); ftBet(); });
    stage.querySelector('.spin')?.addEventListener('click', ftPlay);
    stage.querySelector('.skip').onclick = () => finish();
  }
  function ftPlay() {
    if (busy || !d.nums.length) return;
    const max = Math.floor(api.balance() * CONFIG.tableMaxShare);
    if (max < 1) return ftBet();
    busy = true;
    const bet = Math.max(1, Math.min(max, d.pick));
    const nums = [...d.nums];
    const total = 17 + api.randInt(28);          // entre 17 et 44 perles
    const rest = ((total - 1) % 4) + 1;
    const mult = nums.length === 2 ? FT_TWO : FT_ONE;
    const ret = nums.includes(rest) ? Math.floor(bet * mult) : 0;
    const r = { bet, nums, total, rest, ret, paid: false };
    d.spins.push(r);
    api.debit(bet, `Jour 10 : Fan-Tan, partie ${d.spins.length} : ${bet} sur ${nums.join(' ou ')}`, api.n);
    api.save(); api.refresh();
    stage.querySelector('.ft-bet').innerHTML = `<div class="vt-msg">Ton pari : <b>${bet}</b> sur <b>${nums.join(' ou ')}</b></div>`;
    const msg = stage.querySelector('.vt-msg');
    msg.innerHTML = 'La croupière recouvre une poignée de perles…';
    const beadsEl = stage.querySelector('.ft-beads');
    const bowl = stage.querySelector('.ft-bowl');
    // Les perles, dispersées sur la table.
    beadsEl.innerHTML = Array.from({ length: total }, (_, i) => `<i style="--x:${(8 + ((i * 37) % 84)).toFixed(1)}%;--y:${(14 + ((i * 53) % 70)).toFixed(1)}%;--h:${(i * 23) % 40}deg"></i>`).join('');
    bowl.classList.add('down');
    tone(140, 0.3, { type: 'triangle', vol: 0.15 });
    later(() => { bowl.classList.remove('down'); bowl.classList.add('up'); msg.innerHTML = `Le bol se soulève… <b>${total}</b> perles. On les retire 4 par 4.`; gong(0.6); }, 1600);
    // Retrait 4 par 4, de plus en plus lent.
    const groups = Math.floor((total - 1) / 4);
    const beads = () => [...beadsEl.querySelectorAll('i:not(.gone)')];
    let t = 3000;
    for (let g = 0; g < groups; g++) {
      const left = groups - g;
      const pause = left <= 2 ? 1100 : left <= 4 ? 650 : 330;
      later(() => {
        beads().slice(0, 4).forEach((b) => b.classList.add('gone'));
        tone(1800 + Math.random() * 300, 0.04, { vol: 0.05 }); tone(1400, 0.04, { vol: 0.04, delay: 0.05 });
        const n = total - 4 * (g + 1);
        msg.innerHTML = n <= 8 ? `Il en reste <b>${n}</b>…` : `Il reste ${n} perles…`;
        if (left <= 2) api.haptic(15);
      }, t);
      t += pause;
    }
    later(() => ftResult(r), t + 600);
  }
  function gong(vol = 1) { tone(98, 2.4, { type: 'sine', vol: 0.25 * vol }); tone(196, 1.8, { type: 'sine', vol: 0.08 * vol }); tone(293, 1.2, { type: 'triangle', vol: 0.04 * vol }); }
  function ftResult(r) {
    if (r.paid === false) { r.paid = true; if (r.ret) api.credit(r.ret, ftLabel(r), api.n); }
    d.net = d.spins.reduce((a, s) => a + s.ret - s.bet, 0);
    api.save(); api.refresh();
    stage.querySelectorAll('.ft-beads i:not(.gone)').forEach((b) => b.classList.add('final'));
    const msg = stage.querySelector('.vt-msg');
    const profit = r.ret - r.bet;
    msg.innerHTML = `Il reste <b class="ft-big">${r.rest}</b> ! ${r.ret ? `Tu reçois <b>${r.ret} jetons</b> (${profit >= 0 ? '+' : ''}${profit}).` : 'Ta mise est perdue.'}`;
    gong();
    if (r.ret) { sfx.win(r.nums.length === 1); api.haptic([25, 40, 25]); const tr = stage.querySelector('.ft-table').getBoundingClientRect(); fx.emit(tr.left + tr.width / 2, tr.top + tr.height / 2, r.nums.length === 1 ? 140 : 70, { speed: 8 }); }
    else { sfx.lose(); api.haptic([60, 40, 60]); }
    busy = false;
    stage.querySelector('.ft-bet').innerHTML = `<button class="lever next">${d.spins.length < SPINS ? `Partie suivante (${d.spins.length + 1} / ${SPINS})` : 'Aller au coffre'}</button>`;
    stage.querySelector('.next').onclick = ftBet;
  }

  // ── Fin de la salle (le grand coffre « 1901 » est gardé pour le jour 14) ──
  function finish() {
    room.classList.remove('fantan');
    q('.vt-title').textContent = 'La Salle des coffres';
    d.phase = 'done';
    d.net = (d.spins || []).reduce((a, s) => a + s.ret - s.bet, 0);
    api.save(); api.refresh();
    step('Bilan');
    const total = (d.salary || 0) + d.net;
    stage.innerHTML = `
      <div class="vt-done">
        <div class="vt-locks">${Array.from({ length: LOCKS }, () => `<div class="vt-lock open">${lockSVG(true)}</div>`).join('')}</div>
        <p class="vt-msg">Trousseau : <b>+${d.salary || 0}</b> · Fan-Tan : <b>${d.net >= 0 ? '+' : ''}${d.net}</b></p>
        <p class="vt-msg">Aujourd'hui : <b>${total >= 0 ? '+' : ''}${total} jetons</b>.</p>
        <button class="lever vt-out">Sortir de la salle</button>
      </div>`;
    stage.querySelector('.vt-out').onclick = () => close(true);
  }

  // ── (non utilisé ici) Le coffre : code 1901 ──
  function vault(already) {
    room.classList.remove('fantan');
    q('.vt-title').textContent = 'La Salle des coffres';
    d.phase = 'vault'; api.save();
    step('Le grand coffre');
    stage.innerHTML = `
      <div class="vt-final">
        <div class="vt-door"><div class="vt-door-in"><div class="vt-dial"><span>${already ? CODE.split('').join(' ') : '_ _ _ _'}</span></div><i class="vt-h"></i></div></div>
        <p class="vt-msg vt-code-msg">${already ? 'Le coffre est ouvert.' : 'Un dernier coffre. Il ne s\'ouvre qu\'avec <b>un code à 4 chiffres</b>… à toi de le trouver.'}</p>
        <button class="lever vt-compose">${already ? 'Sortir de la salle' : 'Entrer le code'}</button>
      </div>`;
    if (already) { stage.querySelector('.vt-door').classList.add('open'); q('.vt-compose').onclick = () => close(true); return; }
    // Il tape lui-même le code, sans indice.
    q('.vt-compose').onclick = () => {
      let typed = '';
      d.codeTries ||= 0;
      const pad = document.createElement('div');
      pad.className = 'vt-pad';
      pad.innerHTML = `
        <p class="vt-hint" ${d.codeTries >= 5 ? '' : 'hidden'}>Indice : une date à ne pas oublier.</p>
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
          if (d.codeTries >= 5) pad.querySelector('.vt-hint').hidden = false;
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
    (d.spins || []).forEach((r) => { if (r.paid === false) { r.paid = true; if (r.ret) api.credit(r.ret, ftLabel(r), api.n); } });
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
  (d.spins || []).forEach((r) => { if (r.paid === false) { r.paid = true; if (r.ret) api.credit(r.ret, ftLabel(r), api.n); api.save(); } });
  go();
  if (!d.rulesSeen && (!d.phase || d.phase === 'keys')) showHowTo(room, { ...RULES_KEYS, button: 'J\'ai compris, je joue' }, () => { d.rulesSeen = true; api.save(); });
}
