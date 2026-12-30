/* Course en Sac : on saute tout seul ; appuyer juste au moment de retomber fait un bien plus grand saut. Trop tôt, on trébuche. 90 m.
   Règles en haut (testées dans Node), image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).sacs = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const LEN = 90, TIME = 48, DUR = .62, GOOD = .6, BEST = .8, LATE = .14, TRIP = .75, HOP = [1.2, 1.8, 2.15], CFG = { time: TIME, len: LEN, start: () => ({ d: 0, h: 0, len: HOP[0], q: 0, combo: 0, trip: 0, next: 0 }), pose: ['d', 'h', 'len', 'trip', 'combo'] };
  const BOTS = { tranquille: { err: .22, skip: .2 }, sport: { err: .15, skip: .08 }, zinzin: { err: .095, skip: .02 } }; // err : écart au bon moment ; skip : saut oublié
  class Sim extends U.Race {
    constructor(o) { super(o, CFG); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id]; if (this.fin[id] !== undefined) continue; if (p.trip > 0) { p.trip = Math.max(0, p.trip - dt); continue; }
        let press = (inputs[id] || {}).press; if (this.bots[id]) { const L = BOTS[this.bots[id]]; if (p.aim === undefined) p.aim = p.r() < L.skip ? 9 : .9 + (p.r() + p.r() - 1) * L.err * 2; press = p.h >= p.aim; if (press) p.aim = 9; }
        p.h += dt / DUR; p.d += p.len * dt / DUR;
        if (press && !p.next) { if (p.h >= GOOD) p.next = p.h >= BEST ? 2 : 1; else if (p.h <= LATE && !p.q) { p.q = 1; p.len = HOP[1]; ev.push({ t: 'hop', id, q: 1 }); p.next = 0; } else if (p.h > LATE) p.next = -1; }
        if (p.h >= 1) { p.h -= 1; p.aim = undefined; if (p.next < 0) { p.trip = TRIP; p.combo = p.q = 0; p.len = HOP[0]; ev.push({ t: 'chute', id }); } else { p.q = p.next; p.combo = p.q === 2 ? p.combo + 1 : p.q ? p.combo : 0; p.len = HOP[p.q] + Math.min(p.combo, 6) * .06; ev.push({ t: 'hop', id, q: p.q }); } p.next = 0; }
        this.cross(p, ev);
      }
      return ev;
    }
  }

  /* ---------- Image : la kermesse, quatre couloirs ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#a5e3ff', ground: '#79c957' }), n = sim.ids.length, Z = (i) => (i - (n - 1) / 2) * 2, W = n + 0; const trees = []; for (let i = 0; i < 13; i++) { const m = d.solid([[SCENERY[['stall', 'mango', 'lamp', 'marquee'][i % 4]](), '#fff']], -6 + i * 9, -.4, -W - 5.5 - i % 2 * 1.5); m.scale.setScalar([.85, .9, 1, .75][i % 4]); trees.push(m); }
    const lane = []; for (let i = 0; i < n; i++) for (let j = 0; j < 18; j++) lane.push([G.box(6.02, .3, 1.94), (i + j) % 2 ? '#a7dd6d' : '#95d158', [-6 + j * 6, -.15, Z(i)]]); for (let i = 0; i <= n; i++) lane.push([G.box(110, .32, .1), '#fff', [45, -.14, Z(i) - 1]]); for (let j = 0; j < 10; j++) for (let i = 0; i < n * 4; i++) lane.push([G.box(.5, .02, .5), (i + (j % 2)) % 2 ? '#2a1a3e' : '#fff', [LEN + (j % 2) * .5, .02, Z(0) - .75 + i * .5]]); d.solid(lane);
    d.solid([[G.cyl(.16, .2, 5, 10), '#e8262c', [LEN + .3, 2.4, Z(0) - 1.3]], [G.cyl(.16, .2, 5, 10), '#e8262c', [LEN + .3, 2.4, Z(n - 1) + 1.3]], [G.round(.4, 1.1, n * 2 + 2.6, .12), '#ffd23f', [LEN + .3, 4.8, 0]]]); const rail = []; for (let i = 0; i < 52; i++) rail.push([G.cone(.26, .55, 3), ['#ff4f6d', '#ffd23f', '#3f8dff', '#43bf5a'][i % 4], [-6 + i * 2, 1.25, -n - .6], [Math.PI, 0, 0]]); rail.push([G.cyl(.04, .04, 104, 5), '#fff', [45, 1.5, -n - .6], [0, 0, 1.5708]]); d.solid(rail);
    const sack = Object.fromEntries(sim.ids.map((id) => [id, d.add(new THREE.Mesh(bake([[G.cyl(.62, .5, .95, 16), '#d9a45f', [0, .5, 0]], [G.tor(.62, .09, 20), '#b57d3c', [0, .98, 0], [1.57, 0, 0]], [G.cyl(.64, .6, .2, 16), st.info[id].kart, [0, .72, 0]]]), d.mat))])), ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1.06, 40), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })), inner = new THREE.Mesh(new THREE.RingGeometry(.62, .72, 40), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, depthWrite: false })); for (const m of [ring, inner]) { m.rotation.x = -Math.PI / 2; st.scene.add(m); }
    const look = [2.6, .9, 0], me = sim.ids.includes(st.me) ? st.me : sim.ids[0]; let x = null;
    return {
      camera: { look, tilt: .5, halfW: 7.2, halfH: 4 + n * .4 },
      event(e) { if (e.t === 'chute') { st.float(e.id, 'Oups !', true); if (e.id === st.me) { st.beat(0, true); st.shake(.3); } } if (e.t === 'hop' && e.q === 2 && e.id === st.me) { st.beat(3); st.float(e.id, sim.p[e.id].combo > 1 ? `Parfait x${sim.p[e.id].combo}` : 'Parfait !'); } else if (e.t === 'hop' && e.id === st.me) st.beat(e.q ? 2 : 1); if (e.t === 'fin') st.float(e.id, 'Arrivé !'); },
      update(dt, T) {
        const p = sim.p[me]; x = x === null ? p.d : x + (p.d - x) * Math.min(1, dt * 8); look[0] = x + 2.4;
        sim.ids.forEach((id, i) => { const q = sim.p[id], up = q.trip > 0 || sim.fin[id] !== undefined ? 0 : Math.sin(Math.min(1, q.h) * Math.PI) * (.35 + q.len * .45), v = st.pilots[id]; st.place(id, q.d, up + .12, Z(i), Math.PI / 2, 0, q.trip > 0); v.body.rotation.z = q.trip > 0 ? -.7 * Math.min(1, q.trip * 3) : 0; v.hands(...(sim.fin[id] !== undefined ? U.HANDS.up : [[-.4, .9, .35], [.4, .9, .35]])); const s = sack[id]; s.position.set(q.d, up, Z(i)); s.rotation.z = q.trip > 0 ? -.5 : -.12; });
        const i = sim.ids.indexOf(me), on = sim.ids.includes(st.me) && p.trip <= 0 && sim.fin[me] === undefined, good = p.h >= GOOD; ring.visible = inner.visible = on; ring.position.set(p.d, .04, Z(i)); inner.position.copy(ring.position); ring.scale.setScalar(1 + Math.max(0, 1 - p.h) * 1.5); inner.scale.setScalar(1.45); ring.material.color.set(p.h >= BEST ? '#25e06a' : good ? '#ffd23f' : '#ff5a4e'); inner.material.opacity = .8;
        st.hint(sim.fin[st.me] !== undefined ? 'Arrivé !' : sim.t < 5 ? 'Appuie quand le cercle devient vert !' : p.trip > 0 && me === st.me ? 'Trop tôt ! Attends le vert.' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { if (e.t === 'chute') return { t: 'chute', id }; if (e.t === 'hop') return [0, 1, 2].includes(e.q) ? { t: 'hop', id, q: e.q } : null; return U.Race.legal(sim, id, e, x, 20); }
  return { id: 'sacs', legal, far: LEN + 40, name: 'Course en Sac', button: 'Sauter', tap: true, stick: false, chip: U.rankOf, unit: U.metres, rules: ['Tu sautes tout seul dans ton sac.', 'Appuie quand le cercle devient vert : grand saut !', 'Trop tôt, tu trébuches.'], Sim, view, BOTS };
});
