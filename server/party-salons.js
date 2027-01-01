'use strict';
/* Zinzin Party : salons en ligne (4 joueurs max, plus des observateurs). Ce fichier ne connaît ni Node ni Cloudflare : server/party.js l'utilise sur Render,
   cloudflare/worker.js chez Cloudflare. Chacun lui donne ses connexions avec connect().
   Le serveur fait tourner les règles de shared/party.js : lui seul lance les dés, déplace les pions et compte. Les téléphones envoient
   seulement leurs choix, puis « ok » quand ils ont fini de montrer un paquet d'événements : ainsi, tout le monde avance ensemble.
   Joueur absent ou parti : un robot répond pour lui ; il peut revenir jusqu'à la fin de la partie. */
const crypto = require('crypto');
const { Party, CFG, LEVELS, gains, duelGains, together, MINIS: LISTE } = require('../shared/party'), boards = require('../party/js/boards');
const MINIS = Object.fromEntries(LISTE.map(({ id }) => [id, require('../party/minis/' + id + '.js')]));
const MORT = require('../party/js/mort.js'); // départage les égalités
const T = { answer: 20000, idle: 5000, lobby: 25000, empty: 600000, margin: 4000, bot: 150, show: 1, budget: 60, rules: 20000, count: 3600, quiet: 3000, react: 1900, late: 10000, rate: 1 }; // en ms ; les tests les raccourcissent
const MAX = 4, LOOK = 8 /* observateurs par salon : ils voient tout, ne jouent pas, et la partie ne les attend jamais */, RACERS = 8, rooms = new Map();

