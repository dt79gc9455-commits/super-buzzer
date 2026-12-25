'use strict';
/* Le robot des combats : lit les gestes annoncés de la machine, comme un joueur attentif, et rend les commandes d'un pas. */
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
module.exports = { pincetout };
