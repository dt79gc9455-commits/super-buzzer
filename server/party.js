'use strict';
/* Zinzin Party : fichiers du jeu sous /party/ et salons en ligne sur /party/ws (4 joueurs max).
   Le serveur fait tourner les règles de shared/party.js : lui seul lance les dés, déplace les pions et compte. Les téléphones envoient
   seulement leurs choix, puis « ok » quand ils ont fini de montrer un paquet d'événements : ainsi, tout le monde avance ensemble.
   Joueur absent ou parti : un robot répond pour lui ; il peut revenir jusqu'à la fin de la partie. */
const path = require('path'), fs = require('fs'), crypto = require('crypto');
const { WebSocketServer } = require('ws');
const { Party, CFG, LEVELS, gains } = require('../shared/party'), board = require('../party/js/boards').BOARDS[0];
const MINIS = Object.fromEntries(fs.readdirSync(path.join(__dirname, '..', 'party', 'minis')).filter((f) => f.endsWith('.js')).map((f) => { const m = require('../party/minis/' + f); return [m.id, m]; }));
const T = { answer: 20000, idle: 5000, lobby: 25000, empty: 600000, margin: 4000, bot: 150, show: 1, budget: 60 }; // en ms ; les tests les raccourcissent
const MAX = 4, RACERS = 8, rooms = new Map();
const http = require('./statique')('/party', path.join(__dirname, '..', 'party'));

