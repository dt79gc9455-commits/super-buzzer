/* Les pages de l'accueil : Jouer (3 parties), Réglages, Aide. */
'use strict';
const Menus = (() => {
  const $ = (id) => document.getElementById(id), PAGES = ['accueil', 'parties', 'reglages', 'aide-page'], LIGNES = [['r-musique', 'musique'], ['r-son', 'son'], ['r-grand', 'grand']]; let S = null, choisi = () => {};
  const page = (nom) => { for (const p of PAGES) $(p).hidden = p !== nom; $('menus').hidden = !nom; if (nom === 'parties') parties(); if (nom === 'reglages') reglages(); };
  const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };
  function parties(sur = -1) {
    const box = $('places'); box.replaceChildren(...S.parties.map((p, n) => {
      const li = make('div', { className: 'place' + (p && n === S.d.derniere ? ' derniere' : '') }), b = make('button', { className: 'prendre' }, make('b', { textContent: `Partie ${n + 1}` }), make('span', { textContent: p ? `Niveau ${p.lieu}` : 'Nouvelle partie' })); if (p) b.append(make('span', { textContent: `${S.total(p)} Clochettes, ${p.pieces} pièces` }), make('span', { textContent: `${p.amis.length} ${p.amis.length > 1 ? 'amis libérés' : 'ami libéré'}` })); b.addEventListener('click', () => { S.ouvre(n); page(null); choisi(); }); li.append(b);
      if (p) { const x = make('button', { className: 'effacer', textContent: sur === n ? 'Oui, effacer' : 'Effacer' }); x.addEventListener('click', () => { if (sur === n) { S.efface(n); parties(); } else parties(n); }); li.append(x); } return li; })); $('sur').textContent = sur >= 0 ? `Effacer la partie ${sur + 1} pour toujours ? Appuie encore pour confirmer.` : S.ok ? 'Ta partie est gardée sur ce téléphone.' : 'Ce navigateur refuse de garder la partie : elle sera perdue en fermant la page.';
  }
  function applique() { const r = S.reglages; Sons.regle({ musique: r.musique, bruits: r.son }); document.body.classList.toggle('grand', r.grand); }
  function reglages() { const r = S.reglages; for (const [id, k] of LIGNES) { $(id).setAttribute('aria-checked', r[k]); $(id).textContent = r[k] ? 'Oui' : 'Non'; } }
  function branche(save, f) {
    S = save; choisi = f; applique(); for (const [id, k] of LIGNES) $(id).addEventListener('click', () => { S.regle(k, !S.reglages[k]); applique(); reglages(); });
    for (const [id, p] of [['a-jouer', 'parties'], ['a-reglages', 'reglages'], ['a-aide', 'aide-page']]) $(id).addEventListener('click', () => page(p)); for (const b of document.querySelectorAll('.retour')) b.addEventListener('click', () => page('accueil'));
  }
  return { page, branche };
})();
