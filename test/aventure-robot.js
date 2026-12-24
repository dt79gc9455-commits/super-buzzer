'use strict';
/* Robot de Zinzin Aventure : cherche, avec le vrai mouvement, une suite de commandes qui mène du départ à la fin d'un niveau.
   Renvoie { ok, seconds, tried, far }. Il explore d'abord ce qui semble le plus rapide. goals : étapes à atteindre l'une après l'autre : une abscisse (les deux pieds au sol) ou une case [x, y] à toucher.
   stop : s'arrêter à la dernière étape, sans aller au gong. Il peut écraser les ennemis, jamais se faire toucher. Il ne casse jamais une caisse et ne prend pas les toboggans : ses commandes, rejouées dans une vraie partie, donnent le même trajet. */
const { DT, World, Player } = require('../shared/aventure'), { Partie, lire } = require('../shared/aventure-partie'), { Troupe } = require('../shared/aventure-ennemis');
const PAS = 6, CHOIX = [[1, 0], [1, 1], [0, 0], [0, 1], [-1, 0], [-1, 1]].map(([x, jump]) => ({ x, jump: !!jump, down: false }));

/* from : une partie en cours ; le robot part de sa place, de sa salle, de son heure et de ses ennemis. */
const robot = (level, { max = 400000, goals = [], stop = false, from = null } = {}) => {
  const W = from ? from.world : new World(level), t0 = from ? from.world.tick : 0, begin = level.start || lire(level).start, gong = lire(level).gong, aims = [...goals, ...(!stop && (level.end || gong) ? [level.end || gong.x - .5] : [])]; let aim = aims.shift(); const rank = (n) => n.t * DT * PAS + 2 * (Array.isArray(aim) ? (Math.abs(aim[0] + .5 - n.p.x) + Math.abs(aim[1] - n.p.y) * 1.2) / 8 : Math.max(0, aim - n.p.x) / 8), heap = [], seen = new Set();
  const push = (n) => { n.r = rank(n); let i = heap.push(n) - 1; while (i) { const k = (i - 1) >> 1; if (heap[k].r <= n.r) break; heap[i] = heap[k]; i = k; } heap[i] = n; };
  const pop = () => { const top = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1].r < heap[k].r) k++; if (heap[k].r >= n.r) break; heap[i] = heap[k]; i = k; } heap[i] = n; } return top; };
  const key = (p, t, foes) => { let k = `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.vx / 4)},${Math.round(p.vy / 5)},${+p.ground}${+p.spun}${p.last}${+p.held}${p.boing > 0 ? 'b' : ''}${p.cling ? 'c' + p.cling : ''}`; for (const m of W.movers) if (Math.abs((m.from[0] + m.to[0]) / 2 - p.x) < 14) k += ',' + Math.floor(((t0 + t * PAS) * DT % m.time) * 3); for (const e of foes.list) if (Math.abs(e.x - p.x) < 7) k += `;${e.n}${e.dead ? 'x' : Math.round(e.x)}`; return k; };
  const path = (n) => { const l = []; for (let k = n; k.up; k = k.up) l.push(k.c); return l.reverse(); }; // commandes, une par paquet de PAS pas
  let tried = 0, far = 0; const there = (p) => Array.isArray(aim) ? Math.abs(p.x - aim[0] - .5) < .8 && p.y < aim[1] + 1 && p.y + p.h > aim[1] : p.x >= aim && p.ground; push({ p: from ? Object.assign(Object.create(Player.prototype), from.p) : new Player(begin), t: 0, foes: from ? from.foes.clone() : new Troupe(lire(level).foes.filter((f) => f.room === 'principale')) });
  while (heap.length && tried < max) {
    const n = pop();
    for (const c of CHOIX) {
      const p = Object.assign(Object.create(Player.prototype), n.p); W.tick = t0 + n.t * PAS; W.place(); const foes = n.foes.list.length ? n.foes.clone() : n.foes; let lost = false; // horloge remise à ce moment-là
      for (let i = 0; i < PAS && !lost; i++) { W.step(); foes.step(W, p); lost = p.step(W, c).some((e) => e.t === 'trou' || (e.t === 'tete' && e.cells.some(([x, y]) => (W.tile(x, y) || {}).crate))); if (!lost) { const m = foes.meet(p); m.battus.forEach(() => foes.gain()); lost = !!m.touche; } }
      tried++; if (lost) continue; far = Math.max(far, p.x); const next = { p, foes, t: n.t + 1, up: n, c }; if (there(p)) {
        if (!aims.length) return { ok: true, seconds: next.t * PAS * DT, tried, far, path: path(next), PAS };
        aim = aims.shift(); heap.length = 0; seen.clear(); push(next); tried = 0; break; // étape atteinte : on repart d'ici
      }
      const k = key(p, next.t, foes); if (!seen.has(k)) { seen.add(k); push(next); }
    }
  }
  return { ok: false, tried, far };
};

