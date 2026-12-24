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
  for (let seed = 1; seed <= 60; seed++) { const g = new E.Party({ board: BOARDS[seed % BOARDS.length], rounds: 12, seed, players: [0, 1, 2, 3].map((i) => ({ id: 'j' + i, name: 'J' + i, racer: i, bot: 'sport' })) }); add(g.opening); while (!g.over) { const w = g.s.wait; add(w.t === 'mini' ? g.miniResult(w.kind === 'solo' ? { scores: Object.fromEntries(w.teams.flat().map((id, i) => [id, i])) } : { winner: 0 }) : g.act(w.id, g.botAct())); } }
  const silent = ['mini', 'miniEnd', 'end']; // montrés à part : carte du mini-jeu et fin de partie
  const { SHOWN } = require('../server/party'); for (const t of ['train', 'volcan', 'coulee']) { assert(seen.has(t)); assert(SHOWN[t] > 0, `durée de « ${t} » inconnue du serveur`); }
  assert(seen.size >= 14); for (const t of seen) assert(silent.includes(t) || shown.includes(`async ${t}(`), `événement « ${t} » jamais montré`); ok(`page : les ${seen.size} sortes d'événements du moteur sont montrées`);
}
{ // Le train de Nuit Foraine
  const b = BOARDS.find((x) => x.train), g = partie({ board: b }), L = b.train; assert.equal(g.s.train, 0); assert.equal(g.nextStop, L[1]);
  Object.assign(g.s.players[0], { pos: L[1], coins: 10 }); Object.assign(g.s.players[1], { pos: L[1] }); g.s.players[2].pos = L[0]; g.s.players[3].pos = L[2]; assert.deepEqual(g.fate(L[1]), [L[2], 0]); assert.deepEqual(g.fate(L[0]), [L[0], 0]);
  const ev = []; g.wonder(ev); assert.deepEqual(ev, [{ t: 'train', at: 1, to: 2, riders: ['a', 'b'] }]); assert.deepEqual(g.s.players.map((p) => p.pos), [L[2], L[2], L[0], L[2]]); assert.equal(g.s.players[0].coins, 10); assert.equal(g.nextStop, L[3]);
  g.s.players.forEach((p) => { p.pos = 0; }); const v = []; g.wonder(v); assert.deepEqual(v[0], { t: 'train', at: 3, to: 3, riders: [] }); ok('train : une gare par tour, arrêt suivant annoncé, il emmène tous ceux qui l\'attendent à la gare d\'après');
}
{ // Le sirop de Volcan Grenadine
  const b = BOARDS.find((x) => x.volcan), g = partie({ board: b }), left = [], P = g.s.players; assert.equal(g.lavaIn, 3); let said = g.s.flow, seen = 0;
  for (let n = 2; n <= 12; n++) { g.s.round = n; const f = b.volcan[said]; P.forEach((p, i) => { p.pos = i < 2 ? f.cases[i] : 0; p.coins = i ? 10 : 2; }); const ev = []; if (n === 4) { g.s.round = 3; assert.deepEqual(g.fate(f.cases[0]), [f.vers, 3]); g.s.round = 4; } g.wonder(ev); left.push(g.lavaIn);
    const e = ev.find((x) => x.t === 'volcan'); assert.equal(!!e, n % 4 === 0); if (e) { seen++; assert.equal(e.flow, said); assert.deepEqual(e.hits, ['a', 'b']); assert.deepEqual(P.map((p) => p.pos), [f.vers, f.vers, 0, 0]); assert.deepEqual(P.map((p) => p.coins), [0, 7, 10, 10]); assert.notEqual(g.s.flow, said); } else assert.equal(g.s.flow, said);
    assert.equal(ev.at(-1).t, 'coulee'); assert.equal(ev.at(-1).flow, g.s.flow); said = g.s.flow; }
  assert.equal(seen, 3); assert.deepEqual(left, [2, 1, 4, 3, 2, 1, 4, 3, 2, 1, 4]);
  for (const f of b.volcan) for (const c of f.cases) assert(b.cases[f.vers].y < b.cases[c].y, `le sirop doit descendre de ${c} à ${f.vers}`); ok('volcan : débordement tous les 4 tours, cases annoncées à l\'avance, on glisse plus bas et on perd 3 pièces au plus');
}
for (const b of BOARDS) { // Parties entières sur chaque plateau, avec sauvegarde
  const finir = (sauve) => { let g = partie({ board: b, rounds: 12 }), i = 0; while (!g.over) { const w = g.s.wait; if (w.t === 'mini') g.miniResult(w.kind === 'solo' ? { scores: Object.fromEntries(w.teams.flat().map((id, k) => [id, (i * 7 + k * 3) % 5])) } : { winner: i % 2 }); else g.act(w.id, g.auto()); if (++i % 5 === 0 && sauve) g = new E.Party({ board: b, state: copie(g.s) }); } return JSON.stringify(g.s); };
  assert.equal(finir(false), finir(true)); const r = serie({ n: 1000, rounds: 12, on: b, levels: Array(4).fill('sport'), watch(g) { for (const p of g.s.players) assert(p.coins >= 0 && p.pos >= 0 && p.pos < b.cases.length); assert(b.couronnes.includes(g.s.crown)); } });
  assert(r.seats.every((x) => x > .19 && x < .31), `${b.name} : ${r.seats}`); ok(`${b.name} : 1 000 parties entières, reprise après sauvegarde identique, jouer en premier n'avantage pas`);
}
{ // Le jeu est tourné quand le téléphone est droit : les tailles doivent suivre le jeu (@container), jamais la page (@media)
  const css = require('fs').readFileSync(require('path').join(__dirname, '../party/style.css'), 'utf8'); assert(!/@media[^{]*(width|height|orientation)/.test(css), 'taille mesurée sur la page'); assert(css.includes('container:jeu/size')); ok('affichage : les tailles suivent le jeu, même tourné');
}
{ // La page d'essai charge les mêmes fichiers de base que le jeu
  const l = (f) => [...require('fs').readFileSync(require('path').join(__dirname, '../party', f), 'utf8').matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]), own = ['../kart/js/net.js', 'js/main.js', 'js/reactions.js', 'js/salon.js', 'js/essai.js'], base = (f) => l(f).filter((x) => !own.includes(x)); assert.deepEqual(base('essai.html'), base('index.html')); ok('page d\'essai : mêmes fichiers que le jeu, dans le même ordre');
}
{ // Mini-jeux : fichiers, pages, puis chaque règle commune
  const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../party/minis'), page = (f) => fs.readFileSync(path.join(__dirname, '../party', f), 'utf8');
  for (const f of fs.readdirSync(dir)) {
    const G = require(path.join(dir, f)), ids = ['a', 'b', 'c', 'd'], levels = ['tranquille', 'sport', 'zinzin', 'sport'], bots = Object.fromEntries(ids.map((id, i) => [id, levels[i]]));
    assert.equal(G.id + '.js', f); assert(E.MINIS.some((m) => m.id === G.id && m.name === G.name)); for (const p of ['index.html', 'essai.html']) assert(page(p).includes(`minis/${f}`), `${f} absent de ${p}`);
    for (let seed = 1; seed <= 20; seed++) { const a = new G.Sim({ ids, seed, bots }), b = new G.Sim({ ids, seed, bots }); let n = 0; while (!a.over && n++ < 1e4) { a.step(1 / 60); b.step(1 / 60); } assert(a.over); assert(a.t <= 60.1); const r = a.result(); assert.deepEqual(r, b.result()); if (E.MINIS.find((m) => m.id === G.id).kind === 'solo') for (const id of ids) assert(Number.isFinite(r.scores[id])); else { assert([0, 1, null].includes(r.winner)); for (const id of ids) assert(Number.isFinite(a.score(id))); } }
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
    let g = new Party({ board: BOARDS[0], rounds: 8, seed, minis, players: ['a', 'b', 'c', 'd'].map((id, i) => ({ id, racer: i, bot: 'sport' }))}), last = null, duel4 = null; const seen = [];
    while (!g.over) { const w = g.s.wait; if (w.t === 'mini') { assert.notEqual(w.game, last); if (!w.duel) { seen.push(w.game); if (seen.length === 4) duel4 = last; } last = w.game; n++; g.miniResult({ scores: Object.fromEntries(w.teams.flat().map((id, i) => [id, i])) }); } else g.act(w.id, g.botAct()); g = new Party({ board: BOARDS[0], state: JSON.parse(JSON.stringify(g.s)) }); } // sauvegardée et relue à chaque attente
    const manque = minis.filter((m) => !seen.slice(0, 4).includes(m)); assert(!manque.length || (manque.length === 1 && manque[0] === duel4 && seen[4] === duel4), 'graine ' + seed + ' ' + seen); /* seule exception : le quatrième vient d'être joué en duel, il sort au tour suivant */ assert.equal(seen.length, 8);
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
{ // Suis le Tambour
  const { Sim, legal, BOTS } = require('../party/minis/tambour'), ids = ['a', 'b', 'c', 'd'], play = (s, beat = {}, wrong = {}) => { while (!s.over) { const i = {}; if (s.kind === 'play') for (const id in beat) { const l = s.hits[s.round][id], n = l.length; if (s.busy(id) && s.k >= (n + 1) * beat[id]) i[id] = { pick: (s.seq[s.round][n] + (wrong[id] === s.round && n === 1 ? 1 : 0)) % 4 }; } s.step(1 / 60, i); } return s; };
  let s = play(new Sim({ ids, seed: 4 }), { a: .3, b: .5, c: .3 }, { c: 2 }); assert.deepEqual(ids.map((id) => s.passed(id)), [4, 4, 2, 0]); const r = s.result().scores; assert(r.a > r.b && r.b > r.c && r.c > r.d); assert(s.out('c') && s.out('d') && !s.out('a')); // plus de manches, puis plus vite ; ne rien toucher élimine
  s.seq.forEach((l, i) => { assert.equal(l.length, i + 3); l.forEach((c, k) => assert(!(k > 1 && l[k - 1] === c && l[k - 2] === c))); });
  s = play(new Sim({ ids, seed: 4 }), { a: 1.3, b: 1.3, c: 1.3, d: 1.3 }); assert(s.t < 60); // tout le monde très lent : fini avant 60 s
  s = new Sim({ ids, seed: 4 }); while (s.kind !== 'play') s.step(1 / 60); const h = (o) => legal(s, 'a', { t: 'hit', id: 'a', m: 0, n: 0, c: 1, at: .01, ...o }); assert(h({})); for (const o of [{ m: 1 }, { n: 1 }, { c: 4 }, { at: 5 }, { at: -1 }, { t: 'end' }]) assert.equal(h(o), null);
  for (const l in BOTS) { let n = 0, bad = 0; for (let seed = 1; seed <= 400; seed++) { const b = play(new Sim({ ids: ['x', 'y'], seed, bots: { x: l, y: l } })); for (const m of b.hits) for (const q of [m.x, m.y]) n += q.length; for (let m = 0; m < 4; m++) bad += b.wrong('x', m) + b.wrong('y', m); } assert(Math.abs(bad / n / BOTS[l].miss - 1) < .3, `${l} ${bad / n}`); }
  ok('Suis le Tambour : manches puis vitesse, une erreur ou un oubli élimine, robots à leur niveau, coups impossibles refusés');
}
{ // Quiz Éclair
  const { Sim, legal, BOTS } = require('../party/minis/quiz'), B = require('../party/js/questions'), ids = ['a', 'b', 'c', 'd'];
  assert(B.list.length >= 300); assert.equal(new Set(B.list.map((q) => q[1])).size, B.list.length); for (const [th, q, a, b, c, d] of B.list) { const l = [a, b, c, d]; assert(!q.toLowerCase().includes(a.toLowerCase())); assert(B.themes[th] && q.length <= 78); assert.equal(l.length, 4); assert.equal(new Set(l).size, 4); assert(l.every((x) => x && x.length <= 22)); }
  const play = (s, f) => { while (!s.over) { const i = {}; if (s.kind === 'ask') for (const id of s.ids) i[id] = { pick: f(s, id) }; s.step(1 / 60, i); } return s; };
  let s = play(new Sim({ ids, seed: 9 }), (s, id) => (id === 'a' ? (s.k >= 1 ? s.qs[s.round].c : null) : id === 'b' ? (s.k >= 6 ? s.qs[s.round].c : null) : id === 'c' ? (s.qs[s.round].c + 1) % 4 : null)); const r = s.result().scores; assert(r.a >= 430 && r.a <= 450, r.a); assert(r.b >= 355 && r.b <= 365); assert.equal(r.c, 0); assert.equal(r.d, 0); assert(s.t < 46); assert.equal(new Set(s.qs.map((q) => q.theme)).size, 3);
  s = new Sim({ ids, seed: 9 }); while (s.kind !== 'ask') s.step(1 / 60); s.step(1 / 60, { a: { pick: 0 } }); s.step(1 / 60, { a: { pick: 1 } }); assert.equal(s.picks[0].a.c, 0); assert.equal(s.score('a'), 0); const p = (id, o) => legal(s, id, { t: 'pick', m: 0, c: 1, at: .02, ...o }); assert(p('b', {})); assert.equal(p('a', {}), null); for (const o of [{ m: 1 }, { c: 7 }, { at: 9 }, { at: -1 }, { t: 'end' }]) assert.equal(p('b', o), null);
  for (const l in BOTS) { let n = 0; for (let seed = 1; seed <= 400; seed++) { const b = play(new Sim({ ids: ['x', 'y'], seed, bots: { x: l, y: l } }), () => null); for (let m = 0; m < 3; m++) n += b.good('x', m) + b.good('y', m); } assert(Math.abs(n / 2400 - BOTS[l]) < .04, `${l} ${n / 2400}`); }
  ok(`Quiz Éclair : ${B.list.length} questions correctes, points de vitesse, une seule réponse, robots à leur niveau`);
}
{ // Course de Baignoires
  const { Sim, legal, LEN } = require('../party/minis/baignoires'), ids = ['a', 'b', 'c', 'd'];
  for (let seed = 1; seed <= 200; seed++) { const s = new Sim({ ids, seed }); for (const r of s.rows) if (r.kind !== 'corde') { let free = 0; for (let x = -4.1; x <= 4.1; x += .1) if (r.items.every((o) => o.k === 'vague' || Math.abs(o.x - x) > (o.k === 'canard' ? 1.35 : .95))) free += .1; assert(free > 1 || r.kind === 'bouees', `graine ${seed} : rangée ${r.kind} bouchée`); } } // on peut toujours passer
  let s = new Sim({ ids, seed: 5 }); for (let n = 0; n < 60 * 8; n++) s.step(1 / 60, { a: { press: true } }); const cordes = s.rows.filter((r) => r.kind === 'corde'); assert(cordes.length); assert(s.p.a.seen && -s.p.a.z > 25);
  const jump = new Sim({ ids: ['a', 'b'], seed: 5 }), c = cordes[0]; for (const [id, y] of [['a', 0], ['b', 1]]) Object.assign(jump.p[id], { x: id === 'a' ? -2 : 2, z: -c.d + .05, vz: -6, y, vy: y ? 2 : 0, air: !!y }); const ev = [...jump.step(1 / 60), ...jump.step(1 / 60)]; assert(ev.some((e) => e.t === 'hit' && e.id === 'a')); assert(!ev.some((e) => e.t === 'hit' && e.id === 'b')); // la corde : au sol non, en l'air oui
  s = new Sim({ ids, seed: 5 }); s.apply({ t: 'finish', id: 'b', at: 40 }); s.apply({ t: 'finish', id: 'a', at: 41 }); s.apply({ t: 'finish', id: 'b', at: 20 }); s.p.c.z = -100; s.p.d.z = -90; const r = s.result().scores; assert(r.b > r.a && r.a > r.c && r.c > r.d); assert.equal(s.finish.b, 40); assert.equal(s.rank('c'), 3);
  s.t = 12; s.p.c.z = -LEN; assert.equal(legal(s, 'c', { t: 'finish', at: 12 }), null); s.t = 42; assert(legal(s, 'c', { t: 'finish', at: 42 })); assert.equal(legal(s, 'd', { t: 'finish', at: 42 }), null);
  ok('Course de Baignoires : toujours un passage, corde à sauter, ordre d\'arrivée puis distance, arrivée trop rapide refusée');
}
{ // Tir à la Corde
  const { Sim, legal, BOTS, BEATS } = require('../party/minis/corde'), ids = ['a', 'b', 'c', 'd'], play = (s, err) => { while (!s.over) { const i = {}; for (const id in err) { const n = s.beat(s.t + 1 / 60); i[id] = { press: err[id] !== null && s.t + 1 / 60 >= BEATS[n] + err[id] && s.t < BEATS[n] + err[id] }; } s.step(1 / 60, i); } return s; };
  let s = play(new Sim({ ids }), { a: .01, b: .01, c: .12, d: .12 }); assert.equal(s.result().winner, 0); assert(s.t < 25); assert.equal(s.force(0, 0), 5); assert.equal(s.force(1, 0), 2); // deux parfaits : 2 + 2 + 1 ; deux bons : 1 + 1
  s = play(new Sim({ ids }), { a: .01, c: .01 }); assert.equal(s.result().winner, null); assert(s.t >= 40 && s.t < 43); assert.equal(s.count[0], s.count[1]);
  s = play(new Sim({ ids }), { c: -.3 }); assert.equal(s.force(1, 0), 0); assert.equal(s.result().winner, null); // trop tôt : raté
  s = new Sim({ ids }); while (s.t < BEATS[0]) s.step(1 / 60); const p = (o) => legal(s, 'a', { t: 'pull', n: 0, e: .01, ...o }); assert(p({})); for (const o of [{ n: 4 }, { n: -1 }, { e: 3 }, { e: NaN }, { t: 'end' }]) assert.equal(p(o), null); s.apply(p({})); assert.equal(p({}), null); // une seule traction par temps
  for (const l in BOTS) { let n = 0, good = 0, best = 0; for (let seed = 1; seed <= 60; seed++) { const b = play(new Sim({ ids, seed, bots: Object.fromEntries(ids.map((id) => [id, l])) }), {}); for (let k = 0; k < 15; k++) for (const id of ids) { n++; good += b.quality(id, k) > 0; best += b.quality(id, k) === 2; } } assert(Math.abs(good / n - BOTS[l].good) < .04 && Math.abs(best / n - BOTS[l].best) < .04, `${l} ${good / n} ${best / n}`); }
  ok('Tir à la Corde : bon, parfait, bonus à deux, miel, match nul, une traction par temps, robots à leur niveau');
}
// Jeux à 1 contre 3 : entre robots de même niveau, chaque camp gagne environ une fois sur deux.
const equilibre = (Sim, quoi) => { const ids = ['a', 'b', 'c', 'd'], n = 300, l = E.LEVELS.map((v) => { let w = 0; for (let seed = 1; seed <= n; seed++) { const s = new Sim({ ids, seed: seed + 5000, bots: Object.fromEntries(ids.map((id) => [id, v])) }); while (!s.over) s.step(1 / 60); w += s.result().winner === 0; } w = Math.round(w / n * 100); assert(w >= 40 && w <= 60, `${quoi} ${v} : ${w} %`); return w; }); return l.join(' / '); };
{ // Le Géant et les Trois
  const { Sim, legal, cheat } = require('../party/minis/geant'), ids = ['a', 'b', 'c', 'd'];
  let s = new Sim({ ids }); while (!s.over) s.step(1 / 60, { b: { z: -1 } }); assert.equal(s.result().winner, 1); assert.equal(s.rung.id, 'b'); assert(s.t < 21); // personne ne lance : la cloche sonne
  s = new Sim({ ids }); while (!s.over) s.step(1 / 60); assert.equal(s.result().winner, 0); assert(s.t >= 45);
  const lance = (press) => { const g = new Sim({ ids }); g.p.b.x = 0; g.p.c.x = g.p.d.x = 4.5; while (g.t < 4) { const m = g.melons[0]; g.step(1 / 60, { a: { press: !m }, b: { press: press && m && g.p.b.z - g.at(m) < 2.2 && g.at(m) < g.p.b.z } }); } return Object.keys(g.p.b.seen).length; }; assert.equal(lance(false), 1); assert.equal(lance(true), 0); // sauter passe par-dessus
  s = new Sim({ ids }); s.t = 5; assert(legal(s, 'a', { t: 'throw', n: 0, x: 0, at: 5 })); assert.equal(legal(s, 'b', { t: 'throw', n: 0, x: 0, at: 5 }), null); s.apply({ t: 'throw', id: 'a', n: 0, x: 3, at: 5 }); assert.equal(legal(s, 'a', { t: 'throw', n: 1, x: 0, at: 5.3 }), null); assert.equal(legal(s, 'b', { t: 'ring', at: 5 }), null); s.t = 7; Object.assign(s.p.b, { x: 3, z: s.at(s.melons[0]) }); assert.equal(cheat(s, 'b', s.pose('b'), 7).t, 'choc'); assert.equal(cheat(s, 'b', { ...s.pose('b'), y: 1 }, 7), null);
  ok(`Le Géant et les Trois : cloche, pastèque, saut, triches refusées ; le Géant gagne ${equilibre(Sim, 'géant')} % des parties de robots`);
}
{ // Ballon Géant
  const { Sim, legal } = require('../party/minis/ballon'), ids = ['a', 'b', 'c', 'd'], but = (s, n = 1e4) => { while (!s.over && n--) for (const e of s.step(1 / 60)) if (e.t === 'goal') return e; };
  let s = new Sim({ ids }); for (const id of ids) s.p[id].z = 4.5; Object.assign(s.ball, { x: 5, z: 0, vx: 8, vz: 0 }); assert.equal(but(s).team, 0); assert.deepEqual([s.score('a'), s.score('b'), s.score('c')], [1, 1, 0]); const t = s.t; while (s.t < t + 1.5) s.step(1 / 60, { a: { x: 1 } }); assert(Math.abs(s.ball.x) < .01 && s.p.a.x === -4.2); while (s.t < t + 2.6) s.step(1 / 60, { a: { x: 1 } }); assert(s.p.a.x > -4); // après un but : tout le monde replacé, puis ça repart
  s = new Sim({ ids }); for (const id of ids) s.p[id].z = 4.5; Object.assign(s.ball, { x: 5, z: -3, vx: 9, vz: 0 }); assert.equal(but(s, 300), undefined); s.goals = []; s.ball.x = 1; assert.equal(s.result().winner, 0); s.ball.x = -1; assert.equal(s.result().winner, 1); s.ball.x = 0; assert.equal(s.result().winner, null); // à côté du but, il rebondit ; égalité : place du ballon
  for (let seed = 1; seed <= 60; seed++) { s = new Sim({ ids, seed, bots: { a: 'zinzin', b: 'zinzin', c: 'zinzin', d: 'zinzin' } }); while (!s.over) { s.step(1 / 60); assert(Math.abs(s.ball.x) <= 10.5 && Math.abs(s.ball.z) <= 3.7, 'ballon dehors'); for (const id of ids) assert(Math.abs(s.p[id].x) <= 9 && Math.abs(s.p[id].z) <= 5); } }
  // En ligne : un serveur, deux téléphones avec 150 ms de retard dans chaque sens. Le ballon reste au même endroit, et les buts sont les mêmes.
  let worst = 0, sum = 0, n = 0; for (let seed = 1; seed <= 10; seed++) { const mk = (mine, net) => { const x = new Sim({ ids, seed, mine, bots: Object.fromEntries(mine.map((id) => [id, 'zinzin'])) }); x.net = net; return x; }, H = mk([], 'hote'), A = mk(['a', 'c'], 'ami'), B = mk(['b', 'd'], 'ami'), post = [], send = (f, k) => post.push({ f, k }); for (let k = 0; k < 3595; k++) { for (const x of [A, B]) { x.step(1 / 60); for (const id of ids) if (!x.mine.includes(id)) { x.p[id].x += x.p[id].vx / 60; x.p[id].z += x.p[id].vz / 60; } if (k % 3 === 0) for (const id of x.mine) { const q = x.pose(id); send(() => { H.setPose(id, q); }, k + 9); send(() => { const o = x === A ? B : A; o.setPose(id, { ...q, x: q.x + q.vx * .3, z: q.z + q.vz * .3 }); }, k + 18); } } for (const e of H.step(1 / 60)) if (e.t === 'goal') for (const x of [A, B]) send(() => x.apply(e), k + 9); if (k % 3 === 0) { const w = H.world(), at = H.t; for (const x of [A, B]) send(() => x.setWorld(w, at), k + 9); } for (const m of post) if (m.k === k) m.f(); if (k > 60 && !H.frozen) for (const x of [A, B]) { const d = Math.hypot(x.ball.x - H.ball.x, x.ball.z - H.ball.z); worst = Math.max(worst, d); sum += d; n++; } } assert.deepEqual(A.goals.length, H.goals.length); assert.deepEqual(B.goals, H.goals); }
  assert(sum / n < .9, `écart moyen ${sum / n}`); assert.equal(legal(s, 'a', { t: 'goal', team: 0, at: 1 }), null);
  ok(`Ballon Géant : buts, bords, replacement, égalité ; à 300 ms de retard, le ballon est à ${(sum / n).toFixed(2)} m près en moyenne (${worst.toFixed(1)} au pire)`);
}
{ // La Lampe et les Ombres
  const { Sim, legal, hide, NEED } = require('../party/minis/lampe'), ids = ['a', 'b', 'c', 'd'], pas = (s, t, i) => { const ev = [], f = s.t + t; while (s.t < f && !s.over) ev.push(...s.step(1 / 60, i)); return ev; };
  for (let seed = 1; seed <= 200; seed++) { const s = new Sim({ ids, seed }); assert.equal(s.bells.length, 6); s.bells.forEach((b, i) => s.bells.forEach((c, j) => assert(i === j || Math.hypot(b.x - c.x, b.z - c.z) > 1))); }
  let s = new Sim({ ids, seed: 3 }); Object.assign(s.p.a, { x: -7, z: -4, dir: -Math.PI / 2 }); const [b0, b1] = s.bells; Object.assign(s.p.b, { x: b0.x, z: b0.z }); assert(!pas(s, 2).length); assert.equal(pas(s, .8)[0].t, 'pick'); assert.equal(s.count, 1); assert(!s.ready(2)); pas(s, 5.1); assert(s.ready(2)); // rester dessus la décroche, la suivante arrive plus tard
  for (let i = 1; i < NEED; i++) s.apply({ t: 'pick', id: 'c', i, at: 10 + i }); assert.equal(s.result().winner, 1); assert.equal(new Sim({ ids }).result().winner, 0);
  s = new Sim({ ids, seed: 3 }); Object.assign(s.p.a, { x: -7, z: 0, dir: Math.PI / 2 }); Object.assign(s.p.b, { x: -4, z: .2 }); Object.assign(s.p.c, { x: 7, z: -4 }); assert(s.shines(-4, .2)); assert(!hide(s, 'a', 'b')); assert(hide(s, 'a', 'c')); assert(!hide(s, 'b', 'c')); const ev = pas(s, 1.05); assert.equal(ev[0].t, 'caught'); assert.equal(s.p.b.x, s.p.b.home[0]); pas(s, 1, { b: { x: 1 } }); assert.equal(s.p.b.x, s.p.b.home[0]); // une seconde de lumière : départ, 3 s d'attente
  Object.assign(s.p.a, { x: -7, z: -1.6, dir: Math.PI / 2 }); assert(!s.shines(-2, -1.6)); assert(s.shines(-5.4, -1.6)); // un coffre arrête la lumière
  s = new Sim({ ids, seed: 3 }); s.t = 5; const [x, z] = [s.bells[0].x, s.bells[0].z]; assert.equal(legal(s, 'b', { t: 'pick', i: 0, at: 5 }), null); Object.assign(s.p.b, { x, z }); assert(legal(s, 'b', { t: 'pick', i: 0, at: 5 })); assert.equal(legal(s, 'b', { t: 'pick', i: 3, at: 5 }), null); assert.equal(legal(s, 'a', { t: 'pick', i: 0, at: 5 }), null);
  s = new Sim({ ids, seed: 3, mine: [] }); s.net = 'hote'; Object.assign(s.p.a, { x: -7, z: 0, dir: Math.PI / 2 }); Object.assign(s.p.b, { x: -4, z: .2 }); assert(pas(s, 2.2).some((e) => e.t === 'caught' && e.id === 'b')); // une ombre qui ne dit pas qu'elle est éclairée : le serveur la renvoie
  ok(`La Lampe et les Ombres : clochettes, lumière, coffres, positions cachées, triches refusées ; la lampe gagne ${equilibre(Sim, 'lampe')} % des parties de robots`);
}
{ // Manches à choix : coffres, noix de coco, crabes
  const ids = ['a', 'b', 'c', 'd'], fin = (s, pick) => { while (!s.over) s.step(1 / 60, pick ? Object.fromEntries(ids.map((id) => [id, { pick: pick(s, id) }])) : {}); return s.result().scores; };
  const F = require('../party/minis/coffres'), N = require('../party/minis/cocos'), C = require('../party/minis/crabes');
  let s = new F.Sim({ ids, seed: 4 }), r = fin(s, (g, id) => ids.indexOf(id)); const total = s.qs.reduce((t, q) => t + q.v.reduce((a, b) => a + b), 0); assert.equal(Object.values(r).reduce((a, b) => a + b), total); assert.deepEqual(Object.values(fin(new F.Sim({ ids, seed: 4 }), () => 0)), [0, 0, 0, 0]); assert.deepEqual(Object.values(fin(new F.Sim({ ids, seed: 4 }), (g, id) => (id === 'a' ? 1 : 2))).slice(1), [0, 0, 0]); // seul : tout ; à plusieurs : rien ; sans choix : rien
  assert.deepEqual(Object.values(fin(new F.Sim({ ids, seed: 4 }))), [0, 0, 0, 0]);
  for (let seed = 1; seed <= 300; seed++) for (const q of new N.Sim({ ids, seed }).qs) { let at = q.from; for (const [a, b] of q.swaps) { assert(a < b && b < 4); at = at === a ? b : at === b ? a : at; } assert.equal(at, q.c); }
  s = new N.Sim({ ids, seed: 8 }); while (s.kind === 'look') s.step(1 / 60); s.qs[0].swaps.length && assert.equal(s.spots()[s.qs[0].from][0], s.qs[0].c); // la noix dessinée au bon endroit est la bonne
  for (let seed = 1; seed <= 300; seed++) for (const q of new C.Sim({ ids, seed }).qs) { assert.equal(q.crabs.filter((c) => c.red).length, q.n); assert.equal(q.l[q.c], q.n); assert(q.l.every((v) => v > 0)); for (const c of q.crabs) assert(c.at + 19 / c.s <= 8, 'un crabe n\'a pas fini de passer'); }
  for (const g of [N, C]) { r = fin(new g.Sim({ ids, seed: 3 }), (x, id) => (id === 'a' ? x.qs[x.round].c : (x.qs[x.round].c + 1) % 4)); assert(r.a > 100 * 3 - 1 && r.b === 0); }
  s = new C.Sim({ ids, seed: 3 }); s.net = 'hote'; const l = (o) => C.legal(s, 'a', { t: 'pick', m: 0, c: 1, at: .1, ...o }); assert.equal(l({}), null); while (s.kind === 'look') s.step(1 / 60); assert(l({})); for (const o of [{ at: 3 }, { at: -1 }, { at: NaN }, { c: 4 }, { c: 1.5 }, { m: 1 }, { t: 'end' }]) assert.equal(l(o), null); s.apply(l({})); s.picks[0].a = { c: 1, at: .1 }; assert.equal(l({}), null); // trop tôt, trop tard, deux fois : refusé
  ok('Chacun Son Coffre, Passe-Passe Coco, Combien de Crabes ? : bonnes réponses justes (900 manches), points, choix impossibles refusés');
}
{ // Gonfle, Pas Trop ! et La Grimpette
  const ids = ['a', 'b', 'c', 'd'], P = require('../party/minis/gonfle'), T = require('../party/minis/grimpette');
  let s = new P.Sim({ ids, seed: 2 }); while (!s.over) { const q = s.rounds[s.round]; s.step(1 / 60, { a: { press: q.n.a < q.max - 1 }, b: { press: true }, c: { press: q.n.c < 5 } }); } let r = s.result().scores; assert.deepEqual([r.a, r.b, r.c, r.d], [s.rounds.reduce((t, q) => t + q.max - 1, 0), 0, 20, 0]); for (const q of s.rounds) assert(q.warn <= q.max - 2 && q.warn >= q.max - 6 && q.max <= 29);
  s = new P.Sim({ ids, seed: 2 }); s.t = 1.5; const g = (o) => P.legal(s, 'a', { t: 'pump', m: 0, at: 1.5, ...o }); assert(g({})); assert.equal(g({}), null); for (const o of [{ at: 4 }, { at: .5 }, { m: 1 }, { m: 9 }, { at: NaN }]) assert.equal(g(o), null);
  s = new T.Sim({ ids, seed: 2 }); while (!s.over) { const o = s.nuts.find((n) => n.at > s.t && n.at - s.t < .3), i = (id) => ({ press: Math.floor(s.t * 5) !== Math.floor((s.t - 1 / 60) * 5), x: o && id === 'a' ? -o.s : 0 }); s.step(1 / 60, { a: i('a'), b: i('b') }); } assert(s.tops.a < 26, `en haut en ${s.tops.a} s`); r = s.result().scores; assert(r.a > r.b && r.b > r.c); // esquiver les noix fait gagner
  s = new T.Sim({ ids, seed: 2 }); s.t = 20; assert.equal(T.legal(s, 'a', { t: 'top', at: 20 }), null); s.p.a.y = 60; assert(T.legal(s, 'a', { t: 'top', at: 20 })); s.t = 5; assert.equal(T.legal(s, 'a', { t: 'top', at: 5 }), null);
  ok('Gonfle, Pas Trop ! et La Grimpette : ballon éclaté, tremblement avant, noix esquivées, arrivée trop rapide refusée');
}
{ // Coussins Musicaux, Chut, Il Dort !, Piment Brûlant
  const ids = ['a', 'b', 'c', 'd'], K = require('../party/minis/coussins'), D = require('../party/minis/dodo'), H = require('../party/minis/piment'), bots = { a: 'sport', b: 'sport', c: 'sport', d: 'sport' };
  for (let seed = 1; seed <= 150; seed++) { const s = new K.Sim({ ids, seed, bots }); s.rounds.forEach((q, m) => { assert.equal(q.l.length, 3 - m); q.l.forEach((c, i) => q.l.forEach((d, j) => assert(i === j || Math.hypot(c.x - d.x, c.z - d.z) > 1.7))); }); while (!s.over) s.step(1 / 60); assert.equal(s.alive.length, 1); assert.deepEqual(Object.values(s.losers).sort(), [0, 1, 2]); }
  let s = new K.Sim({ ids, seed: 1 }); s.net = 'ami'; s.apply({ t: 'sit', id: 'a', m: 0, i: 0, at: 9 }); assert.equal(s.seat('a'), 0); s.apply({ t: 'sit', id: 'b', m: 0, i: 0, at: 8.9 }); assert.equal(s.seat('a'), null); assert.equal(s.seat('b'), 0); // le premier assis garde le coussin, même si son message arrive après
  s = new K.Sim({ ids, seed: 1 }); while (!s.over) s.step(1 / 60); assert(s.t < 60.1); s = new K.Sim({ ids, seed: 1 }); s.net = 'hote'; const c = s.rounds[0].l[0]; Object.assign(s.p.a, { x: c.x, z: c.z }); s.t = s.stopAt; const a = (o) => K.legal(s, 'a', { t: 'sit', m: 0, i: 0, at: s.t, ...o }); assert.equal(a({}), null); s.t += 1; assert(a({})); assert.equal(a({ i: 7 }), null); s.p.a.x += 6; assert.equal(a({}), null);
  s = new D.Sim({ ids, seed: 3 }); const vu = new Set(); while (!s.over) for (const e of s.step(1 / 60, { a: { x: s.p.a.carry ? -1 : 1 }, b: s.nap() ? {} : { x: s.p.b.carry ? -1 : 1 } })) if (e.t === 'caught') vu.add(e.id); assert.deepEqual([...vu], ['a']); assert(s.count.b >= 2 && s.count.b > s.count.a, `${s.count.b} ${s.count.a}`); // qui s'arrête à temps n'est jamais vu
  for (let seed = 1; seed <= 200; seed++) { const n = new D.Sim({ ids, seed }).naps; n.forEach((x, i) => assert(x.open - x.yawn >= .79 && (!i || x.yawn - n[i - 1].close > 1.4))); }
  s = new D.Sim({ ids, seed: 3 }); const n0 = s.naps.find((n) => !n.fake); s.t = n0.open + .85; const q = { ...s.pose('a'), vx: 4.6 }; assert.equal(D.cheat(s, 'a', q, s.t).t, 'caught'); assert.equal(D.cheat(s, 'a', { ...q, vx: 0 }, s.t), null); assert.equal(D.legal(s, 'a', { t: 'take', at: s.t }), null); s.p.a.x = 6; assert(D.legal(s, 'a', { t: 'take', at: s.t })); s.apply({ t: 'take', id: 'a', at: s.t }); assert.equal(D.legal(s, 'a', { t: 'drop', at: s.t }), null);
  for (let seed = 1; seed <= 100; seed++) { s = new H.Sim({ ids, seed, bots }); while (!s.over) { s.step(1 / 60); for (const id of ids) assert(Math.hypot(s.p[id].x, s.p[id].z) <= 6.2); } assert.equal(ids.reduce((t, id) => t + s.burns[id], 0), 5); assert(s.t <= 60.1); }
  s = new H.Sim({ ids, seed: 1, mine: ['a'] }); s.net = 'ami'; s.holder = 'a'; s.since = 0; s.t = 2; Object.assign(s.p.a, { x: 0, z: 0 }); Object.assign(s.p.b, { x: .8, z: 0 }); assert.equal(s.step(1 / 60).find((e) => e.t === 'pass').to, 'b'); s.setWorld({ h: 0, n: 0 }, 1); assert.equal(s.holder, 'b'); s.t += 1; s.setWorld({ h: 0, n: 0 }, 1); assert.equal(s.holder, 'a'); // passe refusée : le serveur a le dernier mot
  assert(H.legal(s, 'a', { t: 'pass', to: 'b', at: s.t })); assert.equal(H.legal(s, 'b', { t: 'pass', to: 'a', at: s.t }), null); s.p.b.x = 6; assert.equal(H.legal(s, 'a', { t: 'pass', to: 'b', at: s.t }), null);
  ok('Coussins Musicaux, Chut, Il Dort !, Piment Brûlant : éliminations, coussin au premier assis, s\'arrêter à temps protège, 5 explosions, triches refusées');
}
{ // Tous aux Paniers et Gare à la Boule
  const ids = ['a', 'b', 'c', 'd'], { Sim, legal } = require('../party/minis/paniers'), B = require('../party/minis/boule');
  const l = E.LEVELS.map((v) => { let w = 0, nul = 0; for (let seed = 1; seed <= 150; seed++) { const s = new Sim({ ids, seed, bots: Object.fromEntries(ids.map((id) => [id, v])) }); while (!s.over) s.step(1 / 60); const pris = Object.keys(s.own).length; assert.equal(pris, s.pts[0] + s.pts[1] + ids.reduce((t, id) => t + s.load[id], 0)); const g = s.result().winner; w += g === 0; nul += g === null; } w = Math.round(w / 1.5); assert(w >= 38 && w <= 62 && nul < 9, `paniers ${v} : ${w} %, ${nul} nuls`); return w; });
  let s = new Sim({ ids }); s.t = 5; Object.assign(s.p.a, { x: 0, z: 0 }); s.load.c = 2; s.apply({ t: 'bump', id: 'a', to: 'c', x: 1, z: 0 }); assert.deepEqual([s.load.a, s.load.c], [1, 1]); s.apply({ t: 'bump', id: 'b', to: 'a', x: 1, z: 0 }); assert.equal(s.load.a, 1); // on vole l'adversaire, pas son équipier
  assert.equal(legal(s, 'a', { t: 'drop' }), null); s.p.a.x = -7; assert.equal(legal(s, 'a', { t: 'drop', n: 99 }).n, 1); const f = s.fruits[0]; assert.equal(legal(s, 'a', { t: 'grab', i: 0, at: 5 }), null); Object.assign(s.p.a, { x: f.x, z: f.z }); assert(legal(s, 'a', { t: 'grab', i: 0, at: 5 })); s.apply({ t: 'grab', id: 'c', i: 0 }); assert.equal(legal(s, 'a', { t: 'grab', i: 0, at: 5 }), null);
  s = new B.Sim({ ids }); while (!s.over) s.step(1 / 60); assert.equal(s.result().winner, 1); for (const id of ['b', 'c', 'd']) s.apply({ t: 'fall', id, at: 9 }); assert.equal(s.result().winner, 0); assert.equal(B.cheat(new B.Sim({ ids }), 'b', { x: 9, z: 0 }, 1).t, 'fall'); assert.equal(B.legal(new B.Sim({ ids }), 'b', { t: 'boing', x: 3, z: 0 }), null);
  ok(`Tous aux Paniers : vol, compte juste, l'équipe de gauche gagne ${l.join(' / ')} % ; Gare à la Boule : la Boule gagne ${equilibre(B.Sim, 'boule')} % des parties de robots`);
}
{ // Tous à l'Eau !, Le Coco d'Or, Rubans Fous
  const ids = ['a', 'b', 'c', 'd'], R = require('../party/minis/radeau'), O = require('../party/minis/cocodor'), F = require('../party/minis/rubans'), all = (v) => Object.fromEntries(ids.map((id) => [id, v])), fin = (s) => { while (!s.over) s.step(1 / 60); return s.result().scores; };
  for (const v of E.LEVELS) for (let seed = 1; seed <= 40; seed++) { const s = new R.Sim({ ids, seed, bots: all(v) }), r = fin(s); assert(s.t <= 50); for (const a of ids) for (const b of ids) if ((s.falls[a] || 99) > (s.falls[b] || 99) + .05) assert(r[a] > r[b]); }
  let s = new R.Sim({ ids }), last; assert.equal(s.R, 6.6); while (!s.over) { s.step(1 / 60); last = s.R; assert(s.soon <= s.R); } assert.equal(last, 3.6); assert.equal(Object.keys(s.falls).length, 4); // sans bouger, à 4 m du milieu, on tombe avec les planches
  s = new R.Sim({ ids }); s.t = 3; Object.assign(s.p.a, { x: 3.2, z: 0, dir: Math.PI / 2 }); Object.assign(s.p.b, { x: 4.4, z: 0 }); s.step(1 / 60, { a: { x: 1, press: true } }); for (let i = 0; i < 90; i++) s.step(1 / 60); assert(s.out('b') && !s.out('a')); // une bousculade près du bord met à l'eau
  s = new R.Sim({ ids }); s.t = 9.5; assert.equal(R.cheat(s, 'a', { x: 6, z: 0 }, 9.5), null); assert.equal(R.cheat(s, 'a', { x: 9, z: 0 }, 9.5).t, 'fall'); s.apply({ t: 'fall', id: 'a', at: 9 }); assert.equal(R.legal(s, 'a', { t: 'bump', to: 'b', x: 1, z: 0 }), null);

  for (let seed = 1; seed <= 25; seed++) { s = new O.Sim({ ids, seed, bots: all('zinzin') }); fin(s); const n = ids.reduce((t, id) => t + s.held[id], 0); assert(n > 46 && n <= 55.1, `${n}`); } // 35 s simples et 10 s doubles, moins le temps de l'attraper
  s = new O.Sim({ ids }); s.t = 5; const take = (id, at) => s.apply({ t: 'take', id, at }); take('a', 4); assert.equal(s.holder, 'a'); take('b', 3.9); assert.equal(s.holder, 'b'); take('c', 3.95); assert.equal(s.holder, 'b'); s.apply({ t: 'bump', id: 'd', to: 'b', x: 1, z: 0 }); assert.equal(s.holder, 'b'); s.t = 6.5; s.apply({ t: 'bump', id: 'd', to: 'c', x: 1, z: 0 }); assert.equal(s.holder, 'b'); s.apply({ t: 'bump', id: 'd', to: 'b', x: 1, z: 0 }); assert.equal(s.holder, 'd'); take('a', 1); assert.equal(s.holder, 'd'); // volé : l'heure de la première prise ne compte plus
  s = new O.Sim({ ids }); s.t = 3; assert.equal(O.legal(s, 'a', { t: 'take', at: 3 }), null); Object.assign(s.p.a, s.nut); assert(O.legal(s, 'a', { t: 'take', at: 3 })); assert.equal(O.legal(s, 'a', { t: 'take', at: 9 }), null);
  { const m = new O.Sim({ ids, mine: ['a'] }); m.net = 'ami'; m.t = 10; m.setWorld({ h: 2, s0: 1, s1: 2, s2: 3, s3: 0 }, 9.8); assert.equal(m.holder, 'c'); assert(Math.abs(m.held.c - 3.2) < 1e-9 && m.held.b === 2); }

  for (const v of E.LEVELS) for (let seed = 1; seed <= 6; seed++) { s = new F.Sim({ ids, seed, bots: all(v) }); while (!s.over) { s.step(1 / 60); for (const id of ids) assert(Math.abs(s.p[id].x) <= 8.01 && Math.abs(s.p[id].z) <= 4.61); } assert.equal(s.falls.length, 4); assert(s.t <= 4 * 17 + .1); s.falls.forEach((_, m) => assert(ids.reduce((t, id) => t + s.points(id, m), 0) <= 6)); }
  { const l = [['a', 5], ['b', 6], ['c', 6.4], ['d', 6.6]], score = (o) => { const x = new F.Sim({ ids }); for (const [id, at] of o) x.apply({ t: 'fall', id, m: 0, at }); x.t = 7; return ids.map((id) => x.points(id, 0)).join(); }; assert.equal(score(l), '0,1,2,3'); assert.equal(score(l.slice().reverse()), '0,1,2,3'); } // l'ordre des messages ne change rien
  s = new F.Sim({ ids }); s.t = 2; s.trail.b = [{ x: 0, z: 0, t: 1.5 }]; assert.equal(s.hits(s.p.a, .1, 0), 'b'); assert.equal(s.hits(s.p.a, 1, 0), null); s.trail.b[0].t = 1.99; assert.equal(s.hits(s.p.a, .1, 0), null); const f = (o) => F.legal(s, 'a', { t: 'fall', m: 0, at: 2, ...o }); assert(f({})); for (const o of [{ m: 1 }, { m: -1 }, { m: 'x' }, { at: .2 }, { at: 9 }, { at: NaN }]) assert.equal(f(o), null); s.apply(f({})); assert.equal(f({}), null);
  ok('Tous à l\'Eau !, Le Coco d\'Or, Rubans Fous : poussée à l\'eau, vol, points doubles, classement indépendant de l\'ordre des messages, triches refusées');
}
{ // Cherche, Creuse !, Bataille de Neige, Feu sur le Pont !
  const ids = ['a', 'b', 'c', 'd'], T = require('../party/minis/tresor'), N = require('../party/minis/neige'), C = require('../party/minis/canon'), all = (v) => Object.fromEntries(ids.map((id) => [id, v])), run = (s) => { while (!s.over) s.step(1 / 60); return s; };
  for (let seed = 1; seed <= 60; seed++) { const s = new T.Sim({ ids, seed }); s.loot.forEach((q, i) => { assert(Math.abs(q.x) < 7.5 && Math.abs(q.z) < 4.2); }); assert.equal(s.hidden().length, 5); }
  for (const v of E.LEVELS) for (let seed = 1; seed <= 15; seed++) { const s = run(new T.Sim({ ids, seed, bots: all(v) })); assert(s.found >= 8, `${v} ${seed} : ${s.found} trésors`); assert(s.found + 5 < s.loot.length); }
  let s = new T.Sim({ ids }), q = s.loot[0]; s.t = 5; const dig = (o) => T.legal(s, 'a', { t: 'dig', i: 0, x: q.x, z: q.z, at: 5, ...o }); s.p.a.x = q.x > 0 ? -7 : 7; assert.equal(dig({}), null); Object.assign(s.p.a, { x: q.x, z: q.z }); assert(s.heat('a') === 1 && dig({})); for (const o of [{ i: 12 }, { i: -2 }, { i: .5 }, { at: 8 }, { at: NaN }, { x: q.x + 3 }]) assert.equal(dig(o), null);
  s.apply({ t: 'dig', id: 'b', i: 0, x: q.x, z: q.z, at: 5 }); assert.equal(s.score('b'), 1); s.apply(dig({ at: 4.9 })); assert.deepEqual([s.score('a'), s.score('b')], [1, 0]); assert.equal(dig({ at: 5.1 }), null); assert.equal(s.hidden().length, 5); // le premier à l'heure le garde, et un autre trésor se cache

  const l = E.LEVELS.map((v) => { let w = 0, nul = 0; for (let seed = 1; seed <= 100; seed++) { const g = run(new N.Sim({ ids, seed, bots: all(v) })).result().winner; w += g === 0; nul += g === null; } assert(w + nul / 2 >= 38 && w + nul / 2 <= 62 && nul < 20, `neige ${v} : ${w} %, ${nul} nuls`); return w; });
  s = new N.Sim({ ids }); s.t = 5; Object.assign(s.p.a, { x: -7, z: 0, dir: Math.PI / 2 }); Object.assign(s.p.b, { x: -5, z: 0 }); Object.assign(s.p.c, { x: -2.2, z: 0 }); s.step(1 / 60, { a: { press: true } }); for (let i = 0; i < 60; i++) s.step(1 / 60); assert.deepEqual([s.pts(0), s.pts(1), s.hits[0].id], [1, 0, 'c']); // traverse l'équipier, touche l'adversaire
  s = new N.Sim({ ids }); s.t = 5; Object.assign(s.p.a, { x: -3, z: 0, dir: Math.PI / 2 }); Object.assign(s.p.c, { x: 3, z: 0 }); s.p.d.z = 4; s.step(1 / 60, { a: { press: true, aim: Math.PI / 2 } }); for (let i = 0; i < 60; i++) s.step(1 / 60); assert.equal(s.hits.length, 0); // le mur du milieu arrête la boule
  s = new N.Sim({ ids }); s.t = 5; const jet = (o) => N.legal(s, 'a', { t: 'throw', n: 1, x: s.p.a.x, z: s.p.a.z, dx: 1, dz: 0, at: 5, ...o }); assert(jet({})); for (const o of [{ dx: 5 }, { x: 8 }, { n: 0 }, { n: 1.5 }, { at: 9 }]) assert.equal(jet(o), null); s.apply(jet({})); assert.equal(jet({ n: 2, at: 5.1 }), null); assert.equal(N.legal(s, 'b', { t: 'hit', by: 'a', n: 1, at: 5 }), null); const h = { t: 'hit', by: 'a', n: 1, at: 5 }; s.apply(N.legal(s, 'c', h)); assert.equal(N.legal(s, 'c', h), null); assert.equal(N.legal(s, 'c', { ...h, n: 7 }), null);

  s = run(new C.Sim({ ids })); assert.equal(s.result().winner, 1); s = new C.Sim({ ids }); s.t = 5; const tir = (o) => C.legal(s, 'a', { t: 'fire', n: 0, x: 0, z: 0, at: 5, ...o }); assert(tir({})); assert.equal(C.legal(s, 'b', tir({})), null); for (const o of [{ n: 3 }, { x: 7 }, { at: 9 }]) assert.equal(tir(o), null); s.apply(tir({})); assert.equal(tir({ n: 1 }), null); assert.equal(C.legal(s, 'b', { t: 'hit', n: 0, at: 5 }), null); // pas touché avant que la noix tombe
  Object.assign(s.p.b, { x: 0, z: 0 }); Object.assign(s.p.c, { x: 5, z: 0 }); for (let i = 0; i < 60; i++) s.step(1 / 60); assert.deepEqual([s.hearts('b'), s.hearts('c')], [1, 2]); for (const id of ['b', 'c', 'd']) for (const n of [5, 6]) s.apply({ t: 'hit', id, n }); assert.equal(s.result().winner, 0); assert(s.out('b') && s.score('a') === 6);
  ok(`Cherche, Creuse ! : détecteur, trésor au premier ; Bataille de Neige : l'équipe de gauche gagne ${l.join(' / ')} % ; Feu sur le Pont ! : le Canonnier gagne ${equilibre(C.Sim, 'canon')} % des parties de robots`);
}
{ // Boutique et objets
  const de = (g, l) => { g.roll = () => l.shift(); }, pret = (o = {}) => { const g = partie(), p = g.p(g.s.wait.id), q = g.s.players.find((x) => x !== p); g.s.crown = 34; Object.assign(p, { pos: 0, coins: 10, items: [] }, o); return { g, p, q }; }, use = (g, p, item, target) => g.act(p.id, { item, target });
  const stand = board.cases.findIndex((c, i) => c.type === 'boutique' && board.cases.some((x) => x.next.length === 1 && x.next[0] === i)), avant = board.cases.findIndex((x) => x.next.length === 1 && x.next[0] === stand);
  let g = partie(), { p } = avance(g, avant, 2, (x) => { x.coins = 6; g.s.crown = 34; }); assert.equal(g.s.wait.t, 'shop'); assert.deepEqual(g.s.wait.items, ['miel', 'bulle', 'piment', 'balle']); assert.equal(g.act(p.id, { item: 'trio' }), null); assert.equal(g.act(p.id, {}), null); g.act(p.id, { item: 'piment' }); assert.deepEqual([p.items.join(), p.spent, p.pos !== stand], ['piment', 5, true]); // en passant, sans perdre de pas
  g = partie(); ({ p } = avance(g, avant, 1, (x) => { x.items = ['miel', 'miel', 'bulle']; x.coins = 90; g.s.crown = 34; })); assert.notEqual(g.s.wait.t, 'shop'); g = partie(); ({ p } = avance(g, avant, 1, (x) => { x.coins = 2; g.s.crown = 34; })); assert.notEqual(g.s.wait.t, 'shop'); // sac plein ou trop pauvre
  let o = pret({ items: ['piment', 'trio'] }); assert.equal(use(o.g, o.p, 'miel'), null); assert(use(o.g, o.p, 'piment')); assert.equal(use(o.g, o.p, 'trio'), null); de(o.g, [4]); let e = o.g.act(o.p.id, {}).find((x) => x.t === 'dice'); assert.deepEqual([e.n, e.plus, o.p.items.join()], [7, 3, 'trio']); // un seul objet par tour
  o = pret({ items: ['trio'] }); use(o.g, o.p, 'trio'); de(o.g, [10, 9, 8]); e = o.g.act(o.p.id, {}).find((x) => x.t === 'dice'); assert.deepEqual([e.n, e.dice], [27, [10, 9, 8]]);
  o = pret({ items: ['orage'] }); o.q.shield = true; e = use(o.g, o.p, 'orage')[0]; assert.equal(e.hits.length, 2); assert.deepEqual(e.blocked, [o.q.id]); assert(!o.q.shield && !o.q.slow && !o.p.slow); const v = o.g.p(e.hits[0]); o.g.ask('roll', v.id); de(o.g, [9]); e = o.g.act(v.id, {}).find((x) => x.t === 'dice'); assert.deepEqual([e.n, e.slow, v.slow], [3, true, false]);
  o = pret({ items: ['abeille', 'abeille'] }); o.q.coins = 4; assert.equal(use(o.g, o.p, 'abeille'), null); assert.equal(use(o.g, o.p, 'abeille', o.p.id), null); use(o.g, o.p, 'abeille', o.q.id); assert.deepEqual([o.p.coins, o.q.coins], [14, 0]); o.g.ask('roll', o.p.id); o.q.coins = 9; o.q.shield = true; use(o.g, o.p, 'abeille', o.q.id); assert.deepEqual([o.p.coins, o.q.coins, o.q.shield], [14, 9, false]);
  o = pret({ items: ['balle'] }); o.g.s.players.filter((x) => x !== o.p).forEach((x, i) => { x.pos = 5 + i; }); e = use(o.g, o.p, 'balle')[0]; assert.equal(o.g.p(e.target).pos, 0); assert(o.p.pos >= 5); assert.equal(o.p.steps, 0);
  o = pret({ items: ['bulle', 'bulle', 'miel'] }); use(o.g, o.p, 'bulle'); assert(o.p.shield); o.g.ask('roll', o.p.id); assert.equal(use(o.g, o.p, 'bulle'), null); o.p.pos = 2; use(o.g, o.p, 'miel'); assert.deepEqual(o.g.s.honey, [{ at: 2, by: o.p.id }]);
  const colle = (who, shield) => { const h = partie(), z = h.p(h.s.wait.id); h.s.honey = [{ at: 2, by: who === 'moi' ? z.id : 'zz' }]; avance(h, 1, 3, (x) => { x.shield = shield; h.s.crown = 34; }); return [z.pos, z.shield, h.s.honey.length]; }; assert.deepEqual([colle('autre', false), colle('autre', true), colle('moi', false)], [[2, false, 0], [4, false, 0], [4, false, 1]]); // collé, protégé, ou son propre miel
  const vieux = JSON.parse(JSON.stringify(partie().s)); delete vieux.honey; delete vieux.shop; for (const x of vieux.players) { delete x.items; delete x.shield; delete x.slow; } g = new E.Party({ board, state: vieux }); assert.deepEqual(g.p(g.s.wait.id).items, []); assert(g.act(g.s.wait.id, {})); // partie enregistrée avant les objets
  const T = require('./party-simu'), vus = {}; for (const rounds of [8, 15]) { const s = T.serie({ n: 300, rounds, levels: ['zinzin', 'sport', 'sport', 'tranquille'], watch: (h, ev) => { for (const x of ev) if (x.t === 'use') vus[x.item] = (vus[x.item] || 0) + 1; for (const x of h.s.players) assert(x.coins >= 0 && x.items.length <= 3); assert.equal(new Set(h.s.honey.map((x) => x.at)).size, h.s.honey.length); } }); assert(s.seats.every((x) => x > .17 && x < .33)); } for (const x in E.CFG.items) assert(vus[x] > 60, `${x} jamais utilisé par les robots`);
  ok(`boutique et objets : achat en passant, un objet par tour, bulle, miel, choix interdits refusés, anciennes parties lisibles ; en 600 parties les robots utilisent ${Object.entries(vus).map(([a, b]) => `${a} ${b}`).join(', ')}`);
}
{ // Les dix surprises et le cadeau de la Zinzin finale
  const K = board.couronnes.at(-1), force = (what, avant = () => {}) => { const g = partie(), p = g.p(g.s.wait.id), l = g.s.players; g.s.crown = K; l.forEach((x, i) => { x.pos = i; x.coins = 10 + i; x.crowns = i; }); const pick = g.pick.bind(g); avant(g, p, l.filter((x) => x !== p)); g.pick = (a) => (a === undefined ? a : a.includes('pluie') || a.includes('tresor') ? (assert(a.includes(what), `${what} non proposée`), what) : pick(a)); const avantC = l.map((x) => x.coins), ev = []; g.surprise(p, ev); return { g, p, l, e: ev[0], d: Object.fromEntries(l.map((x, i) => [x.id, x.coins - avantC[i]])), ev }; };
  assert.equal(E.SURPRISES.length, 10); for (const what of E.SURPRISES) { const { g, l, e } = force(what, (h, p, o) => { o[0].items = ['miel']; }); assert.equal(e.what, what); assert.deepEqual(l.map((x) => x.crowns), [0, 1, 2, 3], `${what} touche aux Couronnes gagnées`); assert(board.couronnes.includes(g.s.crown)); }
  let o = force('pluie'); assert.deepEqual(Object.values(o.d), [4, 4, 4, 4]); o = force('couronne'); assert.notEqual(o.g.s.crown, K); o = force('cadeau'); assert.equal(o.e.target, o.l[0].id); assert.equal(o.d[o.e.target], 8); o = force('tresor'); assert.equal(o.d[o.p.id], 8); o = force('mouette', (g, p) => { p.coins = 3; }); assert.deepEqual([o.p.coins, o.e.n], [0, 3]);
  o = force('partage'); assert.deepEqual([o.e.from, o.e.target, o.d[o.e.from], o.d[o.e.target]], [o.l[3].id, o.l[0].id, -3, 3]); o = force('boite'); assert.deepEqual(o.p.items, [o.e.item]); o = force('echange', (g, p, q) => { p.items = ['trio']; q.forEach((x) => { x.items = ['miel', 'bulle']; }); }); assert.deepEqual([o.p.items, o.g.p(o.e.target).items], [['miel', 'bulle'], ['trio']]);
  o = force('vent', (g) => { g.s.honey = [{ at: 2, by: 'zz' }]; }); for (const x of o.l) { const [a, b] = o.e.moves[x.id]; assert(board.cases[o.l.indexOf(x)].next.includes(a) && board.cases[a].next.includes(b)); assert.equal(x.pos, b); assert.equal(x.steps, 0); } assert.equal(o.g.s.honey.length, 1); o = force('toucan'); assert.equal(E.distances(board, o.p.pos)[K], 4);
  const tirees = (avant) => { let l; const g = partie(), p = g.p(g.s.wait.id); avant(g, p); const pick = g.pick.bind(g); g.pick = (a) => { if (a.includes('pluie')) l = a; return pick(a); }; g.surprise(p, []); return l; }; assert.deepEqual(tirees((g, p) => { g.s.crown = K; p.coins = 0; g.s.players.forEach((x) => { x.coins = 0; }); p.items = ['miel', 'miel', 'miel']; }), ['pluie', 'couronne', 'echange', 'vent', 'tresor', 'toucan']); // rien d'inutile
  const finale = (rounds, sac = []) => { const g = new E.Party({ board, rounds, seed: 4, players: ['a', 'b', 'c', 'd'].map((id, i) => ({ id, racer: i, bot: 'sport' })) }); let ev; while (g.s.wait.t !== 'gift') { const w = g.s.wait; if (g.s.round === rounds - 3) g.s.players.forEach((x) => { x.items = sac.slice(); }); ev = w.t === 'mini' ? g.miniResult(w.kind === 'solo' ? { scores: { a: 4, b: 3, c: 2, d: 1 } } : { winner: 0 }) : g.act(w.id, g.botAct()); } return { g, ev, p: g.p(g.s.wait.id) }; };
  for (const r of E.CFG.rounds) { const { g, ev, p } = finale(r), R = g.ranking(), c = p.coins; assert.equal(g.s.round, r - 2); assert.equal(R.find((x) => x.id === p.id).place, Math.max(...R.map((x) => x.place))); assert.equal(ev.at(-1).last, p.id); assert.equal(g.act(p.id, { what: 'orage' }), null); assert(g.act(p.id, g.auto())); assert.equal(p.coins, c + 10); assert.deepEqual([g.s.wait.t, g.s.wait.id], ['roll', g.s.order[0]]); }
  let f = finale(8); f.g.act(f.p.id, { what: 'trio' }); assert(f.p.items.includes('trio')); f = finale(8, ['miel', 'miel', 'miel']); if (f.p.items.length === 3) assert.deepEqual(f.g.s.wait.options, ['pieces']);
  const T = require('./party-simu'), S4 = Array(4).fill('sport'), vus = {}; let dons = 0; const s = T.serie({ n: 1000, rounds: 12, levels: S4, watch: (g, ev) => { for (const x of ev) { if (x.t === 'surprise') vus[x.what] = (vus[x.what] || 0) + 1; if (x.t === 'gift') dons++; } for (const x of g.s.players) assert(x.coins >= 0 && x.items.length <= 3 && x.crowns >= x.bought); } }); assert.equal(dons, 1000); for (const k of E.SURPRISES) assert(vus[k] > 500, `${k} trop rare : ${vus[k]}`); assert(s.last > .12 && s.last < .25, `dernier : ${s.last}`);
  ok(`dix surprises, aucune ne touche aux Couronnes gagnées ; cadeau au dernier une fois par partie ; le dernier à mi-partie gagne ${Math.round(s.last * 100)} % des parties`);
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
  const T = 'tranquille', r = serie({ n: 2000, rounds: 12, levels: ['zinzin', T, T, T] }), s = serie({ n: 2000, rounds: 12, levels: ['sport', 'sport', 'sport', 'sport'] }), q = serie({ n: 2000, rounds: 12, levels: ['zinzin', T, T, T], skills: Array(4).fill('sport') });
  assert(r.wins[0] > .4 && r.wins[0] < .92); assert(q.wins[0] > .27 && q.wins[0] < .45, `plateau seul ${q.wins[0]}`); assert(s.seats.every((x) => x > .2 && x < .3)); ok(`un robot Zinzin bat 3 robots Tranquille dans ${Math.round(r.wins[0] * 100)} % des parties, ${Math.round(q.wins[0] * 100)} % à adresse égale aux mini-jeux ; jouer en premier n'avantage pas`);
}
(async () => { // Adresses du serveur
  const http = require('http'), kart = require('../server/kart'), party = require('../server/party'), s = http.createServer((q, a) => { const u = q.url.split('?')[0]; if (!kart.http(q, a, u) && !party.http(q, a, u)) { a.writeHead(418); a.end(); } }); await new Promise((r) => s.listen(0, r));
  const get = (p) => new Promise((r) => http.get({ port: s.address().port, path: p }, (x) => { x.resume(); r(x.statusCode); }));
  assert.deepEqual(await Promise.all(['/party', '/party/', '/party/js/boards.js', '/party/..%2fserver%2fdb.js', '/party/PLAN.md', '/party/party.webmanifest', '/party/img/affiche.webp', '/party/img/apercu.jpg', '/party/img/icone-180.png', '/partyx', '/kart', '/kart/', '/kart/js/models.js', '/kart/img/ciel1.jpg', '/kart/..%2fpackage.json', '/kart/%'].map(get)), [302, 200, 200, 404, 404, 200, 200, 200, 200, 418, 302, 200, 200, 200, 404, 404]);
  ok('serveur : /party/ et /kart/ répondent, rien d\'autre n\'est visible'); console.log('Zinzin Party : tous les tests passent'); process.exit(0);
})().catch((e) => { console.error('✘', e.message); process.exit(1); });
