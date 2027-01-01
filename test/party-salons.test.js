'use strict';
/* Salons de Zinzin Party : node test/party-salons.test.js */
const assert = require('assert'), http = require('http'), WebSocket = require('ws'), party = require('../server/party'), { Party } = require('../shared/party'), board = require('../party/js/boards').BOARDS[0];
const wait = (ms) => new Promise((r) => setTimeout(r, ms)), ok = (t) => console.log('✔ ' + t); Object.assign(party.T, { answer: 250, idle: 60, lobby: 120, empty: 300, margin: 200, bot: 0, show: .04, budget: 1e5, rules: 80, count: 10, quiet: 40, late: 60, rate: 600 });
(async () => {
  const s = http.createServer((q, a) => a.end()); s.on('upgrade', party.upgrade); await new Promise((r) => s.listen(0, r)); const port = s.address().port;
  // Faux téléphone : montre tout instantanément, dit « ok », et répond comme un robot quand « joue » est vrai.
  const client = async (joue = true) => {
    const ws = new WebSocket(`ws://localhost:${port}/party/ws`), c = { ws, joue, voit: true, all: [], view: null, me: null, send: (o) => ws.send(JSON.stringify(o)), last: (t) => c.all.filter((m) => m.t === t).pop(), count: (t) => c.all.filter((m) => m.t === t).length, vide: () => { c.all = c.all.filter((m) => m.t === 'you' || m.t === 'room'); c.view = null; } };
    ws.on('message', (d) => { const m = JSON.parse(d); c.all.push(m); if (m.t === 'mini' && c.voit) c.send({ t: 'rdy', n: m.n });  if (m.t === 'go') c.me = m.me; if (m.t !== 'ev' && m.t !== 'go') return; c.view = m.s; c.n = m.n; if (!c.voit) return; c.send({ t: 'ok', n: m.n }); const w = m.s.wait; if (c.joue && w && w.t !== 'mini' && w.id === c.me) c.send({ t: 'act', n: m.n, a: new Party({ board, state: { ...m.s, rng: 1, bag: [] } }).auto() }); });
    await new Promise((r) => ws.on('open', r)); return c;
  };
  const until = async (f, ms = 8000, quoi = '') => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('trop long : ' + quoi); await wait(5); } }, leave = async (l) => { for (const c of l) c.send({ t: 'leave' }); await until(() => !party.rooms.size, 1000, 'salon vidé'); };

  // Salon : 4 joueurs, pilotes différents, 5e refusé
  const C = []; for (let i = 0; i < 5; i++) C.push(await client()); C[0].send({ t: 'create', name: '<i>Léa</i>', racer: 2, rounds: 99, level: 'dieu' }); await until(() => C[0].last('you')); const code = C[0].last('you').code; assert.match(code, /^[1-9]\d{3}$/);
  for (let i = 1; i < 5; i++) { C[i].send({ t: 'join', code: ' ' + code, name: 'J' + i, racer: 2 }); await until(() => C[i].last('room') || C[i].last('err')); }
  let r = C[0].last('room'); assert.equal(r.players.length, 4); assert.equal(new Set(r.players.map((p) => p.racer)).size, 4); assert.equal(r.rounds, 8); assert.equal(r.level, 'sport'); assert(!/[<>]/.test(r.players[0].name)); assert.match(C[4].last('err').m, /complet/);
  C[4].send({ t: 'join', code: '0000' }); await until(() => C[4].count('err') === 2); assert.match(C[4].last('err').m, /Aucun salon/); ok('salon à 4, pilotes tous différents, 5e joueur refusé, code inconnu refusé');
  C[1].send({ t: 'set', rounds: 15, level: 'zinzin', racer: r.players[0].racer }); C[1].send({ t: 'start' }); await wait(60); r = C[0].last('room'); assert.deepEqual([r.rounds, r.level, r.state], [8, 'sport', 'lobby']); assert.equal(new Set(r.players.map((p) => p.racer)).size, 4);
  assert.equal(r.board, 'ile-mangue'); C[1].send({ t: 'set', board: 'nuit-foraine' }); C[0].send({ t: 'set', board: 'volcan-grenadine' }); await until(() => C[1].last('room').board === 'volcan-grenadine'); C[0].send({ t: 'set', board: '../x' }); await wait(60); assert.equal(C[1].last('room').board, 'volcan-grenadine');
  C[0].send({ t: 'set', rounds: 12, level: 'zinzin' }); await until(() => C[1].last('room').rounds === 12); C[0].send({ t: 'set', rounds: 8 }); ok('seul l\'hôte règle et lance la partie, et on ne prend pas le pilote d\'un autre');

  // Partie complète à 4 : tout le monde reçoit la même chose, et l'état suit les événements
  C[0].send({ t: 'start' }); await until(() => C.slice(0, 4).every((c) => c.view && c.view.result), 20000, 'partie à 4'); const evs = (c) => JSON.stringify(c.all.filter((m) => m.t === 'ev')); for (const c of C.slice(1, 4)) assert.equal(evs(c), evs(C[0]));
  assert.equal(new Set(C.slice(0, 4).map((c) => c.me)).size, 4); assert(!/"rng"|"bag"/.test(evs(C[0]))); assert.equal(C[0].all.filter((m) => m.mini && !m.mini.duel && !m.mini.debut).length, 8); assert.equal(C[0].all.filter((m) => m.mini && m.mini.debut).length, 1); // le premier mini-jeu décide qui commence
  const coins = {}; for (const p of C[0].last('go').s.players) coins[p.id] = p.coins; for (const m of C[0].all.filter((x) => x.t === 'ev')) { for (const e of m.ev) if (e.t === 'coins') coins[e.id] = e.total; for (const p of m.s.players) assert.equal(coins[p.id], p.coins); }
  await until(() => C[0].last('room').state === 'lobby'); ok(`partie complète à 4 : ${C[0].count('ev')} paquets identiques pour tous, hasard à venir jamais envoyé, retour au salon`);

  // Mini-jeux déjà vus : chaque téléphone envoie sa liste, le serveur les réunit, la nettoie, et la garde pour la revanche
  { const V = [await client(), await client()]; V[0].send({ t: 'create', name: 'A', racer: 0, vus: ['mangues', 'dalles', 'zut', 5, '__proto__', null] }); await until(() => V[0].last('you'), 2000, 'vus'); const code = V[0].last('you').code; V[1].send({ t: 'join', code, name: 'B', racer: 1, vus: ['barre', 'mangues'] }); await until(() => V[1].last('room'), 2000, 'vus 2'); const q = party.rooms.get(code); V[0].send({ t: 'start' }); await until(() => q.g, 2000, 'départ vus');
    assert.deepEqual(q.g.s.vus.slice().sort().filter((x) => ['barre', 'dalles', 'mangues'].includes(x)), ['barre', 'dalles', 'mangues']); assert(q.g.s.vus.every((x) => typeof x === 'string' && x !== 'zut' && x !== '__proto__')); await until(() => !q.g, 20000, 'fin vus'); assert(q.vus.length >= 8); for (const c of V) assert(!/"vus"/.test(JSON.stringify(c.all))); for (const c of V) { c.send({ t: 'leave' }); c.ws.close(); } }
  ok('mini-jeux déjà vus : listes des joueurs réunies et nettoyées, gardées pour la revanche, jamais renvoyées');

  // Réactions : vues par les autres, une toutes les 2 secondes, valeurs inconnues refusées, encore possibles sur l'écran de fin
  party.T.react = 150; const re = (c) => c.all.filter((m) => m.t === 'react'), seat1 = C[1].me; C[1].send({ t: 'react', k: 3 }); C[1].send({ t: 'react', k: 4 }); C[4].send({ t: 'react', k: 1 }); for (const k of [6, -1, 1.5, '2', null, '<b>']) C[2].send({ t: 'react', k }); await wait(60);
  assert.deepEqual(re(C[0]), [{ t: 'react', id: seat1, k: 3 }]); assert.deepEqual(re(C[3]), re(C[0])); assert.equal(re(C[1]).length + re(C[4]).length, 0); await wait(120); C[1].send({ t: 'react', k: 5, id: C[0].me }); await until(() => re(C[0]).length === 2); assert.deepEqual(re(C[0])[1], { t: 'react', id: seat1, k: 5 }); ok('réactions : vues par les autres, une à la fois, jamais au nom d\'un autre');

  // Triches et messages abîmés
  for (const c of C) { c.vide(); c.joue = false; } party.T.answer = 5000; C[0].send({ t: 'start' }); await until(() => C[0].view && C.slice(0, 4).every((c) => c.n === 2)); /* 1 : le mini-jeu qui décide qui commence */ const w = C[0].view.wait, him = C.slice(0, 4).find((c) => c.me === w.id), other = C.slice(0, 4).find((c) => c.me !== w.id), R = party.rooms.get(code), before = JSON.stringify(R.g.s);
  other.send({ t: 'act', n: 2, a: {} }); him.send({ t: 'act', n: 1, a: {} }); him.send({ t: 'act', n: 7, a: {} }); other.send({ t: 'set', rounds: 15 }); other.send({ t: 'start' }); other.send({ t: 'ev', n: 2, ev: [{ t: 'coins', id: other.me, total: 999 }] }); other.send({ t: 'ok', n: 1e9 }); other.send(null); other.send([1]); other.send('x'); other.ws.send('pas du JSON'); C[4].send({ t: 'act', n: 2, a: {} }); C[4].send({ t: 'back', code, token: 'faux' }); C[4].send({ t: 'join', code }); await wait(80);
  assert.equal(JSON.stringify(R.g.s), before); assert(C[4].last('lost')); him.send({ t: 'act', n: 2, a: { n: 10, to: 3 } }); him.send({ t: 'act', n: 2, a: {} }); await until(() => him.n === 3); assert.equal(R.n, 3); ok('faux messages ignorés : tour d\'un autre, choix périmé, double envoi, fausses pièces, JSON cassé');

  // Sans réponse : le jeu choisit au bout du temps prévu, puis de plus en plus vite
  party.T.answer = 250; const t0 = Date.now(); await until(() => C[0].n >= 8, 8000, 'choix automatiques'); assert(C[0].all.some((m) => m.t === 'tic')); ok(`joueurs muets : le jeu choisit pour eux (${((Date.now() - t0) / 1000).toFixed(1)} s)`);

  // Coupure de l'hôte : un robot joue, un autre devient hôte, puis retour dans la même partie
  for (const c of C.slice(0, 4)) c.joue = true; const y = C[0].last('you'), tok = R.players.find((p) => p.seat === C[0].me).token, seat = C[0].me; C[0].ws.close(); await until(() => C[1].last('room').host !== y.pid); const n = C[1].n; await until(() => C[1].n > n + 12, 8000, 'la partie continue');
  const b = await client(); b.send({ t: 'back', code, token: tok }); await until(() => b.last('go')); assert.equal(b.me, seat); assert(b.last('go').back); assert.equal(R.players.length, 4); const n2 = b.n; await until(() => b.n > n2 + 3); assert.deepEqual(b.view, C[1].view); ok('coupure : la partie continue, un autre devient hôte, et le joueur revient à sa place');
  // Départ volontaire : place laissée à un robot, partie jusqu'au bout
  C[1].send({ t: 'leave' }); await until(() => b.view && b.view.result, 20000, 'fin avec un robot'); await until(() => b.last('room').state === 'lobby'); assert.equal(b.last('room').players.length, 3); assert(b.last('room').players.some((p) => p.pid === b.last('room').host)); ok('un joueur (ou l\'hôte) quitte : un robot finit la partie à sa place');
  // Téléphone qui ne montre plus rien : il ne bloque pas les autres
  for (const c of [b, C[2], C[3]]) c.vide(); C[3].voit = C[3].joue = false; for (const c of [b, C[2], C[3]]) c.send({ t: 'start' }); await until(() => b.view && b.n >= 25, 9000, 'téléphone endormi'); ok('un téléphone endormi ne bloque personne');
  // Observateurs : ils voient tout, ne jouent pas, ne font attendre personne
  { const v = await client(), n = R.players.length; v.send({ t: 'join', code, name: 'Tard' }); await until(() => v.last('err')); assert(v.last('err').look); v.send({ t: 'watch', code, name: 'Vic' }); await until(() => v.last('go')); assert.equal(v.last('go').me, null); assert.equal(R.players.length, n); assert.equal(R.viewers.length, 1);
    await until(() => C[2].last('room').viewers.length === 1); const at = R.n; for (const t of ['act', 'ok', 'react', 'start', 'mp', 'mfin', 'set', 'role']) v.send({ t, n: R.n, k: 0, a: {}, racer: 5 }); await until(() => v.n > at && v.n >= C[2].n, 9000, 'observateur suit'); assert.equal(R.viewers.length, 1); assert(!R.ok || !R.ok.has(v.last('you').pid)); assert.equal(v.last('err').look, true);
    const w = await client(); w.send({ t: 'back', code, token: v.last('you').token }); await until(() => w.last('go')); assert.equal(w.last('go').me, null); w.send({ t: 'leave' }); await until(() => !R.viewers.length); ok('observateur : arrive en cours de partie, suit tout, revient, ne peut rien changer'); }
  // Tout le monde coupe : la partie attend, puis le salon disparaît
  for (const c of [b, C[2], C[3]]) c.ws.close(); await wait(60); await until(() => !R.mini, 250, 'fin du mini-jeu commencé'); /* un mini-jeu commencé va à son bout, puis la partie attend */ const stop = R.n; await wait(120); assert.equal(R.n, stop); await until(() => !party.rooms.size, 2000, 'salon effacé'); ok('plus personne : la partie s\'arrête, puis le salon est effacé');

  // Seul avec 3 robots ; coupure dans le salon
  const a = await client(), d = await client(); a.send({ t: 'create', name: 'A', racer: 5 }); await until(() => a.last('you')); d.send({ t: 'join', code: a.last('you').code, name: 'D', racer: 5 }); await until(() => d.last('room')); const td = d.last('you'); d.ws.close(); await until(() => a.last('room').players.length === 1, 1000, 'absent retiré du salon');
  const e = await client(); e.send({ t: 'back', code: td.code, token: td.token }); await until(() => e.last('lost')); a.send({ t: 'start' }); await until(() => a.view && a.view.result, 20000, 'partie avec 3 robots'); assert.equal(a.last('go').s.players.filter((p) => p.bot === 'sport').length, 3); await until(() => a.last('room').state === 'lobby'); await leave([a]); ok('un joueur et 3 robots, absent retiré du salon');
  process.exit(0);
})().catch((e) => { console.error('✘', e.stack); process.exit(1); });
