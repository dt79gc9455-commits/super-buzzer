'use strict';
/* Mouvement de Zinzin Aventure : node test/aventure.test.js */
const assert = require('assert'), { CFG, DT, World, Player, Clock } = require('../shared/aventure');
const ok = (m) => console.log('✔ ' + m), near = (a, b, d, m) => assert(Math.abs(a - b) <= d, `${m || ''} ${a} au lieu de ${b}`);
const flat = (w = 60, h = 14, c = '#') => [...Array(h - 1).fill('.'.repeat(w)), c.repeat(w)];
const put = (rows, x, y, s) => { const i = rows.length - 1 - y; rows[i] = rows[i].slice(0, x) + s + rows[i].slice(x + s.length); return rows; };
// Joue n pas ; inp : commandes ou fonction (i, p) → commandes. Garde tous les événements et la trace.
const play = (W, p, n, inp = {}) => { const ev = [], path = []; for (let i = 0; i < n; i++) { W.step(); for (const e of p.step(W, typeof inp === 'function' ? inp(i, p) : inp)) ev.push({ ...e, i }); path.push([p.x, p.y]); } return { ev, path, top: Math.max(...path.map((q) => q[1])), has: (t) => ev.some((e) => e.t === t) }; };
const start = (rows, x = 3, y = 1, o = {}) => { const W = new World({ rows, ...o }), p = new Player({ x, y }); play(W, p, 3); return [W, p]; };
const leap = (hold, extra = () => ({})) => { const [W, p] = start(flat()); play(W, p, 40, { x: 1 }); const x0 = p.x; let n = 0; const r = play(W, p, 90, (i) => { if (i && !p.ground) n++; return { x: p.ground && i ? 0 : 1, jump: i < hold, ...extra(i, p) }; }); const end = r.ev.find((e) => e.t === 'sol'); return { top: r.top - 1, long: r.path[end.i][0] - x0 }; };

