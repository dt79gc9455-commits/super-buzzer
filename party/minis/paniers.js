/* Tous aux Paniers, 2 contre 2 : ramasser des fruits (3 au plus dans les bras), les vider dans le panier de son équipe. Foncer sur un adversaire lui vole un fruit.
   Règles en haut (testées dans Node), image en bas. En ligne : le serveur compte ; il envoie les bras et les paniers (world). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).paniers = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 45, HX = 8.4, HZ = 4.8, BASKET = 7, NEAR = 1.75, FULL = 3, SLOW = .11, REACH = .95, CFG = { time: TIME, speed: 5.6, cool: 1.8, spot: (i) => [i < 2 ? -5 : 5, i % 2 ? 2 : -2], bound: U.rect(HX, HZ) };
  const BOTS = { tranquille: { react: .6, aim: 2.6, fill: 1, thief: .1 }, sport: { react: .35, aim: 1.2, fill: 2, thief: .7 }, zinzin: { react: .18, aim: .3, fill: 3, thief: 2 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); this.teams = [this.ids.slice(0, 2), this.ids.slice(2)]; const r = U.random(o.seed || 1); this.fruits = []; const put = (t, x, z) => this.fruits.push({ i: this.fruits.length, at: t, x, z, kind: Math.floor(r() * 3) }); for (let t = 0; t < TIME - 3; t += t < 1 ? .3 : 1.25 + r() * .5) { const x = r() * 3.6, z = (r() - .5) * 2 * (HZ - .9); put(t, x, z); put(t, -x, -z); } put(21, 0, 0); this.fruits[this.fruits.length - 1].kind = 1; this.own = {}; this.load = {}; this.pts = [0, 0]; for (const id of this.ids) this.load[id] = 0; } // toujours par deux, en miroir : aucun côté n'est avantagé ; plus un seul au milieu, contre les égalités
    live() { return this.fruits.filter((f) => this.own[f.i] === undefined && this.t >= f.at + .4); }
    side(id) { return this.teams[0].includes(id) ? 0 : 1; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt); const order = (this.odd = !this.odd) ? this.mine : this.mine.slice().reverse();
      for (const id of order) {
        const p = this.p[id]; this.move(p, this.bots[id] ? this.brain(p, dt) : inputs[id] || {}, dt, ev, CFG.speed * (1 - SLOW * this.load[id])); if (this.over) break;
        if (this.load[id] < FULL && p.stun <= 0) for (const f of this.live()) if (U.near(p, f, REACH)) { const e = { t: 'grab', id, i: f.i, at: this.t }; this.apply(e); ev.push(e); break; }
        if (this.load[id] && U.near(p, { x: this.side(id) ? BASKET : -BASKET, z: 0 }, NEAR)) { const e = { t: 'drop', id, n: this.load[id] }; this.apply(e); ev.push(e); }
      }
      return ev;
    }
    apply(e) {
      const own = this.mine.includes(e.id); if (own && e.t !== 'dash') this.touched = this.t;
      if (e.t === 'grab') { const was = this.own[e.i]; if (was === e.id) return; if (was !== undefined) { if (this.net !== 'ami') return; this.load[was] = Math.max(0, this.load[was] - 1); } this.own[e.i] = e.id; this.load[e.id] = Math.min(FULL, this.load[e.id] + 1); }
      else if (e.t === 'drop') { this.pts[this.side(e.id)] += e.n; this.load[e.id] = 0; }
      else if (e.t === 'bump') { if (this.side(e.to) !== this.side(e.id) && this.load[e.to] > 0 && this.load[e.id] < FULL) { this.load[e.to]--; this.load[e.id]++; } this.shove(e); } else super.apply(e);
    }
    world() { return { ...Object.fromEntries(this.ids.map((id, i) => ['l' + i, this.load[id]])), a: this.pts[0], b: this.pts[1] }; }
    setWorld(w, s) { if (s !== null && this.t - (this.touched === undefined ? -9 : this.touched) < .9) return; this.ids.forEach((id, i) => { this.load[id] = w['l' + i]; }); this.pts = [w.a, w.b]; } // le compte du serveur, dès qu'on n'a rien fait depuis un moment
    score(id) { return this.pts[this.side(id)]; }
    result() { const [a, b] = this.teams.map((l, k) => this.pts[k] + l.reduce((n, id) => n + this.load[id], 0) / 100); /* égalité : les fruits encore dans les bras comptent */ return { winner: a > b ? 0 : b > a ? 1 : null }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], me = this.side(p.id), n = this.load[p.id], home = [me ? BASKET : -BASKET, 0], out = {}; p.think -= dt; if (p.think <= 0 || !p.goal) {
        p.think = L.react * (.7 + p.r() * .6); const left = TIME - this.t, back = Math.hypot(home[0] - p.x, home[1] - p.z) / CFG.speed + .8; let best = 99, f = null; if (n < FULL) for (const q of this.live()) { const mate = this.teams[me].find((id) => id !== p.id), v = Math.hypot(q.x - p.x, q.z - p.z) + p.r() * L.aim + (mate && Math.hypot(q.x - this.p[mate].x, q.z - this.p[mate].z) < 1.6 ? 2 : 0); if (v < best) { best = v; f = q; } }
        p.goal = n >= FULL || (n >= L.fill && best > 2.2) || (n && left < back + 1) || (!f && n) ? home : f ? [f.x, f.z] : [0, (p.k % 2 ? 1 : -1) * 2];
      }
      Object.assign(out, this.toward(p, ...p.goal, .15)); if (p.cool <= 0 && n < FULL) for (const id of this.teams[1 - me]) { const q = this.p[id], d = Math.hypot(q.x - p.x, q.z - p.z); if (this.load[id] && d < 2.3 && p.r() < dt * L.thief * 2) { out.x = (q.x - p.x) / d; out.z = (q.z - p.z) / d; out.press = true; } } return out;
    }
  }

  /* ---------- Image : un verger. Mon panier est toujours à gauche. ---------- */
  const FRUIT = [() => [[G.sph(.34, 16, 12), '#ff9d1f', [0, .34, 0], [0, 0, .3], [1.15, 1, 1]], [G.cone(.08, .3, 5), '#3fa04a', [.06, .74, 0], [0, 0, -.7]]], () => [[G.sph(.36, 16, 12), '#e8262c', [0, .36, 0], [0, 0, 0], [1.05, .95, 1.05]], [G.cyl(.03, .03, .24, 5), '#6d4527', [0, .78, 0]], [G.cone(.07, .24, 5), '#5bbf4a', [.12, .8, 0], [0, 0, -1.2]]], () => [[G.sph(.33, 14, 10), '#ffd23f', [0, .4, 0], [0, 0, 0], [.95, 1.25, .95]], ...[0, 1, 2, 3, 4].map((i) => [G.cone(.09, .5, 4), '#3fa04a', [Math.cos(i * 1.257) * .1, .98, Math.sin(i * 1.257) * .1], [Math.sin(i * 1.257) * .5, 0, -Math.cos(i * 1.257) * .5]])]];
  function view(sim, st) {
    const flip = st.role === 1, s = flip ? -1 : 1, d = U.decor(st, { sky: '#9be3f7', ground: '#6bb84a', props: [['mango', -8.6 * s, -8.6 * s, 1, -.6], ['mango', -2.8 * s, -9.4 * s, 1.1, -.6], ['mango', 3 * s, -9 * s, 1, -.6], ['mango', 8.8 * s, -8.8 * s, 1.1, -.6], ['fern', -10.8 * s, -3 * s, .8, -.4], ['fern', 10.9 * s, -2.6 * s, .8, -.4]] }), C = st.TEAM.map((t) => t.color);
    d.flat(HX * 2 + .6, HZ * 2 + .6, { map: canvasTex(1024, 600, (c, w, h) => { for (let i = 0; i < 12; i++) for (let j = 0; j < 7; j++) { c.fillStyle = (i + j) % 2 ? '#a5dd6b' : '#98d35d'; c.fillRect(i * w / 12, j * h / 7, w / 12 + 1, h / 7 + 1); } for (const [x, k] of [[w * .085, 0], [w * .915, 1]]) { c.globalAlpha = .5; c.fillStyle = C[k]; c.beginPath(); c.arc(x, h / 2, 118, 0, 7); c.fill(); c.globalAlpha = 1; c.strokeStyle = '#fff'; c.lineWidth = 8; c.stroke(); } c.strokeStyle = '#fff'; c.lineWidth = 10; c.strokeRect(5, 5, w - 10, h - 10); }) }, 0, .02, 0);
    const wall = []; for (let i = 0; i < 18; i++) for (const k of [-1, 1]) wall.push([G.round(.8, .55, .22, .08), i % 2 ? '#fff4dc' : '#d99a55', [-8.1 + i * .953, .28, k * (HZ + .45)]]); d.solid(wall);
    const geos = FRUIT.map((f) => bake(f())), items = new Map(), heap = [[], []], bask = [-1, 1].map((k, i) => d.solid([[G.cyl(1.05, .8, .95, 24), '#c98a4b', [0, .48, 0]], [G.tor(1.05, .12, 28), C[i], [0, .95, 0], [Math.PI / 2, 0, 0]], [G.tor(.95, .09, 28), C[i], [0, .5, 0], [Math.PI / 2, 0, 0]], [G.cyl(.92, .92, .06, 24), '#6d4527', [0, .9, 0]]], k * BASKET, 0, 0)); bask.forEach((b, i) => { for (let j = 0; j < 14; j++) { const m = d.add(new THREE.Mesh(geos[j % 3], d.mat), b.position.x + Math.cos(j * 2.4) * (.6 - (j / 7 | 0) * .25), .75 + (j / 7 | 0) * .42, Math.sin(j * 2.4) * (.6 - (j / 7 | 0) * .25)); m.visible = false; heap[i].push(m); } });
    const arms = Object.fromEntries(sim.ids.map((id) => [id, [0, 1, 2].map((j) => { const m = d.add(new THREE.Mesh(geos[j], d.mat)); m.visible = false; return m; })])), pop = [9, 9];
    return {
      flip, camera: { look: [0, .5, 0], tilt: .92, halfW: 9.6, halfH: 5.9 },
      event(e) { if (e.t === 'grab' && e.id === st.me) st.beat(1); if (e.t === 'drop') { pop[sim.side(e.id)] = 0; st.float(e.id, `+${e.n}`, sim.side(e.id) !== st.role); st.burst({ x: bask[sim.side(e.id)].position.x, y: 1.2, z: 0 }, 10, ['#ff9d1f', '#ffd23f', C[sim.side(e.id)]]); if (sim.side(e.id) === st.role) st.beat(3); } if (e.t === 'bump' && sim.side(e.id) !== sim.side(e.to)) { st.float(e.to, 'Volé !', e.to === st.me); if (e.to === st.me) { st.shake(.25); st.beat(0, true); } } },
      update(dt, T) {
        for (const f of sim.fruits) { if (sim.t < f.at - .1) continue; let m = items.get(f.i); const on = sim.own[f.i] === undefined; if (!on) { if (m) { st.scene.remove(m); items.delete(f.i); } continue; } if (!m) { m = d.add(new THREE.Mesh(geos[f.kind], d.mat), f.x, 0, f.z); items.set(f.i, m); } const k = U.clamp((sim.t - f.at) / .4, 0, 1); m.position.y = (1 - k * k) * 6 + (k === 1 ? Math.abs(Math.sin(T * 3 + f.i)) * .12 : 0); m.scale.setScalar(1.15); m.rotation.y = T + f.i; }
        bask.forEach((b, i) => { pop[i] += dt; b.scale.setScalar(1 + Math.max(0, .25 - pop[i]) * .6); heap[i].forEach((m, j) => { m.visible = sim.pts[i] > j; }); });
        sim.ids.forEach((id, i) => { const p = sim.p[id], n = sim.load[id]; st.place(id, p.x, 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); st.pilots[id].hands(...(n ? U.HANDS.hold : U.HANDS.run(Math.sin(T * 13 + i)))); arms[id].forEach((m, j) => { m.visible = j < n; m.position.set(p.x + Math.sin(p.dir) * .75, 1.05 + j * .55, p.z + Math.cos(p.dir) * .75); }); });
        const n = sim.load[st.me]; st.hint(n === FULL ? 'Plein ! À ton panier, à gauche !' : sim.t < 4 ? 'Ramasse les fruits !' : n && sim.pts[st.role] === 0 ? 'Ton panier est à gauche !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { const p = sim.p[id]; if (e.t === 'grab') { const f = Number.isInteger(e.i) && sim.fruits[e.i]; return f && sim.own[e.i] === undefined && sim.load[id] < FULL && U.when(sim, e, x) && e.at >= f.at + .35 && U.near(p, f, REACH + 1.3 * x) ? { t: 'grab', id, i: e.i, at: e.at } : null; } if (e.t === 'drop') return sim.load[id] && U.near(p, { x: sim.side(id) ? BASKET : -BASKET, z: 0 }, NEAR + 1.3 * x) ? { t: 'drop', id, n: sim.load[id] } : null; return U.Walk.legal(sim, id, e, x); }
  return { id: 'paniers', legal, name: 'Tous aux Paniers', button: 'Foncer', stick: true, cool: (sim, id) => sim.p[id].cool / CFG.cool, chip: () => '', points: (sim, k) => sim.pts[k], unit: (n) => `${n} fruit${n > 1 ? 's' : ''}`, rules: ['Ramasse des fruits, 3 au maximum.', 'Vide-les dans ton panier, à gauche.', 'Fonce sur un adversaire pour le voler !'], Sim, view, BOTS };
});
