// Les combats de Zinzin Aventure : une base commune (Combat) et une machine par monde (MACHINES). Même fichier pour le navigateur et les tests ; aucun affichage, aucun hasard.
// Un combat : trois coups sur le cockpit. Une machine a trois phases, une par coup déjà reçu ; une phase est une suite de gestes qui recommence. Règles : aventure/PLAN.md, chapitre 7.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./aventure')); else root.ZBoss = factory(root.ZAventure);
})(typeof self !== 'undefined' ? self : this, function (moteur) {
  'use strict';
  const { DT, CFG } = moteur, HALF = CFG.width / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * clamp(k, 0, 1), doux = (k) => { k = clamp(k, 0, 1); return k * k * (3 - 2 * k); };

  /* Une machine : { cockpit: [demi-largeur, hauteur du dessus], places: où elle se met à chaque phase (0 à 1 dans la salle), phases: [[geste, options], ...], gestes, debut(c), ponts(c), dangers(c) }.
     Un geste : { temps, annonce: vrai si c'est un avertissement, debut(c, o, p), pendant(c, o, p, k), fin(c, o, p) } ; k va de 0 à 1. ponts : les surfaces où marcher ; dangers : des boîtes [x, y, demi-largeur, hauteur] qui font mal.
     En plus, pour une machine qu'on ne peut pas toucher soi-même : ouvert(c) : faux tant que le capot est fermé. cockpit: null, frappe(c, p, ev) : vrai quand elle reçoit un coup ; cockpit peut aussi être une fonction de c. front : on ne passe pas plus près de son milieu, sauf si passe(c, p) dit oui. toujours(c, W, p) : à chaque pas, même quand le baron dort. Un geste avec si(c) est sauté quand si dit non. */
  const FORCE = { arrive: 1.8, sonne: 1.5, change: 1.3, fuite: 4.2 };
  class Combat {
    constructor(def) { Object.assign(this, { def, M: MACHINES[def.machine], hits: 0, etat: 'dort', t: 0, n: 0, won: false, x: 0, from: 0, geste: null, o: {} }); this.x = this.from = this.place(0); this.M.debut(this); }
    get sol() { return this.def.y; }
    get actif() { return this.etat !== 'dort' && this.etat !== 'fini'; }
    place(n) { const { x0, x1 } = this.def; return mix(x0, x1, this.M.places[Math.min(n, this.M.places.length - 1)]); }
    va(etat) { this.etat = etat; this.t = 0; }
    joue(ev, p) { // le geste suivant de la phase
      const l = this.M.phases[Math.min(this.hits, this.M.phases.length - 1)]; let [nom, o = {}] = l[this.n++ % l.length]; for (let k = 0; k < l.length && this.M.gestes[nom].si && !this.M.gestes[nom].si(this); k++) [nom, o = {}] = l[this.n++ % l.length]; const g = this.M.gestes[nom]; this.geste = nom; this.o = o; this.duree = o.temps || g.temps; this.va('geste'); if (g.debut) g.debut(this, o, p); ev.push({ t: 'geste', nom, annonce: !!g.annonce, x: this.cible === undefined ? this.x : this.cible, y: this.sol });
    }
    step(game, ev) {
      const p = game.p, { x0, x1 } = this.def, W = game.world; this.t += DT; if (this.M.toujours) this.M.toujours(this, W, p);
      if (this.etat === 'dort') { if (p.x > x0 + 1.5 && p.x < x1) { this.va('arrive'); ev.push({ t: 'baron', x: this.x, y: this.sol }); } else return; }
      if (this.etat === 'fini') return;
      if (this.etat !== 'geste' && this.M.toujours && this.bruits && this.bruits.length) { ev.push(...this.bruits); this.bruits = []; }
      if (p.x < x0 + HALF) { p.x = x0 + HALF; p.vx = Math.max(0, p.vx); } if (p.x > x1 - HALF) { p.x = x1 - HALF; p.vx = Math.min(0, p.vx); } // la salle est fermée pendant le combat
      if (this.etat === 'arrive') { if (this.t >= FORCE.arrive) this.joue(ev, p); }
      else if (this.etat === 'geste') { const g = this.M.gestes[this.geste], k = this.t / this.duree; if (g.pendant) g.pendant(this, this.o, p, Math.min(1, k)); if (k >= 1) { if (g.fin) g.fin(this, this.o, p, ev); this.joue(ev, p); } }
      else if (this.etat === 'sonne') { if (this.t >= FORCE.sonne) { if (this.hits >= 3) { this.va('fuite'); ev.push({ t: 'fuite', x: this.x, y: this.sol }); } else { this.from = this.x; this.va('change'); ev.push({ t: 'change', x: this.x, y: this.sol }); } } }
      else if (this.etat === 'change') { this.x = mix(this.from, this.place(this.hits), doux(this.t / FORCE.change)); this.M.debut(this); if (this.t >= FORCE.change) { this.n = 0; this.joue(ev, p); } }
      else if (this.etat === 'fuite') { game.shield = Math.max(game.shield, .1); if (this.t >= FORCE.fuite) { this.va('fini'); this.won = true; W.ponts = W.ponts.filter((d) => !d.libre); ev.push({ t: 'libre', cells: game.grille() }); } return; }
      W.ponts = [...W.ponts.filter((d) => !d.libre), ...(this.etat === 'geste' ? this.M.ponts(this) : [])];

      if (this.M.front && !(this.M.passe && this.M.passe(this, p)) && Math.abs(p.x - this.x) < this.M.front && this.etat === 'geste') { p.x += (p.x < this.x ? -1 : 1) * Math.min(9 * DT, this.M.front - Math.abs(p.x - this.x)); if (p.x < x0 + HALF || p.x > x1 - HALF) p.x = this.x + (this.x > (x0 + x1) / 2 ? -1 : 1) * this.M.front; p.vx = 0; } // poussé doucement devant la machine
      if (this.bruits && this.bruits.length && !this.M.frappe) { ev.push(...this.bruits); this.bruits = []; }
      if (this.M.frappe && this.etat === 'geste' && this.M.frappe(this, p, ev)) { this.hits++; this.va('sonne'); game.shield = Math.max(game.shield, FORCE.sonne); this.M.debut(this); ev.push({ t: 'coup', n: this.hits, x: this.x, y: this.sol + 4 }); return; }
      const [w, h] = (typeof this.M.cockpit === 'function' ? this.M.cockpit(this) : this.M.cockpit) || [0, 0], top = this.sol + h; if (this.M.cockpit && this.etat === 'geste' && !p.ground && !p.flip && p.vy < 0 && Math.abs(p.x - this.x) < w + HALF * .6 && p.y < top && p.y > top - 1.1) { // sur le cockpit
        if (this.M.ouvert && !this.M.ouvert(this)) { p.y = top; p.hop(); ev.push({ t: 'capot', x: this.x, y: top }); return; } // le capot est fermé : il rebondit, sans mal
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

  /* ---------- Monde 2 : le Pelle-Mêle, un chasse-neige qui lance des boules de neige ---------- */
  /* boules : { x, y, vx, vy, dure, saute, retour } ; on saute sur une boule de neige pour la renvoyer dans la machine ; une boule de glace à piquants s'évite. vague : la neige poussée d'un bout à l'autre de la salle. */
  const NEIGE = { r: .85, devant: 3.1, cible: 4.4, vol: .6, saut: 9.5, pull: 34 };
  const vers = (c) => (c.x > (c.def.x0 + c.def.x1) / 2 ? -1 : 1);
  const roule = (c, ev = []) => {
    c.boules = c.boules.map((b) => { const n = { ...b, t: b.t + DT }; if (b.retour) { const k = Math.min(1, n.t / NEIGE.vol); n.x = mix(b.de[0], c.x, k); n.y = mix(b.de[1], c.sol + NEIGE.cible, k) + Math.sin(k * Math.PI) * 1.6; return n; } n.x = b.x + b.vx * DT; if (b.saute) { n.vy = b.vy - NEIGE.pull * DT; n.y = b.y + n.vy * DT; if (n.y <= c.sol) { n.y = c.sol; n.vy = NEIGE.saut; } } return n; })
      .filter((b) => { const fin = !b.retour && (b.x < c.def.x0 + NEIGE.r || b.x > c.def.x1 - NEIGE.r); if (fin) ev.push({ t: 'eclat', x: b.x, y: b.y + NEIGE.r, dure: b.dure }); return !fin; });
  };
  const suit = (g) => ({ ...g, pendant(c, o, p, k) { if (g.pendant) g.pendant(c, o, p, k); roule(c, c.bruits); } });
  MACHINES.pellemele = {
    cockpit: null, front: 3.4, places: [.87, .13, .87],
    debut(c) { c.boules = []; c.vague = null; c.recul = 0; c.cible = undefined; c.bruits = []; c.prochaine = null; },
    phases: [
      [['repos', { temps: 1.1 }], ['charge', { temps: 1.3 }], ['lance', { v: 5.2 }], ['roule', { temps: 3.5 }]],
      [['repos', { temps: .8 }], ['charge', { temps: 1.1, dure: true }], ['lance', { v: 6.4, dure: true }], ['charge', { temps: 1.2 }], ['lance', { v: 6 }], ['roule', { temps: 3.1 }]],
      [['repos', { temps: .7 }], ['recule', { temps: 1.2 }], ['fonce'], ['charge', { temps: 1.1 }], ['lance', { v: 5.4, saute: true }], ['roule', { temps: 3.4 }]],
    ],
    gestes: {
      repos: suit({ temps: 1 }),
      charge: suit({ temps: 1.2, annonce: true, debut(c, o) { c.prochaine = o.dure ? 'dure' : 'neige'; } }), // le canon se remplit : blanc, une boule à renvoyer ; bleu à piquants, une boule à éviter
      lance: suit({ temps: .2, debut(c, o) { c.prochaine = null; c.boules = [...c.boules, { x: c.x + vers(c) * NEIGE.devant, y: c.sol, vx: vers(c) * o.v, vy: o.saute ? NEIGE.saut : 0, dure: !!o.dure, saute: !!o.saute, retour: false, t: 0 }]; } }),
      roule: suit({ temps: 3.2 }),
      recule: suit({ temps: 1.2, annonce: true, pendant(c, o, p, k) { c.recul = doux(k * 1.5); } }), // le moteur gronde, la pelle descend
      fonce: suit({ temps: 2, debut(c) { c.vague = { x: c.x + vers(c) * 3 }; }, pendant(c, o, p, k) { const d = vers(c), a = c.x + d * 3, b = d < 0 ? c.def.x0 + 1 : c.def.x1 - 1; c.vague = { x: mix(a, b, k) }; c.recul = 1 - doux(k * 4); }, fin(c, o, p, ev) { ev.push({ t: 'eclat', x: c.vague.x, y: c.sol + .7 }); c.vague = null; } }),
    },
    ponts: () => [],
    frappe: (c, p, ev) => renvoie(c, p, ev),
    dangers(c) { return [...c.boules.filter((b) => !b.retour).map((b) => [b.x, b.y, NEIGE.r * .7, NEIGE.r * (b.dure ? 1.8 : 1.35)]), ...(c.vague ? [[c.vague.x, c.sol, .9, 1.2]] : [])]; },
  };
  const renvoie = (c, p, ev) => { // sauter sur une boule la renvoie dans la machine ; vrai quand elle arrive
      if (c.bruits.length) { ev.push(...c.bruits); c.bruits = []; }
      const b = c.boules.find((o) => !o.retour && !o.dure && !p.ground && p.vy < 0 && Math.abs(p.x - o.x) < NEIGE.r + .45 && p.y > o.y + NEIGE.r * .7 && p.y < o.y + NEIGE.r * 2 + .25);
      if (b) { p.hop(); c.boules = c.boules.map((o) => (o === b ? { ...o, retour: true, t: 0, de: [o.x, o.y] } : o)); ev.push({ t: 'renvoi', x: b.x, y: b.y + NEIGE.r }); }
      return c.boules.some((o) => o.retour && o.t >= NEIGE.vol);
  };

  /* ---------- Monde 3 : la Ronde-Folle, un carrousel volant avec des canards en bois ---------- */
  /* canards : des plateformes qui tournent autour du manège ; on monte sur l'une, on saute sur le moteur, tout en haut du toit. balles : { x, y, vx, vy, roule } : balles de jongleur ; l'ombre les annonce. nuit : 0 à 1, la lumière du chapiteau s'éteint. */
  const RONDE = { haut: 5.7, rx: 5.6, ry: 3.3, w: 3, tour: [11, -9.5, 9], top: 9, chute: 10.5, r: .6 };
  const ronde = (c, k, n) => { const a = c.tour + k / n * 2 * Math.PI; return [c.x + Math.cos(a) * RONDE.rx - RONDE.w / 2, c.sol + RONDE.haut + Math.sin(a) * RONDE.ry]; };
  const jongle = (c, ev) => {
    c.balles = c.balles.map((b) => { const n = { ...b, vy: b.vy - 38 * DT, x: b.x + b.vx * DT, t: b.t + DT }; n.y = b.y + n.vy * DT; if (n.y <= c.sol) { n.y = c.sol; if (b.roule) { n.vy = 0; if (!b.vx) { n.vx = b.roule; ev.push({ t: 'boum', x: b.x, y: c.sol, petit: true }); } } else n.fini = true; } return n; })
      .filter((b) => { const fin = b.fini || b.x < c.def.x0 + RONDE.r || b.x > c.def.x1 - RONDE.r; if (fin) ev.push({ t: 'eclat', x: b.x, y: b.y + RONDE.r, balle: true }); return !fin; });
  };
  const fete = (g) => ({ ...g, pendant(c, o, p, k) { if (g.pendant) g.pendant(c, o, p, k); jongle(c, c.bruits); } });
  MACHINES.rondefolle = {
    cockpit: [1.35, RONDE.top], places: [.5, .5, .5], toit: true,
    debut(c) { c.balles = []; c.cible = undefined; c.bruits = []; c.nuit = 0; if (c.tour === undefined) c.tour = 0; },
    toujours(c, W) {
      const n = c.hits >= 2 ? 3 : 4, tour = RONDE.tour[Math.min(2, c.hits)]; c.tour += 2 * Math.PI / tour * DT * (c.etat === 'sonne' ? .35 : 1); const was = W.movers.filter((m) => m.canard), rest = W.movers.filter((m) => !m.canard); if (c.etat === 'fuite' || c.etat === 'fini') { if (was.length) W.movers = rest; return; }
      W.movers = [...rest, ...[...Array(n)].map((_, k) => { const [x, y] = ronde(c, k, n), m = was[k] || { canard: k + 1, w: RONDE.w, thick: .5, time: 1, from: [x, y], to: [x, y], x, y }; const jump = Math.abs(x - m.x) + Math.abs(y - m.y) > .5; m.dx = jump ? 0 : x - m.x; m.dy = jump ? 0 : y - m.y; m.x = x; m.y = y; return m; })];
    },
    phases: [
      [['repos', { temps: 1.2 }], ['vise', { temps: 1.3 }], ['lache'], ['chauffe', { temps: 6 }]],
      [['repos', { temps: 1 }], ['vise', { temps: 1.1 }], ['lache'], ['vise', { temps: .9 }], ['lache'], ['vise', { temps: .9 }], ['lache'], ['chauffe', { temps: 5.5 }]],
      [['eteint', { temps: 1.4 }], ['vise', { temps: 1.2 }], ['quille'], ['repos', { temps: 1.6 }], ['vise', { temps: 1.1 }], ['lache'], ['allume'], ['chauffe', { temps: 5.5 }]],
    ],
    gestes: {
      repos: fete({ temps: 2 }),
      chauffe: fete({ temps: 5.5 }), // le moteur chauffe, le capot s'ouvre : c'est le moment de sauter dessus
      vise: fete({ temps: 1.2, annonce: true, debut(c, o, p) { c.cible = p.x; }, pendant(c, o, p, k) { if ((1 - k) * c.duree > .4) c.cible += clamp(clamp(p.x, c.def.x0 + 1, c.def.x1 - 1) - c.cible, -9 * DT, 9 * DT); } }), // l'ombre suit Rouki, puis s'arrête 0,4 s avant
      lache: fete({ temps: .75, debut(c) { c.balles = [...c.balles, { x: c.cible, y: c.sol + RONDE.chute, vx: 0, vy: -6, roule: 0, t: 0 }]; }, fin(c) { c.cible = undefined; } }),
      quille: fete({ temps: 1, debut(c, o, p) { c.balles = [...c.balles, { x: c.cible, y: c.sol + RONDE.chute, vx: 0, vy: -6, roule: (c.cible > (c.def.x0 + c.def.x1) / 2 ? -1 : 1) * 6, t: 0 }]; }, fin(c) { c.cible = undefined; } }), // celle-ci roule ensuite d'un bout à l'autre
      eteint: fete({ temps: 1.4, annonce: true, pendant(c, o, p, k) { c.nuit = k > .85 ? 1 : Math.floor(k * 8) % 2 ? .6 : 0; } }),
      allume: fete({ temps: .4, pendant(c, o, p, k) { c.nuit = 1 - k; }, fin(c) { c.nuit = 0; } }),
    },
    ouvert: (c) => c.geste === 'chauffe',
    ponts: () => [],
    dangers(c) { return c.balles.map((b) => [b.x, b.y, RONDE.r * .75, RONDE.r * 1.7]); },
  };

  /* ---------- Monde 4 : la Pince-Pelle, une pelleteuse sur des pattes de homard ---------- */
  /* pelle : { x, y } ; elle se lève au-dessus de Rouki et tape. Sur l'acier, rien. Sur une dalle de roche ($ dans le niveau), la dalle se fêle, puis tombe dans le sirop : la machine fonce ensuite vers Rouki et bascule dans le trou qu'elle a fait.
     dalles : { x0, x1, t (secondes avant de tomber, ou null), trou }. pattes : là où est le bord du trou qu'elle va rencontrer. */
  const PELLE = { w: 1.35, h: 2.1, haut: 7, pres: 5.2, loin: 21, vite: 7.5, tombe: .7, patte: 2.6 };
  const portee = (c, x) => { const d = vers(c), k = clamp((x - c.x) * d, PELLE.pres, PELLE.loin); return clamp(c.x + d * k, c.def.x0 + 1.3, c.def.x1 - 1.3); };
  const trouDevant = (c) => { const d = vers(c); return (c.dalles || []).filter((o) => o.trou && ((o.x0 + o.x1) / 2 - c.x) * d > 0).map((o) => (d < 0 ? o.x1 : o.x0)).sort((a, b) => (a - b) * d)[0]; }; // le bord le plus proche
  MACHINES.pincepelle = {
    cockpit: null, front: 4, places: [.86, .14, .86],
    debut(c) { c.pelle = { x: c.x + vers(c) * 4.6, y: c.sol + 3.4 }; c.cible = undefined; c.bas = c.ras = c.chute = false; c.bruits = []; c.marche = 0; },
    toujours(c, W, p) {
      const { x0, x1 } = c.def, y = c.sol - 1; if (!c.dalles) { c.dalles = []; for (let x = Math.floor(x0); x < x1; x++) if ((W.tile(x, y) || {}).roc) { const o = c.dalles[c.dalles.length - 1]; if (o && o.x1 === x) o.x1++; else c.dalles.push({ x0: x, x1: x + 1, t: null, trou: false }); } }
      const pose = (o, car) => { const cells = []; for (let x = o.x0; x < o.x1; x++) for (const k of [y, y - 1]) { W.set(x, k, car); cells.push([x, k]); } return cells; };
      for (const o of c.dalles) if (o.t !== null) { o.t -= DT; if (o.t <= 0) { o.t = null; o.trou = true; c.bruits.push({ t: 'dalle', x: (o.x0 + o.x1) / 2, y: c.sol, cells: pose(o, '.') }); } }
      if (c.etat === 'sonne' && c.hits < 3 ? c.t > 1.1 : c.etat === 'change' || (c.etat === 'fuite' && c.t > 2.4)) c.repare = true; if (c.repare) { let reste = false; for (const o of c.dalles) if (o.trou) { if (p.x > o.x0 - .5 && p.x < o.x1 + .5 && p.y < c.sol) reste = true; else { o.trou = false; pose(o, '$'); c.bruits.push({ t: 'repare', x: (o.x0 + o.x1) / 2, y: c.sol }); } } c.repare = reste; } // le sirop refroidit : une dalle neuve
    },
    phases: [
      [['repos', { temps: 1 }], ['leve', { temps: 1.35 }], ['tape'], ['retire', { temps: .9 }], ['arme', { temps: 1.2 }], ['fonce']],
      [['repos', { temps: .8 }], ['leve', { temps: 1.15 }], ['tape'], ['retire', { temps: .5 }], ['leve', { temps: .95 }], ['tape'], ['retire', { temps: .9 }], ['arme', { temps: 1 }], ['fonce']],
      [['repos', { temps: .7 }], ['etend', { temps: 1.2 }], ['ratisse'], ['leve', { temps: 1 }], ['tape'], ['retire', { temps: .9 }], ['arme', { temps: .9 }], ['fonce']],
    ],
    gestes: {
      repos: { temps: 1, debut(c) { c.a = { ...c.pelle }; }, pendant(c, o, p, k) { c.pelle = { x: mix(c.a.x, c.x + vers(c) * 4.6, doux(k)), y: mix(c.a.y, c.sol + 3.4, doux(k)) }; } },
      leve: { temps: 1.3, annonce: true, debut(c, o, p) { c.a = { ...c.pelle }; c.cible = portee(c, p.x); }, pendant(c, o, p, k) { if ((1 - k) * c.duree > .4) c.cible += clamp(portee(c, p.x) - c.cible, -11 * DT, 11 * DT); const s = doux(k * 1.6); c.pelle = { x: mix(c.a.x, c.cible, s), y: mix(c.a.y, c.sol + PELLE.haut, s) }; } }, // l'ombre suit Rouki, puis s'arrête 0,4 s avant
      tape: { temps: .17, debut(c) { c.bas = true; c.pelle.x = c.cible; }, pendant(c, o, p, k) { c.pelle.y = mix(c.sol + PELLE.haut, c.sol, k * k); }, fin(c, o, p, ev) { c.pelle.y = c.sol; c.bas = false; const q = (c.dalles || []).find((r) => !r.trou && r.t === null && c.pelle.x > r.x0 - .4 && c.pelle.x < r.x1 + .4); if (q) q.t = PELLE.tombe; ev.push({ t: q ? 'fend' : 'cling', x: c.pelle.x, y: c.sol, ...(q ? { x0: q.x0, x1: q.x1 } : {}) }); } },
      retire: { temps: .9, debut(c) { c.a = { ...c.pelle }; c.cible = undefined; }, pendant(c, o, p, k) { const s = doux(k * 2 - 1); c.pelle = { x: mix(c.a.x, c.x + vers(c) * 5, s), y: mix(c.a.y, c.sol + 4, s) }; } }, // la pelle reste d'abord plantée
      arme: { temps: 1.1, annonce: true, si: (c) => trouDevant(c) !== undefined, debut(c) { c.de = c.x; c.bord = trouDevant(c); }, pendant(c, o, p, k) { c.x = c.de - vers(c) * .5 * doux(k * 1.5); } }, // elle recule un peu et piétine : elle va foncer
      fonce: { temps: 1, si: (c) => trouDevant(c) !== undefined, debut(c) { c.de = c.x; c.d = vers(c); c.but = c.bord - c.d * (PELLE.patte - 1.1); c.duree = Math.max(.25, Math.abs(c.but - c.de) / PELLE.vite); }, pendant(c, o, p, k) { c.x = mix(c.de, c.but, k); c.marche += DT; }, fin(c) { c.chute = true; } },
      etend: { temps: 1.2, annonce: true, debut(c) { c.a = { ...c.pelle }; c.d = vers(c); }, pendant(c, o, p, k) { const s = doux(k * 1.4), x = c.d < 0 ? c.def.x0 + 1.4 : c.def.x1 - 1.4; c.pelle = { x: mix(c.a.x, x, s), y: mix(c.a.y, c.sol, s) + Math.sin(s * Math.PI) * 3.5 }; } }, // la pelle se pose tout au bout de la salle
      ratisse: { temps: 1.9, debut(c) { c.a = { ...c.pelle }; c.ras = true; }, pendant(c, o, p, k) { c.pelle.x = mix(c.a.x, c.x + c.d * 4.6, k); }, fin(c) { c.ras = false; } }, // puis elle racle le sol en revenant : on saute
    },
    ponts: () => [],
    frappe(c, p, ev) { if (c.bruits.length) { ev.push(...c.bruits); c.bruits = []; } return c.chute; },
    dangers(c) { return c.bas ? [[c.pelle.x, c.pelle.y, PELLE.w, PELLE.h]] : c.ras ? [[c.pelle.x, c.sol, .85, 1.2]] : []; },
  };

  /* ---------- Monde 5 : le Totem-Tournis, quatre tambours en bois empilés ---------- */
  /* Il compte les temps en allumant ses étages, puis il attaque : c.ondes, des vagues au ras du sol (sauter) ou à hauteur de tête (se baisser) ; c.pluie, des tambours qui tombent dans des ronds de lumière. Ensuite il a le tournis et laisse tomber un tambour (c.tamb) : sauter dessus lance Rouki jusqu'au siège du baron. Chaque coup enlève un étage. */
  const TOTEM = { etage: 1.75, siege: 1.2, large: 1.5, temps: .6, vite: 9, bas: .9, haut: [1.05, .8], tambour: 4.6, rond: 1.1, chute: 13 };
  const etages = (c) => 4 - Math.min(3, c.hits), cime = (c) => etages(c) * TOTEM.etage + TOTEM.siege;
  const onde = (haut) => ({ temps: 2.4, debut(c) { c.lampe = -1; c.quoi = null; c.ondes = [vers(c)].map((d) => ({ x: c.x + d * 2, d, haut })); c.bruits.push({ t: haut ? 'fouet' : 'boum', x: c.x, y: c.sol }); }, pendant(c) { c.ondes = c.ondes.map((o) => ({ ...o, x: o.x + o.d * TOTEM.vite * DT })).filter((o) => o.x > c.def.x0 && o.x < c.def.x1); }, fin(c) { c.ondes = []; } });
  MACHINES.totem = {
    cockpit: (c) => [1.5, cime(c)], front: 2.6, places: [.92, .08, .92], passe: (c, p) => c.geste === 'tournis' && p.y > c.sol + 1.4,
    ouvert: (c) => c.geste === 'tournis',
    debut(c) { c.ondes = []; c.pluie = []; c.bruits = []; c.lampe = -1; c.quoi = null; c.tamb = null; c.cible = undefined; },
    phases: [
      [['repos', { temps: 1 }], ['compte', { quoi: 'bas' }], ['boum'], ['compte', { quoi: 'bas' }], ['boum'], ['tournis', { temps: 6.5 }]],
      [['repos', { temps: .8 }], ['compte', { quoi: 'haut' }], ['fouet'], ['compte', { quoi: 'bas', temps: 1.8 }], ['boum'], ['tournis', { temps: 6 }]],
      [['repos', { temps: .7 }], ['compte', { quoi: 'pluie' }], ['pluie'], ['compte', { quoi: 'bas', temps: 1.8 }], ['boum'], ['compte', { quoi: 'haut', temps: 1.8 }], ['fouet'], ['tournis', { temps: 5.5 }]],
    ],
    gestes: {
      repos: { temps: 1 },
      compte: { temps: 2.4, annonce: true, debut(c, o, p) { c.quoi = o.quoi; c.lampe = -1; if (o.quoi === 'pluie') { const { x0, x1 } = c.def, x = clamp(p.x, x0 + 1.6, x1 - 1.6), s = x > (x0 + x1) / 2 ? -1 : 1; c.pluie = [0, 1, 2].map((k) => ({ x: clamp(x + s * k * 3.6, x0 + 1.4, x1 - 1.4), y: TOTEM.chute, k, fini: false })); } }, pendant(c) { const n = Math.floor(c.t / TOTEM.temps + 1e-6); if (n !== c.lampe && n * TOTEM.temps < c.duree - .01) { c.lampe = n; c.bruits.push({ t: 'temps', n: n % 4, bpm: 100, boss: true, x: c.x, y: c.sol + 1 + n * TOTEM.etage }); } } }, // un étage s'allume à chaque temps
      boum: onde(false), fouet: onde(true),
      pluie: { temps: 2.1, debut(c) { c.lampe = -1; c.quoi = null; }, pendant(c) { c.pluie = c.pluie.map((o) => { const t = c.t - o.k * TOTEM.temps, y = t < .1 ? TOTEM.chute : Math.max(0, TOTEM.chute * (1 - ((t - .1) / .45) ** 2)), fini = o.fini || t > .62; if (y === 0 && o.y > 0) c.bruits.push({ t: 'tombe', x: o.x, y: c.sol }); return { ...o, y, fini }; }); }, fin(c) { c.pluie = []; } }, // un tambour par temps
      tournis: { temps: 6, debut(c) { c.lance = 0; c.tamb = { x: c.x + vers(c) * TOTEM.tambour, y: 7 }; c.bruits.push({ t: 'tournis', x: c.x, y: c.sol }); }, pendant(c, o, p, k) {
        if (p.ground && c.lance && c.t > c.lance) c.lance = 0; if (c.lance && c.t > c.duree - .1) c.t = c.duree - .1; // lancé trop tard : le totem attend qu'il retombe
        const b = c.tamb; if (b.y > 1) { b.y = Math.max(1, 7 - 9 * c.t * c.t); if (b.y === 1) c.bruits.push({ t: 'pose', x: b.x, y: c.sol }); } const y = c.sol + 1;
        if (b.y === 1 && p.ground && p.on && p.on.bras && Math.abs(p.x - b.x) < 1.6 && Math.abs(p.y - y) < .1) { p.leave(); p.setLow(false); p.vy = Math.sqrt(90 * (cime(c) + .6)); p.rising = p.dive = p.spun = false; p.spin = p.last = p.rush = p.buffer = 0; c.lance = c.t + .1; c.bruits.push({ t: 'tambour', fort: true, x: b.x, y, cells: [] }); }
      }, fin(c) { c.tamb = null; } },
    },
    ponts: (c) => (c.tamb && c.tamb.y === 1 ? [{ libre: true, x: c.tamb.x - 1.25, w: 2.5, y0: c.sol + 1, y1: c.sol + 1 }] : []),
    dangers(c) { return [...(c.ondes || []).map((o) => (o.haut ? [o.x, c.sol + TOTEM.haut[0], .5, TOTEM.haut[1]] : [o.x, c.sol, .45, TOTEM.bas])), ...(c.geste === 'pluie' ? c.pluie.filter((o) => !o.fini && o.y < 3).map((o) => [o.x, c.sol + o.y, TOTEM.rond, 1]) : [])]; },
  };

  /* ---------- Monde 6 : la Cuillère-Fusée, le dernier combat ---------- */
  /* Une idée des autres mondes à chaque fois. 1 : la cuillère lance des bonbons, on saute dessus pour les renvoyer (monde 2). 2 : elle monte ; ses flammes chauffent une moitié du sol ; des biscuits bougent en rythme, on grimpe jusqu'au capot (monde 5). 3 : elle renverse la pesanteur : du plafond, on se place au-dessus d'elle, et on retombe dessus (monde 6).
     haut : hauteur du capot ; tete : la pesanteur est renversée ; feu : la moitié du sol qui chauffe (-1 gauche, 1 droite) ; lampe : le temps en cours ; billes : bonbons qui roulent au plafond ; fleche : 1 vers le haut, -1 vers le bas, 0 rien. */
  const FUSEE = { haut: [3.6, 7.4, 5], temps: .6, flamme: 1.1, bille: 6.4, r: .5, w: 3.6, biscuits: [[[-9.4, 2.5], [-5.8, 2.5]], [[-4.8, 5], [-8.4, 5]], [[5.8, 2.5], [9.4, 2.5]], [[8.4, 5], [4.8, 5]]] };
  MACHINES.cuillere = {
    cockpit: (c) => [1.3, c.haut], places: [.87, .5, .3], ouvert: (c) => !!c.capot,
    debut(c) { c.boules = []; c.billes = []; c.bruits = []; c.prochaine = null; c.capot = c.tete = false; c.feu = c.fleche = 0; c.flamme = false; c.lampe = -1; c.cible = undefined; if (c.haut === undefined) c.haut = FUSEE.haut[0]; },
    toujours(c, W, p) {
      const but = FUSEE.haut[Math.min(2, c.hits)]; c.haut += clamp(but - c.haut, -5 * DT, 5 * DT); if (c.hits === 0 && c.etat === 'geste' && (p.x - c.x) * vers(c) < 3.6 && p.y < c.sol + 3) { p.x += vers(c) * 9 * DT; p.vx = 0; } // au début, elle est posée : on ne passe pas dessous
      const pont = c.hits === 1 && c.etat === 'geste', la = W.movers.some((m) => m.biscuit); if (pont !== la) { W.movers = W.movers.filter((m) => !m.biscuit); if (pont) W.movers = [...W.movers, ...FUSEE.biscuits.map((pas, k) => { const l = pas.map(([x, y]) => [c.x + x - FUSEE.w / 2, c.sol + y]), m = { biscuit: k + 1, groupe: k < 2 ? 0 : 1, pas: l, from: l[0], to: l[1], bpm: 100, temps: 4, late: k < 2 ? 0 : 2, w: FUSEE.w, thick: .4, time: 4.8 }; const { x, y } = W.saute(m); return Object.assign(m, { x, y, dx: 0, dy: 0 }); })]; }
      const zone = W.envers.some((z) => z.libre); if (zone !== !!c.tete) { W.envers = W.envers.filter((z) => !z.libre); if (c.tete) W.envers = [...W.envers, { x0: c.def.x0 - .5, x1: c.def.x1, y0: c.sol - 1, y1: c.sol + c.def.plafond + 1, libre: true }]; }
    },
    phases: [
      [['repos', { temps: 1.2 }], ['charge', { temps: 1.4 }], ['lance', { v: 5 }], ['roule', { temps: 3.8 }], ['charge', { temps: 1.2 }], ['lance', { v: 4.8, saute: true }], ['roule', { temps: 3.6 }]],
      [['repos', { temps: 1.2 }], ['compte'], ['souffle'], ['compte'], ['souffle'], ['chauffe', { temps: 8 }]],
      [['repos', { temps: 1 }], ['renverse', { temps: 1.6 }], ['charge', { temps: 1.5 }], ['bille', { temps: 3 }], ['retombe', { temps: 2 }], ['tombe', { temps: 1.8 }]],
    ],
    gestes: {
      repos: suit({ temps: 1 }),
      charge: suit({ temps: 1.3, annonce: true, debut(c) { c.prochaine = 'bonbon'; } }), // la cuillère se penche en arrière, un bonbon dedans
      lance: suit({ temps: .2, debut(c, o) { c.prochaine = null; c.boules = [...c.boules, { x: c.x + vers(c) * NEIGE.devant, y: c.sol, vx: vers(c) * o.v, vy: o.saute ? NEIGE.saut : 0, dure: false, saute: !!o.saute, retour: false, t: 0 }]; } }),
      roule: suit({ temps: 3.2 }),
      compte: { temps: 2.4, annonce: true, debut(c, o, p) { c.feu = p.x < c.x ? -1 : 1; c.lampe = -1; }, pendant(c) { const n = Math.floor(c.t / FUSEE.temps + 1e-6); if (n !== c.lampe && n < 4) { c.lampe = n; c.bruits.push({ t: 'temps', n, bpm: 100, boss: true, x: c.x + c.feu * 7, y: c.sol }); } } }, // le côté de Rouki chauffe, en quatre temps
      souffle: { temps: FUSEE.flamme, debut(c) { c.flamme = true; c.bruits.push({ t: 'flamme', x: c.x + c.feu * 7, y: c.sol }); }, fin(c) { c.flamme = false; c.feu = 0; c.lampe = -1; } },
      chauffe: { temps: 8, debut(c) { c.capot = true; }, fin(c) { c.capot = false; } }, // le moteur a trop chauffé : le capot s'ouvre
      renverse: { temps: 1.6, annonce: true, debut(c) { c.fleche = 1; c.bruits.push({ t: 'fleches', x: c.x, y: c.sol, haut: true }); }, fin(c) { c.tete = true; c.fleche = 0; c.trajet = [c.x, c.def.x0 + (c.def.x1 - c.def.x0) * (c.x > (c.def.x0 + c.def.x1) / 2 ? .3 : .7)]; } },
      bille: { temps: 3, debut(c) { c.prochaine = null; c.billes = [-1, 1].map((d) => ({ x: c.x + d * 1.2, d })); c.bruits.push({ t: 'lance', x: c.x, y: c.sol + c.haut }); }, pendant(c, o, p, k) { c.billes = c.billes.map((b) => ({ ...b, x: b.x + b.d * FUSEE.bille * DT })).filter((b) => b.x > c.def.x0 + FUSEE.r && b.x < c.def.x1 - FUSEE.r); if (c.trajet) c.x = mix(c.trajet[0], c.trajet[1], doux(k)); }, fin(c) { c.billes = []; } }, // une de chaque côté, au plafond ; elle change de place
      retombe: { temps: 2, annonce: true, debut(c) { c.fleche = -1; c.capot = true; c.bruits.push({ t: 'fleches', x: c.x, y: c.sol, haut: false }); }, fin(c) { c.tete = false; c.fleche = 0; } }, // le capot s'ouvre : c'est le moment de se placer au-dessus
      tombe: { temps: 1.8, debut(c) { c.capot = true; }, fin(c) { c.capot = false; } },
    },
    ponts: () => [],
    frappe: (c, p, ev) => renvoie(c, p, ev),
    dangers(c) { const { x0, x1 } = c.def; return [...c.boules.filter((b) => !b.retour).map((b) => [b.x, b.y, NEIGE.r * .7, NEIGE.r * 1.35]), ...(c.flamme ? [c.feu < 0 ? [(x0 + c.x) / 2, c.sol, (c.x - x0) / 2 - .4, .9] : [(c.x + x1) / 2, c.sol, (x1 - c.x) / 2 - .4, .9]] : []), ...c.billes.map((b) => [b.x, c.sol + c.def.plafond - FUSEE.r * 1.8, FUSEE.r * .75, FUSEE.r * 1.8])]; },
  };
  return { Combat, MACHINES, FORCE, PINCE, NEIGE, RONDE, PELLE, TOTEM, FUSEE };
});
