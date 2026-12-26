'use strict';
/* Salons de Zinzin Kart : node test/kart.test.js */
const assert = require('assert'), http = require('http'), WebSocket = require('ws'), kart = require('../server/kart');
const wait = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const s = http.createServer((q, a) => { if (!kart.http(q, a, new URL(q.url, 'http://x').pathname)) { a.writeHead(404); a.end(); } });
  s.on('upgrade', kart.upgrade); await new Promise(r => s.listen(0, r)); const port = s.address().port;
  const client = async () => { const ws = new WebSocket(`ws://localhost:${port}/kart/ws`), c = { ws, all: [], send: o => ws.send(JSON.stringify(o)), last: t => c.all.filter(m => m.t === t).pop() }; ws.on('message', d => c.all.push(JSON.parse(d))); await new Promise(r => ws.on('open', r)); return c; };
  const C = []; for (let i = 0; i < 9; i++) C.push(await client());
  C[0].send({ t: 'create', name: '<i>A</i>', racer: 2, looks: [0, 0, [3, 1, 0, 99, '<b>'], 0] }); await wait(60); const code = C[0].last('you').code; assert.match(code, /^[1-9]\d{3}$/);
  for (let i = 1; i < 9; i++) { C[i].send({ t: 'join', code, name: 'J' + i, racer: 2 }); await wait(15); } await wait(60);
  let r = C[0].last('room'); assert.equal(r.players.length, 8); assert.equal(new Set(r.players.map(p => p.racer)).size, 8); assert(!/[<>]/.test(r.players[0].name)); assert.match(C[8].last('err').m, /complet/); console.log('✔ 8 joueurs, pilotes tous différents, le 9e est refusé');
  C[0].send({ t: 'start' }); await wait(60); const full = C[7].last('go').grid; assert.equal(full.length, 8); assert(full.every(g => g.pid)); assert.equal(new Set(C.slice(0, 8).map(c => c.last('drv').drv[full.find(g => g.pid === c.last('you').pid).id])).size, 8); console.log('✔ course à 8 vrais joueurs, sans robot, chacun son kart');
  for (const c of C.slice(0, 8)) { c.send({ t: 'out' }); } await wait(60); assert.equal(C[0].last('room').state, 'lobby'); for (const c of C) c.all = c.all.filter(m => m.t !== 'go' && m.t !== 's');
  for (const i of [6, 7]) C[i].send({ t: 'leave' }); await wait(60);
  C[1].send({ t: 'set', looks: Array(8).fill([0, 0, 0, 0, 0, 5, 0, 4]) }); await wait(60); assert.deepEqual(C[0].last('room').players[1].look, [0, 0, 0, 0, 0, 5, 0, 4]); // voiture changée dans le salon
  C[1].send({ t: 'start' }); await wait(60); assert(!C[0].last('go')); C[0].send({ t: 'start' }); await wait(60); const go = C[3].last('go'); assert.equal(go.grid.length, 8); assert.deepEqual(go.grid.find(g => g.id === 2).look, [3, 1, 0, 0, 0, 0, 0, 0]); console.log('✔ seul l\'hôte lance la course, 2 robots complètent la grille');
  const id = go.grid.find(g => g.pid === C[1].last('you').pid).id, st = x => [Date.now(), x, 1, 0, 1, 0, 0, 9, 0, 0, 0, 16, 1, 1, 0, 0]; C[1].send({ t: 's', k: [st(id), st((id + 1) % 8)] }); await wait(120);
  const got = C[2].all.filter(m => m.t === 's').flatMap(m => m.k.map(k => k[1])); assert.deepEqual([...new Set(got)], [id]); console.log('✔ impossible d\'envoyer la position du kart d\'un autre');
  const y = C[0].last('you'); C[0].ws.close(); await wait(100); r = C[1].last('room'); assert.notEqual(r.host, y.pid); assert.notEqual(C[1].last('drv').drv[go.grid.find(g => !g.pid).id], y.pid);
  const b = await client(); b.send({ t: 'back', code, token: y.token }); await wait(80); assert.equal(b.last('you').pid, y.pid); assert.equal(b.last('room').players.length, 6); console.log('✔ coupure : hôte et robots confiés à un autre, puis le joueur retrouve sa place');
  for (const c of [...C.slice(1, 6), b]) c.send({ t: 'out' }); await wait(80); assert.equal(C[1].last('room').state, 'lobby'); for (const c of [...C.slice(1, 6), b]) c.send({ t: 'leave' }); await wait(80); assert.equal(kart.rooms.size, 0); console.log('✔ retour au salon, puis salon supprimé quand il est vide');
  // Championnat à 3 courses : deux joueurs, sans robot
  const [a, d] = [await client(), await client()]; a.send({ t: 'create', name: 'A', racer: 0, track: 9 }); await wait(60); const cc = a.last('you').code; d.send({ t: 'join', code: cc, name: 'D', racer: 1 }); await wait(60);
  d.send({ t: 'set', races: 6 }); await wait(40); assert.equal(a.last('room').races, 1); a.send({ t: 'set', races: 3, bots: false }); await wait(40);
  const pa = a.last('you').pid, pd = d.last('you').pid, race = async (first, second) => { a.send({ t: 'start' }); await wait(60); const R = kart.rooms.get(cc); R.at = Date.now() - 100000; const g = first.last('go').grid; for (const [c, t] of [[second, 91], [first, 90]]) c.send({ t: 'e', e: { n: 'fin', k: g.find(x => x.pid === c.last('you').pid).id, t: t + 9.4 } }); await wait(90); };
  await race(a, d); let v = a.last('room').champ; const T = v.tracks; assert.equal(T.length, 3); assert.equal(new Set(T).size, 3); assert(T.every(x => x >= 0 && x < 10)); assert.equal(a.last('go').track, T[0]); assert.deepEqual([v.n, v.len, v.list.map(x => [x.pid, x.pts])], [1, 3, [[pa, 15], [pd, 12]]]); assert.equal(a.last('room').track, T[1]);
  d.send({ t: 'set', racer: 4 }); a.send({ t: 'set', track: 3 }); await wait(40); assert.equal(a.last('room').track, T[1]); assert.equal(a.last('room').players[1].racer, 1);
  a.send({ t: 'start' }); await wait(60); a.send({ t: 'out' }); d.send({ t: 'out' }); await wait(80); assert.equal(a.last('room').champ.n, 1); // course abandonnée : elle ne compte pas
  await race(d, a); assert.equal(a.last('go').track, T[1]); await race(d, a); assert.equal(a.last('go').track, T[2]); v = d.last('room').champ; assert.deepEqual([v.n, v.list.map(x => [x.pid, x.pts, x.wins])], [3, [[pd, 42, 2], [pa, 39, 1]]]); const n = a.all.length; a.send({ t: 'start' }); await wait(60); assert.equal(a.last('room').state, 'lobby'); assert.equal(a.all.length, n);
  d.send({ t: 'stop' }); await wait(40); assert(a.last('room').champ); a.send({ t: 'stop' }); await wait(40); assert.equal(a.last('room').champ, null); console.log('✔ championnat : points, circuits enchaînés, réglages bloqués, vainqueur, puis nouveau départ');
  // Coupure à l'arrivée : le pilote finit à sa place, puis son vrai temps arrive en retard
  a.send({ t: 'set', races: 3 }); await wait(40); a.send({ t: 'start' }); await wait(60);
  { const R = kart.rooms.get(cc); R.at = Date.now() - 100000; const g = a.last('go').grid, ka = g.find(x => x.pid === pa).id, kd = g.find(x => x.pid === pd).id, tok = d.last('you').token;
    d.ws.close(); await wait(80); a.send({ t: 'e', e: { n: 'fin', k: ka, t: 97 } }); a.send({ t: 'e', e: { n: 'fin', k: kd, t: 98 } }); await wait(80); assert.equal(a.last('room').state, 'race'); assert.equal(a.last('fin').fin[kd], 98); // on l'attend
    const d2 = await client(); d2.send({ t: 'back', code: cc, token: tok }); await wait(60); d2.send({ t: 'e', e: { n: 'fin', r: R.at, k: kd, t: 95 } }); await wait(80);
    assert.equal(a.last('fin').fin[kd], 95); assert.deepEqual(a.last('room').champ.list.map(x => [x.pid, x.pts]), [[pd, 15], [pa, 12]]);
    a.send({ t: 'start' }); await wait(60); const R2 = kart.rooms.get(cc); R2.at = Date.now() - 100000; d2.ws.close(); await wait(60); a.send({ t: 'e', e: { n: 'fin', k: ka, t: 97 } }); await wait(60); R2.vide = Date.now() - 60000; await wait(700); assert.equal(a.last('room').state, 'lobby'); assert.equal(a.last('room').champ.n, 2);
    const d3 = await client(); d3.send({ t: 'back', code: cc, token: tok }); await wait(60); d3.send({ t: 'e', e: { n: 'fin', r: R2.at, k: kd, t: 96 } }); await wait(80); assert.deepEqual(a.last('room').champ.list.map(x => [x.pid, x.pts]), [[pd, 30], [pa, 24]]); assert.equal(a.last('room').champ.n, 2);
    console.log('✔ coupure à l\'arrivée : le vrai temps du joueur compte, et tout le monde a le même classement'); }
  process.exit(0);
})().catch(e => { console.error('✘', e.message); process.exit(1); });
