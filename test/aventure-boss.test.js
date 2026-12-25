'use strict';
/* Les combats (étape C14) : la base commune, valable pour toutes les machines, puis chaque combat, dans sa vraie forteresse. */
const assert = require('assert'), { Combat, MACHINES, FORCE } = require('../shared/aventure-boss'), { Partie, verifier, REGLES } = require('../shared/aventure-partie'), { DT } = require('../shared/aventure'), lutteurs = require('./aventure-lutteur'); const ok = (t) => console.log('✔ ' + t);
const of = (ev, t) => ev.filter((e) => e.t === t);
const FORTS = { rondefolle: { id: '3-F', nom: 'la Ronde-Folle', ami: 'lulu', fin: 'quille' }, pincetout: { id: '1-F', nom: 'le Pince-Tout', ami: 'bulo', fin: 'balaie' }, pellemele: { id: '2-F', nom: 'le Pelle-Mêle', ami: 'momo', fin: 'fonce' } };
const finir = (g, robot, max = 7200) => { const ev = []; for (let i = 0; i < max && !g.done; i++) for (const e of g.step(robot(i, g))) ev.push({ ...e, at: g.time }); return ev; };

for (const [nom, M] of Object.entries(MACHINES)) { // la base commune : ce que toute machine doit respecter
  assert.equal(M.phases.length, 3, nom + ' : une façon de se battre par coup'); assert.equal(new Set(M.phases.map((p) => JSON.stringify(p))).size, 3, 'trois méthodes différentes'); assert(M.places.every((p) => p > 0 && p < 1)); assert(lutteurs[nom], 'un robot pour cette machine');
  for (const p of M.phases) { for (const [g, o = {}] of p) { assert(M.gestes[g], g); assert((o.temps || M.gestes[g].temps) > 0); } assert(p.some(([g, o = {}]) => M.gestes[g].annonce && (o.temps || M.gestes[g].temps) >= .8), 'un avertissement d’au moins 0,8 s'); }
  const def = { machine: nom, x0: 10, x1: 34, y: 3 }; for (const hits of [0, 1, 2]) { // aucun danger sans avertissement juste avant
    const c = new Combat(def), p = { x: 20, y: 3 }, ev = []; c.hits = hits; let warned = false; c.joue(ev, p); for (let i = 0; i < 1500; i++) { const g = M.gestes[c.geste], t = c.t + DT; c.t = t; if (g.annonce) warned = true; if (g.pendant) g.pendant(c, c.o, p, Math.min(1, t / c.duree)); if (M.dangers(c).length) assert(warned, `${nom} : « ${c.geste} » sans avertissement`); if (t >= c.duree) { if (g.fin) g.fin(c, c.o, p, ev); const was = M.dangers(c).length; c.joue(ev, p); if (was && !M.dangers(c).length) warned = false; } } }
  ok(`machine « ${nom} » : 3 méthodes, chaque attaque annoncée`);
}
for (const [machine, F] of Object.entries(FORTS)) {
  const fort = require('../aventure/niveaux/' + F.id), lutteur = lutteurs[machine], { x0, x1, y: sol } = fort.boss, lampe = new Partie(fort).map.lanterns.slice(-1)[0]; assert.equal(fort.boss.machine, machine);
  const dans = (x = x0 + 2) => { const g = new Partie(fort); g.enter({ room: 'principale', x: lampe.x, y: sol }); for (let i = 0; i < 20; i++) g.step({}); g.enter({ room: 'principale', x, y: sol }); return g; };
{ // Le combat, gagné sans être touché ; rejoué à l'identique
  const g = dans(), ev = finir(g, lutteur); assert(g.done && g.hearts === 3); assert.deepStrictEqual(of(ev, 'coup').map((e) => e.n), [1, 2, 3]); assert.equal(of(ev, 'aie').length, 0); for (const t of ['baron', 'fuite', 'libre', 'fin']) assert.equal(of(ev, t).length, 1, t); assert.equal(g.done.ami, F.ami); assert.equal(g.done.coins, REGLES.cage); const [a, b, c] = [1, 2, 3].map((n) => ev.filter((e) => e.t === 'geste' && e.at < of(ev, 'coup')[n - 1].at && (n === 1 || e.at > of(ev, 'coup')[n - 2].at)).map((e) => e.nom).join()); assert(a !== b && b !== c && c.includes(F.fin) && !a.includes(F.fin));
  const h = dans(); finir(h, lutteur); assert.deepStrictEqual([h.time, h.p.x, h.coins], [g.time, g.p.x, g.coins]); ok(`${F.nom} : battu en ${Math.round(of(ev, 'fuite')[0].at - of(ev, 'baron')[0].at)} s, trois cœurs intacts, ${F.ami} libéré`);
}
{ // La salle est fermée pendant le combat, la grille et la cage attendent la victoire
  const g = dans(x0 + 14); for (let i = 0; i < 300; i++) { g.shield = 1; g.step({ x: 1, jump: i % 40 < 20 }); } assert(g.p.x < x1, 'pas de sortie ' + g.p.x); for (let i = 0; i < 600; i++) { g.shield = 1; g.step({ x: -1 }); } assert(g.p.x > x0 && g.p.x < x0 + 1, 'pas de retour'); const w = dans(); w.enter({ room: 'principale', x: w.map.cage.x, y: sol }); for (let i = 0; i < 60; i++) w.step({}); assert(!w.done, 'la cage reste fermée'); assert(w.world.tile(x1, sol).solid); finir(w, lutteur, 1); w.combat.etat = 'fuite'; w.combat.t = FORCE.fuite; w.step({}); assert(w.combat.won && !w.world.tile(x1, sol) || !(w.world.tile(x1, sol) || {}).solid); ok(F.nom + ', ' + 'salle fermée pendant le combat ; grille et cage s’ouvrent après la victoire');
}
{ // Sans bouger : touché, puis protégé un moment ; après la défaite, retour à la lanterne et combat remis au début
  const g = dans(x0 + 6), ev = []; g.combat.hits = 2; let lost = 0; for (let i = 0; i < 60 * 60 && !lost; i++) for (const e of g.step({})) { ev.push({ ...e, at: g.time }); if (e.t === 'perdu') lost = 1; } const hits = of(ev, 'aie').concat(of(ev, 'touche')).map((e) => e.at).sort((a, b) => a - b); assert(lost && hits.length >= 3); for (let i = 1; i < hits.length; i++) assert(hits[i] - hits[i - 1] === 0 || hits[i] - hits[i - 1] > 1.9); assert.equal(g.hearts, 3); assert(Math.abs(g.p.x - lampe.x) < 1, 'à la lanterne ' + g.p.x); assert.equal(g.combat.hits, 0); assert.equal(g.combat.etat, 'dort'); finir(g, lutteur); assert(g.done, 'il peut réessayer'); ok(F.nom + ', ' + 'sans bouger : trois cœurs perdus, retour juste avant le combat, nouvel essai possible');
}
{ // Le cœur de la salle : pris seulement s'il en manque un, revient après une défaite
  const g = dans(x0 + 1); const at = g.map.hearts[0]; g.enter({ room: 'principale', x: at.x, y: at.y }); g.step({}); assert.equal(g.used.size, 0); g.hearts = 2; const ev = g.step({}); assert.equal(of(ev, 'coeur').length, 1); assert.equal(g.hearts, 3); g.hearts = 2; g.step({}); assert.equal(g.hearts, 2, 'une seule fois'); ok(F.nom + ', ' + 'le cœur de la salle : un seul, gardé tant qu’il n’est pas utile');
}
{ // Un joueur moins adroit : il se fait toucher, mais il gagne en quelques essais
  let a = 11; const rnd = () => (a = (a * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; let wins = 0, tries = 0; for (let k = 0; k < 8; k++) { const g = dans(); let c = {}; const q = []; let lost = 0; for (let i = 0; i < 60 * 150 && !g.done; i++) { q.push(lutteur(i, g)); const late = q.length > 14 ? q.shift() : {}; c = i % 90 < 9 && rnd() < .5 ? { x: rnd() < .5 ? -1 : 1 } : late; lost += of(g.step(c), 'perdu').length; assert(Number.isFinite(g.p.x + g.p.y)); } if (g.done) { wins++; tries += lost + 1; } } assert(wins >= 6, wins + ' sur 8'); ok(F.nom + ', ' + `joueur lent (0,25 s de retard, gestes au hasard) : ${wins} victoires sur 8, ${(tries / wins).toFixed(1)} essai en moyenne`);
}
{ // Au hasard : jamais dans un mur, jamais de plantage
  let a = 5; const rnd = () => (a = (a * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff; for (let k = 0; k < 24; k++) { const g = dans(x0 + 1 + k * .8); g.combat.hits = k % 3; let c = {}; for (let i = 0; i < 2400 && !g.done; i++) { if (i % 9 === 0) c = { x: [-1, 0, 1][Math.floor(rnd() * 3)], jump: rnd() < .5, down: rnd() < .15 }; g.step(c); const p = g.p; assert((p.y > 1 || p.x < x0 - 5) && g.hearts >= 1 && g.hearts <= 3); assert(!(g.world.tile(Math.floor(p.x), Math.floor(p.y + .8)) || {}).solid, `dans un mur en ${p.x}, ${p.y}`); } } ok(F.nom + ', ' + '16 minutes de combat au hasard : aucun problème');
}
}
assert.deepStrictEqual(Object.keys(FORTS).sort(), Object.keys(MACHINES).sort(), 'chaque machine a sa forteresse');
{ const fort = require('../aventure/niveaux/1-F'), sans = { ...fort, rows: fort.rows.map((r) => r.replace(/V/g, '.')) }; assert(verifier(sans).some((b) => b.includes('grille'))); assert(verifier({ ...fort, boss: { ...fort.boss, machine: 'rien' } }).some((b) => b.includes('machine'))); assert(verifier({ ...fort, rows: fort.rows.map((r) => r.replace('L', '.')) }).some((b) => b.includes('lanterne'))); ok('le vérificateur signale une forteresse mal écrite'); }
console.log('Combats : tous les tests passent');
