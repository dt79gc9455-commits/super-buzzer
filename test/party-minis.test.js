'use strict';
/* Mini-jeux en ligne : node test/party-minis.test.js. Quatre faux téléphones calculent chacun leur pilote, comme party/js/minis.js, avec un vrai retard de réseau. */
const MORT = require('../party/js/mort');
const assert = require('assert'), http = require('http'), fs = require('fs'), WebSocket = require('ws'), party = require('../server/party'), { MINIS } = require('../shared/party');
const G = Object.fromEntries(fs.readdirSync(__dirname + '/../party/minis').map((f) => { const m = require('../party/minis/' + f); return [m.id, m]; }));
const RATE = 5, wait = (ms) => new Promise((r) => setTimeout(r, ms)), ok = (t) => console.log('✔ ' + t); Object.assign(party.T, { answer: 200, bot: 0, show: 0, margin: 60000, budget: 1e5, rules: 1500, count: 300, quiet: 700, late: 1200, rate: RATE });
const until = async (f, ms, quoi) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('trop long : ' + quoi); await wait(5); } };
(async () => {
  const s = http.createServer((q, a) => a.end()); s.on('upgrade', party.upgrade); await new Promise((r) => s.listen(0, r)); const port = s.address().port;
  const phone = async (lag = 0, opt = {}) => { // lag : retard aller et retour, partagé en deux
    const ws = new WebSocket(`ws://localhost:${port}/party/ws`), c = { ws, all: [], ...opt, last: (t) => c.all.filter((m) => m.t === t).pop(), send: (o) => setTimeout(() => ws.readyState === 1 && ws.send(JSON.stringify(o)), lag / 2) };
    const run = () => { // une « image » du téléphone toutes les 16 ms
      const m = c.mini, sim = c.sim; if (!m || !m.at || c.fige) return; const t = (Date.now() - m.at) / 1000 * m.x; for (const b of c.box.splice(0)) { for (const [id, e] of b.e) if (id !== c.me || e.t === 'fall') sim.apply(e); for (const id in b.p) if (id !== c.me && b.p[id]) sim.setPose(id, b.p[id][1]); if (b.w && sim.setWorld) sim.setWorld(b.w[1], b.w[0]); }
      if (c.fini) return; /* fini ici, mais on écoute encore les autres, comme la vraie page */ const ev = []; while (sim.t + 1 / 60 <= t && !sim.over) ev.push(...sim.step(1 / 60).filter((e) => e.t !== 'show')); if (t < 0) return; c.send({ t: 'mp', n: m.n, k: m.k || 0, e: ev, p: sim.pose(c.me), s: sim.t }); if (!c.mort) c.vus.push(...ev); if (sim.over) { c.fini = true; c.send({ t: 'mfin', n: m.n }); }
    }; c.tick = setInterval(run, 16);
    ws.on('close', () => clearInterval(c.tick)); ws.on('message', (d) => setTimeout(() => {
      const m = JSON.parse(d); c.all.push(m); if (m.t === 'go') c.me = m.me;
      if (m.t === 'mini') { // robot « Zinzin » aux commandes de son seul pilote
        c.mini = m; c.box = []; if (!m.mort) c.vus = []; c.fini = false; c.sim = new (m.mort ? MORT.get(m.game) : G[m.game]).Sim({ ids: m.ids, seed: m.seed, bots: { [c.me]: 'zinzin' }, mine: m.ids.includes(c.me) ? [c.me] : [] }); c.sim.net = 'ami'; if (!m.mort) c.jeu = c.sim; else c.mort = true;
        if (m.log) { c.sim.mine = []; const l = m.log.slice(), end = (Date.now() - m.at) / 1000 * m.x; while (c.sim.t < end && !c.sim.over) { while (l.length && l[0][0] <= c.sim.t) c.sim.apply(l.shift()[2]); c.sim.step(1 / 60); } for (const x of l) c.sim.apply(x[2]); c.sim.mine = m.ids.includes(c.me) ? [c.me] : []; for (const id of m.ids) c.sim.setPose(id, m.pos[id]); }
        if (!c.lent) c.send({ t: 'rdy', n: m.n });
      } if (m.t === 'mgo') Object.assign(c.mini, m); if (m.t === 'ms' && c.mini && c.mini.at) c.box.push(m);
    }, lag / 2)); await new Promise((r) => ws.on('open', r)); return c;
  };
  // Un salon de 4 posé directement sur un mini-jeu
  const salon = async (game, l) => {
    l[0].send({ t: 'create', name: 'A', racer: 0 }); await until(() => l[0].last('you'), 2000, 'salon'); const code = l[0].last('you').code; for (const [i, c] of l.slice(1).entries()) { c.send({ t: 'join', code, name: 'J', racer: i + 1 }); await until(() => c.last('room'), 2000, 'entrée'); }
    l[0].send({ t: 'start' }); await until(() => l.every((c) => c.last('go')), 2000, 'départ'); const r = party.rooms.get(code), g = r.g; const q = g.s.players.map((p) => p.id), kind = MINIS.find((m) => m.id === game).kind; g.s.wait = { t: 'mini', game, kind, teams: kind === 'solo' ? q.map((id) => [id]) : kind === 'team' ? [q.slice(0, 2), q.slice(2)] : [q.slice(0, 1), q.slice(1)] }; for (const c of l) c.send({ t: 'ok', n: r.n }); await until(() => r.mini, 3000, 'mini-jeu'); return { r, M: r.mini, code };
  };
  const end = async (l, ms = 25000) => { await until(() => l.every((c) => c.all.some((m) => m.mini)), ms, 'résultat'); const res = l.map((c) => JSON.stringify(c.all.find((m) => m.mini).mini)); assert.equal(new Set(res).size, 1); for (const c of l) c.ws.close(); return JSON.parse(res[0]); };

  // Les 4 mini-jeux en même temps, chacun avec un téléphone à 300 ms de retard
  // LOT=1/3 : un tiers des jeux seulement, pour lancer les tiers en parallèle ; sans LOT, les tiers se suivent.
  const [lot, lots] = (process.env.LOT || '0/3').split('/').map(Number), noms = process.env.JEUX ? process.env.JEUX.split(',') : Object.keys(G); let morts = 0;
  for (let n = 1; n <= lots; n++) if (!lot || lot === n) await Promise.all(noms.filter((_, i) => i % lots === n - 1).map(async (id) => {
    const l = [await phone(40), await phone(300 / RATE), await phone(0), await phone(20)], { M } = await salon(id, l), out = await end(l); assert(out.played); if (out.mort) morts++; let refus = 0, n = 0;
    for (const c of l) { assert.deepEqual(new Set(c.all.filter((m) => m.t === 'mgo').map((m) => m.at)).size, c.mort ? 2 : 1); assert.equal(c.last('mgo').at, l[0].last('mgo').at); for (const e of c.vus) if (!['reveal'].includes(e.t) && !(id === 'paniers' && e.t === 'grab' && M.sim.own[e.i] !== undefined && M.sim.own[e.i] !== c.me) /* un fruit pris juste avant par un autre */) { n++; if (!M.log.some(([, who, x]) => x.t === e.t && (id === 'lampe' && e.t === 'pick' ? x.i === e.i && Math.abs(x.at - e.at) < 3 : /* deux ombres sur la même clochette : une seule compte */ (who === c.me || who === undefined) && (e.i === undefined || x.i === e.i)))) refus++; } }
    assert.equal(refus, 0, `${id} : ${refus} événements honnêtes refusés sur ${n}`); assert(Object.values(out.gain).every((x) => x >= 0 && x <= 10));
    for (const c of l) for (const p of l) if (id === 'dalles' || id === 'barre') assert(Math.abs((c.jeu.falls[p.me] || 0) - (M.sim.falls[p.me] || 0)) < .01, `${id} : ${JSON.stringify([c.me, c.jeu.falls, M.sim.falls, c.jeu.t, M.sim.t])}`); if (id === 'paniers') for (const c of l) assert.deepEqual(c.all.filter((m) => m.t === 'ms' && m.w).pop().w[1], M.sim.world()) /* pas ceux d'une mort subite */; if (id === 'lampe') for (const c of l) assert.deepEqual(c.jeu.picks.map((q) => [q.i, q.id, q.at.toFixed(2)]), M.sim.picks.map((q) => [q.i, q.id, q.at.toFixed(2)])); ok(`${id} : même départ, même résultat sur 4 téléphones, ${n} événements acceptés`);
  })); if (lot > 1 || process.env.JEUX) process.exit(0); console.log(`  (${morts} parties finies par une mort subite)`);

  // Tomates : seul un joueur éliminé en lance, sur quelqu'un qui joue encore, et pas trop vite ; un robot touché s'arrête un instant puis repart
  {
    const l = [await phone(20), await phone(20)], { r } = await salon('dalles', l); await until(() => r.mini && r.mini.at && r.mini.sim.t > .3, 20000, 'tomates'); const M = r.mini, toms = () => l[1].all.filter((m) => m.t === 'tom' && m.id === 'j0').length;
    l[1].send({ t: 'tom', n: r.n, to: 'j2' }); l[0].send({ t: 'tom', n: r.n, to: 'j2' }); await wait(60); assert.equal(M.tom.hit.length + Object.keys(M.tom.next).length, 0); // personne n'est éliminé
    M.sim.apply({ t: 'fall', id: 'j0', at: M.sim.t }); assert(M.game.out(M.sim, 'j0')); for (const to of ['j0', 'zut', 'j2', 'j2']) l[0].send({ t: 'tom', n: r.n, to }); await until(() => !M.sim.bots.j2, 3000, 'robot touché'); await until(() => M.sim.bots.j2, 3000, 'robot reparti'); assert.equal(toms(), 1); const out = await end(l); assert(out.played);
  } ok('tomates : un éliminé gêne ceux qui restent, avec une attente, et le robot touché repart');

  // Mort subite : lancée par le serveur pour les ex aequo présents, les autres regardent, et le résultat est le même partout
  await Promise.all([['coffres', 2, 'mort'], ['paniers', 4, 'meche'], ['coffres', 2, 'vert'], ['paniers', 4, 'fusee'], ['paniers', 4, 'debout'], ['coffres', 2, 'debout']].map(async ([game, tied, dep]) => {
    const l = [await phone(40), await phone(), await phone(300 / RATE), await phone(20)], { r, M } = await salon(game, l), ids = M.ids; await until(() => M.at, 2000, 'départ'); const pts = tied === 2 ? { [ids[0]]: 7, [ids[1]]: 7, [ids[2]]: 2, [ids[3]]: 2 } : null; r.ties = [dep]; M.sim.score = (id) => (pts ? pts[id] : 3); M.sim.result = () => (pts ? { scores: pts } : { winner: null });
    await until(() => r.mini && r.mini.base, 20000, 'mort subite'); const D = r.mini; assert.equal(D.game.id, dep); assert.deepEqual(D.ids, ids.slice(0, tied)); for (const c of l) c.send({ t: 'rdy', n: r.n }); const out = await end(l); assert.deepEqual(out.ids, ids); assert.equal(Object.keys(out.mort).length, tied); assert(l.every((c) => c.mini.mort.game === game));
    if (pts) { assert.deepEqual([out.gain[ids[2]], out.gain[ids[3]]], [3, 3]); /* même score : mêmes pièces */ assert.deepEqual([out.gain[ids[0]], out.gain[ids[1]]].sort(), [10, 6]); } else assert.equal(new Set(ids.map((id) => out.gain[id])).size, 2); assert.equal(out.gain[D.sim.best()], Math.max(...Object.values(out.gain))); ok(`${D.game.name} après ${game} : ${tied} joueurs départagés, même résultat partout`);
  }));

  // Triche : scores impossibles et messages abîmés
  party.T.rate = 1;
  { const l = [await phone(), await phone(), await phone()], { r, M } = await salon('mangues', l), t = l[0], n = r.n; await until(() => M.at && M.sim.t > 4, 5000, 'jeu lancé'); clearInterval(t.tick); const before = M.sim.points[t.me], pose = M.sim.pose(t.me), other = l[1].me;
    for (const f of M.sim.falls) for (const at of [f.at, M.sim.t]) t.send({ t: 'mp', n, k: 0, s: M.sim.t, p: { ...pose, x: f.x, z: f.z }, e: [{ t: 'catch', i: f.i, id: t.me, at }] }); for (const e of [null, 5, [], [null], ['x'], [{ t: 'catch', i: 'a', at: 1 }], [{ t: 'catch', i: -1, at: NaN }], [{ t: 'bump', to: 'zzz', x: 1, z: 0 }], [{ t: 'bump', to: other, x: 1e9, z: 0 }], [{ t: 'reveal', m: 0, at: 0 }], [{ t: '__proto__' }]]) t.send({ t: 'mp', n, k: 0, s: 'x', p: { x: 'a' }, e });
    t.send({ t: 'mp', n, k: 9, e: [], p: pose, s: 1 }); t.send({ t: 'mfin', n: 0 }); await wait(60); const near = M.log.filter(([, w, e]) => w === t.me && e.t === 'catch').length; assert(near <= before + 4, `${near} prises`); assert(!M.log.some(([, w, e]) => w === t.me && e.t === 'reveal')); assert(M.sim.points[t.me] <= before + 8); for (const c of l) c.ws.close(); }
  { const l = [await phone()], { r, M } = await salon('pile-dix', l), t = l[0]; clearInterval(t.tick); await until(() => M.sim.kind === 'run', 5000, 'manche'); t.send({ t: 'mp', n: r.n, k: 0, s: 1, p: {}, e: [{ t: 'press', m: 0, at: 1000 }, { t: 'press', m: 1, at: 1000 }] }); await wait(60); assert.equal(M.sim.press[0][t.me], undefined); assert.equal(M.sim.press[1][t.me], undefined); t.ws.close(); }
  party.T.rate = RATE;
  { const l = [await phone()], { r, M } = await salon('barre', l), t = l[0]; clearInterval(t.tick); await until(() => M.at && M.sim.t > 0, 5000, 'barre'); const id = t.me; const go = setInterval(() => t.send({ t: 'mp', n: r.n, k: 0, s: M.sim.t, p: { y: 0, vy: 0, air: false }, e: [] }), 5); await until(() => M.sim.out(id) || !r.mini, 9000, 'tricheur touché'); clearInterval(go); assert(M.sim.out(id)); t.ws.close(); } ok('triche refusée : mangues trop loin, appui dans le futur, pilote qui ne saute jamais');

  // Lent à lire, coupure et retour, téléphone figé à la fin : personne n'attend plus que prévu
  { const l = [await phone(), await phone(0, { lent: true }), await phone(), await phone()], { M, code } = await salon('mangues', l), t0 = Date.now(), cut = l[2], seat = cut.me, you = cut.last('you'); await until(() => M.at, 2500, 'départ sans le lecteur lent'); assert(Date.now() - t0 < 1900); await until(() => M.sim.t > 10, 5000, '10 s'); cut.ws.close(); await until(() => M.sim.mine.includes(seat), 1000, 'robot'); const had = M.sim.t; await until(() => M.sim.t > had + 6, 5000, 'le robot joue');
    const b = await phone(30); b.send({ t: 'back', code, token: you.token }); await until(() => b.mini && b.sim.t > 1, 2000, 'retour'); assert.equal(b.me, seat); await wait(200); assert(!M.sim.mine.includes(seat)); await wait(500); const old = M.sim.t - 2.5, past = (x) => x.claims.filter((q) => q.at < old).map((q) => `${q.i} ${q.id} ${q.at.toFixed(2)}`).sort(); assert(past(M.sim).length > 5); assert.deepEqual(past(b.sim), past(M.sim)); /* tout ce qui a eu le temps d'arriver, y compris pendant l'absence */ l[2] = b; await until(() => M.sim.t > 40, 9000, 'fin proche'); l[3].fige = true; const t1 = Date.now(); const out = await end(l, 6000); assert(out.show[seat] >= 0); ok(`coupure et retour en plein mini-jeu ; un téléphone figé à la fin retarde de ${((Date.now() - t1) / 1000 - 5 / RATE).toFixed(1)} s au plus`); }
  process.exit(0);
})().catch((e) => { console.error('✘', e.stack); process.exit(1); });
