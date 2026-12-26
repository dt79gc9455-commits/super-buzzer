'use strict';
/* Fabrique le serveur de Zinzin Kart pour Cloudflare Workers à partir de server/kart.js : node scripts/construire-kart-serveur.js sortie.js
   Un seul objet durable « europe » tient tous les salons. */
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'server', 'kart.js'), 'utf8'), a = src.indexOf('const MAX ='), b = src.indexOf('const wss =');
if (a < 0 || b < 0) throw new Error('server/kart.js a changé de forme');
const jeu = src.slice(a, b).replace(/^const http = .*\n/m, ''); if (/\brequire\(|\bpath\b|\bstatique\b/.test(jeu)) throw new Error('dépendance inattendue');
fs.writeFileSync(process.argv[2], `import crypto from 'node:crypto';
import { DurableObject } from 'cloudflare:workers';
${jeu}
const SILENCE = 25000, REVEIL = 20000, conns = new Set();
function connect(ws) {
  ws.player = { ws, room: null, budget: BUDGET }; conns.add(ws);
  return {
    message(raw) { const p = ws.player; if (!p || --p.budget < 0) return; let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return; try { onMessage(p, m); } catch (e) { console.error('kart', e); } },
    close() {
      if (!conns.delete(ws)) return; const p = ws.player; if (!p || p.ws !== ws) return; p.ws = null; if (!p.room) return;
      p.timer = setTimeout(() => remove(p), BACK_MS); p.away = true; drivers(p.room); const r = p.room;
      if (r.host === p.pid) { const h = r.players.find(q => q.ws); if (h) r.host = h.pid; } publish(r);
    }
  };
}
export class Salons extends DurableObject {
  constructor(ctx, env) { super(ctx, env); rooms.clear(); conns.clear(); this.timer = null; }
  start() {
    if (!this.timer) this.timer = setInterval(() => {
      const now = Date.now(); for (const ws of [...conns]) { if (ws.player) ws.player.budget = BUDGET; if (now - ws.heard > SILENCE) ws.close(); }
      if (!conns.size && !rooms.size) { clearInterval(this.timer); this.timer = null; }
    }, 1000);
  }
  async alarm() { if (rooms.size) await this.ctx.storage.setAlarm(Date.now() + REVEIL); }
  async fetch(req) {
    if (req.headers.get('Upgrade') !== 'websocket') return Response.json({ ok: true, salons: rooms.size, connectes: conns.size });
    const [client, s] = Object.values(new WebSocketPair()); s.accept(); this.start(); if (!await this.ctx.storage.getAlarm()) await this.ctx.storage.setAlarm(Date.now() + REVEIL);
    let h; const fin = () => setTimeout(() => h.close(), 0);
    const ws = { bufferedAmount: 0, heard: Date.now(), get readyState() { return s.readyState; }, send(x) { try { s.send(x); } catch { fin(); } }, close() { try { s.close(1000); } catch {} fin(); } };
    h = connect(ws);
    s.addEventListener('message', e => { ws.heard = Date.now(); if (typeof e.data === 'string' && e.data.length <= 4096) h.message(e.data); });
    s.addEventListener('close', () => { try { s.close(1000); } catch {} fin(); }); s.addEventListener('error', fin);
    return new Response(null, { status: 101, webSocket: client });
  }
}
export default {
  async fetch(req, env) {
    const u = new URL(req.url), hub = () => env.SALONS.get(env.SALONS.idFromName('europe'), { locationHint: 'weur' });
    if (u.pathname === '/') return Response.redirect(u.origin + '/kart/' + u.search, 302);
    if (u.pathname === '/kart/ws') return req.headers.get('Upgrade') === 'websocket' ? hub().fetch(req) : new Response('Connexion du jeu', { status: 426 });
    if (u.pathname === '/kart/ping') return new Response('ok');
    if (u.pathname === '/kart/sante') return hub().fetch(new Request(req.url));
    return new Response('Introuvable', { status: 404 });
  }
};
`);
