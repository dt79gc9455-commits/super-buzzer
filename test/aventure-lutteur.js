'use strict';
/* Le robot des combats : lit les gestes annoncés de la machine, comme un joueur attentif, et rend les commandes d'un pas. */
const { DT } = require('../shared/aventure'), { NEIGE, RONDE } = require('../shared/aventure-boss');
const vers = (p, x, tol = .25) => Math.abs(x - p.x) < tol ? 0 : Math.sign(x - p.x);
let perche = false; // Bulo saute assez haut pour passer par-dessus la pince : il doit d’abord se poser dessus
const pincetout = (i, g) => {
  const c = g.combat, p = g.p; if (p.ground) perche = p.y > c.sol + 1.95; const up = !p.ground && p.vy > 0; if (c.etat === 'dort') return { x: 1 }; if (c.etat === 'fini') return { x: 1 };
  const mid = (c.def.x0 + c.def.x1) / 2, side = c.x > mid ? -1 : 1, lure = c.x + side * 6.5, left = c.duree - c.t; if (c.etat !== 'geste') return { x: vers(p, lure) };
  if (c.geste === 'leve') return { x: left > .5 ? vers(p, lure, .6) : -side };
  if (c.geste === 'tape') return { x: -side };
  if (c.geste === 'coince') {
    const on = p.don.jump ? perche : p.y > c.sol + 1.95, d = Math.abs(p.x - c.x); if (!on) { const edge = c.pince.x + side * 1.9; if (p.ground && Math.abs(p.x - c.pince.x) < 2.4) return { x: vers(p, c.pince.x), jump: true }; if (p.ground) return { x: vers(p, c.pince.x - side * 2) || side }; return { x: vers(p, c.pince.x), jump: up }; }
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
/* La Ronde-Folle : monter sur un canard, puis sauter sur le moteur. Le robot imagine le saut avec les vraies règles, les canards compris. */
const essaie = (g, dir, vise) => { // un saut tenu, maintenant, en allant vers dir : retombe-t-il au bon endroit ?
  const c = g.combat, q = Object.assign(Object.create(Object.getPrototypeOf(g.p)), g.p), W = g.world, L = W.movers.filter((m) => m.canard), tour = RONDE.tour[Math.min(2, c.hits)], n = L.length; q.held = false; let ok = false; const was = L.map((m) => ({ ...m }));
  for (let i = 0; i < 62 && !ok; i++) {
    const but = vise === 'moteur' ? c.x : L[vise].x + RONDE.w / 2; q.step(W, { x: Math.abs(but - q.x) < .3 ? 0 : i < 4 ? dir : Math.sign(but - q.x), jump: i === 0 || q.vy > 0 });
    L.forEach((m, k) => { const a = c.tour + 2 * Math.PI / tour * DT * (i + 1) + k / n * 2 * Math.PI, x = c.x + Math.cos(a) * RONDE.rx - RONDE.w / 2, y = c.sol + RONDE.haut + Math.sin(a) * RONDE.ry; m.dx = x - m.x; m.dy = y - m.y; m.x = x; m.y = y; });
    if (vise === 'moteur') { const top = c.sol + RONDE.top; if (q.vy < 0 && !q.ground && Math.abs(q.x - c.x) < 1.35 && q.y < top && q.y > top - 1) ok = true; } else if (q.ride && q.ride.canard === vise + 1) ok = true; if (i > 6 && q.ground) break;
  }
  L.forEach((m, k) => Object.assign(m, was[k])); return ok;
};
let but = null, depuis = -99; // là où il a décidé de sauter, et quand
const rondefolle = (i, g) => {
  const c = g.combat, p = g.p, up = !p.ground && p.vy > 0; if (c.etat === 'dort' || c.etat === 'fini') return { x: 1 }; const L = g.world.movers.filter((m) => m.canard), mid = c.x;
  if (i < depuis) but = null; const vise = (k) => { but = k; depuis = i; return { x: vers(p, k === 'moteur' ? c.x : L[k].x + RONDE.w / 2, .3), jump: true }; };
  if (but !== null && (!p.ground || i - depuis < 16)) { const x = but === 'moteur' ? c.x : L[but] ? L[but].x + RONDE.w / 2 : p.x; return { x: vers(p, x, .3), jump: up || i - depuis < 16 }; } if (!p.ground) return { x: 0, jump: up };
  but = null; const R = c.balles.find((b) => b.y < c.sol + 1 && Math.abs(b.x - p.x) < 3 && (p.x - b.x) * b.vx > 0); if (c.etat !== 'geste') return { x: p.ride ? 0 : vers(p, mid + 5, .6) };
  if (p.ride && p.ride.canard) { const d = Math.sign(c.x - p.x) || 1; if (c.geste === 'chauffe' && c.duree - c.t > .8 && p.y > c.sol + 4.7 && essaie(g, d, 'moteur')) return vise('moteur'); const o = p.ride.x + RONDE.w / 2; if (c.cible !== undefined && Math.abs(c.cible - p.x) < 1.6 && (c.geste !== 'vise' || c.duree - c.t < .45)) return { x: Math.sign(p.x - c.cible) || 1 }; return { x: vers(p, o, .5) * .5 }; }
  if (R && Math.abs(R.x - p.x) < 2.6) return { x: 0, jump: true }; if (c.cible !== undefined && Math.abs(c.cible - p.x) < 1.6 && (1 - c.t / c.duree) * c.duree < .5) return { x: p.x < c.cible ? (p.x < c.def.x0 + 2 ? 1 : -1) : p.x > c.def.x1 - 2 ? -1 : 1 };
  if (i % 3 === 0) for (let k = 0; k < L.length; k++) { const m = L[k]; if (m.y < c.sol + 4 && Math.abs(m.x + RONDE.w / 2 - p.x) < 5 && essaie(g, Math.sign(m.x + RONDE.w / 2 - p.x), k)) return vise(k); }
  return { x: vers(p, mid + 1.5, .6) };
};
/* La Pince-Pelle : attendre sur une dalle de roche, s'écarter du coup vers le bout de la salle, et laisser la machine foncer dans le trou. */
const pincepelle = (i, g) => {
  const c = g.combat, p = g.p, up = !p.ground && p.vy > 0; if (c.etat === 'dort' || c.etat === 'fini') return { x: 1 }; const d = c.x > (c.def.x0 + c.def.x1) / 2 ? -1 : 1, D = c.dalles || [], L = D.filter((o) => !o.trou && o.t === null).sort((a, b) => (a.x0 - b.x0) * d), o = L[0], fin = d < 0 ? c.def.x0 + 2.5 : c.def.x1 - 2.5, sur = D.find((q) => (q.t !== null || q.trou) && p.x > q.x0 - 1 && p.x < q.x1 + 1);
  if (c.etat !== 'geste') { if (D.some((q) => q.trou || q.t !== null)) return { x: sur ? d : 0, jump: up }; const loin = c.hits % 2 ? c.def.x1 - 3 : c.def.x0 + 3; return { x: vers(p, loin, .6) }; } // elle change de côté : aller de l'autre
  if (c.ras || c.geste === 'etend') return { x: 0, jump: up || (c.ras && p.ground && Math.abs(c.pelle.x - p.x) < 3.2 && (p.x - c.pelle.x) * -d > 0) };
  if (sur) return { x: d, jump: up }; if (D.some((q) => q.trou || q.t !== null)) return { x: (p.x - fin) * d < 0 ? d : 0 };
  const but = o ? (o.x0 + o.x1) / 2 : fin; if (c.geste === 'leve') return { x: c.duree - c.t > .42 ? vers(p, but, .3) : d }; if (c.geste === 'tape') return { x: d }; return { x: vers(p, but, .3) };
};
/* Le Totem-Tournis : sauter la vague basse, se baisser sous la haute, sortir des ronds de lumière, puis le tambour, et retomber sur le siège. */
const totem = (i, g) => {
  const c = g.combat, p = g.p, up = !p.ground && p.vy > 0; if (c.etat === 'dort' || c.etat === 'fini') return { x: 1 }; const d = c.x > (c.def.x0 + c.def.x1) / 2 ? -1 : 1, lieu = c.x + d * 9; if (c.etat !== 'geste') return { x: vers(p, lieu, 2) };
  const o = c.ondes.find((q) => (p.x - q.x) * q.d > -1.2 && Math.abs(q.x - p.x) < 6); if (o) return o.haut ? { x: 0, down: Math.abs(o.x - p.x) < 5 } : { x: 0, jump: up || (p.ground && Math.abs(o.x - p.x) < 4.6) };
  const R = c.pluie.filter((q) => !q.fini && (c.geste !== 'pluie' || c.t > q.k * .6 - .75)); if (R.length) { const libre = (x) => R.every((q) => Math.abs(q.x - x) > 2.1) && x > c.def.x0 + .8 && x < c.def.x1 - .8 && Math.abs(x - c.x) > 3.4; if (libre(p.x)) return { x: 0, jump: up }; for (let k = .3; k < 12; k += .3) for (const s of [-1, 1]) if (libre(p.x + s * k)) return { x: s, jump: up }; }
  if (c.geste === 'tournis') { const b = c.tamb; if (!p.ground && p.y > c.sol + 2.6 && (p.vy > 6 || Math.abs(p.x - c.x) < 4.4 && p.y > c.sol + 4)) return { x: vers(p, c.x, .3) }; if (b.y > 1) return { x: vers(p, b.x + d * 2.6, .4), jump: up }; const e = b.x - p.x; return { x: vers(p, b.x, .3), jump: up || (p.ground && Math.abs(e) < 2.7 && Math.abs(e) > 1.4) }; }
  return { x: vers(p, lieu, 2.2), jump: up };
};
/* La Cuillère-Fusée : renvoyer les bonbons ; quitter le côté qui chauffe, puis grimper de biscuit en biscuit ; au plafond, se placer au-dessus d'elle. */
const vise = (g, x, bon) => { // un saut tenu, maintenant, vers x : retombe-t-il là où il faut ? (avec les vraies règles et la vraie horloge)
  const W = g.world, tick = W.tick, L = W.movers.map((m) => [m.x, m.y, m.dx, m.dy]), q = Object.assign(Object.create(Object.getPrototypeOf(g.p)), g.p); q.held = false; let ok = false;
  for (let i = 0; i < 64 && !ok; i++) { W.step(); const bx = x(); q.step(W, { x: vers(q, bx, .3), jump: i === 0 || q.vy > 0 }); if (bon(q)) ok = true; else if (i > 4 && q.ground) break; } W.tick = tick; W.movers.forEach((m, k) => { [m.x, m.y, m.dx, m.dy] = L[k]; }); return ok;
};
let saut = null; const cuillere = (i, g) => {
  const c = g.combat, p = g.p, W = g.world; if (c.etat === 'dort' || c.etat === 'fini') return { x: 1 }; if (c.hits === 0) { saut = null; return pellemele(i, g); } const mid = (c.def.x0 + c.def.x1) / 2, monte = !p.ground && p.vy > 0;
  if (c.hits === 1) {
    if (c.etat !== 'geste') return { x: vers(p, mid - 11, .5) }; if (saut && p.ground && i > saut.i + 22) saut = null; if (saut) return { x: vers(p, saut.x(), .3) * (Math.abs(saut.x() - p.x) < 1.6 ? .5 : 1), jump: monte || i < saut.i + 20 };
    if (c.feu) return { x: p.ground || p.y > c.sol + 2 ? vers(p, c.x - c.feu * 9, 1) : vers(p, c.x - c.feu * 9, 1), jump: monte };
    if (c.geste === 'chauffe' && p.ground) { const B = W.movers.filter((m) => m.biscuit), R = p.ride && p.ride.biscuit, top = c.sol + c.haut, essais = [[() => c.x, (q) => q.vy < 0 && !q.ground && Math.abs(q.x - c.x) < 1.2 && q.y < top && q.y > top - 1], ...B.filter((m) => (R ? m.y > p.y + 1 : true)).sort((a, b) => b.y - a.y).map((m) => [() => m.x + m.w / 2, (q) => q.ride === m])]; if (i % 2 === 0) for (const [x, bon] of essais) if (vise(g, x, bon)) { saut = { i, x }; return { x: vers(p, x(), .3), jump: true }; } if (R) return { x: vers(p, p.ride.x + p.ride.w / 2, .8) * .5 }; return { x: vers(p, c.x + (p.x < c.x ? -7 : 7), .4) }; }
    return { x: p.ride ? 0 : vers(p, c.x + (p.x < c.x ? -7 : 7), .5), jump: monte };
  }
  saut = null; if (c.etat !== 'geste') return { x: vers(p, mid, 1) }; const b = c.billes.find((q) => Math.abs(q.x - p.x) < 3.5 && (p.x - q.x) * q.d > -.4); if (b && p.flip) return { x: 0, jump: monte || p.ground };
  if (c.geste === 'bille') return { x: 0, jump: monte }; if (c.geste === 'charge' || c.geste === 'renverse') return { x: vers(p, c.x + (p.x < c.x ? -5 : 5), 1) }; return { x: vers(p, c.x, .3) };
};
/* Zed : ne pas gâcher un saut par le deuxième, il retomberait à côté. */
const sage = (f) => (i, g) => { const c = f(i, g); return g.p.don.double && c.jump && !g.p.ground && !g.p.held ? { ...c, jump: false } : c; };
module.exports = Object.fromEntries(Object.entries({ pincetout, pellemele, rondefolle, pincepelle, totem, cuillere }).map(([k, f]) => [k, sage(f)]));
