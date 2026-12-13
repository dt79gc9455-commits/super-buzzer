// Simulation réseau : N vrais clients (N=6 par défaut, SIZE=6 ou 8) WebSocket rejoignent une partie publique et jouent jusqu'au bout.
// Lancer le serveur avec : SB_TIME_SCALE=0.25 FILL_BOTS_AFTER_MS=0 SB_DB=/tmp/sim.db node server/index.js
const WebSocket = require('ws');
const URL = process.env.URL || 'ws://localhost:8080/ws';
const N = Number(process.env.N || 6); const SIZE = Number(process.env.SIZE || 6); const log = [];
let start = Date.now();
function bot(i) {
  return new Promise((resolve) => {
    const ws = new WebSocket(URL); const st = { i, answers: 0, acks: {}, events: {} };
    let offset = 0; let choicesShownAt = 0; let cur = null;
    ws.on('open', () => { ws.send(JSON.stringify({ type: 'sync', c0: Date.now() })); ws.send(JSON.stringify({ type: 'hello', pseudo: 'Sim' + i, avatar: { shirt: '#123456' } })); });
    ws.on('message', (raw) => {
      const m = JSON.parse(raw);
      if (m.type === 'ping') return ws.send(JSON.stringify({ type: 'pong', ts: m.ts }));
      if (m.type === 'sync') { const now = Date.now(); offset = m.s + (now - m.c0) / 2 - now; return; }
      if (m.type === 'welcome') return ws.send(JSON.stringify({ type: 'quick', difficulty: 2, size: SIZE }));
      if (m.type === 'answer_ack') { st.acks[m.ok ? 'ok' : m.reason] = (st.acks[m.ok ? 'ok' : m.reason] || 0) + 1; return; }
      if (m.type !== 'ev') return;
      st.events[m.ev] = (st.events[m.ev] || 0) + 1;
      if (m.ev === 'choices') {
        cur = m.data; const unlockLocal = m.data.unlockAt - offset;
        const delay = Math.max(0, unlockLocal - Date.now()) + 200 + Math.random() * 1200;
        setTimeout(() => {
          const reaction = Date.now() - Math.max(unlockLocal, 0);
          const choice = Math.floor(Math.random() * cur.choices.length);
          ws.send(JSON.stringify({ type: 'answer', qid: cur.qid, choice, reaction }));
          ws.send(JSON.stringify({ type: 'answer', qid: cur.qid, choice, reaction: 1 })); // double buzzer volontaire
          st.answers++;
        }, delay);
      }
      if (m.ev === 'round_end' && i === 0) log.push(`manche ${m.data.round} → qualifiés ${m.data.qualified.join(',')} | éliminés ${m.data.eliminated.join(',')}`);
      if (m.ev === 'game_over') { st.over = m.data; ws.close(); resolve(st); }
    });
  });
}
Promise.all(Array.from({ length: N }, (_, i) => bot(i))).then((all) => {
  log.forEach((l) => console.log(l));
  console.log('joueurs dans la partie', all[0].over.ranking.length, '| vainqueur', all[0].over.winner, 'par', all[0].over.how, '| classement', all[0].over.ranking.join(' > '));
  console.log('événements reçus (client 0)', all[0].events);
  all.forEach((s) => console.log(`client ${s.i}: réponses envoyées ${s.answers}, accusés`, s.acks));
  console.log('durée', ((Date.now() - start) / 1000).toFixed(1), 's');
  process.exit(0);
});
setTimeout(() => { console.log('TIMEOUT'); process.exit(1); }, 180000);
