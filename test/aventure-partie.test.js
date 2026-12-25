'use strict';
/* Les objets de Zinzin Aventure (étape C5) et la solidité de chaque niveau. */
const assert = require('assert'), fs = require('fs'), path = require('path'), { CFG, World, Player } = require('../shared/aventure'), { Partie, REGLES, verifier, lire, LEGENDE } = require('../shared/aventure-partie'), robot = require('./aventure-robot'); const ok = (t) => console.log('✔ ' + t);
const D = (fais, jusqua) => ({ fais, jusqua }), T = (jusqua) => ({ fais: (i) => ({ power: i % 30 === 0 }), jusqua }); // T : tirer jusque-là
const HAUTE = { eau: 'haute' }, BASSE = { eau: 'basse' }, corde = (n) => ({ corde: n }), COMBAT = { fais: require('./aventure-lutteur').pincetout, jusqua: (g) => g.combat.won, max: 60 * 60 };
/* Pour chaque niveau : les étapes du chemin direct, et celles d'un parcours complet (voir parcours, dans aventure-robot.js). */
const PLANS = {
  '1-1': { direct: [25, 41, 60, 80, 100, 115, 130, 144, 161, 178, 192, 212], haut: [222, 9], tout: [25, 41, [46, 9], 60, 80, { toboggan: 'A' }, [20, 5], { saut: 12 }, [20, 5], [34, 8], { toboggan: 'B' }, 130, 144, 161, 176, 185, [187, 11], 192, 212] },
  '1-2': { direct: [18, HAUTE, 38, 50, BASSE, 72, 97, 115, HAUTE, 130, [143, 8], [152, 6], [161, 7], 172, 186, [198, 9], [190, 10], [198, 14], 205, 213], haut: [221, 25],
    tout: [18, HAUTE, [33, 10], 50, BASSE, 75, 97, 104, { toboggan: 'A' }, HAUTE, [22, 12], { toboggan: 'B' }, { plonge: 122 }, [120, 2], [128, 2], HAUTE, 134, [143, 8], [152, 6], [161, 7], 172, 186, [198, 9], [190, 10], [198, 14], [206, 13], [198, 14], 205, 213] },
  '1-3': { direct: [23, 33, corde(1), 48, 56, corde(2), corde(3), 81, [96, 6], 109, 127, [136, 6], 157, 184, 199, 209], haut: [222, 9],
    tout: [23, 33, [28, 10], 33, corde(1), 48, 56, corde(2), corde(3), 81, { toboggan: 'A' }, [13, 9], { toboggan: 'B' }, 127, [112, 6], [109, 6], [100, 2], [106, 5], 109, 127, [136, 6], 157, 184, [186, 14], corde(4), [201, 15], 209] },
  '1-F': { direct: [20, 36, 54, [61, 8], [68, 8], [78, 10], [88, 11], [100, 8], 105], tout: [20, [27, 3], [33, 6], 36, 54, [61, 8], BASSE, [66, 2], [57, 2], [66, 2], [71, 3], [78, 10], [88, 11], [92, 15], [94, 9], [100, 8], 105, COMBAT] },
  ennemis: { direct: [25, 46, 60, 70, 88, 100, 112], tout: [25, [39, 7], 46, [56, 7], 70, 88, 100, [106, 7], 112] },
  objets: { direct: [27, 50, 74, 86], tout: [27, 31.5, { plonge: 33 }, [33, 2], 36, [42, 9], 50, { toboggan: 'A' }, [21, 7], { toboggan: 'A' }, 74, 86] },
  piment: { direct: [22, 40, 55, 68, 75, 96, 113], tout: [[9, 2], { pose: true }, 16, { pose: true }, D({ x: 1, power: true }, (g) => g.p.x > 21), 24, { pose: true }, { attends: 60 }, D({ x: 1, power: true }, (g) => g.bag.has(1)), D({ x: -1 }, (g) => g.p.x < 25), { pose: true }, 40, D({ x: 1 }, (g) => g.foes.list[0].x - g.p.x < 3.5), D({ x: 1, power: true }, (g) => g.foes.list[0].dead), { pose: true }, 68, 74, { pose: true }, D({ x: 1 }, (g) => g.p.x > 77.6), D({ x: 1, jump: true }, (g) => g.p.vy < -6), D({ x: 1, power: true }, (g) => g.bag.has(2)), { pose: true }, [95, 2], { pose: true }, D({ x: 1, power: true }, (g) => !g.p.rush && g.p.hot), { attends: 62 }, D({ x: 1, power: true }, (g) => g.bag.has(3)), D({ x: -1 }, (g) => g.p.x < 96), { pose: true }, 113] },
  miel: { direct: [14, 21, 29, 42, 55, 70, 80, 95, 104], tout: [[8, 2], { pose: true }, 17, D({ x: 1 }, (g) => g.p.x > 19.5), D({ x: 1, jump: true }, (g) => g.p.cling === 1), D({ x: 1 }, (g) => g.p.ground), { pose: true }, 31, { pose: true }, D({ x: 1 }, (g) => g.p.x > 33.5), D({ x: 1, jump: true }, (g) => g.p.cling === 2), D({ x: 1 }, (g) => g.p.x > 50), D({ down: true }, (g) => g.p.ground), 57, { pose: true }, D({ x: 1, jump: true }, (g) => g.p.cling === 1), D({ x: 1 }, (g) => g.bag.has(2)), D({ x: 1 }, (g) => g.p.x > 63), { pose: true }, D({ x: 1 }, (g) => g.foes.list[0].x - g.p.x < 5.5), D({ power: true }, (g) => g.foes.list[0].slow > 0), 95, { pose: true }, D({ x: 1 }, (g) => g.p.x > 96), D({ x: 1, jump: true }, (g) => g.p.cling === 1), D({ x: 1 }, (g) => g.p.y > 12.4), D({ x: -1 }, (g) => g.bag.has(3)), D({ down: true }, (g) => g.p.ground), 104] },
  bulle: { direct: [18, 36, 50, 60, 90], tout: [[8, 2], { pose: true }, 22, { pose: true }, D({ jump: true }, (g) => g.p.vy < 2), D({ power: true }, (g) => g.bag.has(1)), { pose: true }, 36, { pose: true }, D({ x: 1 }, (g) => g.p.x > 38.8), D({ x: 1, power: true }, (g) => g.p.bubble), D({ x: 1, down: true }, (g) => g.bag.has(2)), D({ x: 1 }, (g) => g.p.x > 54.8), D({ x: 1, jump: true }, (g) => g.p.ground && g.p.x > 56), 69, { pose: true }, D({ jump: true }, (g) => g.p.vy < 2), D({ power: true }, (g) => g.p.y > 9.3), { pose: true }, D({ x: 1 }, (g) => g.p.x > 70.8), D({ x: 1, jump: true }, (g) => g.p.vy < 2), D({ x: 1, power: true }, (g) => g.p.x > 77), D({}, (g) => g.p.y > 16.2 || !g.p.bubble), { pose: true }, [78, 16], 90] },
  balle: { direct: [36, 49, 66, 72, 97, 123], tout: [[8, 2], { pose: true }, 13, { pose: true }, T((g) => g.foes.list[0].dead), 20, { pose: true }, T((g) => g.foes.list[1].dead), 37, { pose: true }, T((g) => g.pressed.size === 1), 49, [57, 2], [69, 2], { pose: true }, T((g) => g.pressed.size === 2), 83, [91, 2], [84, 2], [101, 2], { pose: true }, T((g) => g.foes.list[2].dead), 106, { pose: true }, T((g) => g.foes.list[3].dead), [118, 2], [101, 2], 123] },
  essai: { direct: [60, 86, 96, 103, 113, 121, 129, 139, 144, 150], tout: [60, 86, [89, 5], [93, 8], [89, 11], [92, 14], 103, 113, [120, 6], 129, 139, 144, 150, [174, 13]] },
};
/* Petit niveau : dessin en lignes, complété par un sol. */
const niveau = (rows, more = {}) => { const w = Math.max(...rows.map((r) => r.length), 24); return { id: 't', rows: [...Array(8).fill('.'.repeat(w)), ...rows.map((r) => r.padEnd(w, '.')), '#'.repeat(w), '#'.repeat(w)], ...more }; };
const run = (g, n, inp = {}) => { const ev = []; for (let i = 0; i < n; i++) for (const e of g.step(typeof inp === 'function' ? inp(i) : inp)) ev.push({ ...e, i }); return ev; }, has = (ev, t) => ev.some((e) => e.t === t), of = (ev, t) => ev.filter((e) => e.t === t);

