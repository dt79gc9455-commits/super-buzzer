'use strict';
/* Le robot des combats : lit les gestes annoncés de la machine, comme un joueur attentif, et rend les commandes d'un pas. */
const { DT } = require('../shared/aventure'), { NEIGE } = require('../shared/aventure-boss');
const vers = (p, x, tol = .25) => Math.abs(x - p.x) < tol ? 0 : Math.sign(x - p.x);
const pincetout = (i, g) => {
  const c = g.combat, p = g.p, up = !p.ground && p.vy > 0; if (c.etat === 'dort') return { x: 1 }; if (c.etat === 'fini') return { x: 1 };
  const mid = (c.def.x0 + c.def.x1) / 2, side = c.x > mid ? -1 : 1, lure = c.x + side * 6.5, left = c.duree - c.t; if (c.etat !== 'geste') return { x: vers(p, lure) };
  if (c.geste === 'leve') return { x: left > .5 ? vers(p, lure, .6) : -side };
  if (c.geste === 'tape') return { x: -side };
  if (c.geste === 'coince') {
    const top = c.sol + 2, on = p.y > top - .05, d = Math.abs(p.x - c.x); if (!on) { const edge = c.pince.x + side * 1.9; if (p.ground && Math.abs(p.x - c.pince.x) < 2.4) return { x: vers(p, c.pince.x), jump: true }; if (p.ground) return { x: vers(p, c.pince.x - side * 2) || side }; return { x: vers(p, c.pince.x), jump: up }; }
    return { x: vers(p, c.x), jump: up || (p.ground && d < 3.4 && p.y > c.sol + 3) };
  }
  if (c.geste === 'arme') return { x: vers(p, mid) };
  if (c.geste === 'balaie') return { x: 0, jump: up || (p.ground && Math.abs(c.pince.x - p.x) < 3.4 && (p.x - c.pince.x) * c.vers > 0) };
  return { x: vers(p, lure) };
};
/* Un saut maintenant retomberait-il sur la boule ? Le robot l'imagine avec les vraies règles. */
const tombe = (g, b) => {
  const c = g.combat, q = Object.assign(Object.create(Object.getPrototypeOf(g.p)), g.p), o = { x: b.x, y: b.y - c.sol, vy: b.vy }; q.held = false;
  for (let i = 0; i < 70; i++) {
    q.step(g.world, { x: 0, jump: i === 0 || q.vy > 0 }); o.x += b.vx * DT; if (b.saute) { o.vy -= NEIGE.pull * DT; o.y += o.vy * DT; if (o.y <= 0) { o.y = 0; o.vy = NEIGE.saut; } }
    const near = Math.abs(q.x - o.x) < NEIGE.r + .3, haut = q.y - c.sol - o.y; if (near && q.vy < 0 && haut > NEIGE.r * .8 && haut < NEIGE.r * 2 + .1) return true; if (near && haut < NEIGE.r * 1.5) return false; if (i > 5 && q.ground) return false;
  } return false;
};
const pellemele = (i, g) => {
  const c = g.combat, p = g.p, up = !p.ground && p.vy > 0; if (c.etat === 'dort' || c.etat === 'fini') return { x: 1 };
  const d = c.x > (c.def.x0 + c.def.x1) / 2 ? -1 : 1, lieu = c.x + d * 13; if (c.etat !== 'geste') return { x: vers(p, lieu) };
  const V = c.vague, B = c.boules.filter((b) => !b.retour && (p.x - b.x) * d > -.6).sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0]; // la plus proche qui arrive
  if (V && (p.x - V.x) * d > -1) return { x: p.ground ? 0 : -d * .5, jump: up || (p.ground && Math.abs(p.x - V.x) < 3.4) };
  if (B) { const far = Math.abs(p.x - B.x); if (B.dure) return { x: p.ground ? 0 : -d, jump: up || (p.ground && far < 3) }; if (!p.ground) return { x: 0, jump: up }; if (Math.abs(p.vx) < .5 && tombe(g, B)) return { jump: true }; return { x: 0, jump: far < 2.6 }; } // renvoyer la neige ; sauter par-dessus la glace
  return { x: vers(p, lieu) };
};
module.exports = { pincetout, pellemele };
