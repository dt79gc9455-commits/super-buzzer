'use strict';
/* Parties simulées entre robots : [PLATEAU=nuit-foraine] node test/party-simu.js [parties] ['{"dice":10}'] → tableau d'équilibre,
   avec au besoin des réglages à essayer à la place de ceux de CFG.
   Les mini-jeux n'existent pas encore : on tire leur résultat selon une adresse supposée par niveau. */
const E = require('../shared/party'), boards = require('../party/js/boards'), board = boards.get(process.env.PLATEAU) || boards.BOARDS[0];
const ADRESSE = { tranquille: .35, sport: .55, zinzin: .75 }, HASARD = .25; // hypothèse, à remplacer par les vrais mini-jeux

function jouer({ rounds, levels, skills = levels, seed, watch, on = board }) {
  const g = new E.Party({ board: on, rounds, seed, players: levels.map((bot, i) => ({ id: 'p' + i, bot })) });
  const r = E_rng(seed ^ 0x5bd1e995), gauss = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const perf = (id) => ADRESSE[skills[+id[1]]] + HASARD * gauss(), mean = (t) => t.reduce((a, id) => a + perf(id), 0) / t.length;
  let steps = 0, mid = null; const half = rounds / 2;
  while (!g.over) {
    if (++steps > 5000) throw new Error('partie bloquée, graine ' + seed);
    const w = g.s.wait; if (!mid && g.s.round > half) mid = g.ranking(); let ev;
    if (w.t === 'mini') ev = g.miniResult(w.kind === 'solo' ? { scores: Object.fromEntries(w.teams.flat().map((id) => [id, perf(id)])) } : { winner: mean(w.teams[0]) > mean(w.teams[1]) ? 0 : 1 });
    else ev = g.act(w.id, g.botAct());
    if (!ev) throw new Error('choix de robot refusé, graine ' + seed);
    if (watch) watch(g, ev);
  }
  return { g, mid };
}
function E_rng(a) { return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// n parties : moyennes et part de victoires de chaque joueur (victoire partagée = partagée).
function serie({ n, rounds, levels, skills, watch, from = 1, on }) {
  const o = { buy: 0, crowns: 0, gapC: 0, gapP: 0, last: 0, tie: 0, coins: 0, wins: [0, 0, 0, 0], seats: [0, 0, 0, 0] };
  for (let i = 0; i < n; i++) {
    const { g, mid } = jouer({ rounds, levels, skills, seed: from + i * 7919, watch, on }), R = g.s.result, k = R.winners.length;
    o.buy += g.s.players.reduce((a, p) => a + p.bought, 0) / n; o.crowns += g.s.players.reduce((a, p) => a + p.crowns, 0) / n; o.coins += g.s.players.reduce((a, p) => a + p.coins, 0) / n / 4;
    o.gapC += (R.ranking[0].crowns - R.ranking[3].crowns) / n; o.gapP += (R.ranking[0].coins - R.ranking[3].coins) / n; if (k > 1) o.tie += 1 / n;
    if (R.winners.includes(mid[3].id)) o.last += 1 / k / n;
    for (const id of R.winners) { o.wins[+id[1]] += 1 / k / n; o.seats[g.s.order.indexOf(id)] += 1 / k / n; }
  }
  return o;
}
module.exports = { jouer, serie, board };

if (require.main === module) {
  Object.assign(E.CFG, JSON.parse(process.argv[3] || '{}'));
  const n = +process.argv[2] || 1000, T = 'tranquille', S = 'sport', Z = 'zinzin', pc = (x) => Math.round(x * 100) + ' %', d = (x) => x.toFixed(1), t = {};
  for (const rounds of E.CFG.rounds) {
    const e = serie({ n, rounds, levels: [S, S, S, S] }), z = serie({ n, rounds, levels: [Z, T, T, T] }), zp = serie({ n, rounds, levels: [Z, T, T, T], skills: [S, S, S, S] }), zs = serie({ n, rounds, levels: [Z, S, S, S] });
    t[rounds + ' tours'] = { 'Couronnes achetées': d(e.buy), 'avec bonus': d(e.crowns), 'écart Couronnes': d(e.gapC), 'écart pièces': d(e.gapP), 'pièces à la fin': d(e.coins), 'dernier à mi-partie gagne': pc(e.last), 'à égalité': pc(e.tie), 'selon l\'ordre': e.seats.map(pc).join(' '), 'Zinzin / 3 Tranquille': pc(z.wins[0]), 'dont plateau seul': pc(zp.wins[0]), 'Zinzin / 3 Sport': pc(zs.wins[0]) };
  }
  for (const k of Object.keys(t[E.CFG.rounds[0] + ' tours'])) console.log(k.padEnd(28), ...Object.values(t).map((x) => String(x[k]).padStart(18)));
}