{ // Tambour
  const top = (inp) => { const g = new Partie(niveau(['@', '.', '.', '...T'].map((r, i) => i === 0 ? '...@' : i === 3 ? '...T' : '....'))); let y = 0, hit = null; const ev = []; for (let i = 0; i < 160; i++) { ev.push(...g.step(inp(i, g, hit))); if (hit === null && has(ev, 'tambour')) hit = i; if (hit !== null && of(ev, 'tambour').length < 3 && i < hit + 45) y = Math.max(y, g.p.y); } return [y - 3, ev]; };
  const [low] = top(() => ({})), [early, e1] = top((i, g, hit) => ({ jump: hit === null && g.p.y < 4 })), [late, e2] = top((i, g, hit) => ({ jump: hit !== null && i > hit + 3 && i < hit + 20 })), [dive] = top((i) => ({ down: i === 3 }));
  assert(Math.abs(low - 5) < .15, 'normal ' + low); for (const h of [early, late, dive]) assert(Math.abs(h - 7) < .2, 'fort ' + [early, late, dive]); assert(!has(e2, 'vrille') && of(e1, 'tambour')[0].fort); ok(`tambour : ${low.toFixed(1)} cases, ${early.toFixed(1)} en appuyant juste avant, ${late.toFixed(1)} juste après, ${dive.toFixed(1)} au plongeon`);
}
{ // Caisses
  let g = new Partie(niveau(['XX', '..', '..', '@.'])); let ev = run(g, 40, { jump: true }); assert.equal(of(ev, 'caisse').length, 1); assert.equal(g.coins, REGLES.crate); assert(g.world.tile(0, 5) === undefined && g.world.tile(1, 5));
  assert.equal(g.level.rows[8][0], 'X', "le niveau d'origine ne change pas");
  g = new Partie(niveau(['.@', '..', '..', '.X', '.X'])); run(g, 30); assert.equal(g.p.y, 4, 'on marche sur une caisse'); ev = run(g, 60, (i) => ({ jump: i < 10, down: i > 20 })); assert(has(ev, 'plouf') && of(ev, 'caisse').length === 1 && g.p.y === 3); ok('caisse : cassée par-dessous ou au plongeon, une à la fois, solide sinon');
}
{ // Pièces, cœurs, trou, lanterne, Clochettes
  const g = new Partie(niveau(['@.oooo..1.L.2..3'], {})); g.hearts = 1; g.coins = 47; let ev = run(g, 60, { x: 1 }); assert.equal(of(ev, 'piece').length, 4); assert.equal(g.coins, 51); assert.equal(g.hearts, 2); assert.equal(of(ev, 'coeur').length, 1);
  run(g, 30, { x: 1 }); assert.deepStrictEqual(g.bells(), ['gardée', 'prise', null].map((v, i) => i === 1 ? g.bells()[1] : v)); assert.equal(g.hearts, 3); assert.equal(g.check.x, 10.5); run(g, 20, { x: 1 }); assert.equal(g.bells()[1], 'prise');
  const coins = g.coins; for (let i = 0; i < 3; i++) { assert.equal(g.hearts, 3 - i); g.p.y = -9; ev = run(g, 1); assert(has(ev, 'aie') && has(ev, 'trou')); } assert(has(ev, 'perdu')); assert.equal(g.p.x, 10.5); assert.equal(g.hearts, 3); assert.deepStrictEqual(g.bells(), ['gardée', null, null]); assert.equal(g.coins, coins);
  run(g, 60, { x: 1 }); assert.equal(g.bells()[1], 'prise'); ok('pièces, cœur rendu à 50, lanterne qui garde les Clochettes ; à 0 cœur, retour à la lanterne');
}
{ // Une caisse cassée n'est jamais un sol sûr ; les caisses reviennent vides
  const g = new Partie(niveau(['....', '..X.', '@.#.'])); g.p.x = 2.5; g.p.y = 4.2; g.p.ground = false; run(g, 30); assert.equal(g.p.y, 4); assert(g.p.safe.y === 2); run(g, 50, (i) => ({ jump: i < 8, down: i > 14 })); assert.equal(g.p.y, 3); assert.equal(g.coins, 3); for (let i = 0; i < 3; i++) { g.p.y = -9; run(g, 1); } assert(g.world.tile(2, 3)); g.p.x = 2.5; g.p.y = 4.2; g.p.ground = false; run(g, 90, (i) => ({ down: i === 3 })); assert.equal(g.coins, 3, 'payée une seule fois'); ok('une caisse ne sert ni de sol sûr, ni de réserve de pièces');
}
{ // Coffres
  const g = new Partie(niveau(['@..K...p........'])); let ev = run(g, 70, { x: 1 }); assert.equal(g.coins, 10); assert.equal(g.power, 'piment'); assert.equal(of(ev, 'coffre').length, 2); run(g, 60, { x: 1 }); g.power = null; run(g, 1); assert.equal(g.opened.size, 1); ev = run(g, 200, { x: -1 }); assert.equal(g.power, 'piment'); assert.equal(g.coins, 10); ok('coffres : pièces une seule fois, pouvoir retrouvé si on le perd');
}
{ // Toboggan et gong
  const cave = { rows: ['##########', '#........#', '#........#', '#........#', '#A..2....#', '##########'] }, level = niveau(['@...A..1...3...G'], { salles: { grotte: cave } }), g = new Partie(level); assert.deepStrictEqual(verifier(level), []);
  while (g.p.x < 4.3) g.step({ x: 1 }); run(g, 15); let ev = run(g, 60, { down: true }); assert(has(ev, 'toboggan') && has(ev, 'salle') && has(ev, 'sortie')); assert.equal(g.room, 'grotte'); assert.equal(of(ev, 'toboggan').length, 1, 'le bouton tenu ne repart pas aussitôt'); run(g, 50, { x: 1 }); assert(g.bag.has(2)); while (g.p.x > 1.7) g.step({ x: -1 }); run(g, 12); run(g, 60, { down: true }); assert.equal(g.room, 'principale'); assert(Math.abs(g.p.x - 4.5) < .1);
  ev = run(g, 200, { x: 1 }); assert.deepStrictEqual(g.done, { gong: 0, coins: 5 }); assert.deepStrictEqual(g.bells(), ['gardée', 'gardée', 'gardée']); const t = g.time; run(g, 30, { x: 1 }); assert.equal(g.time, t); assert.equal(of(ev, 'fin').length, 1);
  const hit = (y) => { const h = new Partie(level); h.p.x = 14.9; h.p.y = y; h.p.vx = 8; h.p.ground = false; run(h, 4, { x: 1 }); return h.done.coins; }; assert.deepStrictEqual([2, 3.6, 5, 6.6, 8, 12].map(hit), [5, 10, 20, 30, 50, 50]); ok('toboggan aller et retour, sans perdre la Clochette ; gong : 5, 10, 20, 30, 50 pièces');
}
{ // Le vérificateur de niveau voit les erreurs
  const bad = verifier(niveau(['@..A..?..1..2'])); for (const w of ['gong', 'Clochette 3', 'toboggan A', 'inconnu']) assert(bad.some((b) => b.includes(w)), w); ok('le vérificateur signale un niveau mal écrit');
}
{ // Tous les niveaux : le chemin direct, sans pouvoir, puis un vrai parcours avec les trois Clochettes, sans jamais être touché
  const dir = path.join(__dirname, '../aventure/niveaux'), page = fs.readFileSync(path.join(__dirname, '../aventure/index.html'), 'utf8'), files = fs.readdirSync(dir); assert.deepStrictEqual(files.map((f) => f.slice(0, -3)).sort(), Object.keys(PLANS).sort(), 'un niveau sans plan de robot');
  for (const f of files) {
    const level = require(path.join(dir, f)), plan = PLANS[level.id]; assert.equal(f, level.id + '.js'); assert.deepStrictEqual(verifier(level), [], f); assert(page.includes(`niveaux/${f}`), `${f} n'est pas dans index.html`);
    const r = robot({ ...level, end: undefined }, { goals: plan.direct, stop: !!level.boss }); assert(r.ok, `${level.id} : bloqué vers ${r.far}`); const g = new Partie(level); for (const c of r.path) for (let i = 0; i < r.PAS; i++) { g.power = null; assert(!has(g.step(c), 'aie')); } run(g, 30, { x: 1 }); // sans pouvoir, même en passant devant un coffre
    if (level.boss) for (let i = 0; i < 6000 && !g.done; i++) { g.power = null; assert(!has(g.step(COMBAT.fais(i, g)), 'aie')); } // puis le combat
    assert(g.done, level.id + ' : le gong'); assert.equal(g.hearts, 3);
    const q = robot.parcours(level, plan.tout); assert(q.game.done, level.id); assert.deepStrictEqual(q.game.bells(), ['gardée', 'gardée', 'gardée'], `${level.id} : les Clochettes`); for (const t of ['aie', 'touche', 'trou']) assert(!has(q.events, t), `${level.id} : ${t}`);
    const again = new Partie(level); for (const [c, n] of q.moves) for (let i = 0; i < n; i++) again.step(c); assert.deepStrictEqual([again.p.x, again.p.y, again.coins, again.done], [q.game.p.x, q.game.p.y, q.game.coins, q.game.done]);
    ok(`niveau « ${level.name} » : ${r.seconds.toFixed(0)} s par le chemin direct, ${q.seconds.toFixed(0)} s avec les 3 Clochettes, 3 cœurs intacts`);
    if (level.boss) { const L = lire(level), w = level.rows[0].length; assert.equal(L.lanterns.length, 1); assert(!level.signs && L.hearts.length === 1 && w >= 120 && w <= 200); ok(`forteresse « ${level.name} » : ${w} cases, une lanterne juste avant le combat, un cœur dans la salle`); }
    else if (level.monde) { // un niveau de l'aventure
      const L = lire(level), w = level.rows[0].length; assert(!level.signs, 'aucun texte'); assert.equal(L.lanterns.length, 2); assert(Object.keys(level.salles).length >= 1); assert(w >= 200 && w <= 280, 'longueur ' + w); const t = robot(level, { goals: [...plan.direct, plan.haut], stop: true }), h = new Partie(level); assert(t.ok); for (const c of t.path) run(h, t.PAS, c); run(h, 20, { x: 1 }); assert.equal(h.done && h.done.coins, 50, 'le plus haut gong'); ok(`niveau « ${level.name} » : ${w} cases, 2 lanternes, une salle secrète, aucun texte, gong du haut possible`);
    }
  }
}
{ // Au hasard : jamais de plantage, compteurs toujours cohérents
  let a = 7; const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; const level = require('../aventure/niveaux/objets'); let slides = 0, crates = 0;
  for (let k = 0; k < 60; k++) { const g = new Partie(level), L = g.map; const from = [L.start, ...L.lanterns, ...L.slides, ...L.chests], s = from[k % from.length]; g.enter(s); let c = {}; for (let i = 0; i < 2400 && !g.done; i++) { if (i % 8 === 0) c = { x: [-1, 0, 1, 1][Math.floor(rnd() * 4)], jump: rnd() < .5, down: rnd() < .2 }; const ev = g.step(c); slides += of(ev, 'salle').length; crates += of(ev, 'caisse').length; assert(g.hearts >= 1 && g.hearts <= 3 && Number.isFinite(g.p.x + g.p.y) && g.p.y > -5); for (const n of g.bag) assert(!g.kept.has(n)); } }
  assert(slides > 10 && crates > 10); ok(`40 minutes de jeu au hasard : ${slides} toboggans, ${crates} caisses, aucun problème`);
}
console.log('Objets de Zinzin Aventure : tous les tests passent');
