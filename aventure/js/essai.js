/* La page d'essai : la liste des niveaux, la grille, le sens de chaque caractère. S'ouvre avec aventure/essai.html, ou en ajoutant #essai à l'adresse ; #essai=objets lance ce niveau. */
'use strict';
const Essai = (() => {
  const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  function open() {
    const box = make('section', { id: 'essai' }), sheet = make('div', { className: 'feuille' }), menu = make('button', { id: 'niveaux', textContent: 'Niveaux' }), grid = make('button', { id: 'voir', textContent: 'Grille' }), press = (on) => { Grille.show(on); grid.setAttribute('aria-pressed', on); };
    const go = (id) => { box.hidden = true; menu.hidden = grid.hidden = false; JEU.launch(id); }, list = make('div', { className: 'liste' });
    for (const l of Object.values(NIVEAUX)) { const bad = ZPartie.verifier(l), b = make('button', { textContent: l.name }); b.addEventListener('click', () => go(l.id)); list.append(b, make('span', { className: bad.length ? 'non' : '', textContent: bad.length ? 'À corriger : ' + bad.join(' ; ') : `${l.rows[0].length} × ${l.rows.length} cases, ${Object.keys(l.salles || {}).length || 'pas de'} salle secrète` })); }
    const key = make('dl'); for (const [c, t] of Object.entries(ZPartie.LEGENDE)) if (!/[B-F]/.test(c)) key.append(make('div', {}, make('dt', { textContent: c }), make('dd', { textContent: c === 'A' ? 'toboggan, de A à F (deux fois la même lettre : entrée et sortie)' : t })));
    sheet.append(make('h1', { textContent: "Page d'essai" }), make('p', { textContent: 'Choisis un niveau : il démarre tout de suite, avec sa grille.' }), list, make('h2', { textContent: 'Les caractères des niveaux' }), key); box.append(sheet); document.getElementById('app').append(menu, grid, box);
    menu.hidden = grid.hidden = true; menu.addEventListener('click', () => { JEU.stop(); box.hidden = false; }); grid.addEventListener('click', () => press(!Grille.on)); press(true); JEU.stop(); const want = location.hash.split('=')[1]; if (NIVEAUX[want]) go(want);
  }
  return { open };
})();
