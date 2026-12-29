/* Tour de Crêpes, 2 contre 2 : l'un lâche les crêpes depuis une nacelle qui se balance, l'autre court dessous pour les empiler. On échange à la moitié.
   Règles en haut (testées dans Node), image en bas. En ligne : le lanceur annonce ses crêpes (« drop »), celui d'en bas ce qu'il reçoit (« land »). La nacelle ne dépend que de l'heure. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).crepes = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const HALF = 21, PAUSE = 2.4, TIME = HALF * 2 + PAUSE, FALL = 1.15, GAP = .95, REACH = 1.05, BEST = .36, W = 2.6, CX = [-3.95, 3.95], TOP = 5.6, SPEED = 5.2;
  const BOTS = { tranquille: { react: .5, off: .75, wait: .5, burnt: .45 }, sport: { react: .3, off: .42, wait: .28, burnt: .15 }, zinzin: { react: .14, off: .2, wait: .1, burnt: .03 } };
  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.teams = [ids.slice(0, 2), ids.slice(2)]; this.bots = bots; this.mine = mine; this.time = TIME; this.t = 0; this.net = ''; this.drops = [[], []]; this.p = {}; const r = U.random(seed); this.burnt = [0, 1].map(() => { const l = []; for (let i = 0; i < 120; i++) l.push(i > 1 && !l[i - 1] && r() < .27); return l; });
      ids.forEach((id, i) => { const k = i < 2 ? 0 : 1; this.p[id] = { id, k, x: CX[k], z: 0, vx: 0, vz: 0, dir: 0, cool: 0, think: 0, r: U.random(seed * 31 + i * 7919 + 5) }; });
    }
    get over() { return this.t >= TIME; }
    get turn() { return this.t < HALF + PAUSE / 2 ? 0 : 1; }
    up(id, t = this.t) { return this.teams[this.p[id].k][t < HALF + PAUSE / 2 ? 0 : 1] === id; } // en haut, il lance
    swing(k, t) { return CX[k] + (k ? -1 : 1) * W * Math.sin(t * 1.15 + Math.sin(t * .37) * 1.1); }
    open(t) { return (t > .4 && t < HALF - FALL + .6) || (t > HALF + PAUSE && t < TIME - FALL - .1); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.ids) { const p = this.p[id]; p.cool = Math.max(0, p.cool - dt); if (this.up(id)) { p.x = this.swing(p.k, this.t); p.vx = 0; } else if (p.low !== this.turn) { p.low = this.turn; if (this.mine.includes(id)) { p.x = CX[p.k]; p.vx = 0; } } }
      for (const id of this.mine) {
        const p = this.p[id], inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}, l = this.drops[p.k];
        if (this.up(id)) { if (inp.press && p.cool <= 0 && this.open(this.t)) { const e = { t: 'drop', id, n: l.length, at: this.t }; this.apply(e); ev.push(e); } continue; }
        const x = U.clamp(inp.x || 0, -1, 1); p.vx += (x * SPEED - p.vx) * Math.min(1, dt * 14); p.x = U.clamp(p.x + p.vx * dt, CX[p.k] - W - .6, CX[p.k] + W + .6); if (Math.abs(x) > .15) p.dir = Math.sign(x) * .9; else p.dir *= Math.exp(-6 * dt);
        for (const q of l) if (q && q.v === undefined && this.t >= q.at + FALL) { const d = Math.abs(q.x - p.x), e = { t: 'land', id, n: q.n, d: d < REACH ? U.r3(q.x - p.x) : 9, at: this.t }; this.apply(e); ev.push(e); }
      }
      return ev;
    }
    apply(e) {
      const p = this.p[e.id]; if (!p) return; const l = this.drops[p.k];
      if (e.t === 'drop') { if (l[e.n]) return; l[e.n] = { n: e.n, at: e.at, x: this.swing(p.k, e.at), burnt: this.burnt[p.k][e.n] }; p.cool = GAP; }
      else if (e.t === 'land') { const q = l[e.n]; if (!q || q.v !== undefined) return; q.d = e.d; q.v = Math.abs(e.d) > REACH ? 0 : q.burnt ? -2 : Math.abs(e.d) < BEST ? 2 : 1; }
    }
    pts(k) { let n = 0; for (const q of this.drops[k]) if (q && q.v) n = Math.max(0, n + q.v); return n; }
    next(k) { return this.burnt[k][this.drops[k].length]; }
    score(id) { return this.pts(this.p[id].k); }
    result() { const a = this.pts(0), b = this.pts(1); return { winner: a > b ? 0 : b > a ? 1 : null }; }
    pose(id) { const { x, vx, dir } = this.p[id]; return { x, z: 0, vx, vz: 0, dir }; }
    setPose(id, q) { if (!this.up(id)) Object.assign(this.p[id], q); }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], l = this.drops[p.k]; if (this.up(p.id)) { if (p.cool > 0 || !this.open(this.t)) return {}; const low = this.p[this.teams[p.k].find((q) => q !== p.id)], d = Math.abs(p.x - low.x); return p.r() < dt * (d < 3 ? 1 / (L.wait + .15) : .4) ? { press: true } : {}; }
      const q = l.find((o) => o && o.v === undefined); if (q && q.n !== p.seen) { p.seen = q.n; p.think = L.react * (.6 + p.r() * .8); p.off = (p.r() + p.r() - 1) * L.off * 1.6; p.fool = p.r() < L.burnt; } p.think -= dt; if (!q || p.think > 0) return {};
      let x = q.x + p.off; if (q.burnt && !p.fool) { if (Math.abs(q.x - p.x) > REACH + .5) return {}; x = q.x + (q.x > CX[p.k] ? -1 : 1) * (REACH + .8); } const d = x - p.x; return Math.abs(d) < .08 ? {} : { x: U.clamp(d * 3, -1, 1) };
    }
  }

  /* ---------- Image : deux cuisines côte à côte ---------- */
  function view(sim, st) {
    const { scene } = st, d = U.decor(st, { sky: '#ffcfe0', ground: null, props: [['cupcake', -9.6, -3.4, 1, -.1], ['cupcake', 9.8, -3.4, 1, -.1], ['lolly', -.1, -3.6, .8, -.1], ['donut', -6.6, -5, 1.1, -.1], ['donut', 6.6, -5, 1.1, -.1]] }); d.flat(60, 40, { color: '#8fd3a8' }, 0, -.3, 10);
    for (const k of [0, 1]) d.solid([[G.round(W * 2 + 2.2, .3, 2.6, .1), st.TEAM[k].color, [CX[k], -.13, 0]], [G.round(W * 2 + 1.9, .1, 2.3, .04), '#fff4dc', [CX[k], .03, 0]], [G.cyl(.09, .09, W * 2 + 2, 8), '#c98a4b', [CX[k], TOP + 2.7, 0], [0, 0, Math.PI / 2]]]);
    const good = bake([[G.cyl(.72, .72, .13, 24), '#f4bf62'], [G.cyl(.62, .62, .15, 24), '#e39a3e']]), bad = bake([[G.cyl(.72, .72, .13, 24), '#4a3340'], [G.cyl(.55, .55, .15, 24), '#2c1c28'], [G.sph(.09, 6, 5), '#ff5a3c', [.3, .1, .2]], [G.sph(.09, 6, 5), '#ff5a3c', [-.25, .1, -.2]]]), pan = [0, 1].map((k) => { const g = new THREE.Group(); g.add(new THREE.Mesh(bake([[G.cyl(.95, .8, .3, 22), '#33415c', [0, 0, 0]], [G.cyl(.04, .04, 2.6, 6), '#c98a4b', [-.8, 1.35, 0]], [G.cyl(.04, .04, 2.6, 6), '#c98a4b', [.8, 1.35, 0]]]), d.mat)); const a = new THREE.Mesh(good, d.mat), b = new THREE.Mesh(bad, d.mat); a.position.y = b.position.y = -.32; g.add(a, b); scene.add(g); return { g, a, b }; });
    const pile = [0, 1].map(() => [...Array(26)].map(() => { const m = d.add(new THREE.Mesh(good, d.mat)); m.visible = false; m.k = 0; return m; })), plate = [0, 1].map((k) => d.add(new THREE.Mesh(bake([[G.cyl(.85, .6, .1, 24), '#ffffff'], [G.tor(.8, .05, 26), st.TEAM[k].color, [0, .05, 0], [Math.PI / 2, 0, 0]]]), d.mat))), air = [0, 1].map(() => [...Array(4)].map(() => ({ a: d.add(new THREE.Mesh(good, d.mat)), b: d.add(new THREE.Mesh(bad, d.mat)) }))), dots = [0, 1].map(() => d.flat(1.3, .5, { map: canvasTex(64, 64, (c) => { c.fillStyle = 'rgba(60,20,50,.55)'; c.beginPath(); c.arc(32, 32, 30, 0, 7); c.fill(); }), transparent: true, depthWrite: false }, 0, .1, 0)); let said = 0;
    return {
      camera: { look: [0, 2.75, 0], tilt: .14, halfW: 10.4, halfH: 5.9 },
      event(e) {
        if (e.t === 'drop' && e.id === st.me) st.beat(1); if (e.t !== 'land') return; const p = sim.p[e.id], q = sim.drops[p.k][e.n], mine = sim.p[st.me] && sim.p[st.me].k === p.k, id = mine ? st.me : e.id, at = { x: q.x, y: .4, z: 0 };
        if (q.v > 0) { st.float(id, q.v > 1 ? 'Parfait ! +2' : '+1', false, { x: p.x, y: .2, z: 0 }); st.burst({ x: p.x, y: 1.9, z: 0 }, 6, ['#ffd23f', '#ffffff']); } else if (q.v < 0) { st.float(id, 'Brûlée ! -2', true, { x: p.x, y: .2, z: 0 }); st.burst({ x: p.x, y: 1.9, z: 0 }, 12, ['#4a3340', '#ff5a3c']); if (mine) st.shake(.2); } else if (!q.burnt) st.burst(at, 6, ['#f4bf62', '#ffffff']);
      },
      update(dt, T) {
        for (const k of [0, 1]) {
          const x = sim.swing(k, sim.t), l = sim.drops[k], open = sim.open(sim.t), low = sim.p[sim.teams[k][1 - sim.turn]], n = Math.min(26, sim.pts(k)); pan[k].g.position.set(x, TOP, 0); const [hi] = sim.teams[k].filter((id) => sim.up(id)), ready = open && sim.p[hi].cool < .25; pan[k].a.visible = ready && !sim.next(k); pan[k].b.visible = ready && !!sim.next(k);
          const fly = l.filter((q) => q && sim.t < q.at + FALL); air[k].forEach((m, i) => { const q = fly[i]; m.a.visible = !!q && !q.burnt; m.b.visible = !!q && !!q.burnt; if (!q) return; const s = (sim.t - q.at) / FALL, y = TOP - .4 - (TOP - 2.2) * s * s; for (const o of [m.a, m.b]) { o.position.set(q.x, y, 0); o.rotation.set(Math.sin(s * 9) * .3, 0, Math.sin(s * 7) * .25); } }); dots[k].visible = fly.length > 0; if (fly[0]) dots[k].position.x = fly[0].x;
          const lean = U.clamp(-low.vx * .02, -.12, .12); plate[k].position.set(low.x, 2.02, .55); pile[k].forEach((m, i) => { m.k += ((i < n ? 1 : 0) - m.k) * Math.min(1, dt * 14); m.visible = m.k > .05; m.scale.set(m.k * (1 + Math.sin(i * 5) * .06), 1, m.k); m.position.set(low.x + lean * Math.min(3, i * i * .02) * 1.6 + Math.sin(i * 2.3) * .07, 2.14 + i * .12, .55); });
        }
        sim.ids.forEach((id, i) => { const p = sim.p[id], v = st.pilots[id]; if (sim.up(id)) { st.place(id, p.x, TOP + .15, 0, 0, 0, false); v.root.scale.setScalar(.72); v.hands(...U.HANDS.hold); } else { st.place(id, p.x, .08, 0, p.dir, Math.abs(p.vx) / SPEED, false); v.root.scale.setScalar(1); v.hands([-.4, 1.9, .5], [.4, 1.9, .5]); } });
        const me = sim.p[st.me]; if (!me) return st.hint(''); const up = sim.up(st.me); st.hint(sim.t > HALF && sim.t < HALF + PAUSE ? (sim.turn ? (up ? 'À toi de lancer !' : 'À toi d\'attraper !') : 'On échange !') : sim.t - sim.turn * (HALF + PAUSE) < 4 ? (up ? 'Lâche les crêpes au-dessus de ton équipier !' : 'Cours sous les crêpes !') : !up && sim.drops[me.k].some((q) => q && q.v === undefined && q.burnt) ? 'Brûlée ! Évite-la !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) {
    const p = sim.p[id], l = sim.drops[p.k]; if (!U.when(sim, e, x) || !Number.isInteger(e.n)) return null; if (e.t === 'drop') return sim.up(id, e.at) && e.n === l.length && sim.open(e.at) && (!e.n || e.at >= (l[e.n - 1] || e).at + GAP * .85) ? { t: 'drop', id, n: e.n, at: e.at } : null;
    const q = l[e.n]; return e.t === 'land' && q && q.v === undefined && !sim.up(id, q.at) && e.at >= q.at + FALL - .05 && Number.isFinite(e.d) && (Math.abs(e.d) > REACH || Math.abs(q.x - p.x) < REACH + 1.6 * x) ? { t: 'land', id, n: e.n, d: e.d, at: e.at } : null;
  }
  return { id: 'crepes', legal, name: 'Tour de Crêpes', button: 'Lâcher', stick: true, chip: () => '', points: (sim, k) => sim.pts(k), cool: (sim, id) => (sim.up(id) ? sim.p[id].cool / GAP : 1), unit: (n) => `${n} crêpe${n > 1 ? 's' : ''}`, rules: ['En haut, lâche les crêpes. En bas, attrape-les.', 'Bien au milieu : 2 points.', 'Noire, elle est brûlée : évite-la ! On échange à la moitié.'], Sim, view, BOTS };
});
