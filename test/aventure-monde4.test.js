'use strict';
/* Ce que Volcan Grenadine ajoute au mouvement (étape C19) : le sirop qui monte, les pierres qui s'enfoncent, les pistons, les bouchons, Flamèche et Théo-Tortue. */
const assert = require('assert'), { CFG, DT, World, Player } = require('../shared/aventure'), { Partie } = require('../shared/aventure-partie'), { ESPECES } = require('../shared/aventure-ennemis'); const ok = (t) => console.log('✔ ' + t);
const E = (n) => '.'.repeat(n), P = (n, c = '#') => c.repeat(n), run = (W, p, n, c = {}) => { const ev = []; for (let i = 0; i < n; i++) { W.step(); for (const e of p.step(W, typeof c === 'function' ? c(i, p) : c)) ev.push({ ...e, i }); } return ev; }, of = (ev, t) => ev.filter((e) => e.t === t);
const monde = (w, more = {}, sol = P(w)) => new World({ theme: 'volcan', rows: [...Array(24).fill(E(w)), sol, sol], ...more });
const niveau = (row, more = {}) => ({ id: 't', theme: 'volcan', rows: [...Array(14).fill(E(50)), row.padEnd(50, '.'), P(50), P(50)], ...more });

{ // Le sirop attend, puis monte à sa vitesse, et s'arrête à sa hauteur
  const W = monde(60, { sirops: [{ x0: 20, x1: 40, y: 0, to: 6, v: 1, x: 22, wait: 1.5 }] }), p = new Player({ x: 10, y: 2 }); let ev = run(W, p, 120); assert.equal(of(ev, 'monte').length, 0); assert.equal(p.sirop(W, 30), 0); assert.equal(p.sirop(W, 10), null);
  p.x = 23; ev = run(W, p, 60); assert.equal(of(ev, 'monte').length, 1); assert.equal(p.sirop(W), 0, 'il attend'); run(W, p, 60); assert(Math.abs(p.sirop(W) - .5) < .05, 'il monte ' + p.sirop(W)); W.tick += 60 * 20; assert.equal(p.sirop(W), 6, 'il s’arrête'); ok('sirop : rien avant le départ, une réserve de temps, une vitesse régulière, un arrêt');
}
{ // Tomber dans du sirop qui ne bouge pas : comme un trou. Rattrapé par le sirop qui monte : un bond, jamais coincé
  const sol = P(12) + E(6) + P(32), W = monde(50, { sirops: [{ x0: 12, x1: 18, y: 1 }] }, sol), p = new Player({ x: 9, y: 2 }), ev = run(W, p, 120, (i, q) => ({ x: q.x < 14 ? 1 : 0 })); assert(of(ev, 'trou').some((e) => e.sirop)); assert(p.x < 12.4 && p.y >= 2, 'de retour sur le bord ' + p.x);
  const V = monde(50, { sirops: [{ x0: 0, x1: 50, y: 0, to: 12, v: 2, x: 1, wait: .5 }] }), q = new Player({ x: 20, y: 2 }), e2 = run(V, q, 240); assert(of(e2, 'brule').length >= 1); assert(!of(e2, 'trou').length); const hi = CFG.burn ** 2 / 2 / 60; assert(hi > 3, 'bond ' + hi); ok('sirop : tomber dedans ramène au bord ; rattrapé par la montée, Rouki rebondit');
}
{ // Dans une partie : le sirop coûte un cœur, puis protège un moment
  const g = new Partie(niveau('@', { sirops: [{ x0: 0, x1: 50, y: 0, to: 9, v: 3, x: 0, wait: .2 }] })), at = []; for (let i = 0; i < 60 * 8; i++) for (const e of g.step({})) if (e.t === 'aie' || e.t === 'perdu') at.push(g.time); assert(at.length >= 1); for (let i = 1; i < at.length; i++) assert(at[i] - at[i - 1] === 0 || at[i] - at[i - 1] > 1.5, 'protégé un moment'); ok('sirop : un cœur en moins, puis un moment de protection');
}
{ // La réserve de temps des trois cuves de 4-1
  const l = require('../aventure/niveaux/4-1'), v = l.sirops.filter((z) => z.to !== undefined); assert.equal(v.length, 3); assert(v[0].v <= .5 && v[0].wait >= 2, 'la première est très lente'); for (let i = 1; i < 3; i++) assert(v[i].v > v[i - 1].v, 'de plus en plus vite'); for (const z of v) assert(z.v < CFG.run / 4, 'toujours bien plus lent que Rouki'); ok('niveau 4-1 : première cuve très lente, puis un peu plus vite à chaque fois');
}
{ // Pierres : elles s'enfoncent sous le poids, remontent, et emportent Rouki
  const W = monde(60, { pierres: [{ x: 20, y: 8, w: 3 }] }), p = new Player({ x: 21.5, y: 8.05 }); let ev = run(W, p, 10); assert(p.ride && p.ride.pierre === 0); assert.equal(of(ev, 'enfonce').length, 1); run(W, p, 60); assert(Math.abs(p.y - (8 - CFG.sinkStone * 70 * DT)) < .1, 'il descend avec elle ' + p.y); run(W, p, 60 * 5); assert(Math.abs(p.y - 5) < .01, 'elle s’arrête à 3 cases'); assert(p.ride);
  run(W, p, 60, { x: 1 }); assert(!p.ride); run(W, p, 60 * 3); assert.equal(p.enfonce[0], 0, 'elle est remontée'); ok('pierres : elles s’enfoncent doucement, emportent Rouki, puis remontent toutes seules');
}
{ // Pistons : toujours un tremblement avant le coup ; dessous on est touché ; en dehors rien
  const Q = { x: 20, w: 2, haut: 9, y: 2, time: 3.2 }, W = monde(40, { pistons: [Q] }); let p = new Player({ x: 24, y: 2 }), ev = run(W, p, 60 * 13); const a = of(ev, 'piston-tremble').map((e) => e.i), b = of(ev, 'piston-tape').map((e) => e.i); assert(b.length >= 3); b.forEach((i) => { const t = a.filter((k) => k < i).pop(); assert((i - t) * DT > .5, 'prévenu'); }); assert.equal(of(ev, 'piston').length, 0);
  p = new Player({ x: 20, y: 2 }); W.tick = 0; ev = run(W, p, 200); assert(of(ev, 'piston').length > 0); const g = new Partie(niveau('@', { pistons: [{ ...Q, x: 4 }] })); g.p.x = 4; let n = 0; for (let i = 0; i < 190; i++) n += of(g.step({}), 'aie').length; assert.equal(n, 1, 'un seul cœur par coup'); ok('pistons : ils tremblent plus de 0,5 s avant de taper ; un coup coûte un cœur');
}
{ // Bouchon : il gargouille, puis lance Rouki très haut ; il revient à sa place et recommence
  const l = { w: 2.6, thick: .5, bouchon: 28, saute: .9, retour: true, path: [[0, 20, 2.5], [.9, 20, 2.5], [1.25, 20, 6.5], [2.1, 20, 2.5]] }, W = monde(50, { luges: [l] }), p = new Player({ x: 21.3, y: 2.55 }); let hi = 0; const ev = run(W, p, 60 * 7, (i, q) => { hi = Math.max(hi, q.y); return {}; }); assert(of(ev, 'gargouille').length >= 2, 'il recommence'); assert(of(ev, 'bouchon').length >= 2); assert((of(ev, 'bouchon')[0].i - of(ev, 'gargouille')[0].i) * DT > .8, 'prévenu'); assert(hi > 8, 'lancé à ' + hi); ok(`bouchons : ils préviennent, lancent Rouki de ${(hi - 2.5).toFixed(1)} cases, et reviennent`);
}
{ // Flamèche : sa trace brûle une seconde, puis refroidit ; elle ne quitte pas sa place ; on peut l'écraser
  let g = new Partie(niveau('@' + E(14) + 'f')); const e = g.foes.list[0]; g.p.x = 6; for (let i = 0; i < 900; i++) { g.shield = 1; g.step({}); assert(Math.abs(e.x - e.homeX) <= ESPECES.flameche.range + .1); for (const o of e.traces || []) assert(e.t - o.t <= ESPECES.flameche.trace + DT); } assert(e.traces.length > 1);
  g = new Partie(niveau('@' + E(14) + 'f')); g.p.x = 10.5; for (let i = 0; i < 60; i++) { g.shield = 1; g.step({}); } const f = g.foes.list[0], o = f.traces.find((q) => f.t - q.t < .75); assert(o && Math.abs(o.x - f.x) > .9, 'la trace est derrière elle'); Object.assign(g.p, { x: o.x, y: o.y }); g.shield = 0; let n = 0; for (let i = 0; i < 6; i++) n += of(g.step({}), 'aie').length; assert.equal(n, 1, 'la trace brûle');
  g = new Partie(niveau('@' + E(14) + 'f')); const h = g.foes.list[0]; let mort = 0; for (let i = 0; i < 80 && !mort; i++) { if (i === 0) Object.assign(g.p, { x: h.x, y: 7, ground: false }); g.p.x = h.x; mort += of(g.step({}), 'battu').length; } assert.equal(mort, 1); ok('Flamèche : trace chaude 1 s derrière elle, sans danger dès qu’elle refroidit ; un saut suffit');
}
{ // Théo : siffle avant de souffler ; la vapeur porte Rouki, sans mal ; un saut dessus le fait souffler ; jamais battu
  let g = new Partie(niveau('@' + E(14) + 'v')); const e = g.foes.list[0], modes = []; g.p.x = 11; for (let i = 0; i < 600; i++) { g.step({}); if (modes[modes.length - 1] !== e.mode) modes.push(e.mode); } assert.deepStrictEqual(modes.slice(0, 4), ['marche', 'siffle', 'vapeur', 'marche']);
  g = new Partie(niveau('@' + E(14) + 'v')); const t = g.foes.list[0]; Object.assign(g.p, { x: t.x, y: 6, ground: false }); let hi = 0, n = 0; for (let i = 0; i < 240; i++) { const d = t.x - g.p.x; n += g.step({ x: Math.abs(d) > .15 ? Math.sign(d) * .5 : 0 }).filter((q) => q.t === 'aie' || q.t === 'battu').length; if (i > 30) hi = Math.max(hi, g.p.y); } assert.equal(n, 0, 'ni touché, ni battu'); assert(!t.dead); assert(hi > 9, 'porté à ' + hi);
  g = new Partie(niveau('@' + E(6) + 'v')); let c = 0; for (let i = 0; i < 120; i++) c += of(g.step({ x: 1 }), 'aie').length; assert.equal(c, 1, 'de côté, il pique'); ok(`Théo-Tortue : siffle ${ESPECES.theo.siffle} s, puis sa vapeur porte Rouki à ${(hi - 2).toFixed(1)} cases ; de côté il fait mal`);
}
{ // Au hasard dans les quatre niveaux : jamais dans un mur, jamais bloqué, jamais de plantage ; et une partie rejouée donne le même résultat
  const joue = (l, a) => { const rnd = () => (a = (a * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff, g = new Partie(l); let c = {}; for (let i = 0; i < 60 * 90 && !g.done; i++) { if (i % 12 === 0) c = { x: [-1, 0, 1, 1, 1][Math.floor(rnd() * 5)], jump: rnd() < .55, down: rnd() < .1 }; g.step(c); const p = g.p; assert(Number.isFinite(p.x + p.y) && g.hearts >= 1 && g.hearts <= 3); assert(!(g.world.tile(Math.floor(p.x), Math.floor(p.y + .8)) || {}).solid, `${l.id} : dans un mur en ${p.x}, ${p.y}`); } return [g.p.x, g.p.y, g.coins, g.hearts, g.time]; };
  for (const id of ['4-1', '4-2', '4-3', '4-F']) { const l = require('../aventure/niveaux/' + id); for (let k = 1; k <= 6; k++) joue(l, k * 77); assert.deepStrictEqual(joue(l, 5), joue(l, 5)); } ok('40 minutes au hasard dans les quatre niveaux : aucun problème, et toujours rejouable à l’identique');
}
console.log('Monde 4 : tous les tests passent');
