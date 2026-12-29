/* Liaison avec le serveur de salons (server/kart.js) : connexion, horloge commune, reprise après coupure. */
'use strict';
const Net = (() => {
  let ws = null, token = null, code = null, samples = [], offset = 0, tries = 0, closing = false, timer = null, vu = 0, calme = 0, why = '', ms = 0;
  const on = {}, fire = (n, ...a) => { if (on[n]) on[n](...a); };
  const N = {
    on, room: null, pid: 0, now: () => Date.now() + offset, get live() { return !!ws && ws.readyState === 1; },
    get silence() { return token ? Date.now() - vu : 0; }, get plein() { return !!ws && ws.bufferedAmount > 4000; }, // temps sans nouvelles du serveur ; envoi bouché
    get host() { return !!N.room && N.room.host === N.pid; },
    send(o) { if (N.live) ws.send(JSON.stringify(o)); },
    connect() {
      if (N.live) return Promise.resolve(); closing = false;
      return new Promise((ok, ko) => {
        let s; try { s = new WebSocket(new URL('ws', location.href.split(/[?#]/)[0]).href.replace(/^http/, 'ws')); } catch (e) { return ko(e); }
        let fini = false; const t = setTimeout(() => { fini = true; s.close(); ko(new Error('délai')); }, token ? 5000 : 15000);
        s.onopen = () => { if (fini) return s.close(); clearTimeout(t); ws = s; vu = Date.now(); calme = 0; for (let i = 0; i < 5; i++) setTimeout(ping, i * 120); clearInterval(timer); timer = setInterval(veille, 500); ok(); };
        s.onerror = () => { clearTimeout(t); ko(new Error('connexion')); };
        s.onmessage = e => { if (ws !== s) return; vu = Date.now(); calme = 0; let m; try { m = JSON.parse(e.data); } catch (x) { return; } receive(m); };
        s.onclose = e => { if (ws === s) coupe('fermee ' + e.code); };
      });
    },
    back(c, k) { code = c; token = k; return N.connect().then(() => N.send({ t: 'back', code, token })); }, // page rouverte : reprend sa place
    leave() { closing = true; N.send({ t: 'leave' }); token = code = null; N.room = null; if (ws) ws.close(); ws = null; clearInterval(timer); }
  };
  // Un téléphone peut perdre le réseau sans que la liaison se ferme : 3 s sans aucun message (le serveur répond chaque seconde), et on se reconnecte.
  function veille() { if (++calme % 2) ping(); if (calme > 6) { const s = ws; coupe('muet'); try { s.close(); } catch (e) { /* déjà fermée */ } } }
  function coupe(r) { ws = null; why = r; ms = Date.now() - vu; clearInterval(timer); if (!closing && token) { fire('cut'); tries = 0; retry(); } }
  function ping() { N.send({ t: 'ping', c: Date.now() }); }
  function retry() { if (closing || !token) return; if (++tries > 12) { token = null; N.room = null; return fire('lost'); } N.connect().then(() => N.send({ t: 'back', code, token, why, ms }), () => setTimeout(retry, 1500)); }
  function receive(m) {
    if (m.t === 'pong') { const n = Date.now(), rtt = n - m.c; samples.push([rtt, m.s + rtt / 2 - n]); if (samples.length > 300) samples.shift(); const best = samples.reduce((a, b) => b[0] < a[0] ? b : a)[1]; offset = samples.length < 6 || Math.abs(best - offset) > 250 ? best : offset + (best - offset) * .25; return; } // l'horloge glisse, sans sauter en pleine course
    if (m.t === 'you') { N.pid = m.pid; token = m.token; code = m.code; tries = 0; fire('you', m); return; }
    if (m.t === 'room') N.room = m;
    if (m.t === 'lost') { token = null; N.room = null; }
    fire(m.t, m);
  }
  return N;
})();
