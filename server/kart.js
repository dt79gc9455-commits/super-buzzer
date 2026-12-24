'use strict';
/* Zinzin Kart en ligne : fichiers du jeu sous /kart/ et salons temps réel sur /kart/ws (8 joueurs max).
   Chaque joueur calcule son propre kart ; un « pilote » (un des joueurs) calcule les robots.
   Le serveur gère les salons, l'horloge commune, qui a le droit d'envoyer quoi, et relaie le reste. */
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto');
const { WebSocketServer } = require('ws');

const ROOT = path.join(__dirname, '..', 'kart');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };
const MAX = 8, KARTS = 8, TRACKS = 6, LEVELS = 3, TICK = 50, START_MS = 6500, AWAY_MS = 2500, BACK_MS = 25000, END_MS = 60000, POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
const rooms = new Map();

/* ---------- Fichiers ---------- */
const cache = new Map();
function http(req, res, pathname) {
  if (pathname !== '/kart' && !pathname.startsWith('/kart/')) return false;
  if (pathname === '/kart') { res.writeHead(302, { Location: '/kart/' + (new URL(req.url, 'http://x').search || '') }); res.end(); return true; }
  if (pathname === '/kart/ping') { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok'); return true; }
  let rel; try { rel = decodeURIComponent(pathname.slice(6)) || 'index.html'; } catch { rel = '?'; }
  const full = path.join(ROOT, rel), type = TYPES[path.extname(full)];
  if (!full.startsWith(ROOT + path.sep) || !type) { res.writeHead(404); res.end('Introuvable'); return true; }
  fs.stat(full, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end('Introuvable'); }
    const tag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`, head = { 'Content-Type': type, 'Cache-Control': 'no-cache', ETag: tag };
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, head); return res.end(); }
    let f = cache.get(full);
    if (!f || f.tag !== tag) { const raw = fs.readFileSync(full); f = { tag, raw, gz: type.startsWith('image/') ? null : zlib.gzipSync(raw) }; cache.set(full, f); }
    const gz = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
    if (gz) head['Content-Encoding'] = 'gzip'; if (f.gz) head.Vary = 'Accept-Encoding';
    res.writeHead(200, head); res.end(gz ? f.gz : f.raw);
  });
  return true;
}

/* ---------- Salons ---------- */
const out = (p, o) => { if (p.ws && p.ws.readyState === 1 && p.ws.bufferedAmount < 262144) p.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); };
const all = (r, o, except) => { const s = JSON.stringify(o); for (const p of r.players) if (p !== except) out(p, s); };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const int = (v, n, d = 0) => Number.isInteger(v) && v >= 0 && v < n ? v : d;
const cleanName = s => String(s || '').replace(/[\p{C}<>&"']/gu, '').trim().slice(0, 12) || 'Joueur';
/* Championnat : le serveur compte les points, pour que tout le monde voie le même classement. */
function champView(r) {
  const c = r.champ; if (!c) return null; const used = new Set(r.players.map(p => p.racer)), zero = { pts: 0, gain: 0, wins: 0, last: 9 };
  const list = [...r.players.map(p => ({ pid: p.pid, id: p.racer, ...(c.pts['p' + p.pid] || zero) })), ...(r.bots ? [...Array(KARTS).keys()].filter(i => !used.has(i)).map(i => ({ pid: 0, id: i, ...(c.pts['b' + i] || zero) })) : [])];
  return { n: c.n, len: c.len, from: c.from, list: list.sort((a, b) => b.pts - a.pts || b.wins - a.wins || a.last - b.last) };
}
function score(r) {
  const c = r.champ; if (!c || !Object.keys(r.fin).length) return; // personne à l'arrivée : la course ne compte pas
  for (const k in c.pts) c.pts[k].gain = 0;
  r.grid.slice().sort((a, b) => (r.fin[a.id] || 1e9) - (r.fin[b.id] || 1e9) || (r.prog[b.id] || 0) - (r.prog[a.id] || 0)).forEach((g, i) => { const k = g.pid ? 'p' + g.pid : 'b' + g.id, q = c.pts[k] = c.pts[k] || { pts: 0, gain: 0, wins: 0, last: 9 }; q.gain = POINTS[i]; q.pts += POINTS[i]; q.last = i; if (!i) q.wins++; });
  c.n++; if (c.n < c.len) r.track = (c.from + c.n) % TRACKS;
}
const publish = r => all(r, { t: 'room', code: r.code, host: r.host, track: r.track, level: r.level, bots: r.bots, races: r.races, champ: champView(r), state: r.state, players: r.players.map(p => ({ pid: p.pid, name: p.name, racer: p.racer, look: p.looks[p.racer] || [0, 0, 0, 0, 0, 0, 0], on: !!p.ws, race: p.race })) });

function newCode() { const A = 'ABCDEFGHJKLMNPRSTUVWXYZ'; let c; do { c = Array.from({ length: 4 }, () => A[crypto.randomInt(A.length)]).join(''); } while (rooms.has(c)); return c; }
function freeRacer(r, want, self) { const used = new Set(r.players.filter(p => p !== self).map(p => p.racer)); want = int(want, KARTS); for (let i = 0; i < KARTS; i++) if (!used.has((want + i) % KARTS)) return (want + i) % KARTS; return 0; }

/* Qui calcule quel kart : son joueur s'il est là, sinon le pilote. */
function drivers(r) {
  if (!r.grid) return; const here = r.players.filter(p => p.race && !p.away && p.ws);
  if (!here.some(p => p.pid === r.pilot)) r.pilot = here[0] ? here[0].pid : null;
  const drv = {}; for (const g of r.grid) { const p = here.find(q => q.pid === g.pid); drv[g.id] = p ? p.pid : r.pilot; }
  if (JSON.stringify(drv) !== JSON.stringify(r.drv)) { r.drv = drv; all(r, { t: 'drv', drv }); }
}
function checkEnd(r) {
  if (r.state !== 'race') return; const racing = r.players.filter(p => p.race && !p.done && !p.gone && !p.away);
  if (racing.length && !(r.firstDone && Date.now() - r.firstDone > END_MS)) return;
  r.state = 'lobby'; score(r); publish(r);
}
function start(r) {
  const taken = new Set(r.players.map(p => p.racer)), grid = r.players.filter(p => p.ws).map(p => ({ id: p.racer, pid: p.pid, name: p.name, look: p.looks[p.racer] || [0, 0, 0, 0, 0, 0, 0] }));
  if (r.bots) for (const id of shuffle([...Array(KARTS).keys()])) if (!taken.has(id)) grid.push({ id, pid: 0 });
  if (grid.length < 2 || r.champ && r.champ.n >= r.champ.len) return;
  if (r.races > 1 && !r.champ) r.champ = { n: 0, len: r.races, from: r.track, pts: {} };
  r.fin = {}; r.prog = {};
  shuffle(grid); r.grid = grid; r.state = 'race'; r.at = Date.now() + START_MS; r.buf = {}; r.drv = null; r.pilot = null; r.firstDone = 0;
  for (const p of r.players) { p.race = !!p.ws; p.away = p.done = p.gone = false; p.seen = r.at + 4000; }
  publish(r); all(r, { t: 'go', at: r.at, track: r.track, level: r.level, grid }); drivers(r);
}
function remove(p) {
  const r = p.room; if (!r) return; p.room = null; clearTimeout(p.timer);
  r.players = r.players.filter(q => q !== p);
  if (!r.players.length) { clearInterval(r.loop); rooms.delete(r.code); return; }
  if (r.host === p.pid) r.host = (r.players.find(q => q.ws) || r.players[0]).pid;
  drivers(r); checkEnd(r); publish(r);
}
/* Tenue d'un pilote : sept petits numéros, vérifiés à nouveau par le jeu. */
const cleanLook = l => [0, 1, 2, 3, 4, 5, 6].map(i => Array.isArray(l) ? int(l[i], 32, 0) : 0);
function enter(p, r, m) {
  if (p.room) remove(p);
  p.name = cleanName(m.name); p.room = r; p.race = p.away = p.done = p.gone = false; p.looks = Array.isArray(m.looks) ? m.looks.slice(0, KARTS).map(cleanLook) : []; p.token = crypto.randomBytes(12).toString('hex'); p.pid = ++r.seq; p.racer = freeRacer(r, m.racer, p); r.players.push(p);
  if (!r.host) r.host = p.pid; out(p, { t: 'you', pid: p.pid, token: p.token, code: r.code }); publish(r);
}
function tick(r) {
  const now = Date.now();
  if (r.state === 'race' || r.grid) {
    const k = Object.values(r.buf || {}); if (k.length) { r.buf = {}; all(r, { t: 's', k }); }
    if (now - (r.chk || 0) > 500) { r.chk = now; for (const p of r.players) if (p.race && !p.away && now - p.seen > AWAY_MS) p.away = true; drivers(r); checkEnd(r); }
  }
}

function onMessage(p, m) {
  const r = p.room;
  switch (m.t) {
    case 'ping': return out(p, { t: 'pong', c: m.c, s: Date.now() });
    case 'create': {
      if (rooms.size >= 500) return out(p, { t: 'err', m: 'Trop de salons ouverts, réessaie dans un moment.' });
      const n = { code: newCode(), players: [], seq: 0, host: 0, track: int(m.track, TRACKS), level: int(m.level, LEVELS, 1), bots: true, races: 1, champ: null, state: 'lobby', grid: null };
      rooms.set(n.code, n); n.loop = setInterval(() => tick(n), TICK); return enter(p, n, m);
    }
    case 'join': {
      const n = rooms.get(String(m.code || '').toUpperCase().trim());
      if (!n) return out(p, { t: 'err', m: 'Aucun salon avec ce code. Vérifie les 4 lettres.' });
      if (n !== r && n.players.length >= MAX) return out(p, { t: 'err', m: `Ce salon est complet (${MAX} joueurs).` });
      return enter(p, n, m);
    }
    case 'back': { // retour après une coupure de réseau
      const n = rooms.get(String(m.code || '')), old = n && n.players.find(q => q.token === m.token);
      if (!old) return out(p, { t: 'lost' });
      if (old !== p) { clearTimeout(old.timer); const w = old.ws; if (w) { old.ws = null; w.player = null; w.close(); } if (p.room) remove(p); old.ws = p.ws; p.ws.player = old; old.budget = 60; old.seen = Date.now(); }
      out(old, { t: 'you', pid: old.pid, token: old.token, code: n.code }); if (n.drv) out(old, { t: 'drv', drv: n.drv }); return publish(n);
    }
  }
  if (!r) return;
  switch (m.t) {
    case 'leave': return remove(p);
    case 'set':
      if (r.champ) return; // pendant un championnat, pilotes et réglages ne bougent plus
      if (m.racer !== undefined && r.state === 'lobby') { const w = int(m.racer, KARTS, p.racer); if (!r.players.some(q => q !== p && q.racer === w)) p.racer = w; }
      if (p.pid === r.host) { if (m.track !== undefined) r.track = int(m.track, TRACKS, r.track); if (m.level !== undefined) r.level = int(m.level, LEVELS, r.level); if (m.bots !== undefined) r.bots = !!m.bots; if ([1, 3, 6].includes(m.races)) r.races = m.races; }
      return publish(r);
    case 'stop': if (p.pid === r.host && r.champ && r.state === 'lobby') { r.champ = null; publish(r); } return;
    case 'start': if (p.pid === r.host && r.state === 'lobby') start(r); return;
    case 'out': if (p.race) { p.gone = p.away = true; drivers(r); checkEnd(r); } return;
    case 's': {
      if (!p.race || p.gone || !Array.isArray(m.k)) return; const now = Date.now(); p.seen = Math.max(p.seen, now); if (p.away) { p.away = false; drivers(r); }
      for (const a of m.k.slice(0, KARTS)) if (Array.isArray(a) && a.length < 24 && a.every(Number.isFinite) && r.drv && r.drv[a[1]] === p.pid) { a[0] = Math.min(now, Math.max(now - 400, a[0])); r.buf[a[1]] = a; if (a.length > 12) r.prog[a[1]] = a[12]; }
      return;
    }
    case 'e': {
      const e = m.e; if (!p.race || !r.drv || !e || typeof e !== 'object' || r.drv[e.k] !== p.pid) return;
      if (e.n === 'fin' && !r.fin[e.k] && r.state === 'race') { const s = (Date.now() - r.at) / 1000; r.fin[e.k] = Math.max(.001, s - 1.5, Math.min(s, Number.isFinite(e.t) ? e.t : s)); }
      if (e.n === 'fin' && !p.done && r.grid.some(g => g.id === e.k && g.pid === p.pid)) { p.done = true; r.firstDone = r.firstDone || Date.now(); }
      all(r, { t: 'e', e }, p); if (e.n === 'fin') checkEnd(r);
    }
  }
}

const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 }), conns = new Set();
wss.on('connection', ws => {
  ws.player = { ws, room: null, budget: 60 }; ws.alive = true; conns.add(ws);
  ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {});
  ws.on('message', raw => { const p = ws.player; if (!p || --p.budget < 0) return; let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return; try { onMessage(p, m); } catch (e) { console.error('kart', e); } });
  ws.on('close', () => {
    conns.delete(ws); const p = ws.player; if (!p || p.ws !== ws) return; p.ws = null; if (!p.room) return;
    p.timer = setTimeout(() => remove(p), BACK_MS); p.away = true; drivers(p.room); const r = p.room;
    if (r.host === p.pid) { const h = r.players.find(q => q.ws); if (h) r.host = h.pid; } publish(r);
  });
});
setInterval(() => { for (const ws of conns) if (ws.player) ws.player.budget = 60; }, 1000).unref();
setInterval(() => { for (const ws of conns) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000).unref();
const upgrade = (req, socket, head) => wss.handleUpgrade(req, socket, head, ws => wss.emit('connection', ws, req));

module.exports = { http, upgrade, rooms };

/* Lancement seul, sans le quiz : node server/kart.js */
if (require.main === module) {
  const port = process.env.PORT || 8081;
  const s = require('http').createServer((q, a) => { const u = new URL(q.url, 'http://x'); if (!http(q, a, u.pathname)) { a.writeHead(302, { Location: '/kart/' }); a.end(); } });
  s.on('upgrade', (q, k, h) => q.url.split('?')[0] === '/kart/ws' ? upgrade(q, k, h) : k.destroy());
  s.listen(port, () => console.log(`Zinzin Kart prêt sur http://localhost:${port}/kart/`));
}
