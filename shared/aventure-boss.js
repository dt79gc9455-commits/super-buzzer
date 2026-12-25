// Les combats de Zinzin Aventure : une base commune (Combat) et une machine par monde (MACHINES). Même fichier pour le navigateur et les tests ; aucun affichage, aucun hasard.
// Un combat : trois coups sur le cockpit. Une machine a trois phases, une par coup déjà reçu ; une phase est une suite de gestes qui recommence. Règles : aventure/PLAN.md, chapitre 7.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./aventure')); else root.ZBoss = factory(root.ZAventure);
})(typeof self !== 'undefined' ? self : this, function (moteur) {
  'use strict';
  const { DT, CFG } = moteur, HALF = CFG.width / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * clamp(k, 0, 1), doux = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

  /* Une machine : { cockpit: [demi-largeur, hauteur du dessus], places: où elle se met à chaque phase (0 à 1 dans la salle), phases: [[geste, options], ...], gestes, debut(c), ponts(c), dangers(c) }.
     Un geste : { temps, annonce: vrai si c'est un avertissement, debut(c, o, p), pendant(c, o, p, k), fin(c, o, p) } ; k va de 0 à 1. ponts : les surfaces où marcher ; dangers : des boîtes [x, y, demi-largeur, hauteur] qui font mal. */
  const FORCE = { arrive: 1.8, sonne: 1.5, change: 1.3, fuite: 4.2 };
  class Combat {
    constructor(def) { Object.assign(this, { def, M: MACHINES[def.machine], hits: 0, etat: 'dort', t: 0, n: 0, won: false, x: 0, from: 0, geste: null, o: {} }); this.x = this.from = this.place(0); this.M.debut(this); }
    get sol() { return this.def.y; }
    get actif() { return this.etat !== 'dort' && this.etat !== 'fini'; }
    place(n) { const { x0, x1 } = this.def; return mix(x0, x1, this.M.places[Math.min(n, this.M.places.length - 1)]); }
    va(etat) { this.etat = etat; this.t = 0; }
    joue(ev, p) { // le geste suivant de la phase
      const l = this.M.phases[Math.min(this.hits, this.M.phases.length - 1)], [nom, o = {}] = l[this.n++ % l.length], g = this.M.gestes[nom]; this.geste = nom; this.o = o; this.duree = o.temps || g.temps; this.va('geste'); if (g.debut) g.debut(this, o, p); ev.push({ t: 'geste', nom, annonce: !!g.annonce, x: this.cible === undefined ? this.x : this.cible, y: this.sol });
    }
    step(game, ev) {
      const p = game.p, { x0, x1 } = this.def, W = game.world; this.t += DT;
      if (this.etat === 'dort') { if (p.x > x0 + 1.5 && p.x < x1) { this.va('arrive'); ev.push({ t: 'baron', x: this.x, y: this.sol }); } else return; }
      if (this.etat === 'fini') return;
      if (p.x < x0 + HALF) { p.x = x0 + HALF; p.vx = Math.max(0, p.vx); } if (p.x > x1 - HALF) { p.x = x1 - HALF; p.vx = Math.min(0, p.vx); } // la salle est fermée pendant le combat
      if (this.etat === 'arrive') { if (this.t >= FORCE.arrive) this.joue(ev, p); }
      else if (this.etat === 'geste') { const g = this.M.gestes[this.geste], k = this.t / this.duree; if (g.pendant) g.pendant(this, this.o, p, Math.min(1, k)); if (k >= 1) { if (g.fin) g.fin(this, this.o, p, ev); this.joue(ev, p); } }
      else if (this.etat === 'sonne') { if (this.t >= FORCE.sonne) { if (this.hits >= 3) { this.va('fuite'); ev.push({ t: 'fuite', x: this.x, y: this.sol }); } else { this.from = this.x; this.va('change'); ev.push({ t: 'change', x: this.x, y: this.sol }); } } }
      else if (this.etat === 'change') { this.x = mix(this.from, this.place(this.hits), doux(this.t / FORCE.change)); this.M.debut(this); if (this.t >= FORCE.change) { this.n = 0; this.joue(ev, p); } }
      else if (this.etat === 'fuite') { game.shield = Math.max(game.shield, .1); if (this.t >= FORCE.fuite) { this.va('fini'); this.won = true; W.ponts = W.ponts.filter((d) => !d.libre); ev.push({ t: 'libre', cells: game.grille() }); } return; }
      W.ponts = [...W.ponts.filter((d) => !d.libre), ...(this.etat === 'geste' ? this.M.ponts(this) : [])];

      const [w, h] = this.M.cockpit, top = this.sol + h; if (this.etat === 'geste' && !p.ground && p.vy < 0 && Math.abs(p.x - this.x) < w + HALF * .6 && p.y < top && p.y > top - 1.1) { // sur le cockpit
        p.y = top; p.hop(); this.hits++; this.va('sonne'); game.shield = Math.max(game.shield, FORCE.sonne); this.M.debut(this); W.ponts = W.ponts.filter((d) => !d.libre); ev.push({ t: 'coup', n: this.hits, x: this.x, y: top }); return;
      }
      if (this.etat === 'geste' && game.shield <= 0) for (const [x, y, dw, dh] of this.M.dangers(this)) if (Math.abs(p.x - x) < dw + HALF - .1 && p.y < y + dh && p.y + p.h > y) { game.touche({ kind: 'baron', x }, ev); return; }
    }
  }

  /* ---------- Monde 1 : le Pince-Tout, un crabe mécanique géant ---------- */
  /* pince : { x, y, de } (de : le côté du bras) ; elle se lève au-dessus de Rouki, tape, et reste coincée dans le sable : on monte sur la pince, puis sur le bras, jusqu'au cockpit. */
  const PINCE = { w: 1.25, h: 2, haut: 7.2, epaule: [1.8, 4.3], loin: 4.6 };
  const vise = (c, x) => { const { x0, x1 } = c.def, d = x < c.x ? -1 : 1; let to = x; if (Math.abs(to - c.x) < PINCE.loin) to = c.x + d * PINCE.loin; if (to < x0 + 1.4 || to > x1 - 1.4) { to = clamp(to, x0 + 1.4, x1 - 1.4); if (Math.abs(to - c.x) < PINCE.loin) to = c.x - d * PINCE.loin; } return to; };
  const MACHINES = {
    pincetout: {
      cockpit: [1.25, 6.3], places: [.82, .18, .82],
      debut(c) { c.pince = { x: c.x - 3 * (c.x > (c.def.x0 + c.def.x1) / 2 ? 1 : -1), y: c.sol + 3.6 }; c.pique = c.bas = c.ras = false; c.cible = undefined; },
      phases: [
        [['repos', { temps: 1 }], ['leve', { temps: 1.25 }], ['tape'], ['coince', { temps: 3.6 }], ['retire']],
        [['repos', { temps: .8 }], ['leve', { temps: 1 }], ['tape'], ['retire', { temps: .35 }], ['leve', { temps: .85 }], ['tape'], ['coince', { temps: 3.2 }], ['retire']],
        [['repos', { temps: .7 }], ['arme', { temps: 1.1 }], ['balaie'], ['leve', { temps: .9 }], ['tape'], ['coince', { temps: 2.9 }], ['retire']],
      ],
      gestes: {
        repos: { temps: 1, debut(c) { c.a = { ...c.pince }; c.pique = c.bas = false; }, pendant(c, o, p, k) { const d = c.x > (c.def.x0 + c.def.x1) / 2 ? -1 : 1; c.pince = { x: mix(c.a.x, c.x + d * 3, doux(k)), y: mix(c.a.y, c.sol + 3.6, doux(k)) }; } },
        leve: { temps: 1.2, annonce: true, debut(c, o, p) { c.a = { ...c.pince }; c.pique = c.bas = false; c.cible = vise(c, p.x); }, pendant(c, o, p, k) { if ((1 - k) * c.duree > .35) c.cible += clamp(vise(c, p.x) - c.cible, -12 * DT, 12 * DT); const s = doux(k * 1.6); c.pince = { x: mix(c.a.x, c.cible, s), y: mix(c.a.y, c.sol + PINCE.haut, s) }; } }, // l'ombre suit Rouki, puis s'arrête 0,35 s avant le coup
        tape: { temps: .17, debut(c) { c.bas = true; c.pince.x = c.cible; }, pendant(c, o, p, k) { c.pince.y = mix(c.sol + PINCE.haut, c.sol, k * k); }, fin(c, o, p, ev) { c.pince.y = c.sol; c.bas = false; ev.push({ t: 'boum', x: c.pince.x, y: c.sol }); } },
        coince: { temps: 3.4, debut(c) { c.pique = true; }, fin(c) { c.pique = false; } },
        retire: { temps: .7, debut(c) { c.a = { ...c.pince }; c.pique = false; c.cible = undefined; }, pendant(c, o, p, k) { c.pince = { x: mix(c.a.x, (c.a.x + c.x) / 2, doux(k)), y: mix(c.a.y, c.sol + 4, doux(k)) }; } },
        arme: { temps: 1.1, annonce: true, debut(c) { c.a = { ...c.pince }; c.vers = c.x > (c.def.x0 + c.def.x1) / 2 ? -1 : 1; c.cible = undefined; }, pendant(c, o, p, k) { const x = c.vers < 0 ? c.def.x1 - 1.3 : c.def.x0 + 1.3; c.pince = { x: mix(c.a.x, x, doux(k * 1.4)), y: mix(c.a.y, c.sol, doux(k * 1.4)) }; } }, // la pince se pose au bord de la salle et claque
        balaie: { temps: 1.7, debut(c) { c.a = { ...c.pince }; c.ras = true; }, pendant(c, o, p, k) { c.pince.x = mix(c.a.x, c.vers < 0 ? c.def.x0 + 1.3 : c.def.x1 - 1.3, k); }, fin(c) { c.ras = false; } },
      },
      ponts(c) { // la pince, puis le bras jusqu'à l'épaule
        if (!c.pique) return []; const { x } = c.pince, d = x < c.x ? 1 : -1, top = c.sol + PINCE.h, near = x + d * PINCE.w, end = c.x - d * PINCE.epaule[0], up = c.sol + PINCE.epaule[1], a = Math.min(near, end), b = Math.max(near, end);
        return [{ libre: true, x: x - PINCE.w, w: PINCE.w * 2, y0: top, y1: top }, { libre: true, x: a, w: b - a, y0: d > 0 ? top : up, y1: d > 0 ? up : top }];
      },
      dangers(c) { return c.bas ? [[c.pince.x, c.pince.y, PINCE.w, PINCE.h]] : c.ras ? [[c.pince.x, c.sol, .95, 1.25]] : []; },
    },
  };
  return { Combat, MACHINES, FORCE, PINCE };
});
