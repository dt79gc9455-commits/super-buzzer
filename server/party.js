'use strict';
/* Zinzin Party sur le serveur Node : fichiers du jeu sous /party/ et connexions sur /party/ws. Les salons sont dans party-salons.js. */
const path = require('path'), { WebSocketServer } = require('ws'), { connect, refill, conns, rooms, T, SHOWN } = require('./party-salons');
const http = require('./statique')('/party', path.join(__dirname, '..', 'party'));

const wss = new WebSocketServer({ noServer: true, maxPayload: 4096 });
wss.on('connection', (ws) => { const c = connect(ws); ws.alive = true; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {}); ws.on('message', c.message); ws.on('close', c.close); });
setInterval(refill, 1000).unref();
setInterval(() => { for (const ws of conns) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 10000).unref();
const upgrade = (req, socket, head) => wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));

module.exports = { http, upgrade, rooms, T, SHOWN };