const out = (p, o) => { if (p.ws && p.ws.readyState === 1 && p.ws.bufferedAmount < 262144) p.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); };
const all = (r, o) => { const s = JSON.stringify(o); for (const p of r.players) out(p, s); };
const int = (v, n, d = 0) => (Number.isInteger(v) && v >= 0 && v < n ? v : d);
const cleanName = (s) => String(s || '').replace(/[\p{C}<>&"'`]/gu, '').trim().slice(0, 12) || 'Joueur';
const newCode = () => { const A = 'ABCDEFGHJKLMNPRSTUVWXYZ'; let c; do { c = Array.from({ length: 4 }, () => A[crypto.randomInt(A.length)]).join(''); } while (rooms.has(c)); return c; };
const freeRacer = (r, want, self) => { const used = new Set(r.players.filter((p) => p !== self).map((p) => p.racer)); for (let i = 0; i < RACERS; i++) if (!used.has((want + i) % RACERS)) return (want + i) % RACERS; return 0; };
const publish = (r) => all(r, { t: 'room', code: r.code, host: r.host, state: r.state, rounds: r.rounds, level: r.level, players: r.players.map((p) => ({ pid: p.pid, name: p.name, racer: p.racer, on: !!p.ws, seat: p.seat })) });

/* ---------- Partie ---------- */
// Temps qu'un téléphone met au plus à montrer un événement : au-delà, on n'attend plus les retardataires.
const SHOWN = { order: 2800, crown: 3800, round: 1100, final: 2700, dice: 1000, step: 700, land: 500, jump: 1500, coins: 1000, surprise: 3000, buy: 3600, duel: 2000, duelEnd: 1500, miniEnd: 5000 };
const seated = (r, id) => r.players.find((p) => p.seat === id), present = (r) => r.players.filter((p) => p.ws && p.seat);
function send(r, ev, mini) {
  if (r.ok) for (const p of present(r)) if (!r.ok.has(p.pid)) p.slow++; // deux retards de suite : on ne l'attend plus, jusqu'à son prochain « ok »
  r.n++; r.ok = new Set(); r.answerBy = 0; r.showBy = Date.now() + T.margin + ev.reduce((s, e) => s + (SHOWN[e.t] || 0), 0) * T.show;
  all(r, { t: 'ev', n: r.n, ev, mini, s: r.g.view() });
  if (r.g.over) { r.state = 'lobby'; r.g = null; clearTimeout(r.timer); for (const p of r.players.slice()) { p.seat = null; if (!p.ws) remove(p); } if (rooms.has(r.code)) publish(r); return; }
  plan(r);
}
// Décide de la suite : tout de suite pour un robot quand tout le monde a vu, sinon au bout du temps de réponse.
function plan(r) {
  clearTimeout(r.timer); if (!r.g) return; const now = Date.now(), here = present(r), w = r.g.s.wait;
  if (!here.length) { r.emptyAt = r.emptyAt || now; r.timer = setTimeout(() => drop(r), Math.max(0, r.emptyAt + T.empty - now)); return; } // plus personne : la partie s'arrête et attend un retour
  r.emptyAt = 0; const p = w.t === 'mini' ? null : seated(r, w.id), human = p && p.ws, late = now >= r.showBy;
  if (human) {
    if (!r.answerBy && (r.ok.has(p.pid) || late)) { r.answerBy = now + (p.missed >= 2 ? T.idle : T.answer); all(r, { t: 'tic', n: r.n, at: r.answerBy }); }
    if (r.answerBy && now >= r.answerBy) { p.missed++; return send(r, r.g.act(w.id, r.g.auto())); }
    r.timer = setTimeout(() => plan(r), Math.max(5, (r.answerBy || r.showBy) - now)); return;
  }
  if (late || here.every((q) => r.ok.has(q.pid) || q.slow >= 2)) { r.showBy = Math.min(r.showBy, now); r.timer = setTimeout(() => robot(r), T.bot); return; }
  r.timer = setTimeout(() => plan(r), Math.max(5, r.showBy - now));
}
function robot(r) {
  const w = r.g && r.g.s.wait; if (!w) return; if (w.t !== 'mini') { const p = seated(r, w.id); return p && p.ws ? plan(r) : send(r, r.g.act(w.id, r.g.botAct())); }
  // En attendant les mini-jeux en ligne (C13), le serveur les fait jouer par des robots de même niveau : tout le monde a la même chance.
  const ids = w.teams.flat(), sim = new MINIS[w.game].Sim({ ids, seed: crypto.randomInt(2 ** 31), bots: Object.fromEntries(ids.map((id) => [id, r.g.p(id).bot || 'sport'])) }); while (!sim.over) sim.step(1 / 60);
  const result = sim.result(), mini = { game: w.game, duel: w.duel, ids, gain: w.duel ? null : gains(w, result) }; send(r, r.g.miniResult(result), mini);
}
function start(r) {
  const here = r.players.filter((p) => p.ws), used = new Set(here.map((p) => p.racer)), rest = [...Array(RACERS).keys()].filter((i) => !used.has(i)); if (!here.length) return;
  for (const p of r.players.slice()) if (!p.ws) remove(p);
  const seats = here.map((p, i) => { p.seat = 'j' + i; p.missed = p.slow = 0; return { id: p.seat, name: p.name, racer: p.racer, bot: null }; });
  while (seats.length < MAX) seats.push({ id: 'j' + seats.length, name: '', racer: rest.splice(crypto.randomInt(rest.length), 1)[0], bot: r.level });
  r.g = new Party({ board, players: seats, rounds: r.rounds, seed: crypto.randomInt(2 ** 32), minis: Object.keys(MINIS) }); r.state = 'game'; r.n = 0; r.ok = null; r.emptyAt = 0;
  publish(r); for (const p of here) out(p, { t: 'go', me: p.seat, n: 0, s: r.g.view() }); send(r, r.g.opening);
}

/* ---------- Salons ---------- */
const drop = (r) => { clearTimeout(r.timer); for (const p of r.players) { clearTimeout(p.timer); p.room = null; if (p.ws) out(p, { t: 'lost' }); } rooms.delete(r.code); };
const newHost = (r) => { if (!r.players.some((p) => p.pid === r.host && p.ws)) { const h = r.players.find((p) => p.ws); if (h) r.host = h.pid; } };
function remove(p) {
  const r = p.room; if (!r) return; p.room = p.seat = null; clearTimeout(p.timer); r.players = r.players.filter((q) => q !== p);
  if (!r.players.length) return drop(r); if (r.host === p.pid) r.host = r.players[0].pid; newHost(r); publish(r); plan(r);
}
function enter(p, r, m) {
  if (p.room) remove(p);
  p.name = cleanName(m.name); p.room = r; p.seat = null; p.missed = 0; p.token = crypto.randomBytes(12).toString('hex'); p.pid = ++r.seq; p.racer = freeRacer(r, int(m.racer, RACERS), p); r.players.push(p);
  if (!r.host) r.host = p.pid; out(p, { t: 'you', pid: p.pid, token: p.token, code: r.code }); publish(r);
}
function onMessage(p, m) {
  const r = p.room;
  if (m.t === 'ping') return out(p, { t: 'pong', c: m.c, s: Date.now() });
  if (m.t === 'create') {
    if (rooms.size >= 500) return out(p, { t: 'err', m: 'Trop de salons ouverts, réessaie dans un moment.' });
    const n = { code: newCode(), players: [], seq: 0, host: 0, rounds: CFG.rounds.includes(m.rounds) ? m.rounds : CFG.rounds[0], level: LEVELS.includes(m.level) ? m.level : 'sport', state: 'lobby', g: null, timer: null };
    rooms.set(n.code, n); return enter(p, n, m);
  }
  if (m.t === 'join') {
    const n = rooms.get(String(m.code || '').toUpperCase().trim()); if (!n) return out(p, { t: 'err', m: 'Aucun salon avec ce code. Vérifie les 4 lettres.' }); if (n === r) return publish(n);
    if (n.players.length >= MAX) return out(p, { t: 'err', m: `Ce salon est complet (${MAX} joueurs).` });
    if (n.state !== 'lobby') return out(p, { t: 'err', m: 'La partie a déjà commencé. Attends la prochaine !' });
    return enter(p, n, m);
  }
  if (m.t === 'back') { // retour après une coupure, ou page rouverte
    const n = rooms.get(String(m.code || '')), old = n && n.players.find((q) => q.token === m.token); if (!old) return out(p, { t: 'lost' });
    if (old !== p) { clearTimeout(old.timer); const w = old.ws; if (w) { old.ws = null; w.player = null; w.close(); } if (p.room) remove(p); old.ws = p.ws; p.ws.player = old; old.budget = T.budget; old.missed = old.slow = 0; }
    out(old, { t: 'you', pid: old.pid, token: old.token, code: n.code }); newHost(n); publish(n);
    if (n.g && old.seat) { out(old, { t: 'go', me: old.seat, n: n.n, s: n.g.view(), back: true }); if (n.answerBy) out(old, { t: 'tic', n: n.n, at: n.answerBy }); n.ok.delete(old.pid); if (!n.answerBy) n.showBy = Math.max(n.showBy, Date.now() + T.margin); plan(n); }
    return;
  }
  if (!r) return;
  if (m.t === 'leave') return remove(p);
  if (m.t === 'ok') { if (r.g && p.seat && m.n === r.n && !r.ok.has(p.pid)) { r.ok.add(p.pid); p.slow = 0; plan(r); } return; }
  if (m.t === 'act') { // le moteur refuse tout choix interdit
    const w = r.g && r.g.s.wait; if (!w || !p.seat || m.n !== r.n || w.t === 'mini' || w.id !== p.seat) return; const ev = r.g.act(p.seat, m.a && typeof m.a === 'object' ? m.a : {}); if (ev) { p.missed = 0; send(r, ev); } return;
  }
  if (r.state !== 'lobby') return;
  if (m.t === 'set') {
    if (m.racer !== undefined) { const w = int(m.racer, RACERS, p.racer); if (!r.players.some((q) => q !== p && q.racer === w)) p.racer = w; }
    if (p.pid === r.host) { if (CFG.rounds.includes(m.rounds)) r.rounds = m.rounds; if (LEVELS.includes(m.level)) r.level = m.level; } return publish(r);
  }
  if (m.t === 'start' && p.pid === r.host) start(r);
}

const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 }), conns = new Set();
wss.on('connection', (ws) => {
  ws.player = { ws, room: null, budget: T.budget }; ws.alive = true; conns.add(ws); ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
  ws.on('message', (raw) => { const p = ws.player; if (!p || --p.budget < 0) return; let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return; try { onMessage(p, m); } catch (e) { console.error('party', e); } });
  ws.on('close', () => { conns.delete(ws); const p = ws.player; if (!p || p.ws !== ws) return; p.ws = null; const r = p.room; if (!r) return; if (!p.seat) p.timer = setTimeout(() => { if (!p.seat) remove(p); }, T.lobby); newHost(r); publish(r); plan(r); });
});
setInterval(() => { for (const ws of conns) if (ws.player) ws.player.budget = T.budget; }, 1000).unref();
setInterval(() => { for (const ws of conns) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 10000).unref();
const upgrade = (req, socket, head) => wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));

module.exports = { http, upgrade, rooms, T };