{ // Course
  const [W, p] = start(flat()); let n = 0; while (p.vx < CFG.run) { play(W, p, 1, { x: 1 }); n++; } near(n * DT, .25, .02, 'élan'); n = 0; while (p.vx) { play(W, p, 1); n++; } near(n * DT, .12, .02, 'arrêt');
  play(W, p, 60, { x: .5 }); near(p.vx, CFG.walk, 1e-9); play(W, p, 60, { x: -1 }); near(p.vx, -CFG.run, 1e-9); play(W, p, 200, { x: -1 }); assert.equal(p.x, CFG.width / 2); ok('course : élan 0,25 s, arrêt 0,12 s, marche, bord du niveau');
}
{ // Sauts
  const long = leap(99), short = leap(1); near(long.top, 4, .15, 'saut long'); near(short.top, 1.5, .2, 'saut court'); near(long.long, 6.5, .4, 'longueur'); const spin = leap(99, (i) => ({ jump: i < 24 || i > 26 })); assert(spin.long > long.long + 1.4 && spin.long < 9.5, 'vrille ' + spin.long);
  console.log(`    saut long ${long.top.toFixed(2)} de haut, ${long.long.toFixed(2)} de long ; court ${short.top.toFixed(2)} ; avec vrille ${spin.long.toFixed(2)} de long`); ok('sauts : hauteur et longueur comme dans la fiche');
  const [W, p] = start(flat()); const r = play(W, p, 200, { jump: true }); assert.equal(r.ev.filter((e) => e.t === 'saut').length, 1); ok('rester appuyé ne fait sauter qu\'une fois');
}
{ // Trou de 5 cases, marche de 3 : la marge promise aux niveaux
  const rows = put(flat(40), 12, 0, '.....'); let [W, p] = start(rows); let r = play(W, p, 200, (i, q) => ({ x: 1, jump: q.x > 11.3 })); assert(!r.has('trou') && p.x > 17);
  const step = flat(40); for (let y = 1; y <= 3; y++) put(step, 12, y, '#'.repeat(28)); [W, p] = start(step); play(W, p, 120, (i, q) => ({ x: 1, jump: q.x > 9 })); assert(p.x > 14 && p.y === 4); ok('trou de 5 cases et marche de 3 : passés sans vrille');
}
{ // Indulgence
  const edge = (late) => { const [W, p] = start(put(flat(30), 10, 0, '.'.repeat(20))); let off = null; return play(W, p, 100, (i, q) => { if (off === null && !q.ground && i > 2) off = i; return { x: 1, jump: off !== null && i >= off + late }; }).has('saut'); };
  assert(edge(0) && edge(4)); assert(!edge(8)); const early = (n) => { const [W, p] = start(flat(), 3, 9); play(W, p, 200, () => ({})); const [V, q] = start(flat(), 3, 9); const land = play(V, q, 200).ev.find((e) => e.t === 'sol').i; const [U, s] = start(flat(), 3, 9); return play(U, s, 200, (i) => ({ jump: i >= land - n })); };
  let r = early(5); assert(r.has('saut') && !r.has('vrille')); r = early(12); assert(!r.has('saut') && r.has('vrille')); ok('saut encore possible 0,1 s après le bord, mémorisé 0,12 s avant le sol, sans vrille ratée');
}
{ // Murs
  const rows = flat(20, 30); for (let y = 1; y < 29; y++) { put(rows, 6, y, '#'); put(rows, 11, y, '#'); }
  const [W, p] = start(rows, 8, 20); play(W, p, 60, { x: -1 }); assert.equal(p.state, 'mur'); near(p.vy, -CFG.slide, 1e-9); assert(play(W, p, 1, { x: -1, jump: true }).has('mur')); assert(p.vx > 6 && p.vy > 15);
  let side = 1; const top = play(W, p, 200, (i, q) => { if (q.touch(W) === side && !q.held) { side = -side; return { x: 0, jump: true }; } return { x: side, jump: q.rising }; }); assert(top.top > 26, 'monter entre deux murs ' + top.top);
  const one = flat(20, 30); for (let y = 1; y < 29; y++) put(one, 6, y, '#'); const [V, q] = start(one, 7.5, 1); const r = play(V, q, 400, (i, s) => ({ x: -1, jump: i % 20 < 12 })); assert(r.top < 9, 'un seul mur ne se grimpe pas ' + r.top); ok('mur : glisse, saut dans l\'autre sens, montée entre deux murs, pas sur un seul');
}
{ // Plafond et coins
  const hit = (x) => { const [W, p] = start(put(flat(), 5, 4, '##'), x); const r = play(W, p, 60, { jump: true }); return { r, p }; };
  const full = hit(6); assert(full.r.top < 2.51); assert.deepEqual(full.r.ev.find((e) => e.t === 'tete').cells, [[5, 4], [6, 4]]); const c = hit(4.8); assert(c.r.top > 4.5 && !c.r.has('tete')); near(c.p.x, 4.6, 1e-6); assert(hit(5.1).r.has('tete')); ok('plafond : arrêt net ; coin de bloc : décalé');
}
{ // Plateforme traversable
  const [W, p] = start(put(flat(), 2, 4, '---')); play(W, p, 50, { jump: true }); assert.equal(p.y, 5); play(W, p, 2); assert(p.ground); assert(play(W, p, 30, (i) => ({ jump: i < 5, down: i === 8 })).has('plouf')); assert.equal(p.y, 5); ok('plateforme : on la traverse par-dessous, on se pose dessus');
}
{ // Pentes
  for (const [up, down, name] of [['/', '\\', 'raides'], ['()', '[]', 'douces']]) {
    const n = 4, w = up.length, rows = flat(50, 14); for (let k = 0; k < n; k++) put(rows, 10 + k * w, 1 + k, up + '#'.repeat((n - 1 - k) * 2 * w + 6) + down); const [W, p] = start(rows); let air = 0, top = 0, jolt = 0, y = p.y, end = 10 + n * w * 2 + 6;
    for (const d of [1, -1]) play(W, p, 700, (i, q) => { if (!q.ground) air++; top = Math.max(top, q.y); jolt = Math.max(jolt, Math.abs(q.y - y)); y = q.y; return { x: d > 0 ? q.x < end + 3 ? 1 : 0 : 1 * -1 }; });
    assert.equal(air, 0, `pentes ${name} : a quitté le sol ${air} fois`); assert.equal(top, n + 1); assert(jolt < .2, 'secousse ' + jolt); assert.equal(p.x, HALF()); assert.equal(p.y, 1);
    const [V, q] = start(rows, 10 + n * w + 6 + .5, n + 1); play(V, q, 30, { down: true, x: 1 }); play(V, q, 25, { down: true, x: 1 }); let s = 0; const [U, z] = start(rows, 10 + n * w + 6.6, n + 1); play(U, z, 4, { x: 1 }); play(U, z, 60, () => { s = Math.max(s, z.vx); return { down: true }; }); assert(s > 4, 'luge ' + s); 
    const [T, j] = start(rows); const r = play(T, j, 400, (i, a) => ({ x: 1, jump: a.x > 11 && i % 30 < 8 })); assert(j.x > end && !r.has('trou'));
  } ok('pentes raides et douces : montées et descendues sans quitter le sol, saut et luge');
}
function HALF() { return CFG.width / 2; }
{ // Plateformes mobiles
  const wide = put(flat(40), 4, 0, '.'.repeat(30)); let [W, p] = start(wide, 6, 3, { movers: [{ from: [4, 3], to: [24, 3], w: 3, time: 8 }] }); const dx = p.x - W.movers[0].x; let r = play(W, p, 480); near(p.x - W.movers[0].x, dx, 1e-6); assert(!r.has('trou') && p.ground);
  [W, p] = start(wide, 6, 3, { movers: [{ from: [4, 3], to: [4, 9], w: 3, time: 3 }] }); let air = 0; play(W, p, 720, (i, q) => { if (!q.ground) air++; return {}; }); assert.equal(air, 0); near(p.y, W.movers[0].y, 1e-9);
  const wall = put(put(flat(40), 4, 0, '.'.repeat(30)), 14, 4, '#'); put(wall, 14, 3, '#'); [W, p] = start(wall, 6, 3, { movers: [{ from: [4, 3], to: [24, 3], w: 3, time: 8 }] }); near(Math.max(...play(W, p, 200).path.map((q) => q[0])), 14 - HALF(), 1e-6, 'arrêté par le mur');
  [W, p] = start(wide, 6, 3, { movers: [{ from: [4, 3], to: [30, 3], w: 3, time: 8 }] }); play(W, p, 118); const v = W.movers[0].dx / DT; play(W, p, 2, { jump: true }); assert(p.vx > v - 2 && v > 5, 'garde l\'élan de la plateforme'); ok('plateformes mobiles : emporté, dans tous les sens, sans trembler ; le mur retient ; l\'élan est gardé');
}
{ // Plongeon, se baisser
  let [W, p] = start(flat(), 3, 10); let r = play(W, p, 60, (i) => ({ x: 1, down: i > 4 })); assert(r.has('plongeon') && r.has('plouf')); assert(r.ev.find((e) => e.t === 'plouf').i < 26);
  const low = put(put(flat(), 8, 2, '######'), 8, 3, '######'); [W, p] = start(low); play(W, p, 200, { x: 1 }); near(p.x, 8 - HALF(), 1e-6); [W, p] = start(low, 9.5); p.setLow(true); play(W, p, 10); assert(p.low, 'reste baissé sous le plafond'); assert(!play(W, p, 5, { jump: true }).has('saut')); play(W, p, 200, { x: 1 }); assert(p.x > 14 && !p.low); ok('plongeon ; baissé sous un plafond bas, on peut ressortir');
}
{ // Sols spéciaux et pesanteur
  const stop = (c) => { const [W, p] = start(flat(60, 14, c)); play(W, p, 150, { x: 1 }); const x = p.x; play(W, p, 120); return p.x - x; }; assert(stop('*') > 3 && stop('#') < .6); const [W, p] = start(flat(60, 14, '>')); play(W, p, 60); near(p.x, 6.1, .2); const [V, q] = start(flat(60, 14, '%')); play(V, q, 60, { x: 1 }); near(q.vx, 3.6, 1e-6);
  const rows = put(flat(40, 14), 8, 1, '##'), swap = [...rows].reverse(), A = new World({ rows }), B = new World({ rows: swap }), a = new Player({ x: 3, y: 1 }), b = new Player({ x: 3, y: 14 - 1 - 1.5, g: -1 });
  for (let i = 0; i < 600; i++) { const k = { x: i % 200 < 120 ? 1 : -1, jump: i % 47 < 20, down: i % 90 > 84 }; A.step(); B.step(); a.step(A, k); b.step(B, k); near(a.x, b.x, 1e-6); near(a.y, 14 - b.y - b.h, 1e-6); }
  const [L, m] = start(flat(60, 30)); m.g = .5; const r = play(L, m, 120, { jump: true }); near(r.top - 1, 6, .5, 'saut à demi-pesanteur'); ok('glace, tapis, caramel ; tête en bas, tout est exactement symétrique ; pesanteur faible');
}
{ // Trou : retour au dernier sol sûr
  const [W, p] = start(put(flat(30), 10, 0, '.'.repeat(20))); let n = 0; while (!play(W, p, 1, { x: 1 }).has('trou')) assert(n++ < 200); play(W, p, 25, { x: 1 }); assert(p.x < 10 && p.y === 1); assert(!play(W, p, 60, { x: -1 }).has('trou')); ok('trou : retour au dernier sol sûr');
}
{ // Même jeu à toutes les vitesses d'écran
  const run = (fps) => { const W = new World({ rows: put(flat(), 8, 1, '/#\\') }), p = new Player({ x: 3, y: 1 }), c = new Clock(), out = []; let i = 0; while (i < 600) c.run(1 / fps, () => { if (i >= 600) return; W.step(); p.step(W, { x: i % 240 < 130 ? 1 : -1, jump: i % 70 < 18 }); i++; out.push(p.x, p.y); }); return JSON.stringify(out); };
  const ref = run(60); for (const f of [24, 30, 90, 120, 144]) assert.equal(run(f), ref, f + ' images/s'); const c = new Clock(); assert(c.run(30, () => {}) <= 6); ok('exactement la même partie à 24, 30, 60, 90, 120 et 144 images par seconde');
}
{ // Cas trouvés par le hasard
  const [W, p] = start(put(put(flat(30), 8, 1, '/###\\'), 5, 3, '#####')); for (let i = 0; i < 400; i++) { W.step(); p.step(W, { x: 1, jump: i % 9 < 5 }); assert(p.y >= 1 + Math.max(0, Math.min(1, p.x - 8)) - 1e-6 || p.x > 12, 'enfoncé dans la pente'); } ok('sauter dans une pente sous un plafond bas : jamais enfoncé');
}
{ // Au hasard, à toute vitesse : jamais dans un mur, jamais à travers le sol
  const random = (a) => () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let steps = 0; for (let seed = 1; seed <= 400; seed++) {
    const r = random(seed), w = 26, h = 16, rows = flat(w, h); rows[0] = '#'.repeat(w); for (let y = 1; y < h - 1; y++) { put(rows, 0, y, '#'); put(rows, w - 1, y, '#'); }
    for (let k = 0; k < 14; k++) { const x = 1 + Math.floor(r() * (w - 6)), y = 2 + Math.floor(r() * (h - 4)); put(rows, x, y, ['####', '#', '--', '**', '>>>', '%%'][Math.floor(r() * 6)]); } if (seed % 2) put(rows, 8, 1, '/##\\'); else put(rows, 6, 1, '()##[]');
    put(rows, 3, 1, '..'); put(rows, 3, 2, '..'); const W = new World({ rows, movers: seed % 3 ? [] : [{ from: [5, 4], to: [16, 9], w: 3, time: 3 }] }), p = new Player({ x: 4, y: 1 }); let k = {};
    for (let i = 0; i < 1500; i++, steps++) {
      if (i % 7 === 0) k = { x: [-1, -.5, 0, 1, 1][Math.floor(r() * 5)], jump: r() < .5, down: r() < .15 }; const x = p.x, y = p.y, h0 = p.h; W.step(); p.step(W, k); const say = `graine ${seed}, pas ${i} : ${JSON.stringify([x, y, p.x, p.y, p.h])}\n${rows.join('\n')}`;
      assert(Number.isFinite(p.x + p.y + p.vx + p.vy) && Math.abs(p.x - x) < .7 && Math.abs(p.y - y) < .7, 'bond ' + say);
      for (let cy = Math.floor(p.y + (p.slope > 0 ? .6 : 1e-6)); cy <= Math.floor(p.y + p.h - 1e-6); cy++) for (let cx = Math.floor(p.x - .4 + 1e-6); cx <= Math.floor(p.x + .4 - 1e-6); cx++) assert(!p.solid(W, cx, cy), 'dans un mur, ' + say);
    }
  } ok(`${(steps / 60 / 60).toFixed(0)} minutes de jeu au hasard dans 400 salles : jamais dans un mur, jamais à travers le sol`);
}
{ // Terrain d'essai
  const level = require('../aventure/niveaux/essai'), robot = require('./aventure-robot'), r = robot(level, { goals: [60, 86, 96, 103, 113, 121, 129, 139, 144, 150] }); assert(r.ok, 'bloqué vers ' + r.far); assert(new Set(level.rows.map((l) => l.length)).size === 1);
  const W = new World(level), p = Object.assign(new Player(level.start), { ground: true, on: {} }); for (const c of r.path) for (let i = 0; i < r.PAS; i++) { W.step(); assert(!p.step(W, c).some((e) => e.t === 'trou')); } assert(p.x >= level.end && p.ground); ok(`terrain d'essai : le robot va au bout en ${r.seconds.toFixed(0)} s, et rejouer ses commandes donne la même partie`);
}
console.log('Mouvement de Zinzin Aventure : tous les tests passent');