const out = (p, o) => { if (p.ws && p.ws.readyState === 1 && p.ws.bufferedAmount < 262144) p.ws.send(typeof o === 'string' ? o : JSON.stringify(o)); };
const all = (r, o) => { const s = JSON.stringify(o); for (const p of r.players) out(p, s); for (const p of r.viewers) out(p, s); };
const int = (v, n, d = 0) => (Number.isInteger(v) && v >= 0 && v < n ? v : d);
const cleanName = (s) => String(s || '').replace(/[\p{C}<>&"'`]/gu, '').trim().slice(0, 12) || 'Joueur';
const newCode = () => { let c; do { c = String(crypto.randomInt(1000, 10000)); } while (rooms.has(c)); return c; };
const freeRacer = (r, want, self) => { const used = new Set(r.players.filter((p) => p !== self).map((p) => p.racer)); for (let i = 0; i < RACERS; i++) if (!used.has((want + i) % RACERS)) return (want + i) % RACERS; return 0; };
const publish = (r) => all(r, { t: 'room', code: r.code, host: r.host, state: r.state, board: r.board, rounds: r.rounds, level: r.level, players: r.players.map((p) => ({ pid: p.pid, name: p.name, racer: p.racer, on: !!p.ws, seat: p.seat })), viewers: r.viewers.map((p) => ({ pid: p.pid, name: p.name, on: !!p.ws })) });

/* ---------- Partie ---------- */
// Temps qu'un téléphone met au plus à montrer un événement : au-delà, on n'attend plus les retardataires.
const SHOWN = { debut: 5400, order: 5400, crown: 3800, round: 1100, final: 4400, gift: 1700, dice: 5200, item: 1600, use: 4200, stuck: 1700, step: 700, land: 500, jump: 1500, coins: 1000, surprise: 5200, train: 7600, volcan: 6800, coulee: 2800, ami: 1600, glisse: 2400, horloge: 2600, minuit: 9000, buy: 3600, duel: 2000, duelEnd: 1500, miniEnd: 9000 };
const seated = (r, id) => r.players.find((p) => p.seat === id), present = (r) => r.players.filter((p) => p.ws && p.seat);
function send(r, ev, mini) {
  if (r.ok) for (const p of present(r)) if (!r.ok.has(p.pid)) p.slow++; // deux retards de suite : on ne l'attend plus, jusqu'à son prochain « ok »
  r.n++; r.ok = new Set(); r.answerBy = 0; r.showBy = Date.now() + T.margin + ev.reduce((s, e) => s + (SHOWN[e.t] || 0), 0) * T.show;
  all(r, { t: 'ev', n: r.n, ev, mini, s: r.g.view() });
  if (r.g.over) { r.state = 'lobby'; r.vus = r.g.s.vus; for (const p of r.players) p.vus = null; /* la revanche part de la liste du salon */ r.g = null; clearTimeout(r.timer); for (const p of r.players.slice()) { p.seat = null; if (!p.ws) remove(p); } if (rooms.has(r.code)) publish(r); return; }
  plan(r);
}
// Décide de la suite : tout de suite pour un robot quand tout le monde a vu, sinon au bout du temps de réponse.
function plan(r) {
  clearTimeout(r.timer); if (!r.g || r.mini) return; const now = Date.now(), here = present(r), w = r.g.s.wait;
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
  const ids = w.teams.flat(), sim = new MINIS[w.game].Sim({ ids, seed: crypto.randomInt(2 ** 31), bots: Object.fromEntries(ids.map((id) => [id, r.g.p(id).bot || 'sport'])) });
  if (ids.some((id) => (seated(r, id) || {}).ws)) return miniStart(r, w); while (!sim.over) sim.step(1 / 60); settle(r, w, sim); // duel entre robots : calculé d'un coup
}
// Égalité : une mort subite, à l'écran si un joueur présent est concerné, sinon calculée d'un coup entre robots.
function settle(r, w, sim, played) {
  const game = MINIS[w.game], ids = MORT.ties(game, w.kind, sim); if (!ids) return miniEnd(r, w, sim, played); if (played && ids.some((id) => (seated(r, id) || {}).ws)) return miniStart(r, w, sim, ids);
  miniEnd(r, w, sim, played, MORT.auto({ ids, seed: crypto.randomInt(2 ** 31), bots: Object.fromEntries(ids.map((id) => [id, r.g.p(id).bot || 'sport'])) }));
}
function miniEnd(r, w, sim, played, mort) { const result = MORT.resolve(MINIS[w.game], w.kind, sim, mort); send(r, r.g.miniResult(result), { game: w.game, duel: w.duel, debut: w.debut, ids: sim.ids, played: !!played, gain: (w.duel ? duelGains : gains)(w, result), show: Object.fromEntries(sim.ids.map((id) => [id, sim.score(id)])), mort: mort ? mort.labels() : undefined }); }

/* ---------- Mini-jeu en ligne ----------
   Le serveur est l'arbitre : il fait tourner la même partie, joue les robots et les absents, vérifie les événements reçus, les relaie, puis donne le résultat.
   Chaque téléphone calcule son propre pilote : une connexion lente ne retarde donc ni ses gestes ni l'heure de ses événements. */
const TICK = 33, r3 = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v), trim = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, r3(v)]));
const players = (r) => present(r).filter((p) => p.play && r.mini.ids.includes(p.seat));
// base, tied : mort subite entre les joueurs « tied », après la partie « base ».
function miniStart(r, w, base, tied) {
  const ids = tied || w.teams.flat(), seed = crypto.randomInt(2 ** 31), M = r.mini = { w, base, game: base ? MORT.draw(r.ties || (r.ties = [])) : MINIS[w.game], ids, seed, at: 0, by: Date.now() + T.rules, rdy: new Set(), fin: new Set(), heard: {}, pos: {}, log: [], fresh: [], over: 0, tom: { next: {}, safe: {}, blind: {}, hit: [] } };
  M.sim = new M.game.Sim({ ids, seed, mine: [], bots: Object.fromEntries(ids.map((id) => [id, r.g.p(id).bot || 'sport'])) }); M.sim.net = 'hote'; for (const p of r.players) { p.play = true; p.k = 0; }
  all(r, { t: 'mini', n: r.n, ...what(M), seed, by: M.by }); M.loop = setInterval(() => { try { miniTick(r, M); } catch (e) { console.error('party', e); clearInterval(M.loop); r.mini = null; if (r.g) miniEnd(r, w, base || M.sim); } }, TICK);
}
const what = (M) => ({ game: M.game.id, mort: M.base ? { game: M.w.game, ids: M.base.ids } : undefined, duel: M.w.duel, ids: M.ids });
function happen(M, id, e) { M.sim.apply(e); M.log.push([r3(M.sim.t), id, e]); M.fresh.push([id, e]); }
function miniTick(r, M) {
  const now = Date.now(), sim = M.sim;
  if (!M.at) { const l = players(r); if (now < M.by && !l.every((p) => M.rdy.has(p.pid))) return; M.at = now + T.count; for (const p of l) M.heard[p.pid] = M.at; return all(r, { t: 'mgo', n: r.n, at: M.at, x: T.rate }); }
  const t = (now - M.at) / 1000 * T.rate; if (t < 0) return;
  for (const p of players(r)) if (now - M.heard[p.pid] > T.quiet && !M.fin.has(p.pid)) p.play = false; // téléphone muet : un robot prend la suite
  const human = new Set(players(r).map((p) => p.seat)); tomatoes(r, M, human); sim.mine = M.ids.filter((id) => !human.has(id));
  while (sim.t < t && !sim.over) { const at = sim.t; for (const e of sim.step(1 / 60)) if (e.t !== 'show') { e.at = e.at === undefined ? undefined : r3(e.at); M.log.push([r3(sim.t), e.id, e]); M.fresh.push([e.id, e]); } if (sim.t === at) break; }
  for (const id of sim.mine) M.pos[id] = [r3(sim.t), trim(sim.pose(id))];
  // Un pilote caché n'est envoyé qu'à ceux qui ont le droit de le voir (null : caché).
  const w = sim.world ? [r3(sim.t), trim(sim.world())] : undefined, hide = M.game.hide, base = { t: 'ms', n: r.n, e: M.fresh, w };
  if (!hide) all(r, { ...base, p: M.pos }); else { for (const p of r.viewers) out(p, { ...base, p: M.pos }); for (const p of r.players) out(p, { ...base, p: Object.fromEntries(Object.entries(M.pos).map(([id, q]) => [id, id !== p.seat && hide(sim, p.seat, id) ? null : q])) }); } M.fresh = [];
  if (sim.over) { M.over = M.over || now; if ((now - M.over > 150 && players(r).every((p) => M.fin.has(p.pid))) || now - M.over > T.late) { clearInterval(M.loop); r.mini = null; if (M.base) miniEnd(r, M.w, M.base, true, sim); else settle(r, M.w, sim, true); } }
}
// Éliminé, on lance des tomates (l'image est dans party/js/minis.js). Un robot touché ne voit plus rien un instant ; chez un joueur, c'est son écran qui est sali.
const TOM = { wait: 3.2, safe: 5, fly: .5, blind: .7 }, beaten = (M, id) => !!M.game.out && !M.base && M.game.out(M.sim, id), aims = (M, id) => M.ids.filter((o) => o !== id && !beaten(M, o) && (M.w.kind === 'solo' || !M.w.teams.find((t) => t.includes(id)).includes(o)));
function toss(r, M, id, to) { const t = M.sim.t; M.tom.next[id] = t + TOM.wait; M.tom.safe[to] = t + TOM.safe; M.tom.hit.push([t + TOM.fly, to]); all(r, { t: 'tom', n: r.n, id, to }); }
function tomatoes(r, M, human) {
  if (!M.game.out || M.base) return; const { next, safe, blind } = M.tom, sim = M.sim, t = sim.t; for (const id in blind) if (t >= blind[id].at) { sim.bots[id] = blind[id].level; delete blind[id]; }
  M.tom.hit = M.tom.hit.filter(([at, id]) => { if (at > t) return true; if (!human.has(id) && !blind[id] && sim.bots[id]) { blind[id] = { at: t + TOM.blind, level: sim.bots[id] }; delete sim.bots[id]; } return false; });
  if (!sim.over) for (const id of M.ids) if (!human.has(id) && beaten(M, id)) { if (next[id] === undefined) next[id] = t + 3 + Math.random() * 4; if (t >= next[id]) { const l = aims(M, id).filter((o) => !(safe[o] > t)); if (l.length) toss(r, M, id, l[Math.floor(Math.random() * l.length)]); next[id] = t + 6 + Math.random() * 5; } }
}
// Retour en plein mini-jeu : tout ce qui s'est passé, et le joueur reprend son pilote là où le robot l'a mené.
function rejoin(r, p) {
  const M = r.mini; if (!p.look) { p.play = true; p.k++; /* p.k : ce qui a été envoyé avant ce retour ne compte plus */ M.heard[p.pid] = Date.now() + 2000; M.fin.delete(p.pid); }
  out(p, { t: 'mini', n: r.n, k: p.k, ...what(M), seed: M.seed, by: M.by, at: M.at, x: T.rate, log: M.at ? M.log : undefined, pos: Object.fromEntries(M.ids.map((id) => [id, trim(M.sim.pose(id))])), w: M.sim.world ? [r3(M.sim.t), trim(M.sim.world())] : undefined, back: true });
}
const MINI = {
  rdy(r, M, p) { M.rdy.add(p.pid); }, mfin(r, M, p) { if (p.play && M.at) M.fin.add(p.pid); }, msync(r, M, p) { if (M.at) rejoin(r, p); },
  tom(r, M, p, m) { const id = p.seat; if (M.at && !M.sim.over && M.ids.includes(id) && beaten(M, id) && aims(M, id).includes(m.to) && !(M.tom.next[id] > M.sim.t)) toss(r, M, id, m.to); },
  mp(r, M, p, m) { // événements, puis position du pilote de ce joueur
    if (!M.at || !M.ids.includes(p.seat) || m.k !== p.k || Date.now() < M.at - 500) return; if (!p.play) return rejoin(r, p); M.heard[p.pid] = Math.max(M.heard[p.pid] || 0, Date.now()); const sim = M.sim, id = p.seat, model = sim.pose(id), q = m.p;
    if (q && typeof q === 'object' && Number.isFinite(m.s) && Object.keys(model).every((k) => typeof q[k] === typeof model[k] && (typeof q[k] !== 'number' || Math.abs(q[k]) < (M.game.far || 60)))) {
      const pose = Object.fromEntries(Object.keys(model).map((k) => [k, q[k]])), s = Math.max(0, Math.min(m.s, sim.t + .6 * T.rate)), was = M.pos[id] ? M.pos[id][0] : 0;
      if (pose.x === undefined || Math.hypot(pose.x - model.x, (pose.z || 0) - (model.z || 0)) < 2 + 16 * Math.max(0, s - was)) { sim.setPose(id, pose, s); M.pos[id] = [r3(s), trim(pose)]; } // pas de téléportation
      const bad = M.game.cheat && !(sim.out && sim.out(id)) && !(Array.isArray(m.e) && m.e.some((e) => e && e.t === 'fall')) && M.game.cheat(sim, id, pose, s); if (bad) happen(M, id, bad);
    }
    if (Array.isArray(m.e)) for (const e of m.e.slice(0, 20)) { const c = e && typeof e === 'object' && M.game.legal(sim, id, e, T.rate); if (c) happen(M, id, c); }
  },
};
function start(r) {
  const here = r.players.filter((p) => p.ws), used = new Set(here.map((p) => p.racer)), rest = [...Array(RACERS).keys()].filter((i) => !used.has(i)); if (!here.length) return;
  for (const p of r.players.slice()) if (!p.ws) remove(p);
  const seats = here.map((p, i) => { p.seat = p.last = 'j' + i; p.missed = p.slow = 0; return { id: p.seat, name: p.name, racer: p.racer, bot: null }; });
  while (seats.length < MAX) seats.push({ id: 'j' + seats.length, name: '', racer: rest.splice(crypto.randomInt(rest.length), 1)[0], bot: r.level });
  r.g = new Party({ board: boards.get(r.board), players: seats, rounds: r.rounds, seed: crypto.randomInt(2 ** 32), minis: Object.keys(MINIS), debut: true, vus: together([r.vus || [], ...here.map((p) => p.vus || [])]) }); r.state = 'game'; r.n = 0; r.ok = null; r.emptyAt = 0;
  publish(r); for (const p of [...here, ...r.viewers]) out(p, { t: 'go', me: p.seat, n: 0, s: r.g.view() }); send(r, r.g.opening);
}

