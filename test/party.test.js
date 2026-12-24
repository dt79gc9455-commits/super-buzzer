'use strict';
/* Règles de Zinzin Party : node test/party.test.js */
const assert = require('assert'), E = require('../shared/party'), { jouer, serie } = require('./party-simu'), { BOARDS } = require('../party/js/boards'), board = require('./party-plateau'); // petit plateau fixe pour les règles, vrais plateaux pour le reste
const ok = (m) => console.log('✔ ' + m), copie = (x) => JSON.parse(JSON.stringify(x));
const partie = (o) => new E.Party({ board, rounds: 8, seed: 7, players: ['a', 'b', 'c', 'd'].map((id) => ({ id })), ...o });
// Place le joueur dont c'est le tour à « left » pas de l'arrêt, puis le fait avancer.
const avance = (g, pos, left, avant) => { const p = g.p(g.s.wait.id), ev = []; g.s.crown = 35; Object.assign(p, { pos, coins: 10 }); if (avant) avant(p); g.s.move = { left, jumped: false }; g.walk(p, ev); return { p, ev }; };

{ // Plateau
  assert.deepEqual(E.checkBoard(board), []);
  const casse = (f) => { const b = copie(board); f(b); return E.checkBoard(b).length; };
  assert(casse((b) => { b.cases[17].next = [18]; })); assert(casse((b) => { b.cases[8].vers = 19; })); assert(casse((b) => { b.couronnes = [4]; })); assert(casse((b) => { b.cases[3].next = [99]; }));
  assert.throws(() => partie({ rounds: 7 })); assert.throws(() => partie({ players: [{ id: 'a' }] })); assert.throws(() => partie({ players: ['a', 'a', 'b', 'c'].map((id) => ({ id })) }));
  ok('plateau : toutes les cases reliées, défauts repérés, partie mal réglée refusée');
}
for (const b of BOARDS) { // Vrais plateaux
  assert.deepEqual(E.checkBoard(b), []); const n = {}; for (const c of b.cases) n[c.type] = (n[c.type] || 0) + 1;
  assert.deepEqual(n, { depart: 1, bleue: 15, rouge: 6, surprise: 6, boutique: 3, duel: 3, tremplin: 3 }); assert.equal(b.cases.filter((c) => c.next.length > 1).length, 2); assert.equal(b.couronnes.length, 5);
  b.cases.forEach((c, i) => { for (const k of ['x', 'y', 'z']) assert(Number.isFinite(c[k])); b.cases.forEach((d, j) => { if (j > i) assert(Math.hypot(c.x - d.x, c.z - d.z) > 2.6, `cases ${i} et ${j} trop proches`); }); const d = E.distances(b, i); for (const k of b.couronnes) assert(Number.isFinite(d[k])); });
  for (const k of b.couronnes) assert(b.couronnes.some((m) => E.distances(b, k)[m] >= E.CFG.crownMinDistance)); for (const c of b.cases) if (c.type === 'tremplin') assert.notEqual(b.cases[c.vers].type, 'depart');
  for (const c of b.cases) if (c.next.length > 1) for (const n of c.next) assert(b.def.routes[n], `chemin ${n} sans nom`);
  ok(`${b.name || b.def.name} : ${b.cases.length} cases reliées et bien espacées, Couronne toujours atteignable`);
}
{ // La page sait montrer tout ce que le moteur raconte
  const fs = require('fs'), path = require('path'), main = fs.readFileSync(path.join(__dirname, '../party/js/main.js'), 'utf8'), shown = main.slice(main.indexOf('const SHOW'), main.indexOf('async function play')), seen = new Set(), add = (l) => l.forEach((e) => seen.add(e.t));
  for (let seed = 1; seed <= 40; seed++) { const g = new E.Party({ board: BOARDS[0], rounds: 12, seed, players: [0, 1, 2, 3].map((i) => ({ id: 'j' + i, name: 'J' + i, racer: i, bot: 'sport' })) }); add(g.opening); while (!g.over) { const w = g.s.wait; add(w.t === 'mini' ? g.miniResult(w.kind === 'solo' ? { scores: Object.fromEntries(w.teams.flat().map((id, i) => [id, i])) } : { winner: 0 }) : g.act(w.id, g.botAct())); } }
  const silent = ['mini', 'miniEnd', 'end']; // montrés à part : carte du mini-jeu et fin de partie
  assert(seen.size >= 14); for (const t of seen) assert(silent.includes(t) || shown.includes(`async ${t}(`), `événement « ${t} » jamais montré`); ok(`page : les ${seen.size} sortes d'événements du moteur sont montrées`);
}
{ // Mini-jeux : fichiers, pages, puis chaque règle commune
  const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../party/minis'), page = (f) => fs.readFileSync(path.join(__dirname, '../party', f), 'utf8');
  for (const f of fs.readdirSync(dir)) {
    const G = require(path.join(dir, f)), ids = ['a', 'b', 'c', 'd'], levels = ['tranquille', 'sport', 'zinzin', 'sport'], bots = Object.fromEntries(ids.map((id, i) => [id, levels[i]]));
    assert.equal(G.id + '.js', f); assert(E.MINIS.some((m) => m.id === G.id && m.name === G.name)); for (const p of ['index.html', 'essai.html']) assert(page(p).includes(`minis/${f}`), `${f} absent de ${p}`);
    for (let seed = 1; seed <= 20; seed++) { const a = new G.Sim({ ids, seed, bots }), b = new G.Sim({ ids, seed, bots }); let n = 0; while (!a.over && n++ < 1e4) { a.step(1 / 60); b.step(1 / 60); } assert(a.over); assert(a.t <= 60.1); const r = a.result(); assert.deepEqual(r, b.result()); for (const id of ids) assert(Number.isFinite(r.scores[id])); }
    ok(`mini-jeu ${G.name} : se termine toujours, même graine = même partie`);
  }
}
{ // Pluie de Mangues en ligne : deux appareils, messages en retard et en désordre
  const { Sim } = require('../party/minis/mangues'), ids = ['a', 'b', 'c', 'd']; let disputed = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const A = new Sim({ ids, seed, mine: ['a', 'b'], bots: { a: 'sport', b: 'zinzin' } }), B = new Sim({ ids, seed, mine: ['c', 'd'], bots: { c: 'sport', d: 'tranquille' } }); assert.deepEqual(A.falls, B.falls);
    const post = []; for (let n = 0; n < 45 * 60 + 5; n++) { for (const [x, y] of [[A, B], [B, A]]) for (const e of x.step(1 / 60)) post.push({ y, e, n: n + 6 + (n * 7 + seed) % 14 }); for (const m of post) if (m.n === n) { m.y.apply(m.e); m.y.apply(m.e); m.ok = 1; } if (n % 6 === 0) { for (const id of ['a', 'b']) B.setPose(id, A.pose(id)); for (const id of ['c', 'd']) A.setPose(id, B.pose(id)); } }
    for (const m of post.reverse()) if (!m.ok) m.y.apply(m.e); assert.deepEqual(A.result(), B.result()); disputed += A.claims.length - Object.keys(A.owner).length;
  }
  assert(disputed > 0); ok(`Pluie de Mangues : deux appareils tombent d'accord, même sur ${disputed} mangues attrapées en même temps`);
  const s = new Sim({ ids, seed: 3, bots: {} }), M = s.falls.filter((f) => f.kind === 'mangue'), P = s.falls.find((f) => f.kind === 'piment'), D = s.falls.find((f) => f.kind === 'doree');
  s.apply({ t: 'catch', i: D.i, id: 'a', at: 1 }); assert.equal(s.score('a'), 3); s.apply({ t: 'catch', i: P.i, id: 'a', at: 2 }); assert.equal(s.score('a'), 1); assert(s.p.a.stun > 0); s.apply({ t: 'catch', i: M[0].i, id: 'b', at: .5 }); assert.equal(s.score('b'), 1); const P2 = s.falls.filter((f) => f.kind === 'piment')[1]; s.apply({ t: 'catch', i: P2.i, id: 'b', at: 3 }); assert.equal(s.score('b'), 0);
  ok('Pluie de Mangues : dorée 3 points, piment -2 sans passer sous 0, et étourdi');
}
{ // Pile Dix
  const { Sim, BOTS } = require('../party/minis/pile-dix'), run = (s, press = {}) => { let n = 0; while (!s.over && n++ < 5000) { const i = {}; for (const id in press) i[id] = { press: s.kind === 'run' && s.k * 100 >= press[id][s.round] - .5 }; s.step(1 / 100, i); } return s; };
  let s = run(new Sim({ ids: ['a', 'b'] }), { a: [1000, 1040], b: [950, 1000] }); assert(s.score('a') <= 42 && s.score('a') >= 38); let r = s.result().scores; assert(r.a > r.b);
  s = run(new Sim({ ids: ['a', 'b'] }), { a: [100, 100] }); assert(s.press[0].a >= 300 && s.press[0].a <= 302); assert.equal(s.gap('b', 0), 500); // appui gardé enfoncé : pris au plus tôt à 3 s ; aucun appui : 5 s d'écart
  s = new Sim({ ids: ['a', 'b'] }); [['a', 0, 1010], ['a', 1, 990], ['b', 0, 1000], ['b', 1, 980]].forEach(([id, m, at]) => s.apply({ t: 'press', id, m, at })); r = s.result().scores; assert(r.b > r.a); s.apply({ t: 'press', id: 'a', m: 0, at: 1000 }); assert.equal(s.press[0].a, 1010); // total égal : meilleure manche ; on n'appuie qu'une fois
  for (const l in BOTS) { let sum = 0; for (let seed = 1; seed <= 300; seed++) { const b = run(new Sim({ ids: ['x', 'y'], seed, bots: { x: l, y: l } })); sum += (b.gap('x', 0) + b.gap('y', 1)) / 600; } assert(Math.abs(sum / BOTS[l] - 1) < .1, `${l} : ${sum}`); }
  for (let seed = 1; seed <= 20; seed++) { const ids = ['a', 'b', 'c', 'd'], A = new Sim({ ids, seed, mine: ['a', 'b'], bots: { a: 'sport', b: 'zinzin' } }), B = new Sim({ ids, seed, mine: ['c', 'd'], bots: { c: 'tranquille', d: 'sport' } }), post = []; for (let n = 0; n < 6000 && !(A.over && B.over); n++) { for (const [x, y] of [[A, B], [B, A]]) for (const e of x.step(1 / 100)) if (e.t === 'press') post.push({ y, e, n: n + 30 }); for (const m of post) if (m.n === n) m.y.apply(m.e); } assert(A.over && B.over); assert.deepEqual(A.result(), B.result()); }
  ok('Pile Dix : écarts, égalité, oubli, niveau des robots, et même résultat sur deux appareils');
}
{ // Tirage des mini-jeux : jamais deux fois de suite, duels compris, et tous sortis en 4 tours
  const { Party } = require('../shared/party'), { BOARDS } = require('../party/js/boards'), minis = ['mangues', 'pile-dix', 'dalles', 'barre']; let n = 0;
  for (let seed = 1; seed <= 60; seed++) {
    let g = new Party({ board: BOARDS[0], rounds: 8, seed, minis, players: ['a', 'b', 'c', 'd'].map((id, i) => ({ id, racer: i, bot: 'sport' }))}), last = null; const seen = [];
    while (!g.over) { const w = g.s.wait; if (w.t === 'mini') { assert.notEqual(w.game, last); if (!w.duel) seen.push(w.game); last = w.game; n++; g.miniResult({ scores: Object.fromEntries(w.teams.flat().map((id, i) => [id, i])) }); } else g.act(w.id, g.botAct()); g = new Party({ board: BOARDS[0], state: JSON.parse(JSON.stringify(g.s)) }); } // sauvegardée et relue à chaque attente
    assert.equal(new Set(seen.slice(0, 4)).size, 4, 'graine ' + seed + ' ' + seen); assert.equal(seen.length, 8);
  }
  ok(`tirage des mini-jeux : jamais deux fois de suite, les quatre sortent en 4 tours (${n} tirages)`);
}
{ // Dalles Fondantes
  const { Sim } = require('../party/minis/dalles'), ids = ['a', 'b', 'c', 'd'], go = (s, sec, inp = {}) => { const ev = []; for (let n = 0; n < sec * 60; n++) ev.push(...s.step(1 / 60, inp)); return ev; };
  let s = new Sim({ ids }); assert.equal(s.tiles.length, 91); const i = s.nearest(s.p.a.x, s.p.a.z); go(s, 2.4); assert.equal(s.state(i), 0); go(s, .6); assert(s.state(i) > .4 && s.state(i) < 1); go(s, .5); assert.equal(s.state(i), 1); go(s, .8); assert(s.out('a')); assert.deepEqual(s.result().scores, { a: 0, b: 0, c: 0, d: 0 }); // immobile : tout le monde tombe en même temps, ex aequo
  s = new Sim({ ids }); for (const id of ids) if (id !== 'a') s.apply({ t: 'fall', id, at: id === 'b' ? 5 : 5.02 }); assert.deepEqual(s.result().scores, { a: 1, b: 0, c: 0, d: 0 });
  s = new Sim({ ids }); s.t = 5; s.apply({ t: 'touch', i: 45, at: 5 }); assert.equal(s.state(45, 6), 1); assert.equal(s.state(45, 9.4), 0); s.apply({ t: 'touch', i: 40, at: 39 }); assert.equal(s.state(40, 47), 1); for (const g of s.tiles) assert(g.doom > 40 && g.doom < 59.4); // regèle, sauf à la fin ; tout est tombé avant 60 s
  s = new Sim({ ids: ['a', 'b'] }); const y = Math.max(...go(s, .3, { a: { press: true } }).map(() => 0), s.p.a.y); assert(y > .4 && s.p.b.y === 0);
  let same = 0; for (let seed = 1; seed <= 12; seed++) { const A = new Sim({ ids, seed, mine: ['a', 'b'], bots: { a: 'sport', b: 'zinzin' } }), B = new Sim({ ids, seed, mine: ['c', 'd'], bots: { c: 'tranquille', d: 'sport' } }), post = []; for (let n = 0; n < 3700; n++) { for (const [x, y] of [[A, B], [B, A]]) for (const e of x.step(1 / 60)) post.push({ y, e, n: n + 9 }); for (const m of post) if (m.n === n) { m.y.apply(m.e); m.y.apply(m.e); } if (n % 4 === 0) { for (const id of ['a', 'b']) B.setPose(id, A.pose(id)); for (const id of ['c', 'd']) A.setPose(id, B.pose(id)); } } for (const m of post) m.y.apply(m.e); assert.deepEqual(A.falls, B.falls); assert.deepEqual(A.result(), B.result()); same++; }
  ok(`Dalles Fondantes : fissure, chute, regel, fin à 60 s, ex aequo, et même classement sur deux appareils (${same} parties)`);
}
{ // La Barre Folle
  const { Sim } = require('../party/minis/barre'), ids = ['a', 'b', 'c', 'd'];
  // Recherche complète : existe-t-il une suite de sauts qui tient 60 s ? On part de la fin et on remonte.
  const possible = (g, p, jump) => {
    const DT = 1 / 60, N = 3600, Y = []; for (let y = 0, v = jump; ;) { v -= 22 * DT; y += v * DT; Y.push(Math.max(0, y)); if (y <= 0) break; }
    const hit = (n, y) => { const t = n * DT; return (Math.abs(g.lowGap(p, t)) * 4 < .55 && y < .42) || (t >= 35 && Math.abs(g.highGap(p, t)) * 4 < .55 && y > .55); }, ok = new Uint8Array(N + 200).fill(1, N);
    for (let n = N - 1; n >= 0; n--) if (!hit(n, 0)) ok[n] = ok[n + 1] || (Y.every((y, i) => n + 1 + i >= N || !hit(n + 1 + i, y)) && ok[n + 1 + Y.length]) ? 1 : 0;
    return !!ok[0];
  };
  let n = 0; for (let seed = 1; seed <= 60; seed++) { const g = new Sim({ ids, seed }); assert(g.flips.length >= 3 && g.flips[0] >= 21); for (const id of ids) { assert(possible(g, g.p[id], 8.2), `graine ${seed} : passage impossible`); for (let t = 0; t < 1.5; t += .02) assert(Math.abs(g.lowGap(g.p[id], t)) * 4 > .55, 'la barre arrive trop tôt'); n++; } } assert(!possible(new Sim({ ids, seed: 1 }), new Sim({ ids, seed: 1 }).p.a, 3)); // contre-essai : un saut trop bas ne passe jamais
  let s = new Sim({ ids }); while (!s.over) s.step(1 / 60); assert(s.t < 6); assert(ids.every((id) => s.out(id) || s.result().scores[id] === Math.max(...Object.values(s.result().scores)))); // sans sauter : touché dès le premier passage
  for (let seed = 1; seed <= 12; seed++) { const A = new Sim({ ids, seed, mine: ['a', 'b'], bots: { a: 'sport', b: 'zinzin' } }), B = new Sim({ ids, seed, mine: ['c', 'd'], bots: { c: 'tranquille', d: 'sport' } }), post = []; assert.deepEqual(A.table, B.table); for (let k = 0; k < 3700; k++) { for (const [x, y] of [[A, B], [B, A]]) for (const e of x.step(1 / 60)) post.push({ y, e, k: k + 12 }); for (const m of post) if (m.k === k) { m.y.apply(m.e); m.y.apply(m.e); } } for (const m of post) m.y.apply(m.e); assert.deepEqual(A.result(), B.result()); }
  ok(`La Barre Folle : toujours une façon de s'en sortir (${n} essais), même barre et même classement sur deux appareils`);
}
{ // Peinture Fraîche
  const { Sim } = require('../party/minis/peinture'), ids = ['a', 'b', 'c', 'd'];
  let s = new Sim({ ids, seed: 2, bots: {} }); s.apply({ t: 'paint', id: 'a', i: 10, at: 5 }); s.apply({ t: 'paint', id: 'b', i: 10, at: 4 }); assert.equal(s.count.a, 1); assert.equal(s.count.b, 0); s.apply({ t: 'paint', id: 'b', i: 10, at: 6 }); assert.deepEqual([s.count.a, s.count.b], [0, 1]); s.apply({ t: 'paint', id: 'c', i: 11, at: 46 }); assert.equal(s.count.c, 0); // le dernier passé l'emporte ; plus rien après 45 s
  s = new Sim({ ids, seed: 2, bots: {} }); s.apply({ t: 'pot', id: 'a', n: 0, at: 9 }); assert.equal(s.count.a, 9); s.apply({ t: 'pot', id: 'b', n: 0, at: 8.9 }); assert.deepEqual([s.count.a, s.count.b], [0, 9]); s.apply({ t: 'pot', id: 'c', n: 0, at: 9.5 }); assert.equal(s.count.b, 9); // un pot, 9 carreaux, au premier arrivé
  let disputed = 0; for (let seed = 1; seed <= 12; seed++) { const A = new Sim({ ids, seed, mine: ['a', 'b'], bots: { a: 'sport', b: 'zinzin' } }), B = new Sim({ ids, seed, mine: ['c', 'd'], bots: { c: 'zinzin', d: 'sport' } }), post = []; let ends = null; for (let n = 0; n < 3200; n++) { for (const [x, y] of [[A, B], [B, A]]) for (const e of x.step(1 / 60)) post.push({ y, e, n: n + 6 + (n * 7 + seed) % 14 }); for (const m of post) if (m.n === n) { m.y.apply(m.e); m.y.apply(m.e); } if (n % 6 === 0) { for (const id of ['a', 'b']) B.setPose(id, A.pose(id)); for (const id of ['c', 'd']) A.setPose(id, B.pose(id)); } } assert(A.over); assert.deepEqual(A.tiles.map((w) => w && w.id), B.tiles.map((w) => w && w.id)); assert.deepEqual(A.result(), B.result()); assert.equal(Object.values(A.count).reduce((a, b) => a + b), A.tiles.filter(Boolean).length); for (const id of ids) assert.equal(A.score(id), A.count[id]); disputed += post.filter((m) => m.e.t === 'pot').length; }
  ok(`Peinture Fraîche : dernier passé gagne, pot au premier arrivé, même sol et même compte sur deux appareils (${disputed} pots)`);
}
{ // Cases
  let r = avance(partie(), 0, 1); assert.deepEqual([r.p.pos, r.p.coins], [1, 13]);
  r = avance(partie(), 4, 1); assert.equal(r.p.coins, 7); r = avance(partie(), 4, 1, (p) => { p.coins = 2; }); assert.equal(r.p.coins, 0); assert.equal(r.p.reds, 1);
  let g = partie(); g.s.round = 6; r = avance(g, 0, 1); assert.equal(r.p.coins, 16); g = partie(); g.s.round = 5; assert.equal(avance(g, 0, 1).p.coins, 13);
  r = avance(partie(), 7, 1); assert.equal(r.p.pos, 13); assert.equal(r.p.coins, 7); assert.equal(r.p.steps, 1);
  ok('cases : bleue, rouge sans passer sous 0, tremplin, valeurs doublées aux 3 derniers tours');
}
{ // Carrefour et Couronne
  let g = partie(), { p } = avance(g, 5, 2); assert.deepEqual(g.s.wait.options, [6, 28]); assert.equal(g.act(p.id, { to: 7 }), null); assert.equal(g.act('zz', { to: 6 }), null); assert(g.act(p.id, { to: 28 })); assert.equal(p.pos, 29);
  g = partie(); ({ p } = avance(g, 2, 3, (x) => { x.coins = 45; g.s.crown = 4; })); assert.equal(g.s.wait.t, 'buy'); assert.equal(g.act(p.id, {}), null); g.act(p.id, { yes: true });
  assert.equal(p.crowns, 1); assert.equal(p.pos, 5); assert(E.distances(board, 4)[g.s.crown] >= 8); assert.equal(p.coins, 22);
  g = partie(); ({ p } = avance(g, 3, 1, (x) => { x.coins = 19; g.s.crown = 4; })); assert.equal(p.crowns, 0); assert.equal(g.s.crown, 4);
  g = partie(); ({ p } = avance(g, 3, 1, (x) => { x.coins = 20; g.s.crown = 4; })); g.act(p.id, { yes: false }); assert.deepEqual([p.crowns, p.coins, g.s.crown], [0, 23, 4]);
  ok('carrefour choisi, Couronne achetée en passant ou en s\'arrêtant, refusée ou trop chère, puis déplacée');
}
{ // Duel
  const duel = (coins, bet, scores) => { const g = partie(), { p } = avance(g, 9, 1, (x) => { x.coins = coins; }), q = g.s.players.find((x) => x !== p); assert.equal(g.s.wait.t, 'duel'); assert.equal(g.act(p.id, { target: p.id, bet: 5 }), null); assert.equal(g.act(p.id, { target: q.id, bet: 7 }), null); g.act(p.id, { target: q.id, bet }); assert(E.MINIS.find((m) => m.id === g.s.wait.game).duel); g.miniResult({ scores: { [p.id]: scores[0], [q.id]: scores[1] } }); return [p.coins, q.coins]; };
  assert.deepEqual(duel(10, 5, [2, 1]), [15, 5]); assert.deepEqual(duel(4, 10, [1, 2]), [0, 14]); assert.deepEqual(duel(10, 10, [1, 1]), [10, 10]); assert.deepEqual(duel(0, 5, [2, 1]), [3, 10]);
  ok('duel : mise limitée au plus pauvre, égalité, joueur sans pièce');
}
{ // Pièces des mini-jeux
  const solo = (a, b, c, d) => Object.values(E.gains({ kind: 'solo', teams: [['a'], ['b'], ['c'], ['d']] }, { scores: { a, b, c, d } })), T = [['a', 'b'], ['c', 'd']], G = [['a'], ['b', 'c', 'd']];
  assert.deepEqual(solo(9, 5, 7, 1), [10, 3, 6, 1]); assert.deepEqual(solo(9, 9, 7, 1), [10, 10, 3, 1]); assert.deepEqual(solo(0, 0, 0, 0), [10, 10, 10, 10]); assert.deepEqual(solo(5, NaN, 7, undefined), [6, 3, 10, 3]);
  assert.deepEqual([0, 1, null].map((winner) => Object.values(E.gains({ kind: 'team', teams: T }, { winner }))), [[8, 8, 2, 2], [2, 2, 8, 8], [5, 5, 5, 5]]);
  assert.deepEqual([0, 1].map((winner) => Object.values(E.gains({ kind: 'giant', teams: G }, { winner }))), [[10, 0, 0, 0], [0, 6, 6, 6]]);
  ok('mini-jeux : pièces chacun pour soi, en équipe et à 1 contre 3, ex aequo et résultats manquants');
}
{ // Fin de partie
  const fin = (l) => { const g = partie(); l.forEach((x, i) => Object.assign(g.s.players[i], { crowns: x[0], coins: x[1], miniCoins: x[2] })); return g.ranking().map((r) => r.id + r.place).join(' '); };
  assert.equal(fin([[1, 50, 0], [2, 0, 0], [1, 60, 0], [0, 99, 0]]), 'b1 c2 a3 d4'); assert.equal(fin([[1, 5, 3], [1, 5, 9], [1, 5, 3], [0, 0, 0]]), 'b1 a2 c2 d4'); assert.equal(fin([[1, 5, 3], [1, 5, 3], [0, 0, 0], [0, 0, 0]]), 'a1 b1 c3 d3');
  assert(!('rng' in partie().view())); ok('classement : Couronnes, pièces, mini-jeux, puis victoire partagée ; le hasard à venir reste secret');
}
{ // Même graine = même partie, même après une sauvegarde
  const levels = ['zinzin', 'sport', 'tranquille', 'sport'], fin = (seed) => JSON.stringify(jouer({ rounds: 12, levels, seed }).g.s); assert.equal(fin(42), fin(42)); assert.notEqual(fin(42), fin(43));
  const finir = (g, sauve) => { let i = 0; while (!g.over) { const w = g.s.wait; if (w.t === 'mini') g.miniResult(w.kind === 'solo' ? { scores: Object.fromEntries(w.teams.flat().map((id, k) => [id, (i * 7 + k * 3) % 5])) } : { winner: i % 2 }); else g.act(w.id, g.auto()); if (sauve && ++i % 5 === 0) g = new E.Party({ board, state: copie(g.s) }); else if (!sauve) i++; } return JSON.stringify(g.s); };
  assert.equal(finir(partie(), false), finir(partie(), true)); ok('même graine, même partie, même en sauvegardant et en reprenant ; un joueur absent ne bloque rien');
}
// 1 000 parties de chaque durée, vérifiées à chaque événement
for (const rounds of E.CFG.rounds) {
  let last = null, minis = 0;
  serie({ n: 1000, rounds, levels: ['zinzin', 'sport', 'tranquille', 'sport'], watch(g, ev) {
    for (const p of g.s.players) { assert(Number.isInteger(p.coins) && p.coins >= 0, 'pièces négatives'); assert(p.pos >= 0 && p.pos < BOARDS[0].cases.length); }
    assert(BOARDS[0].couronnes.includes(g.s.crown), 'une seule Couronne à vendre');
    for (const e of ev) if (e.t === 'mini') { assert.notEqual(e.game, last); last = e.game; minis++; assert.equal(e.teams.flat().length, 4); } else if (e.t === 'end') {
      const R = e.result; assert(R.winners.length >= 1); assert.equal(R.bonus.length, 2); assert.notEqual(R.bonus[0].title, R.bonus[1].title); last = null;
      assert.equal(g.s.players.reduce((a, p) => a + p.crowns - p.bought, 0), R.bonus.reduce((a, b) => a + b.ids.length, 0)); const seul = g.s.players.map((p) => p.alone); assert(Math.max(...seul) - Math.min(...seul) <= 1);
    }
  } }); assert.equal(minis, rounds * 1000);
  ok(`1 000 parties de ${rounds} tours : toutes finies, un vainqueur, une Couronne à vendre, jamais de pièces négatives`);
}
{ // Le niveau des robots compte, l'ordre de jeu non
  const T = 'tranquille', r = serie({ n: 2000, rounds: 12, levels: ['zinzin', T, T, T] }), s = serie({ n: 2000, rounds: 12, levels: ['sport', 'sport', 'sport', 'sport'] });
  assert(r.wins[0] > .4 && r.wins[0] < .85); assert(s.seats.every((x) => x > .2 && x < .3)); ok(`un robot Zinzin bat 3 robots Tranquille dans ${Math.round(r.wins[0] * 100)} % des parties ; jouer en premier n'avantage pas`);
}
(async () => { // Adresses du serveur
  const http = require('http'), kart = require('../server/kart'), party = require('../server/party'), s = http.createServer((q, a) => { const u = q.url.split('?')[0]; if (!kart.http(q, a, u) && !party.http(q, a, u)) { a.writeHead(418); a.end(); } }); await new Promise((r) => s.listen(0, r));
  const get = (p) => new Promise((r) => http.get({ port: s.address().port, path: p }, (x) => { x.resume(); r(x.statusCode); }));
  assert.deepEqual(await Promise.all(['/party', '/party/', '/party/js/boards.js', '/party/..%2fserver%2fdb.js', '/party/PLAN.md', '/partyx', '/kart', '/kart/', '/kart/js/models.js', '/kart/img/ciel1.jpg', '/kart/..%2fpackage.json', '/kart/%'].map(get)), [302, 200, 200, 404, 404, 418, 302, 200, 200, 200, 404, 404]);
  ok('serveur : /party/ et /kart/ répondent, rien d\'autre n\'est visible'); console.log('Zinzin Party : tous les tests passent'); process.exit(0);
})().catch((e) => { console.error('✘', e.message); process.exit(1); });
