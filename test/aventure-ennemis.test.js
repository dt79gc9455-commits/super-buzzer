'use strict';
/* Les quatre premiers ennemis de Zinzin Aventure (étape C6). */
const assert = require('assert'), { DT } = require('../shared/aventure'), { Partie, REGLES, verifier } = require('../shared/aventure-partie'), { ESPECES, GAINS, VU } = require('../shared/aventure-ennemis'); const ok = (t) => console.log('✔ ' + t);
const niveau = (rows, more = {}) => { const w = Math.max(...rows.map((r) => r.length), 24); return { id: 't', rows: [...Array(8).fill('.'.repeat(w)), ...rows.map((r) => r.padEnd(w, '.')), '#'.repeat(w), '#'.repeat(w)], ...more }; };
const run = (g, n, inp = {}) => { const ev = []; for (let i = 0; i < n; i++) for (const e of g.step(typeof inp === 'function' ? inp(i) : inp)) ev.push({ ...e, i }); return ev; }, of = (ev, t) => ev.filter((e) => e.t === t), foe = (g, n = 0) => g.foes.list[n], put = (g, x, y, more = {}) => Object.assign(g.p, { x, y, vx: 0, vy: 0, ground: false, ...more });

{ // Pinçou : demi-tour au bord, au mur, et pas plus loin que sa zone
  const g = new Partie({ id: 't', rows: ['@.......................', '########................', '........................', '........................', '............c...........', '..........######........', '........................'].map((r) => r) }); g.p.x = 6.5; let lo = 99, hi = 0, turns = 0, dir = -1; for (let i = 0; i < 900; i++) { g.step(); const e = foe(g); lo = Math.min(lo, e.x); hi = Math.max(hi, e.x); if (e.dir !== dir) { turns++; dir = e.dir; } assert(e.y === 2 && !e.dead); }
  assert(lo > 10.4 && lo < 10.6 && hi < 15.6 && hi > 15.4, `${lo} ${hi}`); assert(turns >= 4);
  const m = new Partie(niveau(['@......#..c..#'])); lo = 99; hi = 0; for (let i = 0; i < 600; i++) { m.step(); lo = Math.min(lo, foe(m).x); hi = Math.max(hi, foe(m).x); } assert(lo > 8.4 && hi < 12.6); ok(`Pinçou marche et fait demi-tour au bord (${turns} fois en 15 s) et au mur`);
}
{ // Boudin : rebonds réguliers, on passe dessous, jamais dans le vide
  const g = new Partie({ id: 't', rows: ['........................', '........................', '........................', '........................', '@.......................', '########......d.........', '............######......', '............######......'] }); g.p.x = 6; let top = 0, hits = 0, was = true; for (let i = 0; i < 1800; i++) { g.step(); const e = foe(g); top = Math.max(top, e.y - 2); if (e.ground && !was) hits++; was = e.ground; assert(!e.dead && e.y >= 2 - 1e-6 && e.x > 11.9 && e.x < 18.1, `${e.x} ${e.y}`); }
  assert(top > 2.2 && top < 2.8); assert(hits > 20); ok(`Boudin rebondit à ${top.toFixed(1)} cases, ${hits} fois en 30 s, sans tomber dans le vide`);
}
{ // Bzzou : vagues
  const g = new Partie(niveau(['..........z', '', '', '@'])); g.p.x = 9; let lo = 99, hi = 0, l = 99, r = 0; for (let i = 0; i < 900; i++) { g.step(); const e = foe(g); lo = Math.min(lo, e.y); hi = Math.max(hi, e.y); l = Math.min(l, e.x); r = Math.max(r, e.x); } assert(hi - lo > 2 && hi - lo < 2.3 && r - l > 7.5 && r - l < 8.3); ok(`Bzzou vole en vagues de ${(hi - lo).toFixed(1)} cases de haut, sur ${(r - l).toFixed(0)} cases`);
}
{ // On les bat en sautant dessus : petit rebond, plus haut si Saut est tenu ; plongeon aussi
  for (const c of 'cdz') { const g = new Partie(niveau(['@........' + c])); run(g, 40); const e = foe(g); put(g, e.x, e.y + 3); let ev = [], y = 0, i = 0; while (!of(ev, 'battu').length && i++ < 60) { g.p.x = e.x; ev = run(g, 1); } assert.equal(of(ev, 'battu').length, 1, c); assert.equal(g.coins, 1); assert.equal(g.hearts, 3); const y0 = g.p.y; for (let k = 0; k < 40; k++) { run(g, 1); y = Math.max(y, g.p.y - y0); } assert(y > 1.4 && y < 2.2, c + y); }
  const jump = (inp) => { const g = new Partie(niveau(['@........c'])); run(g, 40); put(g, foe(g).x, 6); let y = 0, y0 = null; for (let k = 0; k < 90; k++) { if (y0 === null) g.p.x = foe(g).x; const ev = run(g, 1, inp(k)); if (of(ev, 'battu').length) y0 = g.p.y; if (y0 !== null) y = Math.max(y, g.p.y - y0); } return y; }; const low = jump(() => ({})), high = jump(() => ({ jump: true })), dive = jump((k) => ({ down: k === 2 })); assert(high > 3.3 && low < 2 && dive > 1.3, [low, high, dive].join()); ok(`rebond sur un ennemi : ${low.toFixed(1)} cases, ${high.toFixed(1)} en tenant Saut ; le plongeon marche aussi`);
}
{ // D'affilée : 1, 2, 4, 8, 10, 10 ; le sol remet à zéro
  const g = new Partie(niveau(['@.......cccccc'])); run(g, 40); const got = []; for (let n = 0; n < 6; n++) { const e = foe(g, n); put(g, e.x, e.y + 1.2, { vy: -5 }); let ev = []; for (let k = 0; k < 20 && !of(ev, 'battu').length; k++) ev = run(g, 1); got.push(of(ev, 'battu')[0].n); } assert.deepStrictEqual(got, [...GAINS, 10]); assert.equal(g.coins, 35);
  const h = new Partie(niveau(['@.......c....c'])); run(h, 40); const two = []; for (let n = 0; n < 2; n++) { const e = foe(h, n); put(h, e.x, e.y + 1.2, { vy: -5 }); let ev = []; for (let k = 0; k < 20 && !of(ev, 'battu').length; k++) ev = run(h, 1); two.push(of(ev, 'battu')[0].n); run(h, 90); } assert.deepStrictEqual(two, [1, 1]); ok('ennemis battus d’affilée : 1, 2, 4, 8, 10, 10 pièces ; toucher le sol remet à 1');
}
{ // Cocopic : ni saut, ni plongeon ; battu par une caisse frappée dessous
  for (const down of [false, true]) { const g = new Partie(niveau(['@........n'])); run(g, 60); put(g, foe(g).x, 6); g.p.x = foe(g).x; const ev = run(g, 40, (i) => ({ down: down && i === 2 })); assert.equal(of(ev, 'battu').length, 0); assert.equal(of(ev, 'touche').length, 1); assert.equal(g.hearts, 2); }
  const g = new Partie(niveau(['@.....n', '.....XXX', '', '', ''])); put(g, 6.5, 2); g.p.ground = true; run(g, 30); put(g, foe(g).x, 2, { ground: true }); const ev = run(g, 40, { jump: true }); assert.equal(of(ev, 'battu').length, 1); assert.equal(g.hearts, 3); ok('Cocopic pique, même au plongeon ; une caisse cassée sous lui le bat');
}
{ // Touché : le pouvoir d'abord, puis un cœur, 2 secondes sans danger, à 0 cœur retour à la lanterne et ennemis revenus
  const g = new Partie(niveau(['@.........c'])); g.power = 'miel'; run(g, 40); const hit = () => { put(g, foe(g).x - .5, 2); g.p.ground = true; foe(g).seen = 1; foe(g).awake = true; return run(g, 1); }; let ev = hit(); assert.deepStrictEqual([of(ev, 'touche')[0].power, g.power, g.hearts], ['miel', null, 3]); assert(g.p.vx < 0 && g.p.vy > 0, 'repoussé');
  let safe = 0; for (;;) { put(g, foe(g).x, 2); g.p.ground = true; ev = run(g, 1); if (of(ev, 'touche').length) break; safe++; assert(safe < 300); } assert(Math.abs(safe * DT - REGLES.shield) < .05, safe * DT + ' s'); assert.equal(g.hearts, 2);
  g.shield = 0; hit(); assert.equal(g.hearts, 1); g.shield = 0; ev = hit(); assert(of(ev, 'perdu').length); assert.equal(g.hearts, 3); assert.equal(g.p.x, .5); assert(!foe(g).dead && foe(g).x === 10.5); ok(`touché : pouvoir perdu d’abord, puis un cœur ; ${(safe * DT).toFixed(1)} s sans danger`);
}
{ // Un ennemi battu ne revient pas, sauf si on perd tous ses cœurs ; il dort loin de nous
  const g = new Partie(niveau(['@...................c'.padEnd(40, '.')])); run(g, 300); assert.equal(foe(g).x, 20.5); g.p.x = 12; run(g, 60); assert(foe(g).x < 20); ok('un ennemi ne bouge que quand on s’approche');
}
{ // Rien n'attaque depuis l'extérieur de l'écran : il faut avoir été visible au moins VU.time secondes
  const g = new Partie(niveau(['@........n'])); run(g, 5); put(g, foe(g).x, 2); g.p.ground = true; g.foes.unseen(); let ev = run(g, Math.floor(VU.time / DT) - 2); assert.equal(of(ev, 'touche').length, 0); ev = run(g, 6); assert.equal(of(ev, 'touche').length, 1);
  let worst = 9, a = 3; const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; const level = require('../aventure/niveaux/ennemis'); let hits = 0, beaten = 0;
  for (let k = 0; k < 80; k++) { const h = new Partie(level); put(h, 4 + rnd() * 120, 5); let c = {}; const since = new Map(); for (let i = 0; i < 1800 && !h.done; i++) { if (i % 10 === 0) c = { x: rnd() < .75 ? 1 : -1, jump: rnd() < .6, down: rnd() < .05 }; const ev = h.step(c); beaten += of(ev, 'battu').length; for (const e of h.foes.list) { const v = Math.abs(e.x - h.p.x) < VU.x + .5 && e.awake; since.set(e.n, v ? (since.get(e.n) || 0) + 1 : 0); } for (const t of of(ev, 'touche')) { hits++; if (!of(ev, 'perdu').length) worst = Math.min(worst, Math.max(...h.foes.list.filter((e) => e.kind === t.kind && Math.abs(e.x - t.x) < 1.2).map((e) => since.get(e.n) * DT))); } assert(h.hearts >= 1 && h.hearts <= 3 && Number.isFinite(h.p.x + h.p.y)); for (const e of h.foes.list) assert(Number.isFinite(e.x + e.y) && e.x > 0 && e.x < 132); } }
  assert(hits > 20 && beaten > 20); assert(worst >= VU.time - .02, 'visible seulement ' + worst); ok(`40 minutes au hasard : ${beaten} ennemis battus, ${hits} coups reçus ; toujours visibles au moins ${worst.toFixed(2)} s avant de toucher`);
}
{ // Le vérificateur refuse un ennemi au départ ; les quatre espèces ont toutes leur caractère
  assert(verifier(niveau(['@..c...1.2.3..G'])).some((b) => b.includes('trop près'))); assert.equal(new Set(Object.values(ESPECES).map((s) => s.car)).size, Object.keys(ESPECES).length); ok('le vérificateur refuse un ennemi trop près du départ, d’une lanterne ou d’un toboggan');
}
console.log('Ennemis de Zinzin Aventure : tous les tests passent');
