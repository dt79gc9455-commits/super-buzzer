/* La Tour de Blocs : un bloc va et vient, on appuie pour le lâcher. Ce qui dépasse est coupé, et la tour devient fine ! Bien pile : 2 points et un peu de largeur en plus. 42 s. Règles en haut, image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).tour = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 42, BASE = 2, H = .62, AMP = 1.9, FALL = .3, PILE = .13, LOSE = 1.3, CFG = { time: TIME, start: () => ({ n: 0, pts: 0, c: 0, w: BASE, s: .8, last: 0 }), pose: ['s'] }, BOTS = { tranquille: { err: .3 }, sport: { err: .2 }, zinzin: { err: .125 } };
  const speed = (n) => 1.75 + Math.min(1.7, n * .07), slide = (p, t) => { const k = (t - p.s) * speed(p.n) + (p.n % 2 ? Math.PI : 0); return AMP * Math.cos(Math.max(p.n % 2 ? Math.PI : 0, k)); };
  class Sim extends U.Lanes {
    constructor(o) { super(o, CFG); this.stack = Object.fromEntries(this.ids.map((id) => [id, [{ c: 0, w: BASE }]])); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id]; if (this.t < p.s + .25) continue; const x = slide(p, this.t); let press = (inputs[id] || {}).press;
        if (this.bots[id]) { const L = BOTS[this.bots[id]]; if (p.seen !== p.s) { p.seen = p.s; p.aim = (p.r() + p.r() + p.r() - 1.5) * L.err * 1.5; p.skip = this.t + .35 + p.r() * .5; } press = this.t > p.skip && Math.abs(x - p.c - p.aim) < .035 * speed(p.n); } if (!press) continue;
        const off = x - p.c, over = Math.abs(off), at = U.r3(this.t); let e; if (over >= p.w - .08) e = { t: 'rate', id, x: U.r3(x), at }; else if (over < PILE) e = { t: 'bloc', id, n: p.n, c: U.r3(p.c), w: U.r3(Math.min(BASE, p.w + .14)), p: 1, at }; else e = { t: 'bloc', id, n: p.n, c: U.r3(p.c + off / 2), w: U.r3(p.w - over), p: 0, x: U.r3(x), at }; this.apply(e); ev.push(e);
      }
      return ev;
    }
    apply(e) { const p = this.p[e.id]; p.last = e.at; if (e.t === 'bloc') { if (e.n !== p.n) return; p.c = e.c; p.w = e.w; p.n++; p.pts += e.p ? 2 : 1; p.s = e.at + FALL; p.drop = { at: e.at, x: e.x === undefined ? e.c : e.x }; this.stack[e.id].push({ c: e.c, w: e.w }); } else if (e.t === 'rate') { p.s = e.at + LOSE; p.miss = { at: e.at, x: e.x }; } }
    score(id) { return this.p[id].pts; }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.score(id)])) }; }
  }
  /* ---------- Image : des tours dans le ciel ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#ffd9ec', ground: '#f7a8c9' }), n = sim.ids.length, GAPX = n === 2 ? 6.4 : 4.5, X = (i) => (i - (n - 1) / 2) * GAPX, HUE = [.95, .58, .13, .38, .78, .07, .5], geo = HUE.map((h) => { const c = '#' + new THREE.Color().setHSL(h, .85, .62).getHexString(), l = '#' + new THREE.Color().setHSL(h, .9, .76).getHexString(); return bake([[G.box(1, H - .04, 1.5), c], [G.box(1.0, .1, 1.52), l, [0, H / 2 - .09, 0]]]); }), me = sim.ids.includes(st.me) ? st.me : sim.ids[0], look = [n > 2 ? .9 : .4, 2.6, 0]; let eye = null;
    d.solid([[G.round(GAPX * n + 1, .8, 5, .3), '#fff3d6', [0, -.72, 0]], ...sim.ids.map((_, i) => [G.round(2.7, .3, 2.2, .1), '#8a5bc9', [X(i), -.18, 0]])]); for (let i = 0; i < 16; i++) d.add(new THREE.Mesh(G.sph(1.3 + i % 3 * .5, 12, 8), new THREE.MeshLambertMaterial({ color: '#fff' })), (i * 7.3 % 26) - 13, 3 + i * 1.7, -7 - i % 3 * 2, false).scale.y = .55;
    const pool = sim.ids.map(() => []), live = sim.ids.map((_, i) => d.add(new THREE.Mesh(geo[0], d.mat))), lost = sim.ids.map(() => { const m = d.add(new THREE.Mesh(geo[0], d.mat)); m.visible = false; return m; });
    return {
      camera: { look, tilt: .12, halfW: n === 2 ? 7.2 : GAPX * 2 + .2, halfH: 4.9 },
      event(e) { const i = sim.ids.indexOf(e.id); if (e.t === 'rate') { st.float(e.id, 'Raté !', true); if (e.id === st.me) { st.beat(0, true); st.shake(.25); } } else if (e.t === 'bloc') { if (e.p) { st.float(e.id, 'Pile ! +2'); st.burst({ x: X(i) + e.c, y: e.n * H + .5, z: .9 }, 10, ['#fff', '#ffd23f']); } if (e.id === st.me) st.beat(e.p ? 3 : 1 + e.n % 2); } },
      update(dt, T) {
        const y = Math.max(2.9, sim.p[me].n * H + .9); eye = eye === null ? y : eye + (y - eye) * Math.min(1, dt * 4); look[1] = eye;
        sim.ids.forEach((id, i) => {
          const p = sim.p[id], l = sim.stack[id], s = pool[i]; while (s.length < l.length) { const q = l[s.length], m = d.add(new THREE.Mesh(geo[s.length % 7], d.mat), X(i) + q.c, s.length * H - .33, 0); m.scale.x = q.w; s.push(m); } const k = p.drop ? Math.min(1, (sim.t - p.drop.at) / FALL) : 1, top = l.length - 1; s.forEach((m, j) => { m.position.y = j * H - .33 + (j === top && top ? (1 - k * k) * .9 : 0); m.visible = Math.abs(m.position.y - eye) < 12; });
          const on = sim.t >= p.s, bx = X(i) + (on ? slide(p, sim.t) : l[top].c), by = (top + 1) * H - .33 + .9; live[i].visible = on && sim.t < TIME; live[i].geometry = geo[l.length % 7]; live[i].scale.x = p.w; live[i].position.set(bx, by, 0); const f = p.miss ? sim.t - p.miss.at : 9, o = lost[i]; o.visible = f < 1; if (o.visible) { o.geometry = geo[l.length % 7]; o.scale.x = p.w; o.position.set(X(i) + p.miss.x, by - 9 * f * f, .2); o.rotation.z = f * 3; }
          st.place(id, bx, on ? by + H / 2 : s[top].position.y + H / 2, 0, 0, 0, f < 1); st.pilots[id].root.scale.setScalar(.72); st.pilots[id].hands(...(on ? [[-.8, 1.3, .1], [.8, 1.3, .1]] : U.HANDS.up));
        });
        st.hint(sim.t < 5 ? 'Appuie quand le bloc est au-dessus de la tour !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { const p = sim.p[id]; if (!U.when(sim, e, x) || e.at < p.last + .4) return null; if (e.t === 'rate') return Number.isFinite(e.x) && Math.abs(e.x) < 3 ? { t: 'rate', id, x: e.x, at: e.at } : null; return e.t === 'bloc' && e.n === p.n && Number.isFinite(e.c) && Number.isFinite(e.w) && e.w > 0 && e.w <= Math.min(BASE, p.w + .15) && Math.abs(e.c - p.c) <= (p.w - e.w) / 2 + .01 + (e.p ? .1 : 0) && (!e.p || e.w >= p.w) ? { t: 'bloc', id, n: e.n, c: e.c, w: e.w, p: e.p ? 1 : 0, x: Number.isFinite(e.x) && Math.abs(e.x) < 3 ? e.x : undefined, at: e.at } : null; }
  return { id: 'tour', legal, name: 'La Tour de Blocs', button: 'Lâcher', tap: true, stick: false, unit: U.pts, rules: ['Un bloc va et vient au-dessus de ta tour.', 'Appuie pour le lâcher. Ce qui dépasse est coupé !', 'Posé bien pile : 2 points.'], Sim, view, BOTS };
});
