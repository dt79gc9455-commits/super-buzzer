/* Sur le Fil : avancer sur un fil sans tomber. On penche de plus en plus d'un côté : le joystick redresse. En avant, on va plus vite, mais c'est plus dur. Des coups de vent, annoncés. 55 m.
   Règles en haut (testées dans Node), image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).fil = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const LEN = 55, TIME = 48, MAX = .85, FALL = 1.9, WARN = .9, BLOW = .8, CFG = { time: TIME, len: LEN, start: () => ({ d: 0, a: 0, w: 0, down: 0, fast: 0 }), pose: ['d', 'a', 'down', 'fast'] };
  const BOTS = { tranquille: { react: .5, noise: .9, fast: .3 }, sport: { react: .4, noise: .75, fast: .55 }, zinzin: { react: .32, noise: .62, fast: .7 } };
  class Sim extends U.Race {
    constructor(o) { super(o, CFG); const r = U.random((o.seed || 1) * 23 + 9); this.gusts = []; for (let t = 4 + r() * 2; t < TIME; t += 4.2 + r() * 2.6) this.gusts.push({ at: t, dir: r() < .5 ? -1 : 1, f: 1 + Math.min(.9, t / 35) + r() * .3 }); }
    wind(t = this.t) { const g = this.gusts.find((q) => t >= q.at && t < q.at + BLOW); return g ? g.dir * g.f : 0; }
    soon(t = this.t) { return this.gusts.find((q) => t >= q.at - WARN && t < q.at + BLOW); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id]; if (this.fin[id] !== undefined) continue; if (p.down > 0) { p.down = Math.max(0, p.down - dt); if (!p.down) p.a = p.w = 0; continue; }
        const inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}, x = U.clamp(inp.x || 0, -1, 1), up = U.clamp(-(inp.z || 0), 0, 1); p.fast += (up - p.fast) * Math.min(1, dt * 6);
        p.w += (p.a * (2.3 + p.fast * 1.5) + x * 3.9 + this.wind() * 1.55 + Math.sin(this.t * 1.7 + p.k * 2.1) * .28) * dt; p.w *= Math.exp(-1.5 * dt); p.a += p.w * dt; p.d += (1.55 + p.fast * 1.15) * (1 - Math.abs(p.a) * .5) * dt;
        if (Math.abs(p.a) > MAX) { p.a = Math.sign(p.a) * MAX; p.down = FALL; p.fast = 0; ev.push({ t: 'chute', id }); } else this.cross(p, ev);
      }
      return ev;
    }
    brain(p, dt) { const L = BOTS[this.bots[p.id]]; if (p.form === undefined) p.form = .45 + p.r() * 1.1; /* chacun a ses bons et ses mauvais jours */ if ((p.think -= dt) <= 0) { p.think = L.react * (.7 + p.r() * .6); const g = this.wind(); p.x = U.clamp(-(p.a * 2.6 + p.w * 1.5) - g * .3 + (p.r() - .5) * L.noise * 2, -1, 1); p.z = Math.abs(p.a) < .3 && !this.soon() ? -L.fast * p.form * (.5 + p.r()) : 0; } return { x: p.x, z: p.z }; }
  }

  /* ---------- Image : quatre fils entre deux falaises, au soleil couchant ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#ffb98a', ground: null, light: { HemisphereLight: ['#ffe6d0', 1.7], DirectionalLight: ['#ffd9a0', 2.3] } }), n = sim.ids.length, X = (i) => (i - (n - 1) / 2) * 3.1; d.flat(260, 260, { color: '#4f9fc4' }, 0, -26, -40);
    const rocks = []; for (const [z, w] of [[4.4, 9], [-LEN - 5.4, 11]]) rocks.push([G.round(n * 3.1 + 5, 14, w, .6), '#b86a4a', [0, -7.35, z]], [G.round(n * 3.1 + 5.3, .7, w + .3, .2), '#7cc957', [0, -.42, z]]); for (let i = 0; i < 12; i++) rocks.push([G.cone(4 + i % 3 * 1.5, 16 + i % 4 * 5, 7), i % 2 ? '#a65c46' : '#c47a54', [(i % 2 ? 1 : -1) * (15 + i % 5 * 4), -19, -i * 8]]); d.solid(rocks);
    const clouds = []; for (let i = 0; i < 20; i++) clouds.push([G.sph(1.7, 10, 7), i % 2 ? '#fff2e6' : '#ffe0cc', [(i * 7.7 % 34) - 17, -9 - i % 4 * 2, -i * 4], [0, 0, 0], [2, .6, 1.2]]); d.solid(clouds);
    const wires = []; for (let i = 0; i < n; i++) { wires.push([G.cyl(.09, .09, LEN + 1.4, 7), '#fff6df', [X(i), -.08, -LEN / 2], [Math.PI / 2, 0, 0]], [G.cyl(.14, .18, 1, 8), '#7a4a2a', [X(i) - .8, .3, -LEN - 1.2]], [G.cyl(.14, .18, 1, 8), '#7a4a2a', [X(i) + .8, .3, -LEN - 1.2]]); for (let j = 1; j < 11; j++) wires.push([G.tor(.2, .07, 12), j % 2 ? '#ff4f6d' : '#ffd23f', [X(i), -.08, -j * 5]]); } for (let i = 0; i < 14; i++) wires.push([G.box(n * 3.1 / 14 + .2, .5, .1), i % 2 ? '#fff' : '#e8262c', [X(0) - 1.5 + i * (n * 3.1) / 13, 3.6, -LEN - 2]]); for (const s of [-1, 1]) wires.push([G.cyl(.14, .16, 4, 8), '#8a5a37', [s * (n * 1.55 + .6), 1.8, -LEN - 2]]); d.solid(wires);
    const pole = Object.fromEntries(sim.ids.map((id) => [id, d.add(new THREE.Mesh(bake([[G.cyl(.05, .05, 2.7, 7), '#8a5a37', [0, 0, 0], [0, 0, Math.PI / 2]], [G.sph(.16, 10, 8), st.info[id].kart, [-1.35, 0, 0]], [G.sph(.16, 10, 8), st.info[id].kart, [1.35, 0, 0]]]), d.mat))])), leaves = [...Array(16)].map((_, i) => d.add(new THREE.Mesh(G.sph(.16, 6, 4), new THREE.MeshBasicMaterial({ color: ['#fff', '#8ed35a', '#ffd23f'][i % 3] })), 0, -99, 0, false));
    const arrow = d.add(new THREE.Mesh(bake([[G.cone(.55, .9, 4), '#ff2f5f', [.9, 0, 0], [0, 0, -Math.PI / 2], [1, 1, .4]], [G.box(1.4, .42, .2), '#ff2f5f', [-.1, 0, 0]]]), new THREE.MeshBasicMaterial({ vertexColors: true })), 0, 0, 0, false), me = sim.ids.includes(st.me) ? st.me : sim.ids[0], look = [n > 2 ? -1 : 0, .7, 0]; let z = null, gust = null;
    return {
      camera: { look, tilt: .5, halfW: n * 1.6 + 1.6 + (n > 2 ? 2.8 : 0), halfH: 4.4 },
      event(e) { if (e.t === 'chute') { st.float(e.id, 'Aaah !', true); if (e.id === st.me) { st.shake(.35); st.beat(0, true); } } if (e.t === 'fin') st.float(e.id, 'Arrivé !'); },
      update(dt, T) {
        const p = sim.p[me]; z = z === null ? -p.d : z + (-p.d - z) * Math.min(1, dt * 8); look[2] = z - 1.6; const g = sim.soon(), blow = sim.wind(); if (g !== gust) { gust = g; if (g) st.beat(2); }
        sim.ids.forEach((id, i) => { const q = sim.p[id], v = st.pilots[id], f = q.down > 0 ? Math.min(1, (FALL - q.down) / .9) : 0, back = q.down > 0 && q.down < .7, s = Math.sign(q.a), end = sim.fin[id] !== undefined; const y = back ? 0 : -f * f * 7, x = X(i) + (back ? 0 : f * s * 1.4); st.place(id, x, y, -q.d - (end ? 1.4 : 0), Math.PI, end ? 0 : .35, false); v.root.visible = !(back && Math.sin(T * 30) > 0); v.body.rotation.z = back ? 0 : q.a * 1.05 + f * s * 2; v.hands(...(end || f ? U.HANDS.up : [[-.75, 1.1, .3], [.75, 1.1, .3]])); const l = pole[id]; l.visible = v.root.visible && !end; l.position.set(x + Math.sin(q.a) * (back ? 0 : 1.1), y + 1.12, -q.d - .42); l.rotation.z = back ? 0 : -q.a * 1.05 - f * s * 2; });
        arrow.visible = !!g; if (g) { arrow.position.set(-g.dir * (n * .8 + 1) + g.dir * (T * 3 % 1), 4.1, z - 2.5); arrow.rotation.z = g.dir > 0 ? 0 : Math.PI; arrow.scale.setScalar(blow ? 1.3 : 1); }
        leaves.forEach((m, i) => { if (!g) { m.position.y = -99; return; } const w = n * 1.6 + 5, k = (T * (blow ? 1.9 : .7) + i * .137) % 1; m.position.set(g.dir * (-w + k * w * 2), .3 + i * .77 % 3.6, z - 5 + i * 1.3 % 7); });
        const far = sim.ids.includes(st.me) && Math.abs(p.a) > .42 && !p.down; st.hint(sim.fin[st.me] !== undefined ? 'Arrivé !' : g && !blow ? `Vent vers la ${g.dir > 0 ? 'droite' : 'gauche'} !` : far ? `Penche à ${p.a > 0 ? 'gauche' : 'droite'} !` : sim.t < 4 ? 'Redresse-toi avec le joystick !' : sim.t < 8 ? 'Pousse vers le haut pour aller plus vite' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { return e.t === 'chute' ? { t: 'chute', id } : U.Race.legal(sim, id, e, x, 19); }
  return { id: 'fil', legal, far: LEN + 40, name: 'Sur le Fil', stick: true, move: 'garder l\'équilibre', chip: U.rankOf, unit: U.metres, rules: ['Tu penches ? Pousse le joystick de l\'autre côté.', 'Vers le haut : plus vite, mais plus dur.', 'Attention aux coups de vent !'], Sim, view, BOTS };
});
