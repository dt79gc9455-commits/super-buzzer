// Mouvement de Zinzin Aventure — le même fichier pour le navigateur et les tests.
// Aucun affichage, aucun hasard. Le temps avance par pas fixes de 1/60 s : world.step(), puis p.step(world, commandes).
// 1 case = 1 mètre, y vers le haut. p.x = milieu des pieds, p.y = bas du corps. Règles : aventure/PLAN.md, chapitre 3.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.ZAventure = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Tous les réglages du mouvement (cases et secondes). */
  const CFG = {
    width: .8, height: 1.5, low: .9,             // place prise par le personnage ; low : baissé
    run: 8, walk: 4, tilt: .2, push: .7,         // vitesses ; joystick : à partir de tilt on marche, de push on court
    accel: 32, brake: 67,                        // au sol : 0,25 s d'élan, 0,12 s pour s'arrêter
    airAccel: 40, airBrake: 18,                  // en l'air : on se dirige bien, on garde un peu d'élan
    jump: 19.4, cut: 11.5,                       // départ du saut ; vitesse gardée si on relâche
    up: 45, down: 56, fall: 18,                  // pesanteur en montant, en tombant, chute la plus rapide
    coyote: .1, buffer: .12,                     // saut après le bord ; saut demandé avant le sol
    slide: 3, wallX: 8, wallY: 17.5, wallLock: .14, // glisse sur un mur ; saut de mur et temps sans commande
    spin: .3, spinFall: 2,                       // vrille
    dive: 26, thud: .1,                          // plongeon et petit arrêt au sol
    back: .5,                                    // après une chute dans un trou : on ne repart pas tout de suite dedans
    corner: .3,                                  // coin de bloc : décalage le plus grand
    drum: 21.6, drumHigh: 25.5, drumTime: .1,    // tambour : 5 cases, 7 en appuyant au bon moment (juste avant, ou jusqu'à drumTime après)
    hop: 12.5, hopHigh: 18.5,                    // petit rebond sur un ennemi ; plus haut si Saut est tenu
    hitX: 5, hitY: 8, hitLock: .22,              // recul quand un ennemi touche
    crawl: 3, sled: 11, sledAccel: 26,           // baissé : sous un plafond bas ; en glissant sur une pente
    rush: 21.5, rushTime: 14 / 60, rushRest: 1,  // Piment : ruée de 5 cases, puis recharge
    climb: 4.5, ceil: 5, grab: 5, unstick: .14,  // Miel : vitesse sur un mur, au plafond ; on s'accroche quand on ne monte plus trop vite ; temps à tirer du côté opposé pour lâcher
    bubble: 2, rise: 2.4, drift: 5, dip: -1.6, lift: 3.2, pop: 13, bubbleRest: .4, // Bulle : durée, vitesse vers le haut, sur le côté, en tirant vers le bas, vers le haut ; petit saut en l'éclatant
    swim: 5, swimAccel: 22, stroke: 7.2, sink: 2.2, deep: 5.5, heavy: 13, surge: 18, // nage : vitesse de côté, élan, une brasse (Saut), descente, descente voulue, pesanteur dans l'eau, saut hors de l'eau
    hang: 1.45, ropeClimb: 3.2, ropeJump: 15.5, ropeRest: .35, mast: 4.6,            // corde : des pieds aux mains, monter ou descendre, saut pour la quitter, temps avant d'en reprendre une ; mât : vitesse
    crumble: .6, regrow: 3.5,                    // planche fragile : temps avant de tomber, puis de revenir
    glide: 10, luge: 13, glidePull: 24, keep: 3.5, // monde de glace : vitesse debout et baissé dans une pente, élan donné par la pente ; élan perdu par seconde au-dessus de la course
    pushSnow: 3.2, pushIce: 6.5, blockBack: 1.2, // bloc de glace : vitesse poussé sur la neige, sur la glace ; temps avant de revenir s'il tombe dans un trou
    sign: 1.6, beam: 1.15, log: .85,             // train fantôme : le panneau prévient (secondes) ; bas de l'obstacle haut, hauteur de l'obstacle bas
    shake: .75, icicle: 34, icicleBack: 4.5,     // glaçon : tremble, tombe, repousse
    burn: 25, dip2: .35, sinkStone: .8, riseStone: 1.4, // volcan : bond quand le sirop le rattrape, ce qu'on peut tremper sans mal ; pierre qui s'enfonce, qui remonte
    warn: .55, stomp: .12, hold: .5, raise: .8,  // piston : tremble, tape, reste en bas, remonte (secondes)
    zipMin: 5, zip: 13, zipPull: 26, quart: 1.5, // jungle : vitesse la plus lente et la plus rapide sur une liane tendue, élan donné par sa pente ; durée d'un quart de tour d'une salle
    gel: 17, gelHigh: 24.5, gelTop: 13, float: 12, // planète : rebond sur la gelée ; plus haut si Saut est tenu ; vitesse vers le bas après une gelée au plafond ; chute la plus rapide quand la pesanteur est faible
  };
  const DT = 1 / 60, E = 1e-7, HALF = CFG.width / 2, SLACK = .55; // SLACK : marche tolérée au bord d'une pente

  /* Cases d'un niveau. h : hauteur du sol à gauche et à droite ; les pentes vont toujours sur du plein. */
  const TILES = {
    '#': { solid: true },
    '*': { solid: true, grip: .12 },             // glace : on accélère et on freine mal
    '>': { solid: true, belt: 3 }, '<': { solid: true, belt: -3 }, // tapis roulants
    '%': { solid: true, speed: .45, jump: .75 }, // caramel : on colle
    'U': { solid: true, gelee: true },           // gelée : on rebondit, aussi au plafond
    'X': { solid: true, crate: true },           // caisse de fruits
    'T': { solid: true, drum: true },            // tambour à ressort
    'H': { solid: true, door: 'i' }, 'J': { solid: true, door: 'j' }, // portes, ouvertes par le bouton i ou j
    '-': { over: true },                         // plateforme traversable par le dessous
    '=': { over: true, weak: true },             // planche fragile : tombe peu après qu'on a marché dessus
    'V': { solid: true, door: 'V' },             // grille du baron, ouverte quand il est battu
    '+': { solid: true },                        // le bois du bateau : comme le sol
    '&': { solid: true, gate: true },            // vanne : fermée à marée haute, ouverte à marée basse
    ':': { solid: true, fele: true },            // sol fissuré : un gros bloc de glace passe au travers
    'N': { solid: true, fer: true },             // caisse de fer : solide pour tous, sauf pour Grizou
    '$': { solid: true, roc: true },             // dalle de roche fêlée : la machine du baron la casse
    '~': { froid: true },                        // eau glacée : comme un trou ; un bloc de glace la bouche
    '|': { mast: true },                         // mât : on y grimpe
    '/': { h: [0, 1] }, '\\': { h: [1, 0] },     // pentes raides
    '(': { h: [0, .5] }, ')': { h: [.5, 1] }, '[': { h: [1, .5] }, ']': { h: [.5, 0] }, // pentes douces, par deux
  };
  /* Le petit avantage de chaque Zinzin. Sans personnage (qui: null), tout le monde a les mêmes règles : les niveaux sont faits pour elles, donc aucun avantage n'est jamais obligatoire.
     spin : secondes de vrille ; jump : départ du saut ; onde : le plongeon bat aussi les ennemis au sol, à cette distance ; accroche : secondes sans glisser contre un mur ; fer : casse les caisses de fer ; plane, planeFall : secondes de vol plané après la vrille, Saut tenu, et vitesse de descente ; double : vitesse du deuxième saut ; run : vitesse de course. */
  const DONS = {
    rouki: { spin: .46 }, bulo: { jump: 20.55 }, momo: { onde: 2.6 }, lulu: { accroche: 1.6 }, grizou: { fer: true }, kiki: { plane: .8, planeFall: 3.4 }, zed: { double: 15.5 }, pipa: { run: 8.9 },
  };
  const RIEN = {}, sign = Math.sign, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), toward = (v, to, by) => v < to ? Math.min(to, v + by) : Math.max(to, v - by);

  /* maree : { bas, haut, time, rise, crue } : hauteur de l'eau à marée basse et haute, secondes pour un cycle, pour monter ou descendre ; crue { x, to, speed } : passé x, l'eau monte jusqu'à to sans redescendre.
     cordes : { x, y, len, amp, time, late } : attache, longueur, angle le plus grand, secondes d'un aller-retour, retard (0 à 1). ponts : { x, y, w, amp, time } (ou { libre, x, w, y0, y1 } : le bras d'une machine, posé par le combat) : pont qui penche autour de son milieu ; amp : pente la plus forte.
     roues : { x, y, r, n, w, time, sens, late } : grande roue, son milieu, son rayon, ses n nacelles, secondes par tour, sens 1 (contraire des aiguilles d'une montre) ou -1. luges : { w, path } ; en plus, wagon: true : on y reste même en sautant, libre : seconde où l'on peut en sortir, avec : numéro du wagon qui donne l'heure du départ ; roule: rayon : une roue de manège qui roule, et belt : elle pousse vers l'avant.
     barres : { x, y, haut } : obstacle du train fantôme, y : le plancher du wagon ; haut : on se baisse, sinon on saute. pannes : { x0, x1, time, clignote, noir, late } (ou toujours: true) : la lumière s'éteint par moments ; le mouvement ne change pas.
     sirops : { x0, x1, y, to, v, x, wait } : sirop chaud entre x0 et x1, à la hauteur y ; si to : dès que Rouki passe x, il attend wait secondes puis monte jusqu'à to, à v cases par seconde. pierres : { x, y, w, fond } : pierre qui flotte ; y : son dessus ; elle s'enfonce sous le poids, puis remonte. pistons : { x, w, haut, y, time, late } : x : son milieu ; il attend à la hauteur haut et tape jusqu'à y. luges avec bouchon: v : il tremble, puis saute à la seconde saute et lance Rouki à la vitesse v ; retour: true : il revient à sa place.
     rythmes : { x0, x1, bpm } : là où les tambours battent (100 temps par minute). movers avec pas: [[x, y], ...] : plateforme qui change de place tous les temps: 4 temps, pendant le dernier ; late : retard en temps ; groupe : sa couleur. fils : { x0, y0, x1, y1, creux } : liane tendue où l'on glisse, de x0 vers x1. cascades : { x, w, y0, y1 } : rideau d'eau, sans danger.
     tournants : { x, y, n, cabine: [x0, y0, x1, y1] } : salle carrée de n cases, coin en bas à gauche, qui tourne d'un quart de tour dans le sens des aiguilles d'une montre ; la cabine, elle, ne tourne pas. leviers : { x, y, salles: [numéros], fois } : le bouton qui les fait tourner, toujours en dehors d'elles ou dans la cabine.
     pesanteur : 1, ou 0,5 dans tout le niveau. envers : { x0, x1, y0, y1 } : zone où la pesanteur est renversée : on y marche au plafond (libre: true : posée par le combat).
     rows : lignes de texte, la première est en haut. movers : { from: [x, y], to: [x, y], w, time } où x, y est le coin haut gauche et time l'aller-retour en secondes ; flot : radeau posé sur l'eau, à cette hauteur au-dessus d'elle. */
  class World {
    constructor({ rows, movers = [], theme = null, eau = theme ? null : .3, maree = null, cordes = [], ponts = [], glace = false, vents = [], luges = [], boule = null, roues = [], barres = [], pannes = [], sirops = [], pierres = [], pistons = [], rythmes = [], fils = [], cascades = [], tournants = [], leviers = [], pesanteur = 1, envers = null }) { // eau : hauteur de la mer, au fond des trous ; pas d'eau dans une grotte
      this.sea = eau; this.maree = maree && { time: 12, rise: 1.8, ...maree }; this.cordes = cordes.map((c) => ({ len: 4, amp: .75, time: 3, late: 0, ...c })); this.ponts = ponts.map((d) => ({ amp: .24, time: 7, ...d }));
      this.h = rows.length; this.w = Math.max(...rows.map((r) => r.length)); this.rows = rows; this.tick = 0;
      this.glace = glace; this.vents = vents.map((v) => ({ time: 6, siffle: 1, souffle: 2.4, late: 0, y0: 0, y1: 99, ...v })); this.luges = luges.map((l) => ({ thick: .4, ...l })); this.boule = boule && { v: 6.5, r: 1.4, ...boule }; this.blocs = []; this.glacons = [];
      rows.forEach((row, i) => [...row].forEach((c, x) => { const y = this.h - 1 - i; if (c === 'g') this.blocs.push({ n: this.blocs.length, x, y, s: 2, vx: 0, vy: 0, dx: 0, dy: 0, air: false, gone: 0, home: [x, y] }); if (c === '!') { let sol = y; while (sol > 0 && !(this.tile(x, sol - 1) || {}).solid) sol--; this.glacons.push({ x: x + .5, y, sol: sol || -3 }); } }));
      this.neige = !!(glace || this.vents.length || this.luges.length || boule || this.blocs.length || this.glacons.length); // il y a quelque chose du Glacier Menthe
      this.roues = roues.map((q) => ({ n: 4, w: 3, time: 12, sens: 1, late: 0, ...q })); this.pannes = pannes.map((z) => ({ time: 8, clignote: 1.2, noir: 2, late: 0, ...z }));
      this.barres = barres.map((b) => { const l = this.luges.find((o) => o.wagon && b.x > o.path[0][1] && b.x < o.path[o.path.length - 1][1]); let t = 0; if (l) while (this.luge(l, t)[0] + l.w / 2 < b.x) t += DT; return { ...b, annonce: l ? this.luge(l, Math.max(0, t - CFG.sign))[0] + l.w / 2 : b.x - 10 }; }); // annonce : là où est le wagon quand le panneau s'allume
      this.foire = !!(this.barres.length || this.pannes.length || this.luges.some((l) => l.wagon));
      this.sirops = sirops.map((z) => ({ wait: 1.2, v: 1, ...z })); this.pierres = pierres.map((q) => ({ w: 3, thick: .8, fond: 3, ...q })); this.pistons = pistons.map((q) => ({ w: 2, time: 3.2, late: 0, ...q })); this.volcan = !!(sirops.length || pierres.length || pistons.length);
      this.rythmes = rythmes.map((z) => ({ bpm: 100, ...z })); this.fils = fils.map((f) => ({ creux: 1, ...f })); this.cascades = cascades; this.tournants = tournants; this.leviers = leviers; this.jungle = !!(rythmes.length || fils.length || tournants.length); this.pesanteur = pesanteur; this.envers = (envers || []).map((z) => ({ y0: 0, y1: this.h, ...z })); this.bonbon = pesanteur !== 1 || !!envers;
      movers = movers.map((m) => (m.pas ? { bpm: this.bpm(m.pas[0][0]), temps: 4, late: 0, from: m.pas[0], to: m.pas[1], ...m } : m)).map((m) => (m.pas ? { ...m, time: m.temps * 60 / m.bpm * m.pas.length } : m));
      this.movers = [...movers, ...this.roues.flatMap((q, i) => [...Array(q.n)].map((_, k) => ({ roue: i, k, w: q.w, time: q.time, from: [q.x - q.r - q.w / 2, q.y], to: [q.x + q.r - q.w / 2, q.y] })))].map((m) => ({ thick: .4, time: 4, ...m })); this.place();
    }
    tile(cx, cy) { const r = this.rows[this.h - 1 - cy]; return r === undefined ? undefined : TILES[r[cx]]; }
    gravite(x, y) { return this.envers.some((z) => x >= z.x0 && x < z.x1 && y >= z.y0 && y < z.y1) ? -this.pesanteur : this.pesanteur; } // là où est le milieu du corps
    get miroir() { const W = this; return { h: W.h, w: W.w, tile: (cx, cy) => W.tile(cx, W.h - 1 - cy) }; } // le même terrain, vu la tête en bas
    set(cx, cy, c) { const i = this.h - 1 - cy, r = this.rows[i]; this.rows = this.rows.slice(); this.rows[i] = r.slice(0, cx) + c + r.slice(cx + 1); } // change une case, sans toucher au niveau d'origine
    /* L'eau à un instant donné. flood : l'instant où la crue a commencé pour ce joueur, ou null. */
    tide(tick, flood = null) {
      const m = this.maree; if (!m) return null; const ease = (k) => k * k * (3 - 2 * k), half = m.time / 2, at = (n) => { const t = n * DT % m.time, up = t < half ? clamp((t - half + m.rise) / m.rise, 0, 1) : 1 - clamp((t - m.time + m.rise) / m.rise, 0, 1); return m.bas + (m.haut - m.bas) * ease(up); };
      return flood === null ? at(tick) : Math.max(m.bas, Math.min(m.crue.to, at(flood) + (tick - flood) * DT * m.crue.speed));
    }
    shut(flood = null) { const m = this.maree; return !!m && this.tide(this.tick, flood) > m.bas + (m.haut - m.bas) * .4; } // les vannes sont-elles fermées ?
    corde(c, tick = this.tick) { const w = 2 * Math.PI / c.time, a = (tick * DT / c.time + c.late) * 2 * Math.PI; return { a: c.amp * Math.sin(a), va: c.amp * w * Math.cos(a) }; } // angle, et sa vitesse
    pente(d, tick = this.tick) { return d.libre ? (d.y1 - d.y0) / d.w : d.amp * Math.sin(tick * DT / d.time * 2 * Math.PI); } // plus de 0 : le bout droit est en haut
    deck(d, x) { return d.libre ? d.y0 + (x - d.x) * this.pente(d) : d.y + (x - d.x - d.w / 2) * this.pente(d); }
    place() { // position d'après l'horloge seule : identique partout, sans dérive
      for (const m of this.movers) {
        if (m.canard) continue; // un canard du manège : posé par le combat
        if (m.roue !== undefined) { const q = this.roues[m.roue], a = this.angle(q) + m.k / q.n * 2 * Math.PI, x = q.x + Math.cos(a) * q.r - m.w / 2, y = q.y + Math.sin(a) * q.r; m.dx = this.tick ? x - m.x : 0; m.dy = this.tick ? y - m.y : 0; m.x = x; m.y = y; continue; }
        if (m.pas) { const { x, y } = this.saute(m); m.dx = this.tick ? x - m.x : 0; m.dy = this.tick ? y - m.y : 0; m.x = x; m.y = y; continue; }
        const k = (this.tick * DT / m.time) % 1, a = k < .5 ? k * 2 : 2 - k * 2, s = a * a * (3 - 2 * a), x = m.from[0] + (m.to[0] - m.from[0]) * s, y = m.flot === undefined ? m.from[1] + (m.to[1] - m.from[1]) * s : this.tide(this.tick) + m.flot;
        m.dx = this.tick ? x - m.x : 0; m.dy = this.tick ? y - m.y : 0; m.x = x; m.y = y;
      }
    }
    /* Le rythme. bpm(x) : temps par minute à cet endroit. temps(bpm) : combien de temps ont battu depuis le début. saute(m) : une plateforme du rythme : sa place, la suivante, et k : 0 posée, de 0 à 1 pendant qu'elle change. */
    bpm(x) { const z = this.rythmes.find((q) => x >= q.x0 && x < q.x1); return z ? z.bpm : 100; }
    temps(bpm, tick = this.tick) { return tick * bpm / 3600; }
    saute(m, tick = this.tick) { const b = this.temps(m.bpm, tick) + m.late, n = Math.floor(b / m.temps + E), f = b - n * m.temps, a = m.pas[n % m.pas.length], z = m.pas[(n + 1) % m.pas.length], k = clamp(f - m.temps + 1, 0, 1), s = k * k * (3 - 2 * k); return { x: a[0] + (z[0] - a[0]) * s, y: a[1] + (z[1] - a[1]) * s, k, temps: Math.max(0, f), vers: z }; }
    /* Une liane tendue : sa hauteur à cet endroit, et sa pente. */
    fil(f, x) { const l = f.x1 - f.x0, k = (x - f.x0) / l; return { y: f.y0 + (f.y1 - f.y0) * k - f.creux * 4 * k * (1 - k), pente: (f.y1 - f.y0) / l - f.creux * 4 * (1 - 2 * k) / l }; }
    /* Les salles qui tournent. tours : pour chaque salle, combien de quarts de tour. source : la case du dessin qui se trouve maintenant en cx, cy. ou : là où est maintenant une case du dessin. */
    salle(cx, cy) { return this.tournants.findIndex((q) => cx >= q.x && cx < q.x + q.n && cy >= q.y && cy < q.y + q.n && !(q.cabine && cx >= q.cabine[0] && cx <= q.cabine[2] && cy >= q.cabine[1] && cy <= q.cabine[3])); }
    source(tours, cx, cy) { const i = tours ? this.salle(cx, cy) : -1; if (i < 0 || !tours[i]) return [cx, cy]; const q = this.tournants[i]; let u = cx - q.x, v = cy - q.y; for (let k = tours[i] % 4; k > 0; k--) [u, v] = [q.n - 1 - v, u]; return [q.x + u, q.y + v]; }
    ou(tours, cx, cy) { const i = tours ? this.salle(cx, cy) : -1; if (i < 0 || !tours[i]) return [cx, cy]; const q = this.tournants[i]; let u = cx - q.x, v = cy - q.y; for (let k = tours[i] % 4; k > 0; k--) [u, v] = [v, q.n - 1 - u]; return [q.x + u, q.y + v]; }
    angle(q, tick = this.tick) { return (q.sens * tick * DT / q.time + q.late) % 1 * 2 * Math.PI; } // d'une roue
    /* Les pannes. panne(z) : 0 allumé, 1 ça clignote, 2 noir. lumiere(x) : de 1 (allumé) à 0 (noir), pour l'affichage. */
    panne(z, tick = this.tick) { if (z.toujours) return 2; const k = (tick * DT + z.late * z.time) % z.time; return k < z.time - z.clignote - z.noir ? 0 : k < z.time - z.noir ? 1 : 2; }
    lumiere(x) { let l = 1; for (const z of this.pannes) { const bord = clamp(Math.min(x - z.x0, z.x1 - x) / 2 + .5, 0, 1); if (!bord) continue; let v = 0; if (!z.toujours) { const k = (this.tick * DT + z.late * z.time) % z.time, c = z.time - z.noir - z.clignote, n = z.time - z.noir; v = k < c ? clamp(k / .25, 0, 1) : k < n ? (Math.floor((k - c) / z.clignote * 6) % 2 ? 1 : .35) : clamp(1 - (k - n) / .15, 0, 1); } l = Math.min(l, 1 - bord * (1 - v)); } return l; }
    /* Le sirop : sa hauteur dans une zone ; t0 : l'instant où Rouki l'a fait monter, ou rien. */
    haut(z, t0, tick = this.tick) { return t0 === undefined || t0 === null || z.to === undefined ? z.y : Math.min(z.to, z.y + z.v * Math.max(0, (tick - t0) * DT - z.wait)); }
    /* Un piston : mode 0 en haut, 1 il tremble, 2 il tape, 3 en bas, 4 il remonte ; y : le dessous de sa tête. */
    piston(q, tick = this.tick) { const C = CFG, t = (tick * DT + q.late * q.time) % q.time, a = q.time - C.warn - C.stomp - C.hold - C.raise, k = t - a; if (k < 0) return { mode: 0, y: q.haut }; if (k < C.warn) return { mode: 1, y: q.haut }; if (k < C.warn + C.stomp) return { mode: 2, y: q.haut + (q.y - q.haut) * ((k - C.warn) / C.stomp) ** 2 }; if (k < C.warn + C.stomp + C.hold) return { mode: 3, y: q.y }; const m = (k - C.warn - C.stomp - C.hold) / C.raise; return { mode: 4, y: q.y + (q.haut - q.y) * m * m * (3 - 2 * m) }; }
    /* Le vent d'une zone : calme, puis il siffle, puis il souffle. phase(z) : 0 calme, 1 siffle, 2 souffle. */
    phase(z, tick = this.tick) { const k = (tick * DT + z.late * z.time) % z.time; return k < z.time - z.siffle - z.souffle ? 0 : k < z.time - z.souffle ? 1 : 2; }
    vent(x, y) { let v = 0; for (const z of this.vents) if (x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1 && this.phase(z) === 2) { const k = (this.tick * DT + z.late * z.time) % z.time - (z.time - z.souffle); v += z.v * Math.min(1, k / .25, (z.souffle - k) / .25); } return v; } // cases par seconde ; plus de 0 : vers la droite
    luge(l, t) { const P = l.path; if (t <= P[0][0]) return [P[0][1], P[0][2]]; for (let i = 1; i < P.length; i++) if (t < P[i][0]) { const [a, x0, y0] = P[i - 1], [b, x1, y1, doux] = P[i], k = (t - a) / (b - a), s = doux ? k * k : k; return [x0 + (x1 - x0) * s, y0 + (y1 - y0) * s]; } return P[P.length - 1].slice(1, 3); } // path : [seconde, x, y, vrai : départ doux]
    sol(x, y) { for (let cy = Math.min(this.h - 1, Math.floor(y)); cy >= 0; cy--) { const t = this.tile(Math.floor(x), cy); if (t && t.h) return cy + t.h[0] + (t.h[1] - t.h[0]) * (x - Math.floor(x)); if (t && t.solid) return cy + 1; } return null; } // hauteur du sol sous un point
    step() { this.tick++; this.place(); }
  }

  /* Un personnage. commandes : { x: -1 à 1, up, down, jump, power }, où jump, down et power disent si le bouton est tenu ; up ne sert qu'à grimper.
     power (le champ) : le pouvoir porté, donné par la partie. Piment et Miel changent le mouvement.
     step renvoie les événements à montrer : { t: 'saut' | 'mur' | 'vrille' | 'plongeon' | 'sol' | 'plouf' | 'tambour' | 'tete' | 'trou' | 'ruee' | 'brise' | 'colle' | 'lache' | 'bulle' | 'eclate' | 'plonge' | 'brasse' | 'corde' | 'mat' | 'quitte' | 'craque' | 'crue' | 'gelee' | 'bascule' | 'double' | 'fer', ... } */
  class Player {
    constructor({ x, y, g = 1, qui = null }) {
      Object.assign(this, { x, y, g, qui, agrippe: 0, plane: 0, double: false, // qui : son personnage ; agrippe : temps passé accroché au mur ; plane : vol plané qui reste ; double : deuxième saut déjà fait
         vx: 0, vy: 0, h: CFG.height, dir: 1, ground: false, low: false, spin: 0, spun: false, dive: false, wall: 0, last: 0, // last : côté du dernier saut de mur
        coyote: 0, buffer: 0, lock: 0, still: 0, boing: 0, boingY: 0, slope: 0, slopeY: 0, rising: false, ride: null, on: null, held: false, ducked: false, safe: { x, y, g },
        power: null, shot: false, rush: 0, hot: 0, cling: 0, loose: 0, bubble: 0, wet: false, aired: false,
        swim: false, flood: null, rope: null, along: 0, pole: null, free0: 0, weak: null, blocs: null, casse: null, glacons: null, boule: null, departs: null, propres: null, wagon: null, veut: 0, pousse: 0, montes: null, enfonce: null, fil: null, tours: null, tourne: null, tires: null, levier: -1, cogne: null }); // fil : la liane tendue où il glisse ; tours : quarts de tour de chaque salle, jamais modifié sur place ; tourne : le quart de tour en cours ; tires : combien de fois chaque levier a servi ; levier : celui sur lequel il se tient déjà
      // blocs : les blocs de glace, jamais modifiés sur place ; casse : sol fissuré ouvert ; glacons : { numéro: instant où il a tremblé } ; boule : la boule de neige qui poursuit ; departs : { luge: instant du départ } ; propres : les luges, à leur place pour ce joueur ; wagon : numéro du wagon quitté en sautant, tant qu'il est en l'air au-dessus ; swim : dans l'eau ; flood : début de la crue ; rope, along : corde tenue, et à quelle distance de l'attache ; pole : mât tenu ; free0 : temps avant de s'accrocher à nouveau ; weak : planches touchées, { 'x,y': instant }, jamais modifié sur place
      // bubble : temps qu'il reste dans la bulle ; wet : elle flotte ; aired : déjà servie depuis le dernier sol ; rush : ruée en cours ; hot : recharge ; cling : collé à un mur (-1, 1) ou au plafond (2)
    }
    /* g : pesanteur (1 normale, 0,5 faible, -1 tête en bas). Tout se calcule « pieds en bas » : à l'envers, on retourne le monde. */
    get flip() { return this.g < 0; }
    get don() { return DONS[this.qui] || RIEN; }
    at(W, cx, cy) { if (this.tours) [cx, cy] = W.source(this.tours, cx, cy); const t = W.tile(cx, this.flip ? W.h - 1 - cy : cy); if (t && t.weak && this.gone(W, cx, cy)) return undefined; if (t && t.fele && this.casse && this.casse[cx + ',' + cy]) return undefined; if (t && t.gate && (!W.shut(this.flood) || (this.x + HALF > cx && this.x - HALF < cx + 1 && this.y + this.h > cy && this.y < cy + 1))) return undefined; /* jamais coincé dans une vanne */ return t && t.h && this.flip ? TILES['#'] : t; }
    gone(W, cx, cy) { const t = this.weak && this.weak[cx + ',' + cy]; if (t === undefined || t === null) return false; const s = (W.tick - t) * DT; return s > CFG.crumble && s < CFG.crumble + CFG.regrow; } // planche tombée
    water(W) { return this.flip ? null : W.maree ? W.tide(W.tick, this.flood) : W.sea; }
    solid(W, cx, cy) { const t = this.at(W, cx, cy); return !!t && !!t.solid; }
    firm(W, cx, cy) { const t = this.at(W, cx, cy); return !!t && !!t.solid && !t.crate && !t.drum && !t.gelee && !t.door && !t.gate && !t.fele && !t.roc && !t.fer; } // un sol qui sera encore là plus tard
    under(W, kind) { const cy = Math.round(this.y) - 1; return [...new Set([Math.floor(this.x - HALF + E), Math.floor(this.x + HALF - E)])].filter((cx) => (this.at(W, cx, cy) || {})[kind]).map((cx) => [cx, this.flip ? W.h - 1 - cy : cy]); }
    top(W, m) { return this.flip ? W.h - m.y + m.thick : m.y; } // dessus d'une plateforme mobile

    get state() {
      return this.bubble > 0 ? 'bulle' : this.rope !== null ? 'corde' : this.fil !== null ? 'fil' : this.pole !== null ? 'mat' : this.swim ? 'nage' : this.rush > 0 ? 'ruee' : this.cling === 2 ? 'plafond' : this.cling ? 'grimpe' : this.dive ? 'plongeon' : this.still > 0 && this.still <= CFG.thud ? 'plouf' : this.ground ? this.low ? 'baisse' : Math.abs(this.vx) > .3 ? 'course' : 'attente' : this.wall ? 'mur' : this.spin > 0 ? 'vrille' : this.plane > 0 && this.held && this.vy < 0 ? 'plane' : this.vy > 0 ? 'saut' : 'chute';
    }

    step(W, inp = {}) { if (!W.neige && !W.foire && !W.volcan && !W.jungle && !W.bonbon) return this.move(W, inp); const ev = []; if (W.bonbon) this.bascule(W, ev); if (W.jungle && this.bat(W, inp, ev)) return ev; if (W.neige) this.glacier(W, ev); if (W.foire) this.fete(W, ev); if (W.volcan) this.fournaise(W, ev); ev.push(...this.move(W, inp)); if (W.foire) this.assis(); if (W.volcan) this.brule(W, ev); return ev; }
    move(W, inp) {
      const ev = [], C = CFG, D = DONS[this.qui] || RIEN, RUN = D.run || C.run, jump = !!inp.jump, down = !!inp.down, duck = down && !this.ducked; let press = jump && !this.held; const fire = !!inp.power && !this.shot; this.held = jump; this.ducked = down; this.shot = !!inp.power;
      const turn = () => { if (this.flip) this.y = W.h - this.y - this.h; }; turn();
      for (const k of ['coyote', 'buffer', 'lock', 'still', 'slope', 'boing', 'hot', 'free0']) this[k] = Math.max(0, this[k] - DT);
      const sea = this.water(W); if (W.maree && W.maree.crue && this.flood === null && this.x > W.maree.crue.x) { this.flood = W.tick; ev.push({ t: 'crue' }); }
      if (this.rope !== null) { this.swing(W, inp, press, ev); return ev; } if (this.fil !== null) { this.zip(W, inp, press, ev); return ev; } if (this.pole !== null) { this.climbing(W, inp, press, ev); return ev; }
      if (this.cling) { if (this.power !== 'miel') this.cling = 0; else { this.stick(W, inp, press, duck, ev); turn(); return ev; } }
      if (this.ground) { this.aired = this.double = false; this.agrippe = this.plane = 0; }
      if (this.bubble > 0) { this.fly(W, inp, press, fire, ev); turn(); return ev; }
      if (fire && this.power === 'bulle' && !this.hot && !this.still && (!this.aired || (sea !== null && this.y < sea + 1.2)) && this.free(W, this.x, this.y, C.height)) { // Bulle : une fois par saut, et toujours au ras de l'eau
        this.leave(); this.setLow(false); this.bubble = C.bubble; this.aired = true; this.dive = this.spun = this.rising = this.double = false; this.swim = false; this.wet = sea !== null && !inp.up && (W.maree ? this.y < sea : this.y < sea + 1.2 && !this.floor(W, this.y + .1, -1, 0)); this.spin = this.lock = this.wall = this.buffer = this.last = 0; this.vy = Math.max(-6, Math.min(this.vy, C.rise)); ev.push({ t: 'bulle' }); this.fly(W, inp, false, false, ev); turn(); return ev;
      }
      if (fire && this.power === 'piment' && !this.rush && !this.hot && !this.still) { // Piment : la ruée, tout droit
        this.rush = C.rushTime; if (Math.abs(inp.x || 0) >= C.tilt) this.dir = sign(inp.x); this.dive = this.rising = false; this.spin = this.lock = 0; ev.push({ t: 'ruee', dir: this.dir });
      }
      if (W.maree && !this.rush && sea !== null && this.y + .75 < sea) { this.paddle(W, inp, press, sea, ev); return ev; } this.swim = false;
      if (!this.flip && !this.rush && !this.dive && !this.free0 && !this.lock && !this.bubble && (!this.ground || inp.up) && this.catch(W, ev, this.ground)) return ev;
      const rushing = this.rush > 0; if (rushing) press = false;
      let want = clamp(inp.x || 0, -1, 1); want = Math.abs(want) < C.tilt ? 0 : sign(want) * (Math.abs(want) < C.push ? C.walk : RUN);
      if (this.lock > 0) want = this.vx; if (this.still > 0) want = 0;

      if (this.ride) { // emporté par la plateforme
        const m = this.ride, y = this.top(W, m), f = y < this.y ? this.floor(W, this.y, y, 0, false) : null;
        if (f) { this.y = f.y; this.on = f.tile; this.ride = null; } // elle descend plus bas que le sol : on y reste
        else if (this.free(W, this.x, y, this.h)) this.y = y; else { this.ride = null; this.ground = false; }
        if (this.ride) this.moveX(W, m.dx);
      }

      // Baissé, ou coincé sous un plafond bas
      if (this.ground && down) { if (!this.low) this.setLow(true); } else if (this.low && this.free(W, this.x, this.y, C.height)) this.setLow(false);
      const s = this.ground && this.on || {}, slope = s.h ? s.h[1] - s.h[0] : 0;

      // Vitesse de côté
      if (W.glace && slope && !rushing) { // pente gelée : elle emporte vers le bas ; on la remonte moins vite
        const bas = -sign(slope), k = Math.abs(slope); if (this.low && down) this.vx = toward(this.vx, bas * C.luge, C.glidePull * 1.5 * k * DT); else if (sign(want) === -bas) this.vx = toward(this.vx, want * (1 - .3 * k), (this.vx * want > want * want ? 9 : C.accel * .6) * DT); else this.vx = toward(this.vx, bas * (want ? C.glide : C.glide * .7), C.glidePull * k * DT);
      } else if (this.low && this.ground && down && slope) this.vx = toward(this.vx, -sign(slope) * C.sled, C.sledAccel * Math.abs(slope) * DT); // luge
      else {
        if (this.low && this.ground) want = this.free(W, this.x, this.y, C.height) ? 0 : sign(want) * Math.min(Math.abs(want), C.crawl);
        want *= s.speed || 1; const slow = Math.abs(want) < Math.abs(this.vx) || want * this.vx < 0;
        const rate = this.ground ? (slow ? C.brake : C.accel) * (this.low && slow ? .25 : 1) * (s.grip || 1) : slow && !want ? C.airBrake : C.airAccel;
        const fast = W.glace && Math.abs(this.vx) > RUN && want * this.vx >= 0 && (!this.ground || s.grip); if (!this.dive) this.vx = toward(this.vx, want, (fast ? this.low ? 2 : want ? C.keep : C.keep * 2 : rate) * DT); // plus vite que la course : la glace garde l'élan, même en sautant
      }
      if (rushing) { this.vx = this.dir * C.rush; this.vy = 0; } else if (inp.x && Math.abs(inp.x) >= C.tilt && !this.lock) this.dir = sign(inp.x);

      // Saut, saut de mur, vrille, plongeon
      if (press && this.boing > 0) { press = false; this.boing = 0; this.vy = Math.sqrt(Math.max(0, C.drumHigh ** 2 - 2 * C.up * (this.y - this.boingY))); ev.push({ t: 'tambour', fort: true, cells: [] }); } // appui juste après le tambour
      if (press) this.buffer = C.buffer + E;
      const near = this.touch(W);
      if (this.buffer > 0 && !this.dive && !this.still && !rushing) {
        if (this.ground || this.coyote > 0) {
          if (!this.low || this.free(W, this.x, this.y, C.height)) {
            if (this.low) this.setLow(false); const m = this.ride; if (m) { if (m.wagon) this.wagon = m.luge; else this.vx += this.elan(m); } if (s.belt) this.vx += s.belt;
            this.vy = (D.jump || C.jump) * (s.jump || 1) * (Math.abs(this.g) < 1 ? .85 : 1); this.leave(); this.buffer = 0; this.rising = true; ev.push({ t: 'saut' });
          }
        } else if (near && near !== this.last) { // jamais deux fois de suite sur le même mur : un seul mur ne se grimpe pas
          this.vx = -near * C.wallX; this.vy = C.wallY; this.dir = -near; this.last = near; this.lock = C.wallLock; this.buffer = 0; this.rising = true; this.spun = this.double = false; this.spin = this.agrippe = this.plane = 0; ev.push({ t: 'mur' });
        } else if (press && D.double && !this.double && !this.spun && !this.soon(W)) { this.double = true; this.vy = Math.max(this.vy, D.double * (Math.abs(this.g) < 1 ? .85 : 1)); this.rising = true; this.buffer = 0; ev.push({ t: 'double' }); // Zed : un deuxième saut, puis la vrille
        } else if (press && !this.spun && !this.soon(W)) { this.spun = true; this.spin = D.spin || C.spin; this.plane = D.plane || 0; this.buffer = 0; ev.push({ t: 'vrille' }); }
      }
      if (duck && !this.ground && !this.dive && !rushing) { this.dive = true; this.vx = 0; this.spin = 0; this.rising = false; this.vy = -C.dive; ev.push({ t: 'plongeon' }); }
      if (this.rising && !jump) { this.vy = Math.min(this.vy, C.cut); this.rising = false; } if (this.vy <= 0) this.rising = false;

      if (this.power === 'miel' && near && !this.ground && !this.dive && !this.lock && !this.low && this.vy < C.grab && sign(want) === near) { // Miel : collé au mur
        this.grip(near, ev); turn(); return ev;
      }

      // Pesanteur
      const G = Math.abs(this.g); this.wall = 0;
      if (!this.ground && !this.dive && !rushing) {
        this.vy -= (this.vy > 0 ? C.up : C.down) * G * DT; let max = G < 1 ? C.float : C.fall;
        if (this.spin > 0 && this.vy <= 0) { this.spin = Math.max(0, this.spin - DT); max = C.spinFall; }
        else if (near && this.vy < 0 && sign(want) === near && !this.lock) { this.wall = near; max = C.slide; if (this.agrippe < (D.accroche || 0)) { this.agrippe += DT; max = 0; } } // Lulu : ses griffes la tiennent un moment
        else if (this.plane > 0 && jump && this.vy < 0) { this.plane = Math.max(0, this.plane - DT); max = D.planeFall; } // Kiki : il bat des ailes
        this.vy = Math.max(this.vy, -max);
      }

      this.veut = this.ground && !this.low ? sign(want) : 0; const air = W.vents.length ? W.vent(this.x, this.y) * (!this.ground ? 1 : s.grip ? .3 : 0) : 0; // le vent pousse les sauts, un peu sur la glace, pas sur la neige
      const x0 = this.x; if (this.moveX(W, (this.vx + (this.ground && s.belt || 0) + air) * DT)) { this.vx = this.pousse ? this.pousse * Math.min(Math.abs(this.vx), W.glace ? C.pushIce : C.pushSnow) : 0; if (rushing) this.rush = DT; }
      if (rushing) { // casse ce qu'il traverse, puis reprend sa course
        const cells = this.crates(W); if (cells.length) ev.push({ t: 'brise', cells }); this.rush = Math.max(0, this.rush - DT); if (this.rush < E) { this.rush = 0; this.hot = C.rushRest; this.vx = clamp(this.vx, -C.run, C.run); }
      }
      if (this.cogne) { ev.push({ t: 'fer', cells: [this.cogne] }); this.cogne = null; this.vx = this.dir * 2; } // Grizou fonce dans une caisse de fer
      this.moveY(W, x0, ev); this.wallEnd(W);
      if (this.ground && !this.ride && !(this.on && this.on.h) && this.firm(W, Math.floor(this.x - HALF), Math.round(this.y) - 1) && this.firm(W, Math.floor(this.x + HALF), Math.round(this.y) - 1)) this.safe = { x: this.x, y: this.flip ? W.h - this.y - C.height : this.y, g: this.g }; // debout, même s’il est baissé
      turn();
      if (this.flip ? this.y > W.h + 2 : this.y < -2 - this.h || (W.neige && (this.at(W, Math.floor(this.x), Math.floor(this.y + .25)) || {}).froid)) { const at = this.safe; Object.assign(this, new Player({ ...at, qui: this.qui }), { held: jump, ducked: down, still: CFG.back, blocs: this.blocs, casse: this.casse, montes: this.montes, tours: this.tours, tires: this.tires, levier: this.levier }); ev.push({ t: 'trou' }); }
      return ev;
    }

    /* ---------- Planète Bonbon : la pesanteur de l'endroit. En passant dans une zone renversée, il garde son élan et retombe de l'autre côté. ---------- */
    bascule(W, ev) {
      const g = W.gravite(this.x, this.y + this.h / 2); if (g === this.g) return; const turn = g * this.g < 0; this.g = g; if (!turn) return;
      this.leave(); this.vy = -this.vy; this.rope = this.fil = this.pole = null; this.cling = this.last = this.spin = this.wall = this.lock = this.boing = 0; this.rising = this.dive = this.spun = this.double = false; ev.push({ t: 'bascule', envers: g < 0, x: this.x, y: this.y + this.h / 2 });
    }
    /* ---------- Jungle Tambour : les temps qui battent, et les salles qui tournent. Vrai : une salle tourne, Rouki attend. ---------- */
    elan(m) { const v = m.dx / DT; return m.pas ? clamp(v, -4, 4) : v; } // une plateforme du rythme part vite : elle ne le lance pas au loin
    bat(W, inp, ev) {
      const z = W.rythmes.find((q) => this.x >= q.x0 && this.x < q.x1); if (z) { const n = Math.floor(W.temps(z.bpm) + E); if (n !== Math.floor(W.temps(z.bpm, W.tick - 1) + E)) ev.push({ t: 'temps', n: n % 4, bpm: z.bpm }); }
      for (const c of W.cascades) if (this.x !== this.avant && (this.x - c.x) * (this.avant - c.x) < 0 && this.y < c.y1 && this.y + this.h > c.y0) ev.push({ t: 'cascade', x: c.x, y: this.y + 1 }); this.avant = this.x;
      if (!W.leviers.length) return false;
      if (this.tourne) { // rien ne bouge, sauf la salle
        this.held = !!inp.jump; this.ducked = !!inp.down; this.shot = !!inp.power; if ((W.tick - this.tourne.t) * DT < CFG.quart) return true; const l = W.leviers[this.tourne.l], tours = W.tournants.map((q, i) => (this.tours ? this.tours[i] : 0)); for (const i of l.salles) tours[i] = (tours[i] + 1) % 4; this.tours = tours; ev.push({ t: 'tourne-fin', l: this.tourne.l, salles: l.salles }); this.tourne = null; return true;
      }
      const i = W.leviers.findIndex((l) => Math.abs(this.x - l.x) < .6 && Math.abs(this.y - l.y) < .1); if (this.levier >= 0 && Math.abs(this.x - W.leviers[this.levier].x) > 1.1) this.levier = -1;
      if (i < 0 || !this.ground || this.levier === i) return false; const l = W.leviers[i], n = this.tires && this.tires[i] || 0; if (l.fois && n >= l.fois) return false;
      this.levier = i; this.tires = { ...this.tires, [i]: n + 1 }; this.tourne = { l: i, t: W.tick }; this.vx = this.buffer = 0; ev.push({ t: 'tourne', l: i, salles: l.salles, x: l.x, y: l.y }); return true;
    }
    /* ---------- Glacier Menthe : blocs de glace, glaçons, boule de neige, luge, vent. Avant le mouvement de Rouki. ---------- */
    glacier(W, ev) {
      const C = CFG; this.veut = this.pousse = 0; if (this.blocs === null) this.blocs = W.blocs;
      for (const z of W.vents) if (Math.abs(this.x - (z.x0 + z.x1) / 2) < (z.x1 - z.x0) / 2 + 6) { const f = W.phase(z); if (f && f !== W.phase(z, W.tick - 1)) ev.push({ t: f === 1 ? 'siffle' : 'souffle', dir: sign(z.v), z }); }
      if (W.luges.length) { // chaque luge part quand on monte dessus
        this.propres = W.luges.map((l, i) => { const t0 = this.departs && this.departs[l.avec === undefined ? i : l.avec], t = t0 === undefined || t0 === null ? 0 : (W.tick - t0) * DT, [x, y] = W.luge(l, t), [px, py] = W.luge(l, Math.max(0, t - DT)); return { luge: i, x, y, dx: x - px, dy: y - py, w: l.w, thick: l.thick, belt: l.belt && t > l.path[1][0] && t < l.path[l.path.length - 1][0] ? l.belt : 0, wagon: !!l.wagon, fini: t >= l.path[l.path.length - 1][0], libre: t >= (l.libre || Infinity) }; });
        if (this.ride && this.ride.luge !== undefined) { const i = this.ride.luge; this.ride = this.propres[i]; const n = W.luges[i].avec === undefined ? i : W.luges[i].avec; if (!(this.departs && this.departs[n])) { this.departs = { ...this.departs, [n]: W.tick }; ev.push({ t: W.luges[i].bouchon ? 'gargouille' : 'decroche', x: this.ride.x, y: this.ride.y }); } }
        if (this.departs) for (const i in this.departs) { const l = W.luges[i], t0 = this.departs[i], t = t0 === null ? -1 : (W.tick - t0) * DT; if (t < 0) continue; if (l.bouchon && t >= l.saute && t - DT < l.saute) { const m = this.propres[i]; ev.push({ t: 'bouchon', x: m.x + m.w / 2, y: m.y }); if (this.ride && this.ride.luge === +i) { this.y = m.y; this.leave(); this.vy = l.bouchon; this.rising = this.dive = this.spun = false; this.last = 0; } } if (l.retour && t > l.path[l.path.length - 1][0]) this.departs = { ...this.departs, [i]: null }; }
      }
      if (this.blocs.length) { this.roulent(W, ev); const n = this.ground && this.on ? this.on.bloc : undefined, b = n === undefined ? null : this.blocs[n]; if (b) { if (b.gone) this.leave(); else { this.y = b.y + b.s; if (b.dx) this.moveX(W, b.dx); } } } // un bloc emporte celui qui est dessus
      for (let i = 0; i < W.glacons.length; i++) {
        const g = W.glacons[i], t0 = this.glacons && this.glacons[i], t = t0 === undefined || t0 === null ? -1 : (W.tick - t0) * DT; if (Math.abs(g.x - this.x) > 3) continue;
        if (t < 0 || t > C.icicleBack) { if (Math.abs(g.x - this.x) < 1.15 && this.y < g.y && this.y > g.sol - 1.5) { this.glacons = { ...this.glacons, [i]: W.tick }; ev.push({ t: 'tremble', x: g.x, y: g.y, i }); } continue; }
        const y = this.pointe(g, t); if (y === null) continue; if (t > C.shake && y <= g.sol + .01 && this.pointe(g, t - DT) > g.sol + .01) ev.push({ t: 'glace-brise', x: g.x, y: g.sol });
        if (t > C.shake && Math.abs(g.x - this.x) < HALF + .22 && this.y < y + .9 && this.y + this.h > y) ev.push({ t: 'glacon', x: g.x, y });
      }
      const B = W.boule; if (B) { // elle attend un peu celui qui avance : elle ne rattrape que celui qui s'arrête
        if (!this.boule && this.x > B.x && this.x < B.x + 5) { const x = this.x - 8; this.boule = { x, y: W.sol(x, W.h) || 0, n: 0 }; ev.push({ t: 'avalanche', x, y: this.boule.y }); }
        else if (this.boule && !this.boule.fin) {
          const o = this.boule, gap = this.x - o.x, go = Math.max(0, this.vx), v = gap > 5 ? B.v : go > 1 ? Math.min(B.v, go * .95) : B.v * .6, x = Math.max(o.x + v * DT, this.x - 8.5), y = W.sol(x, o.y + 2), n = { x, y: y === null || y < o.y - 3 ? o.y : y, n: o.n + (x - o.x) / B.r };
          if (x >= B.to) { ev.push({ t: 'boule-fin', x, y: n.y + 1 }); this.boule = { fin: true }; } else if (Math.abs(this.x - x) < B.r + .1 && this.y < n.y + 2 * B.r && this.y + this.h > n.y) { ev.push({ t: 'ecrase', x, y: n.y + 1 }); this.boule = { fin: true }; } else this.boule = n;
        }
      }
    }
    /* ---------- Nuit Foraine : le wagon, les obstacles du train fantôme, les pannes. ---------- */
    fete(W, ev) {
      for (const z of W.pannes) if (!z.toujours && this.x > z.x0 - 6 && this.x < z.x1 + 6) { const f = W.panne(z), was = W.panne(z, W.tick - 1); if (f !== was) ev.push({ t: ['lumiere', 'clignote', 'noir'][f], z }); }
      const w = this.wagon === null || !this.propres ? null : this.propres[this.wagon]; if (w && !this.ground && w.dx) this.moveX(W, w.dx); // en l'air, le wagon l'emporte encore
      const s = this.ride && this.ride.wagon ? this.ride : w; for (const b of W.barres) {
        if (Math.abs(b.x - this.x) > 14) continue; if (s && s.dx && s.x + s.w / 2 >= b.annonce && s.x - s.dx + s.w / 2 < b.annonce) ev.push({ t: 'panneau', haut: !!b.haut, x: b.x, y: b.y });
        if (Math.abs(b.x - this.x) < HALF + .2 && (b.haut ? this.y + this.h > b.y + CFG.beam && this.y < b.y + 7 : this.y < b.y + CFG.log && this.y + this.h > b.y)) ev.push({ t: 'barre', haut: !!b.haut, x: b.x, y: b.y });
      }
    }
    /* ---------- Volcan Grenadine : le sirop qui monte, les pierres qui s'enfoncent, les pistons. ---------- */
    sirop(W, x = this.x) { for (let i = 0; i < W.sirops.length; i++) { const z = W.sirops[i]; if (x >= z.x0 && x <= z.x1) return W.haut(z, this.montes && this.montes[i]); } return null; } // hauteur du sirop à cet endroit
    fournaise(W, ev) {
      W.sirops.forEach((z, i) => { if (z.to !== undefined && this.ground && this.x > z.x && this.x < z.x1 && !(this.montes && this.montes[i] !== undefined)) { this.montes = { ...this.montes, [i]: W.tick }; ev.push({ t: 'monte', x: z.x, y: z.y, i }); } });
      if (W.pierres.length) {
        const n = W.luges.length, r = this.ride ? this.ride.pierre : undefined, was = this.enfonce || W.pierres.map(() => 0); this.enfonce = was.map((o, i) => (i === r ? Math.min(W.pierres[i].fond, o + CFG.sinkStone * DT) : Math.max(0, o - CFG.riseStone * DT)));
        this.propres = [...(n ? this.propres.slice(0, n) : []), ...W.pierres.map((q, i) => ({ pierre: i, x: q.x, y: q.y - this.enfonce[i], dx: 0, dy: was[i] - this.enfonce[i], w: q.w, thick: q.thick }))]; if (r !== undefined) { this.ride = this.propres[n + r]; if (!was[r]) ev.push({ t: 'enfonce', x: this.ride.x + this.ride.w / 2, y: this.ride.y, i: r }); }
      }
      for (const q of W.pistons) { if (Math.abs(q.x - this.x) > 11) continue; const { mode, y } = W.piston(q), was = W.piston(q, W.tick - 1).mode; if (mode !== was && mode && mode < 4 && mode !== 2) ev.push({ t: mode === 1 ? 'piston-tremble' : 'piston-tape', x: q.x, y }); if (Math.abs(q.x - this.x) < q.w / 2 + HALF - .1 && this.y + this.h > y && this.y < q.haut + 1) ev.push({ t: 'piston', x: q.x, y }); }
    }
    brule(W, ev) { // dans le sirop : comme un trou ; mais si le sirop a déjà noyé le dernier sol sûr, il bondit
      const l = this.sirop(W); if (l === null || this.y > l - CFG.dip2) return; const s = this.safe, m = this.sirop(W, s.x), at = { x: this.x, y: l };
      if (m === null || s.y > m + .5) { Object.assign(this, new Player({ ...s, qui: this.qui }), { held: this.held, ducked: this.ducked, still: CFG.back, montes: this.montes }); ev.push({ t: 'trou', sirop: true, ...at }); }
      else { this.setLow(false); this.leave(); this.cling = this.bubble = this.rush = this.last = this.spin = this.still = 0; this.rising = this.dive = this.spun = false; this.y = l; this.vy = CFG.burn; ev.push({ t: 'brule', ...at }); }
    }
    assis() { // on ne sort pas d'un wagon qui roule
      const m = this.ride && this.ride.wagon ? this.ride : this.wagon !== null && this.propres && !this.ground ? this.propres[this.wagon] : null; if (this.ground) this.wagon = null; if (!m || m.fini || (m.libre && !this.ground)) return;
      const x = clamp(this.x, m.x + HALF - .1, m.x + m.w - HALF + .1); if (x !== this.x) { this.x = x; this.vx = 0; }
    }
    pointe(g, t) { const f = t - CFG.shake; if (f <= 0) return g.y; const y = g.y - .5 * CFG.icicle * f * f; return y > g.sol ? y : t < CFG.shake + Math.sqrt(2 * (g.y - g.sol) / CFG.icicle) + DT ? g.sol : null; } // hauteur du glaçon ; null : brisé
    /* Les blocs. Un bloc glisse sans s'arrêter sur la glace, s'arrête tout de suite sur la neige, et ne tombe que lorsqu'il est entier au-dessus du vide : il bouche donc un trou de sa largeur. */
    porte(W, b, x, y = b.y) { // quelque chose sous le bloc ?
      for (let cx = Math.floor(x + E); cx <= Math.floor(x + b.s - E); cx++) { const t = this.at(W, cx, Math.round(y) - 1); if (t && (t.solid || t.over || t.h) && !(t.fele && b.s > 1)) return true; }
      return this.blocs.some((o) => o !== b && o.n !== b.n && !o.gone && Math.abs(o.y + o.s - y) < .01 && o.x < x + b.s - E && o.x + o.s > x + E);
    }
    bute(W, b, x, y = b.y) { // ce qui arrête le bloc à cette place : la case d'un mur, un autre bloc, ou Rouki
      for (let cy = Math.floor(y + E); cy <= Math.floor(y + b.s - E); cy++) for (let cx = Math.floor(x + E); cx <= Math.floor(x + b.s - E); cx++) { const t = this.at(W, cx, cy); if (t && (t.solid || t.h) && !(t.fele && b.s > 1)) return [cx, cx + 1]; }
      const o = this.blocs.find((q) => q.n !== b.n && !q.gone && q.x < x + b.s - E && q.x + q.s > x + E && q.y < y + b.s - E && q.y + q.s > y + E); if (o) return [o.x, o.x + o.s];
      return this.x + HALF > x + E && this.x - HALF < x + b.s - E && this.y < y + b.s - .05 && this.y + this.h > y + E ? [this.x - HALF, this.x + HALF] : null;
    }
    change(b, more) { this.blocs = this.blocs.map((o) => (o.n === b.n ? { ...o, ...more } : o)); }
    roulent(W, ev) {
      for (const b of this.blocs) {
        if (b.gone) { if (b.gone === Infinity) continue; const t = b.gone - DT; if (t > 0) this.change(b, { gone: t }); else if (!this.bute(W, { ...b, gone: 0 }, ...b.home)) { this.change(b, { x: b.home[0], y: b.home[1], vx: 0, vy: 0, dx: 0, dy: 0, air: false, gone: 0 }); ev.push({ t: 'bloc-la', x: b.home[0] + b.s / 2, y: b.home[1] }); } continue; }
        if (!b.air && !b.vx) { if (this.porte(W, b, b.x)) { if (b.dx || b.dy) this.change(b, { dx: 0, dy: 0 }); continue; } this.change(b, { air: true, vy: 0, dx: 0 }); continue; }
        if (b.air) {
          const vy = Math.max(-CFG.fall, b.vy - CFG.down * DT); let y = b.y + vy * DT, air = true; for (let k = Math.floor(b.y + E); k >= y; k--) if (this.porte(W, b, b.x, k)) { y = k; air = false; break; }
          if (b.s > 1) { const cells = []; for (let cy = Math.floor(y + E); cy <= Math.floor(b.y); cy++) for (let cx = Math.floor(b.x + E); cx <= Math.floor(b.x + b.s - E); cx++) if ((this.at(W, cx, cy) || {}).fele) for (let q = cx; (this.at(W, q, cy) || {}).fele; q--) cells.push([q, cy]); for (const [cx, cy] of [...cells]) for (let q = cx + 1; (this.at(W, q, cy) || {}).fele; q++) cells.push([q, cy]); if (cells.length) { this.casse = { ...this.casse, ...Object.fromEntries(cells.map((c) => [c.join(), true])) }; ev.push({ t: 'fele', cells: [...new Set(cells.map((c) => c.join()))].map((c) => c.split(',').map(Number)) }); } }
          if (y < -4) { this.change(b, { gone: b.home ? CFG.blockBack : Infinity, vy: 0, air: false }); continue; } if (!air) ev.push({ t: 'bloc-pose', x: b.x + b.s / 2, y, v: -vy }); this.change(b, { y, dy: y - b.y, dx: 0, vy: air ? vy : 0, air }); continue;
        }
        const ice = this.gele(W, b), vx = toward(b.vx, 0, (ice ? .5 : 45) * DT), d = sign(b.vx); let x = b.x + vx * DT, more = { vx }; const k = d > 0 ? Math.floor(x) : Math.ceil(x);
        const stop = this.bute(W, b, x); if (stop) { x = d > 0 ? Math.min(x, stop[0] - b.s) : Math.max(x, stop[1]); if ((x - b.x) * d < 0) x = b.x; if (Math.abs(b.vx) > 2.5) ev.push({ t: 'bloc-mur', x: d > 0 ? x + b.s : x, y: b.y + b.s / 2 }); more = { vx: 0 }; }
        if ((d > 0 ? k > b.x && k <= x : k < b.x && k >= x) && !this.porte(W, b, k)) { x = k; more = { vx: 0, vy: 0, air: true }; } // entier au-dessus du vide : il tombe droit
        this.change(b, { x, dx: x - b.x, dy: 0, ...more });
      }
    }
    gele(W, b) { const t = this.at(W, Math.floor(b.x + b.s / 2), Math.round(b.y) - 1); return !!t && !!t.grip; }
    contre(W, d, nx) { // un bloc sur le chemin ? Rouki le pousse, la ruée le fait fondre
      for (const b of this.blocs) {
        if (b.gone || this.y > b.y + b.s - .02 || this.y + this.h < b.y + .02) continue; const edge = d > 0 ? b.x : b.x + b.s; if ((edge - this.x) * d < HALF - .02 || (edge - nx) * d >= HALF) continue;
        if (this.rush > 0) { this.change(b, { gone: Infinity }); (this.fondus = this.fondus || []).push(b); continue; }
        if (this.veut === d && !b.air && !this.bute(W, b, b.x + d * .02)) { const v = this.gele(W, b) ? CFG.pushIce : CFG.pushSnow; this.pousse = d; if (Math.abs(b.vx) < v || b.vx * d < 0) this.change(b, { vx: d * v }); }
        this.x = d > 0 ? Math.max(this.x, edge - HALF) : Math.min(this.x, edge + HALF); return true;
      } return false;
    }

    /* Miel : sur un mur, vers le mur ou vers le haut on monte, vers le bas on descend ; au plafond, à gauche et à droite. Saut : quitte le mur, ou lâche le plafond. */
    grip(to, ev) { this.leave(); this.cling = to; this.vx = this.vy = this.last = this.spin = this.buffer = this.loose = this.wall = 0; this.rising = this.dive = this.spun = false; if (Math.abs(to) === 1) this.dir = to; ev.push({ t: 'colle', cling: to }); }
    drop(vy, ev) { this.cling = 0; this.vy = vy; this.rising = false; if (ev) ev.push({ t: 'lache' }); }
    side(W, d, y) { return this.solid(W, Math.floor(this.x + d * (HALF + .06)), Math.floor(y)); }
    above(W, x) { const cy = Math.floor(this.y + this.h + .02); return this.solid(W, Math.floor(x), cy); }
    stick(W, inp, press, duck, ev) {
      const C = CFG, X = Math.abs(inp.x || 0) < C.tilt ? 0 : sign(inp.x), d = this.cling;
      if (d === 2) {
        if (X) this.dir = X; const near = this.solid(W, Math.floor(this.x - HALF - .06), Math.floor(this.y + .3)) ? -1 : this.solid(W, Math.floor(this.x + HALF + .06), Math.floor(this.y + .3)) ? 1 : 0;
        if (press) { this.drop(0, ev); return; } if (duck) { if (near) this.grip(near, ev); else this.drop(0, ev); return; } // vers le bas, dans un coin : on passe sur le mur
        const x0 = this.x; this.vx = toward(this.vx, X * C.ceil, C.accel * DT); if (this.moveX(W, this.vx * DT)) this.vx = 0; this.wallEnd(W);
        if (!this.above(W, this.x)) { if (this.above(W, x0)) { this.x = x0; this.vx = 0; } else this.drop(0, ev); } return; // au bout du plafond, on s'arrête
      }
      if (press) { this.cling = 0; this.vx = -d * C.wallX; this.vy = C.wallY; this.dir = -d; this.last = 0; this.lock = C.wallLock; this.rising = true; ev.push({ t: 'mur' }); return; }
      const up = X === d || !!inp.up, lid = this.above(W, this.x - HALF + E) || this.above(W, this.x + HALF - E); let v = up ? C.climb : inp.down ? -C.climb : 0;
      if (X === -d) { const cy = Math.floor(this.y + this.h + .4); if (this.solid(W, Math.floor(this.x), cy) && this.free(W, this.x, cy - this.h, this.h)) { this.y = cy - this.h; this.grip(2, ev); this.vx = X * C.ceil / 2; this.dir = X; return; } this.loose += DT; if (this.loose > C.unstick) { this.vx = X * C.walk; this.drop(0, ev); return; } } else this.loose = 0;
      if (v > 0 && lid) v = 0; if (v < 0 && !this.side(W, d, this.y + .3 + v * DT)) v = 0; // plafond ; bas du mur
      if (v < 0) { const f = this.floor(W, this.y, this.y + v * DT, 0); if (f) { this.drop(v); return; } }
      this.y = this.lid(W, this.y + v * DT, v > 0);
      this.vy = v; if (this.side(W, d, this.y + E) || this.side(W, d, this.y + .7) || this.side(W, d, this.y + 1.1)) return;
      this.cling = 0; this.vx = d * C.walk; this.vy = v > 0 ? 3 : 0; // en haut du mur : on passe dessus
    }
    lid(W, y, up) { if (!up) return y; const cy = Math.floor(y + this.h - E), hit = [this.x - HALF + E, this.x + HALF - E].some((x) => { const t = this.at(W, Math.floor(x), cy); return !!t && (t.solid || !!t.h); }); return hit ? cy - this.h : y; } // monte, sans entrer dans le plafond
    /* Bulle : monte doucement, se dirige partout, flotte sur l'eau sans limite de temps (lancée au ras de l'eau, elle s'y pose ; vers le haut, elle repart). Pouvoir ou Saut : l'éclater, avec un petit saut. */
    burst(vy, ev) { this.bubble = 0; this.wet = false; this.hot = CFG.bubbleRest; this.vy = vy; this.vx = clamp(this.vx, -CFG.run, CFG.run); ev.push({ t: 'eclate' }); }
    fly(W, inp, press, fire, ev) {
      const C = CFG, X = Math.abs(inp.x || 0) < C.tilt ? 0 : clamp(inp.x, -1, 1), sea = this.water(W); if (X) this.dir = sign(X);
      if (press || fire) { this.burst(press ? C.jump : C.pop, ev); this.rising = press; return; }
      if (sea !== null && this.y <= sea + .1 && !inp.up) this.wet = true; if (inp.up) this.wet = false;
      this.vx = toward(this.vx, X * C.drift, 16 * DT); this.vy = toward(this.vy, this.wet ? clamp((sea + .05 - this.y) * 6, -4, 4) : inp.up ? C.lift : inp.down ? C.dip : C.rise, 30 * DT);
      if (this.moveX(W, this.vx * DT)) this.vx = 0; this.wallEnd(W);
      if (this.vy < 0) { const f = this.floor(W, this.y, this.y + this.vy * DT, 0); if (f) { this.burst(-1, ev); return; } } // posée au sol, elle éclate
      const y = this.y + this.vy * DT; this.y = this.lid(W, y, this.vy > 0); if (this.y < y) this.vy = 0;
      this.bubble = this.wet ? C.bubble : this.bubble - DT; if (this.bubble < E || this.y < -2) this.burst(0, ev);
    }
    /* Nage : Saut donne une brasse vers le haut ; tout près de la surface, il fait sauter hors de l'eau. Sans rien toucher, on coule doucement. */
    paddle(W, inp, press, sea, ev) {
      const C = CFG, X = Math.abs(inp.x || 0) < C.tilt ? 0 : clamp(inp.x, -1, 1); if (X) this.dir = sign(X);
      if (!this.swim) { this.swim = true; ev.push({ t: 'plonge', v: -this.vy, y: sea }); this.vy = clamp(this.vy, -7, 6); this.dive = this.rising = false; this.spin = this.lock = this.wall = this.still = 0; } this.spun = false; this.last = this.buffer = this.coyote = 0;
      if (this.low && this.free(W, this.x, this.y, C.height)) this.setLow(false); this.ride = null;
      this.vx = toward(this.vx, X * C.swim, C.swimAccel * DT);
      if (press) { const out = this.y + 1.45 > sea; this.leave(); this.vy = out ? C.surge : Math.max(this.vy, C.stroke); this.rising = out; ev.push({ t: out ? 'saut' : 'brasse' }); }
      if (!this.ground) this.vy = this.vy > 0 ? this.vy - C.heavy * DT : toward(this.vy, inp.down ? -C.deep : -C.sink, C.heavy * DT);
      const x0 = this.x; if (this.moveX(W, this.vx * DT)) this.vx = 0; this.moveY(W, x0, ev); this.coyote = 0; this.wallEnd(W);
    }

    /* Corde et mât : on s'y accroche tout seul en l'air ; au pied d'un mât, en poussant vers le haut. Saut pour les quitter. */
    catch(W, ev, foot = false) {
      const hx = this.x, hy = this.y + CFG.hang; if (!foot) for (let i = 0; i < W.cordes.length; i++) { const c = W.cordes[i]; if (Math.abs(hx - c.x) > c.len + 1 || hy > c.y || hy < c.y - c.len - 1.2) continue;
        const { a } = W.corde(c), dx = hx - c.x, dy = c.y - hy, l = clamp(dx * Math.sin(a) + dy * Math.cos(a), 1, c.len - .6), ex = c.x + Math.sin(a) * l - hx, ey = c.y - Math.cos(a) * l - hy; if (Math.hypot(ex, ey) > .6) continue;
        this.leave(); this.take(ev, 'corde'); this.rope = i; this.along = l; return true; }
      if (!foot) for (let i = 0; i < W.fils.length; i++) { const f = W.fils[i], d = sign(f.x1 - f.x0); if ((hx - f.x0) * d < 0 || (f.x1 - hx) * d < 1) continue; const { y, pente } = W.fil(f, hx); if (Math.abs(y - hy) > .55) continue; const v = clamp(this.vx * d, CFG.zipMin, CFG.zip - 2) - pente * d * 2; if (!this.free(W, hx, y - CFG.hang, this.h)) continue; this.leave(); this.take(ev, 'fil'); this.fil = i; this.vx = d * clamp(v, CFG.zipMin, CFG.zip); this.dir = d; this.y = y - CFG.hang; return true; }
      const cx = Math.floor(this.x), m = (y) => { const t = this.at(W, cx, Math.floor(y)); return !!t && !!t.mast; }; if (Math.abs(this.x - cx - .5) > .42 || !m(this.y + 1) || (!foot && this.vy > 9)) return false;
      this.leave(); this.take(ev, 'mat'); this.pole = cx; this.x = cx + .5; return true;
    }
    take(ev, t) { this.setLow(false); this.vx = this.vy = this.spin = this.last = this.lock = this.buffer = this.wall = 0; this.rising = this.dive = this.spun = this.aired = false; ev.push({ t }); }
    let(vx, vy, ev) { this.rope = this.pole = this.fil = null; this.free0 = CFG.ropeRest; this.vx = vx; this.vy = vy; this.rising = vy > 0; if (vx) this.dir = sign(vx); ev.push({ t: 'quitte' }); }
    swing(W, inp, press, ev) {
      const C = CFG, c = W.cordes[this.rope], { a, va } = W.corde(c), X = Math.abs(inp.x || 0) < C.tilt ? 0 : sign(inp.x), l = this.along = clamp(this.along + (inp.down ? 1 : inp.up ? -1 : 0) * C.ropeClimb * DT, 1, c.len - .6); // la corde dépasse un peu sous ses mains
      const x = c.x + Math.sin(a) * l, y = c.y - Math.cos(a) * l - C.hang, vx = va * l * Math.cos(a), vy = va * l * Math.sin(a); if (X) this.dir = X;
      if (!this.free(W, x, y, this.h)) { this.let(0, 0, ev); return; } this.x = x; this.y = y; this.vx = vx; this.vy = 0; this.wallEnd(W);
      if (press) this.let(clamp(vx * .8 + X * 4.5, -C.run - 2, C.run + 2), C.ropeJump + Math.max(0, vy) * .4, ev);
    }
    zip(W, inp, press, ev) { // il glisse tout seul jusqu'au bout ; Saut pour lâcher plus tôt
      const C = CFG, f = W.fils[this.fil], d = sign(f.x1 - f.x0), { pente } = W.fil(f, this.x); let v = clamp(Math.abs(this.vx) - pente * d * C.zipPull * DT, C.zipMin, C.zip); const x = this.x + d * v / Math.hypot(1, pente) * DT, y = W.fil(f, x).y - C.hang;
      if (!this.free(W, x, y, this.h)) { this.let(0, 0, ev); return; } this.x = x; this.y = y; this.vx = d * v; this.vy = 0; this.dir = d;
      if (press) this.let(clamp(d * v * .85, -C.run - 2, C.run + 2), C.ropeJump, ev); else if ((f.x1 - x) * d < .3) this.let(d * Math.min(v, C.run + 1), 6, ev);
    }
    climbing(W, inp, press, ev) {
      const C = CFG, X = Math.abs(inp.x || 0) < C.tilt ? 0 : sign(inp.x), m = (y) => { const t = this.at(W, this.pole, Math.floor(y)); return !!t && !!t.mast; }; if (X) this.dir = X;
      if (press) { this.let(X * C.run, inp.down ? 0 : C.wallY, ev); return; } let v = inp.up ? C.mast : inp.down ? -C.mast : 0; if (v > 0 && !m(this.y + 1.2 + v * DT)) v = 0; // les mains s'arrêtent en haut du mât
      if (v < 0) { const f = this.floor(W, this.y, this.y + v * DT, 0); if (f || !m(this.y + .6 + v * DT)) { this.let(0, v, ev); return; } }
      const y = this.lid(W, this.y + v * DT, v > 0); this.vy = y > this.y ? v : v < 0 ? v : 0; this.y = y; this.vx = 0;
    }
    crates(W) { const l = []; for (let cy = Math.floor(this.y + E); cy <= Math.floor(this.y + this.h - E); cy++) for (let cx = Math.floor(this.x - HALF + E); cx <= Math.floor(this.x + HALF - E); cx++) if ((this.at(W, cx, cy) || {}).crate) l.push([cx, this.flip ? W.h - 1 - cy : cy]); return l; } // les caisses que le corps traverse

    hop() { this.leave(); this.cling = this.bubble = this.agrippe = this.plane = 0; this.double = false; this.rope = this.pole = this.fil = null; this.aired = false; this.vy = this.held ? CFG.hopHigh : CFG.hop; this.rising = this.held; this.dive = this.spun = false; this.spin = this.last = this.still = this.buffer = 0; } // rebondit sur un ennemi
    recoil(d) { this.cling = this.rush = this.bubble = 0; this.rope = this.pole = this.fil = null; this.free0 = .5; if (!this.low) { this.leave(); this.vy = CFG.hitY; this.lock = CFG.hitLock; } this.vx = d * CFG.hitX; this.dive = this.rising = false; this.spin = this.still = this.buffer = 0; } // repoussé par un ennemi
    setLow(on) { this.low = on; this.h = on ? CFG.low : CFG.height; }
    leave() { this.ground = false; this.ride = null; this.on = null; this.coyote = 0; }
    wallEnd(W) { if (this.x < HALF) { this.x = HALF; this.vx = Math.max(0, this.vx); } else if (this.x > W.w - HALF) { this.x = W.w - HALF; this.vx = Math.min(0, this.vx); } }
    free(W, x, y, h) { // la place est-elle libre ? (le bas ne compte pas : on peut avoir un pied dans une pente)
      for (let cy = Math.floor(y + SLACK); cy <= Math.floor(y + h - E); cy++) for (let cx = Math.floor(x - HALF + E); cx <= Math.floor(x + HALF - E); cx++) if (this.solid(W, cx, cy)) return false;
      if (this.blocs) for (const b of this.blocs) if (!b.gone && x + HALF > b.x + E && x - HALF < b.x + b.s - E && y + SLACK < b.y + b.s && y + h > b.y + E) return false; return true;
    }
    touch(W) { // -1 ou 1 : mur juste à côté
      if (this.ground) return 0; for (const d of [this.dir, -this.dir]) { const cx = Math.floor(this.x + d * (HALF + .06)); if (this.solid(W, cx, Math.floor(this.y + .3)) && this.solid(W, cx, Math.floor(this.y + 1.1))) return d; } return 0;
    }
    soon(W) { // le sol arrive avant la fin du délai : on garde l'appui pour sauter, sans vrille
      return this.vy < 0 && this.floor(W, this.y, this.y + this.vy * CFG.buffer, 0) !== null;
    }

    moveX(W, dx) { // vrai si un mur arrête
      if (!dx) return false; const d = sign(dx), from = this.x + d * HALF, nx = this.x + dx, cx = Math.floor(nx + d * HALF - d * E), enter = Math.floor(from - d * E) !== cx;
      for (let cy = Math.floor(this.y + E); cy <= Math.floor(this.y + this.h - E); cy++) {
        const t = this.at(W, cx, cy), side = !t || (t.crate && this.rush > 0) ? 0 : t.solid ? 1 : t.h && enter ? t.h[d > 0 ? 0 : 1] : 0;
        if (side && this.y < cy + side - E && !(this.slope > 0 && cy + side <= this.slopeY + SLACK)) { // au bord d'une pente, on ne bute pas sur le palier
          if (t.fer && this.don.fer && Math.abs(this.vx) > 5) { this.cogne = [cx, this.flip ? W.h - 1 - cy : cy]; return true; }
          if (this.vy <= 0 && cy + side - this.y <= .12 && this.free(W, nx, cy + side, this.h)) { this.y = cy + side; continue; } // petit rebord : on monte dessus
          const stop = d > 0 ? cx - HALF : cx + 1 + HALF; if (d > 0 ? stop < nx : stop > nx) { this.x = d > 0 ? Math.max(this.x, stop) : Math.min(this.x, stop); return true; } }
      }
      if (!this.flip) for (const q of W.ponts) { const edge = d > 0 ? q.x : q.x + q.w, y = W.deck(q, edge); if ((edge - this.x) * d >= HALF - E && (edge - nx) * d < HALF && y > this.y + .3 && y - 1.2 < this.y + this.h) { this.x = edge - d * HALF; return true; } } // le bout levé d'un pont arrête : il faut sauter dessus
      if (this.blocs && this.blocs.length && this.contre(W, d, nx)) return true;
      this.x = nx; return false;
    }

    /* Le sol le plus haut entre y1 et y0. run : distance faite de côté, pour suivre une pente. Renvoie { y, tile, ride } ou null. */
    floor(W, y0, y1, run, movers = true) {
      let best = null; const mid = Math.floor(this.x), take = (y, tile, ride = null) => { if (!best || y > best.y) best = { y, tile, ride }; }, up = run + .02;
      for (let cy = Math.floor(y0 + up); cy >= Math.floor(y1) - 1; cy--) {
        const t = this.at(W, mid, cy);
        if (t && t.h) { const y = cy + t.h[0] + (t.h[1] - t.h[0]) * (this.x - mid); if (y <= y0 + up && y >= y1) { if (this.ground) return { y, tile: t, ride: null }; take(y, t); } }
        for (let cx = Math.floor(this.x - HALF + E); cx <= Math.floor(this.x + HALF - E); cx++) {
          const f = this.at(W, cx, cy), ok = cx === mid && this.slope > 0 ? up : E; if (f && (f.solid || f.over) && cy + 1 <= y0 + ok && cy + 1 >= y1) { if (!best || cy + 1 > best.y || cx === mid) take(cy + 1 + (cx === mid ? E / 10 : 0), f); }
        }
      }
      if (!this.flip && movers) for (const d of W.ponts) if (this.x > d.x && this.x < d.x + d.w) { const y = W.deck(d, this.x), k = W.pente(d); if (y <= y0 + (this.ground ? .3 : .12) && y >= y1 - (this.ground ? .12 : 0)) take(y, d.libre ? { bras: true } : { h: [0, k], belt: -k * 14 }); } // pont penché : on glisse vers le bas
      if (best) best.y = Math.abs(best.y - Math.round(best.y)) < E ? Math.round(best.y) : best.y;
      if (this.blocs) for (const b of this.blocs) if (!b.gone && this.x + HALF > b.x + E && this.x - HALF < b.x + b.s - E) { const y = b.y + b.s; if (y <= y0 + .02 && y >= y1) take(y, { bloc: b.n }); }
      if (movers) for (const m of this.propres ? [...W.movers, ...this.propres] : W.movers) if (this.x + HALF > m.x && this.x - HALF < m.x + m.w) { const y = this.top(W, m), was = y - (this.flip ? -m.dy : m.dy); if (y0 >= Math.min(y, was) - .02 && y >= y1 && this.free(W, this.x, y, this.h)) take(y, m.belt ? { belt: m.belt } : {}, m); } // jamais écrasé : sous un plafond, on passe à travers
      return best;
    }

    moveY(W, x0, ev) {
      const was = this.ground, y0 = this.y; let run = Math.abs(this.x - x0);
      if (this.vy > 0) { // plafond
        const ny = y0 + this.vy * DT, a = Math.floor(y0 + this.h - E) + 1, cy = Math.floor(ny + this.h - E);
        const full = (cx) => { const t = this.at(W, cx, cy); return !!t && (t.solid || !!t.h); }, L = Math.floor(this.x - HALF + E), R = Math.floor(this.x + HALF - E);
        if (cy >= a && (full(L) || full(R))) {
          const gap = full(L) && !full(R) ? L + 1 - (this.x - HALF) : full(R) && !full(L) ? R - (this.x + HALF) : 0; // juste le coin : on se décale
          if (gap && Math.abs(gap) <= CFG.corner && this.free(W, this.x + gap, ny, this.h)) { this.x += gap; this.y = ny; }
          else { const gel = [L, R].some((x) => (this.at(W, x, cy) || {}).gelee); this.y = cy - this.h; this.vy = gel ? -CFG.gelTop : 0; if (gel) { this.rising = false; ev.push({ t: 'gelee', haut: true, x: this.x, y: this.flip ? W.h - cy : cy }); } const y = this.flip ? W.h - 1 - cy : cy; ev.push({ t: 'tete', cells: [...new Set([L, R])].filter(full).map((x) => [x, y]) });
            if (this.power === 'miel' && this.held && !this.low && this.solid(W, Math.floor(this.x), cy) && ![L, R].some((x) => (this.at(W, x, cy) || {}).crate)) this.grip(2, ev); } // Miel : Saut tenu, il reste collé au plafond
        } else this.y = ny;
        if (this.blocs) for (const b of this.blocs) if (!b.gone && this.x + HALF > b.x + E && this.x - HALF < b.x + b.s - E && y0 + this.h <= b.y + .1 && this.y + this.h > b.y) { this.y = b.y - this.h; this.vy = 0; }
        const mid = Math.floor(this.x), r = Math.floor(this.y), t = this.at(W, mid, r); if (t && t.h && this.y < r + t.h[0] + (t.h[1] - t.h[0]) * (this.x - mid)) { this.x = x0; this.vx = 0; } // saut arrêté par un plafond bas, dans une pente : on ne s'y enfonce pas
        return;
      }
      const ny = was ? y0 - run - .05 : y0 + this.vy * DT, look = () => this.floor(W, y0, ny, run); let f = look();
      if (f && f.y > y0 && !this.free(W, this.x, f.y, this.h)) { this.x = x0; this.vx = run = 0; f = look(); if (f && f.y > y0 && !this.free(W, x0, f.y, this.h)) f.y = y0; } // la pente monte vers un plafond : on s'arrête
      if (f && f.tile.drum) { // rebond
        const fort = this.dive || this.buffer > 0; this.y = this.boingY = f.y; this.leave(); this.vy = fort ? CFG.drumHigh : CFG.drum; this.boing = fort ? 0 : CFG.drumTime + E; this.buffer = 0; this.dive = this.spun = this.rising = this.double = false; this.spin = 0; this.last = 0; ev.push({ t: 'tambour', fort, cells: this.under(W, 'drum') });
      } else if (f && f.tile.gelee) { // la gelée fait toujours rebondir ; Saut tenu : plus haut
        const fort = this.held || this.dive; this.y = f.y; this.leave(); this.vy = fort ? CFG.gelHigh : CFG.gel; this.buffer = this.spin = this.last = 0; this.dive = this.spun = this.rising = this.double = false; ev.push({ t: 'gelee', fort, x: this.x, y: this.flip ? W.h - f.y : f.y });
      } else if (f) {
        if (f.tile.weak) { const cy = Math.round(f.y) - 1; for (const cx of new Set([Math.floor(this.x - HALF + E), Math.floor(this.x + HALF - E)])) { const k = cx + ',' + cy, t = this.weak && this.weak[k]; if ((this.at(W, cx, cy) || {}).weak && (t === undefined || t === null || (W.tick - t) * DT > CFG.crumble)) { this.weak = { ...this.weak, [k]: W.tick }; ev.push({ t: 'craque', cx, cy }); } } }
        this.y = f.y; this.on = f.tile; this.ride = f.ride; this.ground = true; if (f.tile.h) { this.slope = .1; this.slopeY = f.y; }
        if (!was) { if (f.ride && !(f.ride.wagon && this.wagon !== null)) this.vx -= this.elan(f.ride); if (this.dive) { this.still = CFG.thud; const fer = this.don.fer ? this.under(W, 'fer') : [], onde = this.don.onde; ev.push({ t: 'plouf', v: -this.vy, cells: [...this.under(W, 'crate'), ...fer], ...(onde ? { onde } : {}) }); } else ev.push({ t: 'sol', v: -this.vy }); this.dive = this.spun = false; this.spin = 0; this.last = 0; }
        this.vy = 0;
      } else if (was) { // le sol s'arrête
        const m = this.ride; if (m && m.wagon) this.wagon = m.luge; else if (m) this.vx += this.elan(m); else if (this.on && this.on.belt) this.vx += this.on.belt; this.leave(); this.coyote = CFG.coyote + E; this.vy = 0; if (this.low && this.free(W, this.x, this.y, CFG.height)) this.setLow(false);
      } else this.y = ny;
    }
  }

  /* Transforme le temps réel en pas fixes. run(secondes, pas) appelle pas() ; k (0 à 1) sert à dessiner entre deux pas. */
  class Clock {
    constructor() { this.rest = 0; }
    run(seconds, step) { this.rest += Math.min(seconds, .1); let n = 0; while (this.rest >= DT - E) { this.rest -= DT; step(); n++; } return n; } // au-delà de 0,1 s (page en pause), le jeu attend
    get k() { return clamp(this.rest / DT, 0, 1); }
  }

  return { CFG, DONS, DT, TILES, World, Player, Clock };
});
