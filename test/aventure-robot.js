'use strict';
/* Robot de Zinzin Aventure : cherche, avec le vrai mouvement, une suite de commandes qui mène du départ à la fin d'un niveau.
   Renvoie { ok, seconds, tried, far }. Il explore d'abord ce qui semble le plus rapide. goals : étapes à atteindre l'une après l'autre : une abscisse (les deux pieds au sol) ou une case [x, y] à toucher.
   stop : s'arrêter à la dernière étape, sans aller au gong. Il peut écraser les ennemis, jamais se faire toucher. Il ne casse jamais une caisse et ne prend pas les toboggans : ses commandes, rejouées dans une vraie partie, donnent le même trajet. */
const { DT, World, Player } = require('../shared/aventure'), { lire } = require('../shared/aventure-partie'), { Troupe } = require('../shared/aventure-ennemis');
const PAS = 6, CHOIX = [[1, 0], [1, 1], [0, 0], [0, 1], [-1, 0], [-1, 1]].map(([x, jump]) => ({ x, jump: !!jump, down: false }));

module.exports = (level, { max = 400000, goals = [], stop = false } = {}) => {
  const W = new World(level), begin = level.start || lire(level).start, gong = lire(level).gong, aims = [...goals, ...(!stop && (level.end || gong) ? [level.end || gong.x - .5] : [])]; let aim = aims.shift(); const rank = (n) => n.t * DT * PAS + 2 * (Array.isArray(aim) ? (Math.abs(aim[0] + .5 - n.p.x) + Math.abs(aim[1] - n.p.y) * 1.2) / 8 : Math.max(0, aim - n.p.x) / 8), heap = [], seen = new Set();
  const push = (n) => { n.r = rank(n); let i = heap.push(n) - 1; while (i) { const k = (i - 1) >> 1; if (heap[k].r <= n.r) break; heap[i] = heap[k]; i = k; } heap[i] = n; };
  const pop = () => { const top = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1].r < heap[k].r) k++; if (heap[k].r >= n.r) break; heap[i] = heap[k]; i = k; } heap[i] = n; } return top; };
  const key = (p, t, foes) => { let k = `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.vx / 4)},${Math.round(p.vy / 5)},${+p.ground}${+p.spun}${p.last}${+p.held}${p.boing > 0 ? 'b' : ''}`; for (const m of W.movers) if (Math.abs((m.from[0] + m.to[0]) / 2 - p.x) < 14) k += ',' + Math.floor((t * PAS * DT % m.time) * 3); for (const e of foes.list) if (Math.abs(e.x - p.x) < 7) k += `;${e.n}${e.dead ? 'x' : Math.round(e.x)}`; return k; };
  const path = (n) => { const l = []; for (let k = n; k.up; k = k.up) l.push(k.c); return l.reverse(); }; // commandes, une par paquet de PAS pas
  let tried = 0, far = 0; const there = (p) => Array.isArray(aim) ? Math.abs(p.x - aim[0] - .5) < .8 && p.y < aim[1] + 1 && p.y + p.h > aim[1] : p.x >= aim && p.ground; push({ p: new Player(begin), t: 0, foes: new Troupe(lire(level).foes.filter((f) => f.room === 'principale')) });
  while (heap.length && tried < max) {
    const n = pop();
    for (const c of CHOIX) {
      const p = Object.assign(Object.create(Player.prototype), n.p); W.tick = n.t * PAS; W.place(); const foes = n.foes.list.length ? n.foes.clone() : n.foes; let lost = false; // horloge remise à ce moment-là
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