/* ---------- Salons ---------- */
const drop = (r) => { clearTimeout(r.timer); if (r.mini) clearInterval(r.mini.loop); r.mini = null; for (const p of [...r.players, ...r.viewers]) { clearTimeout(p.timer); p.room = null; if (p.ws) out(p, { t: 'lost' }); } rooms.delete(r.code); };
const newHost = (r) => { if (!r.players.some((p) => p.pid === r.host && p.ws)) { const h = r.players.find((p) => p.ws); if (h) r.host = h.pid; } };
function remove(p) {
  const r = p.room; if (!r) return; p.room = p.seat = null; clearTimeout(p.timer); if (p.look) { p.look = false; r.viewers = r.viewers.filter((q) => q !== p); return publish(r); } r.players = r.players.filter((q) => q !== p);
  if (!r.players.length) return drop(r); if (r.host === p.pid) r.host = r.players[0].pid; newHost(r); publish(r); plan(r);
}
// Arrivée d'un observateur : si la partie a commencé, il la prend en route.
function watch(p, r, m) {
  if (p.room) remove(p); p.name = cleanName(m.name); p.room = r; p.look = true; p.seat = p.last = null; p.token = crypto.randomBytes(12).toString('hex'); p.pid = ++r.seq; r.viewers.push(p); out(p, { t: 'you', pid: p.pid, token: p.token, code: r.code }); publish(r); follow(r, p);
}
function follow(r, p) { if (!r.g) return; out(p, { t: 'go', me: null, n: r.n, s: r.g.view(), back: true }); if (r.answerBy) out(p, { t: 'tic', n: r.n, at: r.answerBy }); if (r.mini) rejoin(r, p); }
function enter(p, r, m) {
  if (p.room) remove(p);
  p.name = cleanName(m.name); p.room = r; p.seat = p.last = null; p.missed = 0; p.token = crypto.randomBytes(12).toString('hex'); p.pid = ++r.seq; p.racer = freeRacer(r, int(m.racer, RACERS), p); r.players.push(p);
  if (!r.host) r.host = p.pid; out(p, { t: 'you', pid: p.pid, token: p.token, code: r.code }); publish(r);
}
function onMessage(p, m) {
  const r = p.room; if (Array.isArray(m.vus) && ['create', 'join', 'watch'].includes(m.t)) p.vus = [...new Set(m.vus.slice(-80).filter((id) => typeof id === 'string' && Object.hasOwn(MINIS, id)))]; // ses derniers mini-jeux, pour ne pas les ressortir tout de suite
  if (m.t === 'ping') return out(p, { t: 'pong', c: m.c, s: Date.now() });
  if (m.t === 'create') {
    if (rooms.size >= 500) return out(p, { t: 'err', m: 'Trop de salons ouverts, réessaie dans un moment.' });
    const n = { code: newCode(), players: [], viewers: [], seq: 0, host: 0, board: boards.get(m.board) ? m.board : boards.BOARDS[0].id, rounds: CFG.rounds.includes(m.rounds) ? m.rounds : CFG.rounds[0], level: LEVELS.includes(m.level) ? m.level : 'sport', state: 'lobby', g: null, timer: null };
    rooms.set(n.code, n); return enter(p, n, m);
  }
  if (m.t === 'watch') { // regarder sans jouer
    const n = rooms.get(String(m.code || '').trim()); if (!n) return out(p, { t: 'err', m: 'Aucun salon avec ce code. Vérifie les 4 chiffres.' }); if (n === r) return publish(n);
    if (n.viewers.length >= LOOK) return out(p, { t: 'err', m: `Déjà ${LOOK} observateurs dans ce salon.` }); return watch(p, n, m);
  }
  if (m.t === 'join') {
    const n = rooms.get(String(m.code || '').trim()); if (!n) return out(p, { t: 'err', m: 'Aucun salon avec ce code. Vérifie les 4 chiffres.' }); if (n === r) return publish(n);
    if (n.players.length >= MAX) return out(p, { t: 'err', look: true, m: `Ce salon est complet (${MAX} joueurs), mais tu peux regarder.` });
    if (n.state !== 'lobby') return out(p, { t: 'err', look: true, m: 'La partie a déjà commencé, mais tu peux la regarder.' });
    return enter(p, n, m);
  }
  if (m.t === 'back') { // retour après une coupure, ou page rouverte
    const n = rooms.get(String(m.code || '')), old = n && [...n.players, ...n.viewers].find((q) => q.token === m.token); if (!old) return out(p, { t: 'lost' });
    if (old !== p) { clearTimeout(old.timer); const w = old.ws; if (w) { old.ws = null; w.player = null; w.close(); } if (p.room) remove(p); old.ws = p.ws; p.ws.player = old; old.budget = T.budget; old.missed = old.slow = 0; }
    out(old, { t: 'you', pid: old.pid, token: old.token, code: n.code }); newHost(n); publish(n); if (old.look) return follow(n, old);
    if (n.g && old.seat) { out(old, { t: 'go', me: old.seat, n: n.n, s: n.g.view(), back: true }); if (n.answerBy) out(old, { t: 'tic', n: n.n, at: n.answerBy }); n.ok.delete(old.pid); if (!n.answerBy) n.showBy = Math.max(n.showBy, Date.now() + T.margin); if (n.mini) rejoin(n, old); plan(n); }
    return;
  }
  if (!r) return;
  if (m.t === 'leave') return remove(p);
  if (m.t === 'role' && r.state === 'lobby') { // au salon, on passe de joueur à observateur, et l'inverse
    if (p.look && r.players.length < MAX) { r.viewers = r.viewers.filter((q) => q !== p); p.look = false; p.racer = freeRacer(r, 0, p); p.missed = 0; r.players.push(p); newHost(r); }
    else if (!p.look && r.viewers.length < LOOK && r.players.some((q) => q !== p && q.ws)) { r.players = r.players.filter((q) => q !== p); p.look = true; p.last = null; r.viewers.push(p); if (r.host === p.pid) r.host = 0; newHost(r); }
    return publish(r);
  }
  if (p.look) return;
  if (m.t === 'react') { // visage montré aux autres : une toutes les 2 secondes (marge pour le réseau) ; p.last sert encore après la fin de la partie
    const id = p.seat || p.last, now = Date.now(); if (!id || !Number.isInteger(m.k) || m.k < 0 || m.k > 5 || now - (p.reacted || 0) < T.react) return; p.reacted = now; for (const q of r.players) if (q !== p) out(q, { t: 'react', id, k: m.k }); return;
  }
  if (m.t === 'ok') { if (r.g && p.seat && m.n === r.n && !r.ok.has(p.pid)) { r.ok.add(p.pid); p.slow = 0; plan(r); } return; }
  if (m.t === 'act') { // le moteur refuse tout choix interdit
    const w = r.g && r.g.s.wait; if (!w || !p.seat || m.n !== r.n || w.t === 'mini' || w.id !== p.seat) return; const ev = r.g.act(p.seat, m.a && typeof m.a === 'object' ? m.a : {}); if (ev) { p.missed = 0; send(r, ev); } return;
  }
  if (r.mini && MINI[m.t] && m.n === r.n) return MINI[m.t](r, r.mini, p, m);
  if (r.state !== 'lobby') return;
  if (m.t === 'set') {
    if (m.racer !== undefined) { const w = int(m.racer, RACERS, p.racer); if (!r.players.some((q) => q !== p && q.racer === w)) p.racer = w; }
    if (p.pid === r.host) { if (boards.get(m.board)) r.board = m.board; if (CFG.rounds.includes(m.rounds)) r.rounds = m.rounds; if (LEVELS.includes(m.level)) r.level = m.level; } return publish(r);
  }
  if (m.t === 'start' && p.pid === r.host) start(r);
}

/* ---------- Connexions ----------
   ws : { readyState, bufferedAmount, send(texte), close() }. Renvoie quoi faire à chaque message et à la fermeture. */
const conns = new Set();
function connect(ws) {
  ws.player = { ws, room: null, budget: T.budget }; conns.add(ws);
  return {
    message(raw) { const p = ws.player; if (!p || --p.budget < 0) return; let m; try { m = JSON.parse(raw); } catch { return; } if (!m || typeof m !== 'object') return; try { onMessage(p, m); } catch (e) { console.error('party', e); } },
    close() { if (!conns.delete(ws)) return; const p = ws.player; if (!p || p.ws !== ws) return; p.ws = null; const r = p.room; if (!r) return; if (p.look) { p.timer = setTimeout(() => remove(p), T.lobby); return publish(r); } if (!p.seat) p.timer = setTimeout(() => { if (!p.seat) remove(p); }, T.lobby); newHost(r); publish(r); plan(r); },
  };
}
const refill = () => { for (const ws of conns) if (ws.player) ws.player.budget = T.budget; }; // à appeler chaque seconde : limite de messages par joueur

module.exports = { connect, refill, conns, rooms, T, SHOWN };
