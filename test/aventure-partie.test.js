'use strict';
/* Les objets de Zinzin Aventure (étape C5) et la solidité de chaque niveau. */
const assert = require('assert'), fs = require('fs'), path = require('path'), { CFG, World, Player } = require('../shared/aventure'), { Partie, REGLES, verifier, lire, LEGENDE } = require('../shared/aventure-partie'), robot = require('./aventure-robot'); const ok = (t) => console.log('✔ ' + t);
const PLANS = require('./aventure-plans'), lutteurs = require('./aventure-lutteur');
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
  const seuls = process.argv.slice(2); for (const f of files) { // node test/aventure-partie.test.js 3- : seulement les niveaux qui commencent ainsi
    if (seuls.length && !seuls.some((k) => f.startsWith(k))) continue;
    const level = require(path.join(dir, f)), plan = PLANS[level.id]; assert.equal(f, level.id + '.js'); assert.deepStrictEqual(verifier(level), [], f); assert(page.includes(`niveaux/${f}`), `${f} n'est pas dans index.html`);
    const r = robot({ ...level, end: undefined }, { goals: plan.direct, stop: !!level.boss }); assert(r.ok, `${level.id} : bloqué vers ${r.far}`); const g = new Partie(level); for (const c of r.path) for (let i = 0; i < r.PAS; i++) { g.power = null; assert(!has(g.step(c), 'aie')); } run(g, 30, { x: 1 }); // sans pouvoir, même en passant devant un coffre
    if (level.boss) for (let i = 0; i < 6000 && !g.done; i++) { g.power = null; assert(!has(g.step(lutteurs[level.boss.machine](i, g)), 'aie')); } // puis le combat
    assert(g.done, level.id + ' : le gong'); assert.equal(g.hearts, 3);
    const q = robot.parcours(level, plan.tout); assert(q.game.done, level.id); assert.deepStrictEqual(q.game.bells(), ['gardée', 'gardée', 'gardée'], `${level.id} : les Clochettes`); for (const t of ['aie', 'touche', 'trou']) assert(!has(q.events, t), `${level.id} : ${t}`);
    const again = new Partie(level); for (const [c, n] of q.moves) for (let i = 0; i < n; i++) again.step(c); assert.deepStrictEqual([again.p.x, again.p.y, again.coins, again.done], [q.game.p.x, q.game.p.y, q.game.coins, q.game.done]);
    ok(`niveau « ${level.name} » : ${r.seconds.toFixed(0)} s par le chemin direct, ${q.seconds.toFixed(0)} s avec les 3 Clochettes, 3 cœurs intacts`);
    if (level.boss) { const L = lire(level), w = level.rows[0].length; const fin = level.id === '6-F'; assert.equal(L.lanterns.length, fin ? 2 : 1); assert(!level.signs && L.hearts.length === 1 && w >= 120 && w <= (fin ? 260 : 200)); ok(`forteresse « ${level.name} » : ${w} cases, ${fin ? 'deux lanternes, dont une' : 'une lanterne'} juste avant le combat, un cœur dans la salle`); }
    else if (level.monde) { // un niveau de l'aventure
      const L = lire(level), w = level.rows[0].length; assert(!level.signs, 'aucun texte'); assert.equal(L.lanterns.length, 2); assert(Object.keys(level.salles).length >= 1); assert(w >= 200 && w <= 280, 'longueur ' + w); let h = null; for (const pas of robot.ESSAIS) { const t = robot(level, { goals: [...plan.direct, plan.haut], stop: true, pas }); h = new Partie(level); if (t.ok) for (const c of t.path) run(h, t.PAS, c); run(h, 20, { x: 1 }); if (h.done && h.done.coins === 50) break; } assert.equal(h.done && h.done.coins, 50, 'le plus haut gong'); ok(`niveau « ${level.name} » : ${w} cases, 2 lanternes, une salle secrète, aucun texte, gong du haut possible`);
    }
  }
}
{ // Au hasard : jamais de plantage, compteurs toujours cohérents
  let a = 7; const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }; const level = require('../aventure/niveaux/objets'); let slides = 0, crates = 0;
  for (let k = 0; k < 60; k++) { const g = new Partie(level), L = g.map; const from = [L.start, ...L.lanterns, ...L.slides, ...L.chests], s = from[k % from.length]; g.enter(s); let c = {}; for (let i = 0; i < 2400 && !g.done; i++) { if (i % 8 === 0) c = { x: [-1, 0, 1, 1][Math.floor(rnd() * 4)], jump: rnd() < .5, down: rnd() < .2 }; const ev = g.step(c); slides += of(ev, 'salle').length; crates += of(ev, 'caisse').length; assert(g.hearts >= 1 && g.hearts <= 3 && Number.isFinite(g.p.x + g.p.y) && g.p.y > -5); for (const n of g.bag) assert(!g.kept.has(n)); } }
  assert(slides > 10 && crates > 10); ok(`40 minutes de jeu au hasard : ${slides} toboggans, ${crates} caisses, aucun problème`);
}
console.log('Objets de Zinzin Aventure : tous les tests passent');
