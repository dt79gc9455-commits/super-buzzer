// Les ennemis de Zinzin Aventure : Pinçou, Boudin, Cocopic et Bzzou. Même fichier pour le navigateur, les tests et le robot ; aucun affichage, aucun hasard.
// e.x = milieu, e.y = bas du corps. Règles : aventure/PLAN.md, chapitre 7.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./aventure')); else root.ZEnnemis = factory(root.ZAventure);
})(typeof self !== 'undefined' ? self : this, function (moteur) {
  'use strict';
  const { CFG, DT } = moteur, HALF = CFG.width / 2;
  /* w : demi-largeur, h : hauteur, speed : cases/s, range : jusqu'où il s'éloigne de sa place. */
  const ESPECES = {
    pincou: { car: 'c', nom: 'Pinçou, le crabe', w: .48, h: .8, speed: 1.8, range: 5 },
    boudin: { car: 'd', nom: 'Boudin, le ballon fâché', w: .5, h: 1.05, speed: 1.8, range: 3.5, hop: 12.5, pull: 30, rest: .22 }, // rebond de 2,6 cases, avec un petit temps au sol
    cocopic: { car: 'n', nom: 'Cocopic, la noix à piquants', w: .44, h: .9, speed: 1.3, range: 4, spikes: true },              // on ne saute pas dessus
    bzzou: { car: 'z', nom: 'Bzzou, le moustique', w: .44, h: .75, speed: 2.1, range: 4, wave: 1.1, beat: 2.6, fly: true },
  };
  const GAINS = [1, 2, 4, 8, 10];                          // pièces de chaque ennemi battu d'affilée, sans toucher le sol
  const REVEIL = [12, 8];                                  // un ennemi ne bouge que près du joueur
  const VU = { x: 5.2, up: 5, down: 3.5, time: .35 };      // zone toujours visible à l'écran, quel que soit le téléphone : un ennemi doit y être resté time s avant de pouvoir faire mal
  const PAR_CAR = {}; for (const [kind, s] of Object.entries(ESPECES)) PAR_CAR[s.car] = kind;

  const LENT = .35;                                        // vitesse dans le miel

  class Troupe {
    constructor(places = []) { this.serie = 0; this.list = places.map((o, n) => ({ n, kind: o.kind, x: o.x, y: o.y, homeX: o.x, homeY: o.y, dir: -1, vy: 0, t: 0, rest: 0, turned: 1, seen: 0, ground: true, awake: false, dead: false, slow: 0, dt: DT })); }
    clone() { const c = Object.create(Troupe.prototype); c.serie = this.serie; c.list = this.list.map((e) => ({ ...e })); return c; }
    unseen() { for (const e of this.list) e.seen = 0; }

    step(W, p) {
      for (const e of this.list) {
        if (e.dead) continue; const dx = Math.abs(e.x - p.x), dy = e.y - p.y; e.awake = dx < REVEIL[0] && Math.abs(dy) < REVEIL[1]; if (!e.awake) { e.seen = 0; continue; }
        e.seen = dx < VU.x && dy < VU.up && dy > -VU.down ? e.seen + DT : 0; e.dt = e.slow > 0 ? DT * LENT : DT; e.slow = Math.max(0, e.slow - DT); e.t += e.dt; e.turned += e.dt; this[ESPECES[e.kind].fly ? 'fly' : ESPECES[e.kind].hop ? 'bounce' : 'walk'](W, e, ESPECES[e.kind]); if (e.y < -3) e.dead = true;
      }
    }
    wall(W, x, y) { const t = W.tile(Math.floor(x), Math.floor(y + .1)); return x < 0 || x > W.w || (!!t && (!!t.solid || !!t.h)); }
    hold(W, x, cy) { const t = W.tile(Math.floor(x), cy); return !!t && (!!t.solid || !!t.over); }
    far(e, s) { return (e.x - e.homeX) * e.dir > s.range; }
    turn(e) { e.dir = -e.dir; e.turned = 0; }
    fall(W, e, s, pull) { // tombe et se pose ; vrai s'il touche le sol
      e.vy = Math.max(-CFG.fall, e.vy - pull * e.dt); const from = e.y; e.y += e.vy * e.dt; if (e.vy > 0) { if (this.wall(W, e.x, e.y + s.h - .1)) e.vy = 0; return false; }
      for (let cy = Math.floor(from + 1e-6) - 1; cy >= Math.floor(e.y) - 1; cy--) if (cy + 1 >= e.y && cy + 1 <= from + 1e-6 && [-.3, 0, .3].some((d) => this.hold(W, e.x + d, cy))) { e.y = cy + 1; e.vy = 0; return true; } return false;
    }
    walk(W, e, s) { // va et vient, demi-tour au mur et au bord
      const cy = Math.round(e.y) - 1; if (e.ground && ![-.3, 0, .3].some((d) => this.hold(W, e.x + d, cy))) e.ground = false; if (!e.ground) { e.ground = this.fall(W, e, s, CFG.down); return; }
      const lead = e.x + e.dir * (s.w + s.speed * e.dt); if (this.wall(W, lead, e.y) || !this.hold(W, lead, cy) || this.far(e, s)) { if (e.turned > .2) this.turn(e); } else e.x += e.dir * s.speed * e.dt;
    }
    bounce(W, e, s) {
      if (e.ground) { e.rest += e.dt; if (e.rest >= s.rest) { e.ground = false; e.vy = s.hop; e.rest = 0; } return; }
      const lead = e.x + e.dir * (s.w + s.speed * e.dt); let below = false; for (let k = 0; k < 6 && !below; k++) below = this.hold(W, lead, Math.floor(e.y + .01) - 1 - k); // jamais au-dessus du vide
      if (this.wall(W, lead, e.y) || !below || this.far(e, s)) { if (e.turned > .2) this.turn(e); } else e.x += e.dir * s.speed * e.dt; e.ground = this.fall(W, e, s, s.pull);
    }
    fly(W, e, s) { if (this.wall(W, e.x + e.dir * (s.w + .05), e.y) || this.far(e, s)) { if (e.turned > .2) this.turn(e); } else e.x += e.dir * s.speed * e.dt; const y = e.homeY + Math.sin(e.t * s.beat) * s.wave; e.vy = (y - e.y) / e.dt; e.y = y; }

    /* Après le pas du joueur : fait rebondir Rouki sur ceux qu'il écrase. Renvoie { battus, touche } : les ennemis battus et celui qui fait mal. */
    meet(p) {
      const out = { battus: [], touche: null }; if (p.ground) this.serie = 0;
      for (const e of this.list) {
        if (e.dead || !e.awake) continue; const s = ESPECES[e.kind], dx = Math.abs(p.x - e.x); if (dx > HALF + s.w + .06 || p.y >= e.y + s.h || p.y + p.h <= e.y) continue;
        const high = !p.ground && p.y > e.y + s.h * .35; if (!s.spikes && high && p.vy - e.vy < 0) { e.dead = true; p.hop(); out.battus.push(e); continue; }
        if (dx > HALF + s.w - .12 || (!s.spikes && high) || e.seen < VU.time) continue; out.touche = out.touche || e;
      }
      return out;
    }
    gain() { return GAINS[Math.min(GAINS.length - 1, this.serie++)]; }
  }
  return { ESPECES, PAR_CAR, GAINS, VU, Troupe };
});
