'use strict';
/* Robot de Zinzin Aventure : cherche, avec le vrai mouvement, une suite de commandes qui mène du départ à la fin d'un niveau.
   Renvoie { ok, seconds, tried, far }. Il explore d'abord ce qui semble le plus rapide. goals : étapes (abscisses) à atteindre l'une après l'autre, pour aller plus vite dans un long niveau. */
const { DT, World, Player } = require('../shared/aventure');
const PAS = 6, CHOIX = [[1, 0], [1, 1], [0, 0], [0, 1], [-1, 0], [-1, 1]].map(([x, jump]) => ({ x, jump: !!jump, down: false }));

module.exports = (level, { max = 400000, goals = [] } = {}) => {
  const W = new World(level), aims = [...goals, level.end]; let aim = aims.shift(); const rank = (n) => n.t * DT * PAS + 2 * Math.max(0, aim - n.p.x) / 8, heap = [], seen = new Set();
  const push = (n) => { n.r = rank(n); let i = heap.push(n) - 1; while (i) { const k = (i - 1) >> 1; if (heap[k].r <= n.r) break; heap[i] = heap[k]; i = k; } heap[i] = n; };
  const pop = () => { const top = heap[0], n = heap.pop(); if (heap.length) { let i = 0; for (;;) { let k = i * 2 + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1].r < heap[k].r) k++; if (heap[k].r >= n.r) break; heap[i] = heap[k]; i = k; } heap[i] = n; } return top; };
  const key = (p, t) => { let k = `${Math.round(p.x)},${Math.round(p.y)},${Math.round(p.vx / 4)},${Math.round(p.vy / 5)},${+p.ground}${+p.spun}${p.last}${+p.held}`; for (const m of W.movers) if (Math.abs((m.from[0] + m.to[0]) / 2 - p.x) < 14) k += ',' + Math.floor((t * PAS * DT % m.time) * 3); return k; };
  const path = (n) => { const l = []; for (let k = n; k.up; k = k.up) l.push(k.c); return l.reverse(); }; // commandes, une par paquet de PAS pas
  let tried = 0, far = 0; push({ p: new Player(level.start), t: 0 });
  while (heap.length && tried < max) {
    const n = pop();
    for (const c of CHOIX) {
      const p = Object.assign(Object.create(Player.prototype), n.p); W.tick = n.t * PAS; W.place(); let lost = false; // horloge remise à ce moment-là
      for (let i = 0; i < PAS && !lost; i++) { W.step(); lost = p.step(W, c).some((e) => e.t === 'trou'); }
      tried++; if (lost) continue; far = Math.max(far, p.x); const next = { p, t: n.t + 1, up: n, c }; if (p.x >= aim && p.ground) {
        if (!aims.length) return { ok: true, seconds: next.t * PAS * DT, tried, far, path: path(next), PAS };
        aim = aims.shift(); heap.length = 0; seen.clear(); push(next); tried = 0; break; // étape atteinte : on repart d'ici
      }
      const k = key(p, next.t); if (!seen.has(k)) { seen.add(k); push(next); }
    }
  }
  return { ok: false, tried, far };
};
