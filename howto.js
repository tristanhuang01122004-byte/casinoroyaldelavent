// Fiche « Comment jouer », réutilisable dans toutes les salles.
// Étapes numérotées en phrases simples + un exemple chiffré.
export function showHowTo(room, { title, steps, example, extra, cap = 'Comment jouer', button = 'J\'ai compris' }, onDone) {
  room.querySelector('.howto-ov')?.remove();
  const ov = document.createElement('div');
  ov.className = 'howto-ov';
  ov.innerHTML = `
    <div class="howto-card">
      <div class="howto-cap">${cap}</div>
      <h3>${title}</h3>
      <ol class="howto-steps">${steps.map((s) => `<li>${s}</li>`).join('')}</ol>
      ${example ? `<div class="howto-ex"><b>Exemple</b>${example}</div>` : ''}
      ${extra ? `<div class="howto-extra">${extra}</div>` : ''}
      <button class="lever howto-ok">${button}</button>
    </div>`;
  room.append(ov);
  ov.querySelector('.howto-ok').onclick = () => { ov.remove(); onDone?.(); };
}
