// Les ennemis de Zinzin Aventure : Pinçou, Boudin, Cocopic, Bzzou (monde 1), Glagla (monde 2), Boing et Toutou (monde 3), Flamèche et Théo (monde 4), Croque-Fleur et Bobanane (monde 5), Gélatou et Tournicotte (monde 6) ; et un copain, Glissou le pingouin (monde 2). Même fichier pour le navigateur, les tests et le robot ; aucun affichage, aucun hasard.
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
    glissou: { car: 's', nom: 'Glissou, le pingouin', w: .55, h: .8, speed: 4.4, range: 7, ami: true },       // un copain, jamais dangereux : il glisse sur le ventre, repart au mur et au bord, et fait rebondir très haut
    glagla: { car: 'a', nom: 'Glagla, le glaçon à pattes', w: .46, h: .95, speed: 1.1, range: 3, bloc: true }, // devient un petit bloc à pousser quand on saute dessus
    boing: { car: 'k', nom: 'Boing, la boîte à surprise', w: .48, h: 1, speed: 2.8, range: 3, saut: 16, pull: 40, voit: 6, tremble: .65, rest: 1.1 }, // reste dans sa boîte ; tout près de Rouki, elle tremble, puis bondit vers lui
    toutou: { car: 't', nom: 'Toutou-Tamponne, l’auto bougonne', w: .62, h: .95, speed: 6.6, range: 8, voit: 8, gronde: .6, sonne: 1.2 },               // voit Rouki à sa hauteur, gronde, fonce tout droit, puis reste sonnée
    flameche: { car: 'f', nom: 'Flamèche, la petite flamme', w: .42, h: .95, speed: 2, range: 4, trace: 1 }, // laisse derrière elle une trace qui reste chaude 1 s
    theo: { car: 'v', nom: 'Théo-Tortue, la théière', w: .6, h: 1.05, speed: .8, range: 1.4, dur: true, marche: 1.8, siffle: .7, vapeur: 2, jet: 7.5, large: .95 }, // siffle, puis souffle un jet de vapeur qui porte Rouki ; rien ne le bat : un saut dessus le fait siffler tout de suite
    croque: { car: 'e', nom: 'Croque-Fleur, la fleur déguisée', w: .55, h: 1.25, speed: 0, range: .5, croque: 8, tremble: 4, ouvre: 5 }, // suit les tambours : 4 temps fermée (une simple fleur), 1 temps où elle tremble, 3 temps la bouche ouverte ; fermée, un saut suffit ; ouverte, elle mord de partout
    bobanane: { car: 'w', nom: 'Bobanane, le singe en bois', w: .5, h: 1.2, speed: 0, range: 6, voit: 8.5, rest: 1.5, vise: .75, vol: .95, pull: 22 }, // lève le bras, puis lance une banane en cloche vers Rouki
    gelatou: { car: 'u', nom: 'Gélatou, l’ourson en gelée', w: .52, h: 1.15, speed: 1.3, range: 3.5, coupe: 'gelatin' }, // un saut le coupe en deux petits
    gelatin: { nom: 'Gélatin, une moitié de Gélatou', w: .32, h: .7, speed: 1.7, range: 3, hop: 8, pull: 34, rest: .5 },
    tournicotte: { car: 'l', nom: 'Tournicotte, la sucette qui tourne', w: .5, h: 1.75, speed: 2, range: 1.6, tourne: 2.4, arret: 2.2, repart: .7 }, // elle tourne : on ne la touche pas ; elle s'arrête : un saut suffit ; elle tremble avant de repartir
  };
  const GAINS = [1, 2, 4, 8, 10];                          // pièces de chaque ennemi battu d'affilée, sans toucher le sol
  const REVEIL = [12, 8];                                  // un ennemi ne bouge que près du joueur
  const VU = { x: 5.2, up: 5, down: 3.5, time: .35 };      // zone toujours visible à l'écran, quel que soit le téléphone : un ennemi doit y être resté time s avant de pouvoir faire mal
  const PAR_CAR = {}; for (const [kind, s] of Object.entries(ESPECES)) if (s.car) PAR_CAR[s.car] = kind;

  const LENT = .35;                                        // vitesse dans le miel

  class Troupe {
    constructor(places = []) { this.serie = 0; this.h = 0; places = places.flatMap((o) => (ESPECES[o.kind].coupe ? [o, ...[-1, 1].map((cote) => ({ ...o, kind: ESPECES[o.kind].coupe, cote }))] : [o])); // les deux moitiés attendent, cachées, juste après lui
      this.list = places.map((o, n) => ({ n, kind: o.kind, x: o.x, y: o.y, homeX: o.x, homeY: o.y, dir: -1, vy: 0, t: 0, rest: 0, turned: 1, seen: 0, ground: true, mode: 'dort', awake: false, dead: !!o.cote, cote: o.cote || 0, envers: !!o.envers, slow: 0, dt: DT })); }
    clone() { const c = Object.create(Troupe.prototype); c.serie = this.serie; c.h = this.h; c.blocs = null; c.list = this.list.map((e) => ({ ...e })); return c; }
    unseen() { for (const e of this.list) e.seen = 0; }

    step(W, p) {
      this.h = W.h; const M = W.envers.length ? W.miroir : null; this.blocs = p.blocs || null; if (p.tourne) return; // une salle tourne : personne ne bouge
      for (const e of this.list) {
        if (e.dead) { e.bananes = null; continue; } const dx = Math.abs(e.x - p.x), dy = e.y - p.y; e.awake = dx < REVEIL[0] && Math.abs(dy) < REVEIL[1]; if (!e.awake) { e.seen = 0; continue; }
        e.seen = dx < VU.x && dy < VU.up && dy > -VU.down ? e.seen + DT : 0; e.dt = e.slow > 0 ? DT * LENT : DT; e.slow = Math.max(0, e.slow - DT); e.t += e.dt; e.turned += e.dt; this.px = p.x; const s = ESPECES[e.kind], inv = e.envers && M; this.py = inv ? W.h - p.y - p.h : p.y; if (inv) e.y = W.h - e.y - s.h; /* la tête en bas : on calcule dans le miroir */ this[s.fly ? 'fly' : s.jet ? 'theiere' : s.saut ? 'surprise' : s.gronde ? 'tampon' : s.croque ? 'plante' : s.vise ? 'lanceur' : s.tourne ? 'sucette' : s.hop ? 'bounce' : 'walk'](inv ? M : W, e, s, p); if (s.trace) this.chauffe(e, s); if (e.y < -3) e.dead = true; if (inv) e.y = W.h - e.y - s.h;
      }
    }
    wall(W, x, y) { const t = W.tile(Math.floor(x), Math.floor(y + .1)); if (this.blocs && this.blocs.some((b) => !b.gone && x > b.x && x < b.x + b.s && y + .1 > b.y && y + .1 < b.y + b.s)) return true; return x < 0 || x > W.w || (!!t && (!!t.solid || !!t.h)); }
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
    sucette(W, e, s) { // e.mode : tourne, arret, repart
      e.rest += e.dt; if (e.mode === 'dort') { e.mode = 'tourne'; e.rest = 0; } if (e.mode === 'tourne') { this.walk(W, e, s); if (e.rest >= s.tourne) { e.mode = 'arret'; e.rest = 0; } } else if (e.mode === 'arret') { if (e.rest >= s.arret - s.repart) { e.mode = 'repart'; e.rest = 0; } } else if (e.rest >= s.repart) { e.mode = 'tourne'; e.rest = 0; }
    }
    moitie(e) { const s = ESPECES[e.kind]; if (s.coupe) for (const d of [e.n + 1, e.n + 2]) { const o = this.list[d]; Object.assign(o, { dead: false, x: e.x + o.cote * .3, homeX: e.x + o.cote * .3, y: e.envers ? e.y + s.h - ESPECES[o.kind].h : e.y, dir: o.cote, vy: 8, ground: false, seen: 0, rest: 0, turned: 1 }); } } // il se coupe : chaque moitié saute de son côté
    chauffe(e, s) { const l = (e.traces || []).filter((o) => e.t - o.t < s.trace); if (e.ground && (!l.length || Math.abs(l[l.length - 1].x - e.x) > .4)) l.push({ x: e.x, y: e.y, t: e.t }); e.traces = l; } // jamais modifiée sur place
    theiere(W, e, s, p) { // e.mode : marche, siffle, vapeur
      if (e.mode === 'dort') e.mode = 'marche'; e.rest += e.dt; if (e.mode === 'marche') { this.walk(W, e, s); if (e.rest >= s.marche && e.ground) { e.mode = 'siffle'; e.rest = 0; } }
      else if (e.mode === 'siffle') { if (e.rest >= s.siffle) { e.mode = 'vapeur'; e.rest = 0; } } else if (e.rest >= s.vapeur) { e.mode = 'marche'; e.rest = 0; }
      const top = e.y + s.h + s.jet; if (e.mode === 'vapeur' && Math.abs(p.x - e.x) < s.large && p.y > e.y + s.h * .5 && p.y < top && !p.flip) { const want = Math.min(14, (top - p.y) * 5); if (p.vy < want) { if (p.ground && want > 2) p.leave(); p.vy = Math.min(want, p.vy + 2.6); p.dive = p.spun = p.rising = false; p.spin = p.last = p.cling = p.rush = 0; } } // la vapeur le porte
    }
    plante(W, e, s) { // e.mode : ferme, tremble, ouvre ; seule l'horloge décide. e.rest : depuis quand
      const bpm = W.bpm(e.homeX), b = (W.temps(bpm) + (e.n % 2) * 4) % s.croque, was = e.mode; e.mode = b < s.tremble ? 'ferme' : b < s.ouvre ? 'tremble' : 'ouvre'; e.rest = (b - { ferme: 0, tremble: s.tremble, ouvre: s.ouvre }[e.mode]) * 60 / bpm; e.neuf = was !== e.mode;
    }
    lanceur(W, e, s) { // e.mode : dort, vise. e.bananes : jamais modifiées sur place
      e.rest += e.dt; const dx = this.px - e.x; e.dir = dx < 0 ? -1 : 1; e.lance = false;
      if (e.mode === 'vise') { if (e.rest >= s.vise) { const T = s.vol, x = e.x + e.dir * .3, y = e.y + 1.4; e.bananes = [...(e.bananes || []), { x, y, vx: Math.max(-9, Math.min(9, (this.px - x) / T)), vy: Math.max(6, Math.min(16, (this.py + .5 - y) / T + s.pull * T / 2)) }]; e.mode = 'dort'; e.rest = 0; e.lance = true; } }
      else if (e.rest > s.rest && Math.abs(dx) < s.voit && Math.abs(dx) > 1.6 && Math.abs(this.py - e.y) < 5 && e.seen > VU.time) { e.mode = 'vise'; e.rest = 0; }
      if (e.bananes) e.bananes = e.bananes.map((o) => ({ ...o, x: o.x + o.vx * e.dt, y: o.y + o.vy * e.dt, vy: o.vy - s.pull * e.dt })).filter((o) => { const t = W.tile(Math.floor(o.x), Math.floor(o.y)); return o.y > -2 && !(t && (t.solid || t.h)); });
    }
    vide(W, e, x) { for (let k = 0; k < 6; k++) if (this.hold(W, x, Math.floor(e.y + .01) - 1 - k)) return false; return true; }
    surprise(W, e, s) { // e.mode : dort, tremble, vole
      e.rest += e.dt; if (e.mode === 'vole') { const lead = e.x + e.dir * (s.w + s.speed * e.dt); if (!this.wall(W, lead, e.y) && !this.vide(W, e, lead) && !this.far(e, s)) e.x += e.dir * s.speed * e.dt; if (this.fall(W, e, s, s.pull)) { e.mode = 'dort'; e.rest = 0; e.ground = true; } return; }
      const dx = this.px - e.x; if (e.mode === 'tremble') { if (e.rest >= s.tremble) { e.mode = 'vole'; e.ground = false; e.vy = s.saut; e.dir = dx < 0 ? -1 : 1; } } else if (e.rest > s.rest && Math.abs(dx) < s.voit && Math.abs(this.py - e.y) < 4) { e.mode = 'tremble'; e.rest = 0; e.dir = dx < 0 ? -1 : 1; }
    }
    tampon(W, e, s) { // e.mode : dort, gronde, fonce, sonne
      e.rest += e.dt; const dx = this.px - e.x; if (!e.ground) { e.ground = this.fall(W, e, s, CFG.down); return; }
      if (e.mode === 'fonce') { const lead = e.x + e.dir * (s.w + s.speed * e.dt); if (this.wall(W, lead, e.y) || !this.hold(W, lead, Math.round(e.y) - 1) || this.far(e, s)) { e.mode = 'sonne'; e.rest = 0; } else e.x += e.dir * s.speed * Math.min(1, .3 + e.rest * 2.5) * e.dt; }
      else if (e.mode === 'gronde') { if (e.rest >= s.gronde) { e.mode = 'fonce'; e.rest = 0; } } else if (e.mode === 'sonne') { if (e.rest >= s.sonne) { e.mode = 'dort'; e.rest = 0; this.turn(e); } }
      else if (Math.abs(dx) < s.voit && Math.abs(dx) > .8 && Math.abs(this.py - e.y) < 1.6) { e.mode = 'gronde'; e.rest = 0; e.dir = dx < 0 ? -1 : 1; }
    }
    fly(W, e, s) { if (this.wall(W, e.x + e.dir * (s.w + .05), e.y) || this.far(e, s)) { if (e.turned > .2) this.turn(e); } else e.x += e.dir * s.speed * e.dt; const y = e.homeY + Math.sin(e.t * s.beat) * s.wave; e.vy = (y - e.y) / e.dt; e.y = y; }

    /* Après le pas du joueur : fait rebondir Rouki sur ceux qu'il écrase. Renvoie { battus, touche, copains } : les ennemis battus, celui qui fait mal, et les copains sur qui on a rebondi. */
    meet(p) {
      const out = { battus: [], touche: null, copains: [] }; if (p.ground) this.serie = 0;
      for (const e of this.list) {
        if (e.dead || !e.awake) continue; const s = ESPECES[e.kind]; if (s.ami) { if (!p.ground && p.vy < 0 && Math.abs(p.x - e.x) < HALF + s.w + .06 && p.y < e.y + s.h && p.y > e.y + s.h * .35) { p.hop(); p.vy = CFG.drum; p.rising = false; out.copains.push(e); } continue; } if (p.blocs && p.blocs.some((b) => !b.gone && (Math.abs(b.vx) > 1 || b.air) && b.x < e.x + s.w && b.x + b.s > e.x - s.w && b.y < e.y + s.h && b.y + b.s > e.y)) { e.dead = true; out.battus.push(e); continue; } // un bloc lancé l'emporte
        if (s.trace && p.ground && e.seen >= VU.time && !out.touche) { const o = (e.traces || []).find((q) => Math.abs(q.x - p.x) < .5 && Math.abs(q.y - p.y) < .25 && e.t - q.t > .1); if (o) out.touche = { ...e, x: o.x }; }
        if (e.bananes && !out.touche) { const o = e.bananes.find((q) => Math.abs(q.x - p.x) < HALF + .15 && q.y > p.y - .15 && q.y < p.y + p.h + .1); if (o) out.touche = { ...e, x: o.x }; }
        const dx = Math.abs(p.x - e.x), py = e.envers ? this.h - p.y - p.h : p.y, ey = e.envers ? this.h - e.y - s.h : e.y, memes = !!p.flip === e.envers; if (dx > HALF + s.w + .06 || py >= ey + s.h || py + p.h <= ey) continue; // py, ey : vus dans le sens de l'ennemi
        const high = memes && !p.ground && py > ey + s.h * .35, pique = s.spikes || e.mode === 'ouvre' || (s.tourne && e.mode === 'tourne'); if (s.croque && !pique && !high) continue; /* fermée, ce n'est qu'une fleur */ if (s.dur) { if (p.rush > 0) { this.reveille(e); continue; } if (high) { if (p.vy <= 0) { p.hop(); this.reveille(e); out.copains.push(e); } continue; } } if (!pique && high && p.vy - e.vy < 0) { e.dead = true; this.moitie(e); p.hop(); out.battus.push(e); if (s.bloc) p.blocs = [...(p.blocs || []), { n: (p.blocs || []).length, x: Math.floor(e.x), y: e.ground ? Math.round(e.y) : e.y, s: 1, vx: 0, vy: 0, dx: 0, dy: 0, air: !e.ground, gone: 0, home: null, glagla: e.n }]; continue; }
        if (dx > HALF + s.w - .12 || (!pique && high) || e.seen < VU.time) continue; out.touche = out.touche || e;
      }
      return out;
    }
    reveille(e) { if (e.mode !== 'vapeur') { e.mode = 'siffle'; e.rest = ESPECES[e.kind].siffle - .3; } } // il va souffler tout de suite
    gain() { return GAINS[Math.min(GAINS.length - 1, this.serie++)]; }
  }
  return { ESPECES, PAR_CAR, GAINS, VU, Troupe };
});