/* Un vrai parcours, dans une vraie partie, du départ au gong. plan : une abscisse ou une case [x, y] à atteindre ; { saut: n } ou { bas: n } : tenir le bouton n pas ; { toboggan: 'A' } : aller devant et le prendre ; { plonge: x } : sauter vers la case x et plonger dessus ; { fais: commandes, jusqua: (partie) => vrai } : tenir ces commandes (ou une fonction du numéro de pas) jusque-là (4 s au plus), pour les pouvoirs ; { attends: n } : n pas sans rien faire ; { pose: true } : attendre d'être arrêté au sol.
   Renvoie { game, moves, events, seconds } ; moves : [commandes, nombre de pas], à rejouer telles quelles. */
function parcours(level, plan, max = 400000) {
  const game = new Partie(level), moves = [], events = [], play = (c, n) => { moves.push([c, n]); for (let i = 0; i < n; i++) events.push(...game.step(c)); }, rest = () => { for (let i = 0; i < 90 && !(game.p.ground && Math.abs(game.p.vx) < .01); i++) play({}, 1); };
  const go = (goals) => { const tick = game.world.tick, r = robot(level, { goals, stop: true, from: game, max }); game.world.tick = tick; game.world.place(); if (!r.ok) throw new Error(`${level.id} : le robot reste bloqué vers ${r.far.toFixed(1)}, en allant à ${JSON.stringify(goals)}`); for (const c of r.path) play(c, r.PAS); };
  for (const s of [...plan, game.map.gong.x - .5]) {
    if (typeof s === 'number' || Array.isArray(s)) go([s]); else if (s.saut) { rest(); play({ jump: true }, s.saut); play({}, 1); rest(); } else if (s.bas) { play({ down: true }, s.bas); rest(); }
    else if (s.plonge) { const to = s.plonge + .5; rest(); for (let i = 0; i < 60 && !(Math.abs(game.p.x - to) < .15); i++) play({ x: Math.sign(to - game.p.x) * (Math.abs(to - game.p.x) > 1 ? 1 : .5), jump: true }, 1); play({ down: true }, 2); play({}, 20); rest(); }
    else if (s.fais) { let i = 0; do play(typeof s.fais === 'function' ? s.fais(i) : s.fais, 1); while (!s.jusqua(game) && ++i < 240); if (i >= 240) throw new Error(`${level.id} : ${s.jusqua} n'arrive pas (${game.p.x.toFixed(1)}, ${game.p.y.toFixed(1)}, ${game.p.state})`); } else if (s.attends) play({}, s.attends); else if (s.pose) rest();
    else { const d = game.map.slides.find((q) => q.id === s.toboggan && q.room === game.room); go([[d.cx, d.cy]]); rest(); play({ down: true }, 3); for (let i = 0; i < 90 && game.slide; i++) play({}, 1); }
  }
  for (let i = 0; i < 60 && !game.done; i++) play({ x: 1 }, 1); return { game, moves, events, seconds: game.time };
}
module.exports = Object.assign(robot, { parcours });
