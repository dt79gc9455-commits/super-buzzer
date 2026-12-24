/* Plateaux de Zinzin Party, décrits en données. Pour en ajouter un : copier un bloc de PLATEAUX et changer les valeurs.
   Un plateau est fait de chemins. Le premier est une boucle ; les autres partent d'une case et en rejoignent une autre.
   - cases : une lettre par case (voir LETTRES), numérotées à la suite d'un chemin à l'autre
   - pts   : points par où passe le chemin [x, z, hauteur], x vers la droite, z vers la caméra ; les cases s'y répartissent seules
   - routes : nom de chaque chemin proposé aux carrefours
   - sauts : arrivée de chaque tremplin ; couronnes : les places possibles de la Couronne
   - comptoirs : le magasin de chaque case boutique
   - decor : [modèle, x, z, taille, rotation], modèles dans SCENERY (kart/js/models.js) ; tout est posé au sol
   Fichier lu par le navigateur et par les tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.ZPBoards = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LETTRES = { D: 'depart', b: 'bleue', r: 'rouge', s: 'surprise', o: 'boutique', d: 'duel', t: 'tremplin' };

  const PLATEAUX = [{
    id: 'ile-mangue', name: 'Île Mangue', note: 'Une plage, une cascade et deux raccourcis risqués',
    chemins: [
      { // le tour de l'île
        cases: 'Dbbsrbbobdbsbrbtsbbdsotbrbsb',
        pts: [[-7, 12.5, 1.3], [0, 13.4, 1.9], [5, 13.3, 1.9], [11, 12.3, 1.3], [18, 9, 1.1], [21.5, 2, 1], [19, -6, 1.2], [11, -10.8, 1.9], [1, -13.2, 2.7], [-9, -11.6, 2.4], [-17.5, -7.5, 1.7], [-21.5, 0.5, 1.3], [-16.5, 8.5, 1.3]],
      },
      { de: 5, vers: 13, cases: 'rbrtd', pts: [[11.6, 7, 1.7], [10.4, 0.8, 2], [10.8, -5.4, 2]] },  // entre la plage et la cascade
      { de: 17, vers: 24, cases: 'rsbo', pts: [[-10, -6, 2.2], [-9.6, 0.4, 1.9], [-12, 4.6, 1.5]] }, // sous les manguiers
    ],
    routes: { 6: 'La plage', 28: 'Le raccourci', 18: 'La côte', 33: 'Les manguiers' }, // nom affiché aux carrefours, par première case
    sauts: { 15: 20, 22: 27, 31: 16 }, couronnes: [10, 20, 26, 30, 34],
    ile: [26, 18.5], plage: 14,                            // demi-largeur, demi-profondeur, x où commence la plage
    riviere: [[-0.9, -2.7], [0.9, -2.5], [0.2, 0], [1.2, 5], [2.6, 10], [2.8, 15], [3.6, 24]], // du pied de la cascade à la mer
    pont: [1, 3],                                          // le pont va de la case 1 à la case 3
    cascade: [0, -5.2, .62],
    comptoirs: [[22.5, 7.2, -.9], [-21.7, -6.6, .7], [-13.2, 2, .1]], // [x, z, rotation], un près de chaque boutique
    decor: [
      ['palm', 24, 6.5, .62, 1], ['palm', 24.4, -3.5, .7, 3], ['palm', 20.6, 11.6, .6, 5], ['palm', -23.6, 5.6, .62, 2], ['palm', -17.4, 11.8, .6, 4], ['palm', 16, -11.4, .6, .5], ['palm', -24, -4.4, .66, 5.4],
      ['parasol', 17, 2.4, .62, .6], ['parasol', 16, -2.4, .62, 2.4], ['parasol', 16.6, 6, .55, 4],
      ['mango', -15.8, -1.9, .74, 0], ['mango', -16.2, 1.6, .5, 2], ['mango', -5.6, 5, .75, 1], ['mango', 6.8, 5.4, .62, 3], ['mango', -14, -5.4, .6, 4],
      ['rock', 6.4, -7.6, .9, 1], ['rock', -5.6, -8, .9, 3], ['rock', 5, 2, .5, 4],
      ['fern', -4.4, 1.6, .8, 0], ['fern', 4, 7.4, .7, 2], ['fern', -8.6, 9, .8, 1], ['fern', 13.6, -7.8, .7, 1], ['fern', -5.4, -11, .7, 2], ['fern', 7.4, -.6, .75, 3],
      ['cabin', -2.6, 8.6, .5, .3],
    ],
    images: { ciel: 'ciel1', sable: 'sol1', herbe: 'herbe' },
  }];

  // Courbe douce passant par tous les points, puis n positions à égale distance.
  function courbe(pts, ferme) {
    const n = pts.length, at = (i) => (ferme ? pts[(i + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]), out = [];
    for (let i = 0; i < (ferme ? n : n - 1); i++) for (let q = 0; q < 24; q++) {
      const t = q / 24, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
      out.push([0, 1, 2].map((k) => b[k] + .5 * t * (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k])))));
    }
    out.push(at(ferme ? n : n - 1)); return out;
  }
  function repartir(line, parts) {
    const len = [0]; for (let i = 1; i < line.length; i++) len.push(len[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    return [...Array(parts + 1)].map((_, k) => { const L = k / parts * len[len.length - 1]; let i = 1; while (i < len.length - 1 && len[i] < L) i++; const t = (L - len[i - 1]) / (len[i] - len[i - 1] || 1); return [0, 1, 2].map((j) => line[i - 1][j] + t * (line[i][j] - line[i - 1][j])); });
  }

  // Données → plateau du moteur (type, next, vers) avec la position de chaque case, et les lignes des chemins.
  function construire(def) {
    const cases = [], traces = []; let first = 0;
    def.chemins.forEach((c, k) => {
      const n = c.cases.length, line = k ? courbe([pos(c.de), ...c.pts, pos(c.vers)]) : courbe(c.pts, true), at = repartir(line, k ? n + 1 : n);
      function pos(i) { return [cases[i].x, cases[i].z, cases[i].y]; }
      for (let i = 0; i < n; i++) { const [x, z, y] = at[k ? i + 1 : i]; cases.push({ type: LETTRES[c.cases[i]], next: [i < n - 1 ? first + i + 1 : k ? c.vers : 0], x, y, z }); }
      if (k) cases[c.de].next.push(first); traces.push(line); first += n;
    });
    for (const i in def.sauts) cases[i].vers = def.sauts[i];
    return { id: def.id, start: 0, cases, couronnes: def.couronnes.slice(), traces, def };
  }
  const BOARDS = PLATEAUX.map(construire);
  return { BOARDS, construire, get: (id) => BOARDS.find((b) => b.id === id) };
});
