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
    ponts: [[0, 1, 3]],                                    // [chemin, de la case, à la case]
    cascade: [0, -5.2], vide: [[0, -6.5, 7.5]],            // vide : [x, z, rayon] où rien n'est semé
    comptoirs: [[22.9, 8.4, -.9], [-21.7, -6.6, .7], [-13.2, 2, .1]], // [x, z, rotation], un près de chaque boutique
    decor: [
      ['palm', 25, 3.4, .62, 1], ['palm', 24.4, -3.5, .7, 3], ['palm', 20.6, 11.6, .6, 5], ['palm', -23.6, 5.6, .62, 2], ['palm', -17.4, 11.8, .6, 4], ['palm', 16, -11.4, .6, .5], ['palm', -24, -4.4, .66, 5.4],
      ['parasol', 17, 2.4, .62, .6], ['parasol', 16, -2.4, .62, 2.4], ['parasol', 16.6, 6, .55, 4],
      ['manguier', -4.5, 4.4, .86, .3], ['mango', -15.8, -1.9, .74, 0], ['mango', -16.2, 1.6, .5, 2], ['mango', 6.8, 5.4, .62, 3], ['mango', -14, -5.4, .6, 4],
      ['rock', 5, 2, .5, 4], ['rock', -20.4, 13.6, .7, 2], ['rock', 23.6, 10.6, .7, 1], ['ponton', -11.4, 15.4, 1, -.5], ['etoile', 19, 12.4, 1, 0], ['etoile', 23.4, 2.6, .8, 2], ['etoile', -4, 16.6, .9, 1],
      ['fern', -8, -.2, .7, 0], ['fern', 4, 7.4, .7, 2], ['fern', 13.8, 4.6, .6, 1], ['fern', 7.4, -.6, .75, 3],
    ],
    semis: [['buisson', 9, .5], ['fleurs', 26, -.1]],      // [modèle, combien, place à laisser] : semés dans l'herbe
    faune: { crabe: [[17.4, 0.2, 1.2], [18.6, 5.2, .4], [20.8, -8.6, 2.2], [-6.4, 16.2, .1]], tortue: [[-24, 14, 2.4], [31, -6, 2.8], [10, 21.4, 2.2]], perroquet: [[-4.9, 4.2, 4.6, 8.2], [0, -6, 6, 8.6]], papillon: [[-6.8, 9.2], [6.6, 2], [6, 9.6], [-13.4, 7.6], [-5.6, -9.4]], poisson: [[-17.6, 18.4, 1.2], [30.4, 5, .4], [-31, -3, 2.6]] },
    images: { ciel: 'ciel1', sable: 'sol1', herbe: 'herbe' },
  }, {
    id: 'nuit-foraine', name: 'Nuit Foraine', note: 'Un petit train emmène ceux qui l\'attendent', theme: 'foire',
    chemins: [
      { // un grand 8 couché : deux ronds qui se frôlent au milieu
        cases: 'Dbsbrbobdbtsbrborbsbrbtbdsbrobtsb',
        pts: [[0.6, 4.6, 1], [-4.6, 8.6, 1], [-11, 12.2, .9], [-17.6, 10, .8], [-21, 3.6, .8], [-20.6, -4, .8], [-16.4, -9.8, 1], [-10, -11.4, 1.2], [-4.6, -8.2, 1.2], [0, -4.6, 1.2], [4.6, -8.2, 1.2], [10, -11.4, 1.2], [16.4, -9.8, 1], [20.6, -4, .8], [21, 3.6, .8], [17.6, 10, .8], [11, 12.2, .9], [5.4, 8.4, 1]],
      },
      { de: 16, vers: 1, cases: 'rs', pts: [[-2.9, .6, 1.2]] },   // refait le rond de gauche
      { de: 32, vers: 17, cases: 'bd', pts: [[2.9, .6, 1.2]] },  // refait le rond de droite
    ],
    routes: { 17: 'Le chapiteau', 33: 'La grande roue', 0: 'La grande roue', 35: 'Le chapiteau' },
    sauts: { 10: 14, 22: 27, 30: 5 }, couronnes: [7, 12, 21, 26, 29], train: [3, 9, 14, 19, 25], // cases où le train s'arrête, dans l'ordre
    ile: [26, 18.5], comptoirs: [[-15.4, 7, .5], [-7.6, -5.8, .1], [14.6, 7.6, -.4]],
    roue: [-11.6, .4], vide: [[-11.6, .6, 4.6], [11.6, .2, 5]],
    guirlandes: [[-24.6, 9.6, -25, -3], [-25, -3, -21.6, -13.4], [21.6, -13.4, 25, -3], [25, -3, 24.6, 9.6], [-7.4, 14.6, 0, 13.4], [0, 13.4, 7.4, 14.6], [-9, -15.4, 0, -12.6], [0, -12.6, 9, -15.4]], // poteau, poteau
    decor: [
      ['chapiteauRouge', 11.8, 0, .86, .3], ['chapiteauBleu', -14, -18.6, .62, 0], ['chapiteauVert', 15.4, -18.4, .62, -.4], ['carousel', 0, -17, .62, 0],
      ['arche', 0, 16.8, .8, 0], ['ballons', -3.6, 15.4, .75, 0], ['ballons', 3.6, 15.4, .75, 1], ['ballons', -17.2, .4, .7, 2], ['ballons', 17, 2.6, .7, .6], ['ballons', 6, 4.4, .7, 3],
      ['lampadaire', -7, 5.4, .85, 0], ['lampadaire', 6.8, -4.6, .85, 0], ['lampadaire', -16.6, -4, .85, 0], ['lampadaire', 16.6, -3.4, .85, 0], ['lampadaire', -11.6, 8.4, .85, 0], ['lampadaire', 10, 8, .85, 0], ['lampadaire', -13, 17, .85, 0], ['lampadaire', 13, 17, .85, 0], ['lampadaire', 0, -12, .85, 0], ['lampadaire', -5.6, .6, .85, 0], ['lampadaire', 5.8, .8, .85, 0],
      ['arbre', -29, 5, .9, 0], ['arbre', -28.6, -8, 1, 1], ['arbre', 29, 5, .95, 2], ['arbre', 28.6, -8, 1, 3], ['arbre', -21.6, 16, .8, 4], ['arbre', 21.6, 16, .8, 5], ['arbre', 23, -17, 1.1, 1], ['arbre', -22, -17.6, 1.1, 2], ['arbre', 7.6, -21, 1, 0], ['arbre', -7.6, -21, 1, 3],
    ],
    semis: [['haie', 7, .8], ['fleurs', 16, -.1]],
    images: { ciel: 'ciel3', sable: 'sol3', herbe: 'herbe' },
  }, {
    id: 'volcan-grenadine', name: 'Volcan Grenadine', note: 'Tous les 4 tours, le sirop déborde', theme: 'volcan',
    chemins: [
      { // un zigzag qui grimpe d'étage en étage, passe derrière le cratère, puis plonge
        cases: 'Dbsbrbobdbsbtrbbosbdbtsbrbobtsbrbr',
        pts: [[-13, 13.6, 1], [-4, 14, 1], [6, 13.8, 1], [14.6, 12.6, 1.2], [17.4, 9.6, 1.9], [13.6, 7, 2.5], [5, 7, 2.6], [-4, 7, 2.6], [-10.6, 5.8, 2.9], [-13, 3, 3.6], [-10, .6, 4.2], [-2, .2, 4.3], [7, .4, 4.3], [15, -.6, 4.4], [19.4, -5, 4.7], [16.6, -10.6, 5], [9, -13.6, 5.1], [-1, -14.4, 5], [-10.4, -13, 4.6], [-17.4, -9, 3.8], [-20.4, -2.4, 2.8], [-20.4, 5, 1.8], [-18, 11, 1.2]],
      },
      { de: 2, vers: 9, cases: 'sd', pts: [[1.6, 10.9, 1.8]] },  // d'un étage à l'autre
      { de: 11, vers: 15, cases: 'r', pts: [[-2.6, 3.8, 3.5]] },
    ],
    routes: { 3: 'Le grand virage', 34: 'L\'échelle', 12: 'Le long zigzag', 36: 'La grimpette' },
    sauts: { 12: 15, 21: 25, 28: 31 }, couronnes: [6, 13, 19, 24, 30],
    volcan: [{ cases: [12, 13, 14, 31, 32], vers: 1 }, { cases: [10, 15, 16, 35, 36], vers: 3 }, { cases: [7, 8, 17, 18, 19], vers: 5 }],
    ile: [26, 18.5], comptoirs: [[19.8, 8.6, -.8], [5.2, -2.9, 0], [-7.4, -16.2, .2]],
    cone: [-2.2, -7.2, .74], ruisseaux: [2.25, .75], vide: [[-2.2, -7.2, 6]],            // centre et taille du volcan ; direction des deux ruisseaux de sirop
    riviere: [[-5, -3.2, 4.3], [-6.5, .3, 3.75], [-6.8, 3.2, 3.3], [-6.9, 4.4, 2.1], [-6.8, 7, 1.95], [-6.2, 10, 1.6], [-5.8, 11.3, .5], [-5.5, 14, .4], [-5.4, 17, .15], [-5.4, 20, .05]], ponts: [[0, 14, 15], [0, 11, 12], [0, 1, 2]],
    decor: [
      ['rocher', 10, -6.6, 1.35, 0], ['rocher', 6, -9.6, 1, 1], ['rocher', 14, -5, .8, 3], ['rocher', -10.6, -8.6, .9, 5], ['rocher', -13.6, -4.6, 1.2, 2], ['rocher', 22.4, -9.2, 1, 4], ['rocher', -23.4, -7.4, 1.1, 1], ['rocher', -22.6, 10.4, .8, 2], ['rocher', 15.4, 15.4, .7, 0], ['rocher', 16.4, 3.8, .7, 3], ['rocher', -16.6, 7.6, .8, 5], ['rocher', 20.6, 4.2, 1, 2],
      ['burnt', 23, .2, .62, 2], ['burnt', -24, 1, .62, 4], ['burnt', 13, -8.6, .6, .4], ['burnt', -16.8, 1.6, .55, 3], ['burnt', 19.6, 13.4, .5, 5],
      ['redfern', 10.6, 3.6, .9, 0], ['redfern', -16.4, 4.6, .9, 1], ['redfern', -14.6, -1.6, .9, 2], ['redfern', 5, 3.5, .8, 3], ['redfern', 8.8, 10.2, .9, 1], ['redfern', -11.4, 10.2, .9, 2], ['redfern', 13.8, 10.2, .8, 0], ['redfern', 7.6, 16.6, .8, 4], ['redfern', -15.6, 15.4, .8, 0],
      ['ember', 8, -4.4, .6, 0], ['ember', -9, -4.6, .6, 1], ['ember', 12.6, 3.8, .5, 2], ['ember', 1.6, 3.6, .5, 0], ['ember', -9.6, 10, .5, 3],
    ],
    faune: { crabe: [[-19, 14, .3], [21.8, 11.4, 1.6], [2, 16.6, 0]] },
    images: { ciel: 'ciel4', sable: 'route4', herbe: 'herbe' },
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
    return { id: def.id, name: def.name, start: 0, cases, couronnes: def.couronnes.slice(), train: def.train, volcan: def.volcan, traces, def };
  }
  const BOARDS = PLATEAUX.map(construire);
  return { BOARDS, construire, get: (id) => BOARDS.find((b) => b.id === id) };
});
