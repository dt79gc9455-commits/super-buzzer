// Revanche : 3 joueurs en salon privé, partie courte, puis "Rejouer" → même code, mêmes joueurs
const WebSocket = require('ws');
const URL = process.env.URL || 'ws://localhost:8099/ws';
const mk = (i) => new Promise((res) => {
  const ws = new WebSocket(URL); const c = { ws, i, log: [], over: 0, starts: 0 };
  ws.on('open', () => ws.send(JSON.stringify({ type: 'hello', pseudo: 'T' + i, avatar: {} })));
  ws.on('message', (d) => {
    const m = JSON.parse(d); c.log.push(m.type);
    if (m.type === 'ping') ws.send(JSON.stringify({ type: 'pong', ts: m.ts }));
    if (m.type === 'welcome') res(c);
    if (m.type === 'room') c.room = m.room;
    if (m.type === 'rematch_open') c.invited = m;
    if (m.type === 'ev') {
      if (m.ev === 'game_start') c.starts++;
      if (m.ev === 'game_over') c.over++;
      if (m.ev === 'question') { const q = m.data; setTimeout(() => ws.send(JSON.stringify({ type: 'answer', qid: q.id, choice: 0, rt: 400 + c.i * 50 })), 300 + c.i * 100); }
    }
  });
});
(async () => {
  const cs = await Promise.all([1, 2, 3].map(mk));
  cs[0].ws.send(JSON.stringify({ type: 'create', difficulty: 2 }));
  await new Promise((r) => setTimeout(r, 400));
  const code = cs[0].room.code;
  for (const c of cs.slice(1)) c.ws.send(JSON.stringify({ type: 'join', code }));
  await new Promise((r) => setTimeout(r, 400));
  cs[0].ws.send(JSON.stringify({ type: 'start' }));
  const until = (f, ms) => new Promise((res, rej) => { const t0 = Date.now(); const iv = setInterval(() => { if (f()) { clearInterval(iv); res(); } else if (Date.now() - t0 > ms) { clearInterval(iv); rej(new Error('timeout')); } }, 100); });
  await until(() => cs.every((c) => c.over >= 1), 120000);
  console.log('partie 1 finie, code', code);
  cs[1].ws.send(JSON.stringify({ type: 'rematch', code }));
  await until(() => cs[0].invited && cs[2].invited, 3000);
  console.log('invitations reçues, code', cs[0].invited.code);
  cs[0].ws.send(JSON.stringify({ type: 'rematch', code }));
  cs[2].ws.send(JSON.stringify({ type: 'rematch', code }));
  await new Promise((r) => setTimeout(r, 600));
  console.log('membres', cs[1].room.members.length, 'code', cs[1].room.code, 'host', cs[1].room.hostId);
  if (cs[1].room.code !== code || cs[1].room.members.length !== 3) throw new Error('KO');
  cs[1].ws.send(JSON.stringify({ type: 'start' }));
  await until(() => cs.every((c) => c.over >= 2), 120000);
  console.log('partie 2 finie : OK');
  process.exit(0);
})().catch((e) => { console.error('ECHEC', e.message); process.exit(1); });
