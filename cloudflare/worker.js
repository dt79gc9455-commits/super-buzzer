/* Zinzin Party sur Cloudflare. Les fichiers du jeu sont servis directement (voir build.js) ; ici n'arrive que le reste.
   L'arbitre des parties en ligne est un seul objet, « Salons », placé en Europe de l'Ouest, près des joueurs. Il garde les parties en mémoire. */
import { DurableObject } from 'cloudflare:workers';
import salons from '../server/party-salons.js';

const { connect, refill, conns, rooms } = salons, MUET = 25000, VEILLE = 20000; // le téléphone envoie un signe toutes les 2 s : après 25 s de silence, il est coupé

export class Salons extends DurableObject {
  constructor(ctx, env) { super(ctx, env); rooms.clear(); conns.clear(); this.timer = null; this.veille = false; }
  start() { // chaque seconde, tant que quelqu'un est là
    if (!this.timer) this.timer = setInterval(() => { refill(); const now = Date.now(); for (const ws of [...conns]) if (now - ws.heard > MUET) ws.close(); this.garde(); if (!conns.size && !rooms.size) { clearInterval(this.timer); this.timer = null; } }, 1000);
  }
  // Garde la partie en mémoire quand tout le monde a verrouillé son téléphone. Jamais pendant qu'on joue : Cloudflare retient tous les messages tant que l'écriture n'est pas finie.
  garde() { if (conns.size || !rooms.size || this.veille) return; this.veille = true; this.ctx.storage.setAlarm(Date.now() + VEILLE).catch(() => { this.veille = false; }); }
  async alarm() { this.veille = false; if (rooms.size) this.start(); }
  async fetch(request) {
    if (request.headers.get('Upgrade') !== 'websocket') return Response.json({ ok: true, salons: rooms.size, connectes: conns.size });
    const [client, socket] = Object.values(new WebSocketPair()); socket.accept(); this.start();
    const ws = { bufferedAmount: 0, heard: Date.now(), get readyState() { return socket.readyState; }, send(t) { try { socket.send(t); } catch { end(); } }, close() { try { socket.close(1000); } catch { /* déjà fermé */ } end(); } }, c = connect(ws), end = () => setTimeout(c.close, 0);
    socket.addEventListener('message', (e) => { ws.heard = Date.now(); if (typeof e.data === 'string' && e.data.length <= 4096) c.message(e.data); });
    socket.addEventListener('close', () => { try { socket.close(1000); } catch { /* déjà fermé */ } end(); }); socket.addEventListener('error', end);
    return new Response(null, { status: 101, webSocket: client });
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url), hub = () => env.SALONS.get(env.SALONS.idFromName('europe'), { locationHint: 'weur' });
    if (url.pathname === '/') return Response.redirect(`${url.origin}/party/${url.search}`, 302);
    if (url.pathname === '/party/ws') return request.headers.get('Upgrade') === 'websocket' ? hub().fetch(request) : new Response('Connexion du jeu', { status: 426 });
    if (url.pathname === '/party/ping') return new Response('ok');
    if (url.pathname === '/party/sante') return hub().fetch(new Request(request.url)); // qui joue : à regarder avant une mise à jour
    return new Response('Introuvable', { status: 404 });
  },
};
