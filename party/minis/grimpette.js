/* La Grimpette : chacun son cocotier. Bouton pour grimper, joystick pour changer de côté quand une noix tombe. Le premier en haut gagne.
   Règles en haut (testées dans Node), image en bas. Les noix tombent au même moment et du même côté pour tous. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).grimpette = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 45, TOP = 60, TAP = .5, GAP = .1, WARN = 1.15, SLIP = 3, STUN = .8, BOTS = { tranquille: { rate: 4, see: .66, react: .7 }, sport: { rate: 4.4, see: .78, react: .55 }, zinzin: { rate: 4.8, see: .9, react: .4 } };
  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.bots = bots; this.mine = mine; this.time = TIME; this.t = 0; this.net = ''; this.tops = {}; const r = U.random(seed); this.nuts = []; for (let t = 2.6; t < TIME; t += U.clamp(1.9 - t * .03, .95, 1.9) * (.75 + r() * .5)) this.nuts.push({ n: this.nuts.length, at: t, s: r() < .5 ? -1 : 1 });
      this.p = {}; ids.forEach((id, i) => { this.p[id] = { id, k: i, form: .88 + U.random(seed * 17 + i * 101)() * .24, y: 0, side: i % 2 ? 1 : -1, stun: 0, last: -1, next: 0, r: U.random(seed * 31 + i * 7919 + 5), seen: {} }; });
    }
    get over() { return this.t >= TIME || (this.done !== undefined && this.t >= this.done); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; const was = this.t; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id]; p.stun = Math.max(0, p.stun - dt); if (this.tops[id] !== undefined) continue; const inp = this.bots[id] ? this.brain(p) : inputs[id] || {}; if (p.stun > 0) p.due = 0; else { if (Math.abs(inp.x || 0) > .35) p.side = Math.sign(inp.x); if (inp.press) p.due = Math.min(3, (p.due || 0) + Number(inp.press)); if (p.due && this.t - p.last >= GAP) { p.due--; p.last = this.t; p.y = Math.min(TOP, p.y + TAP); ev.push({ t: 'tap', id }); } }
        for (const o of this.nuts) if (o.at > was && o.at <= this.t && o.s === p.side && p.stun <= 0) { p.stun = STUN; p.y = Math.max(0, p.y - SLIP); ev.push({ t: 'hit', id, n: o.n }); }
        if (p.y >= TOP) { const e = { t: 'top', id, at: this.t }; this.apply(e); ev.push(e); }
      }
      return ev;
    }
    apply(e) { const p = this.p[e.id]; if (!p) return; if (e.t === 'top' && this.tops[e.id] === undefined) { this.tops[e.id] = e.at; p.y = TOP; if (Object.keys(this.tops).length >= this.ids.length - 1) this.done = Math.min(TIME, Math.max(...Object.values(this.tops)) + 1.2); } } // il n'en reste qu'un : c'est fini
    score(id) { return this.tops[id] === undefined ? Math.round(this.p[id].y) : 1000 - Math.round(this.tops[id] * 10) / 10; } // en haut : 1000 moins son temps
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.tops[id] === undefined ? Math.round(this.p[id].y * 10) / 10 : 1000 - this.tops[id]])) }; }
    pose(id) { const { y, side, stun } = this.p[id]; return { y, side, stun }; }
    setPose(id, pose) { const p = this.p[id]; Object.assign(p, pose); if (this.tops[id] !== undefined) p.y = TOP; }
    brain(p) {
      const L = BOTS[this.bots[p.id]], out = {}, o = this.nuts.find((q) => q.at > this.t && q.at - this.t < WARN); if (o) { const s = p.seen[o.n] = p.seen[o.n] || { see: p.r() < L.see, at: this.t + L.react * (.7 + p.r() * .6) }; if (s.see && this.t >= s.at && p.side === o.s) out.x = -o.s; }
      if (this.t >= p.next) { p.next = this.t + (.7 + p.r() * .6) / L.rate / p.form; out.press = true; } return out;
    }
  }

  /* ---------- Image : on suit son pilote ; les autres montent ou descendent autour ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#6fd0f5', ground: null }), n = sim.ids.length, X = (i) => (i - (n - 1) / 2) * 4.2, S = .55, H = TOP * S; d.solid([[G.cyl(16, 17, 1, 50), '#8fcf52', [0, -.55, 0]], [G.cyl(19, 20, .8, 50), '#f7dc97', [0, -1, 0]]]); d.flat(200, 200, { color: '#35bfe0' }, 0, -1.4, 0);
    const trunk = [], leaf = []; for (let y = 0; y < H + 1; y += 1.1) trunk.push([G.cyl(.42, .52, 1.12, 14), (y / 1.1 | 0) % 2 ? '#a8743f' : '#bd8850', [0, y + .55, 0]]); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; leaf.push([G.cone(.62, 4.2, 5), i % 2 ? '#3fa04a' : '#5bbf4a', [Math.cos(a) * 1.9, H + 1.7, Math.sin(a) * 1.9], [Math.sin(a) * 1.75, 0, -Math.cos(a) * 1.75], [1, 1, .4]]); } leaf.push([G.sph(.75, 14, 10), '#ffd23f', [0, H + 2.6, 0]]); const tg = bake(trunk), lg = bake(leaf);
    sim.ids.forEach((id, i) => { d.add(new THREE.Mesh(tg, d.mat), X(i)); d.add(new THREE.Mesh(lg, d.mat), X(i)); }); const cloud = bake([[G.sph(1.4, 14, 10), '#fff', [0, 0, 0]], [G.sph(1, 12, 9), '#fff', [1.4, -.2, 0]], [G.sph(1.05, 12, 9), '#fff', [-1.4, -.25, 0]]]); for (let i = 0; i < 16; i++) d.add(new THREE.Mesh(cloud, new THREE.MeshBasicMaterial({ vertexColors: true })), ((i * 37) % 30) - 15, 4 + i * 2.4, -7 - i % 3 * 2, false).scale.setScalar(.7 + i % 3 * .3);
    const nutG = bake([[G.sph(.44, 16, 12), '#7b4a28', [0, 0, 0]], [G.sph(.07, 6, 5), '#2a1a12', [-.13, .12, .4]], [G.sph(.07, 6, 5), '#2a1a12', [.13, .12, .4]]]), nuts = sim.ids.map(() => [0, 1].map(() => { const m = d.add(new THREE.Mesh(nutG, d.mat)); m.visible = false; return m; })), alert = canvasTex(128, 128, (c) => { c.clearRect(0, 0, 128, 128); c.fillStyle = '#ff2f2f'; c.strokeStyle = '#fff'; c.lineWidth = 9; c.beginPath(); c.moveTo(64, 10); c.lineTo(120, 114); c.lineTo(8, 114); c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.font = '700 78px Fredoka,sans-serif'; c.textAlign = 'center'; c.fillText('!', 64, 104); }), signs = sim.ids.map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: alert, depthTest: false })); s.scale.setScalar(1.15); st.scene.add(s); return s; });
    const who = sim.ids.includes(st.me) ? st.me : sim.ids[0], ys = {}, xs = {}, arm = {}, cam = { look: [n > 2 ? [-3.8, -.5, 0, 2][sim.ids.indexOf(who)] || 0 : 0, 2, 0], tilt: .12, halfW: n > 2 ? 10.5 : 5.2, halfH: 4.3 }; for (const id of sim.ids) { ys[id] = 0; xs[id] = sim.p[id].side; arm[id] = 0; }
    return {
      camera: cam, event(e) { if (e.t === 'tap') { arm[e.id]++; if (e.id === st.me && arm[e.id] % 2) st.beat(1); } if (e.t === 'hit') { st.float(e.id, 'Ouille !', true); const v = st.pilots[e.id].root.position; st.burst({ x: v.x, y: v.y + 2, z: .6 }, 8, ['#7b4a28', '#ffffff']); if (e.id === st.me) { st.shake(.3); st.beat(0, true); } } if (e.t === 'top') { st.float(e.id, 'En haut !'); if (e.id === st.me) [1, 2, 3].forEach((k, i) => setTimeout(() => st.beat(k), i * 120)); } },
      update(dt, T) {
        const next = sim.nuts.filter((o) => o.at > sim.t - .35 && o.at < sim.t + WARN).slice(0, 2);
        sim.ids.forEach((id, i) => {
          const p = sim.p[id], top = sim.tops[id] !== undefined; ys[id] += (p.y * S - ys[id]) * Math.min(1, dt * 12); xs[id] += (p.side - xs[id]) * Math.min(1, dt * 18); const x = X(i) + (top ? 0 : xs[id] * .85), y = ys[id] + (top ? 2.2 + Math.abs(Math.sin(T * 8)) * .3 : 0), v = st.pilots[id]; st.place(id, x, y, top ? .8 : .35, top ? 0 : Math.PI + xs[id] * .55, 0, p.stun > 0); const a = arm[id] % 2 ? .22 : -.22; v.hands(...(top ? U.HANDS.up : [[-.32, 1.5 + a, .6], [.32, 1.5 - a, .6]]));
          nuts[i].forEach((m, j) => { const o = next[j]; m.visible = !!o && !top; if (o) { const k = o.at - sim.t; m.position.set(X(i) + o.s * .95 + (k < 0 && p.side === o.s ? -k * o.s * 4 : 0), ys[id] + 1.9 + k * 8, .5); m.rotation.z = T * 5; } }); const o = next.find((q) => q.at > sim.t), s = signs[i]; s.visible = !!o && !top && Math.sin(T * 20) > -.4; if (o) s.position.set(X(i) + o.s * 1.15, ys[id] + 3.9, 1);
        });
        cam.look[1] = ys[who] + 1.75; const me = sim.p[st.me], o = next.find((q) => q.at > sim.t); st.hint(sim.t < 3 ? 'Tape vite sur Grimper !' : me && sim.tops[st.me] !== undefined ? 'Tu es en haut !' : me && o && o.s === me.side && sim.t < 16 ? `Noix ! Va à ${o.s > 0 ? 'gauche' : 'droite'} !` : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { const p = sim.p[id]; if (e.t === 'tap') return { t: 'tap', id }; if (e.t === 'hit') return Number.isInteger(e.n) && sim.nuts[e.n] ? { t: 'hit', id, n: e.n } : null; return e.t === 'top' && U.when(sim, e, x) && p.y > TOP - 3 * x && e.at >= TOP / TAP * GAP ? { t: 'top', id, at: e.at } : null; }
  return { id: 'grimpette', legal, far: TOP + 1, name: 'La Grimpette', button: 'Grimper', stick: true, move: 'changer de côté', out: undefined, chip: (sim, id) => String(Math.round(sim.p[id].y)), unit: (n) => (n > 500 ? `en ${(1000 - n).toFixed(1).replace('.', ',')} s` : `${n} m`), rules: ['Tape vite sur Grimper !', 'Une noix tombe : change de côté.', 'Le premier en haut a gagné.'], Sim, view, BOTS };
});
