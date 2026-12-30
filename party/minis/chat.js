/* Chat Glacé, 1 contre 3 : le chat gèle ceux qu'il touche. Un ami qui reste à côté d'un gelé le libère. Les trois gelés en même temps : le chat gagne. Sinon, 45 s plus tard, ce sont les trois.
   Règles en haut (testées dans Node), image en bas. En ligne : le chat annonce qui il gèle (« gel »), le sauveur qui il libère (« libre »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).chat = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 45, HX = 8.2, HZ = 4.9, TOUCH = 1.05, HELP = 1.55, THAW = .7, START = 1.5, ROCKS = [[-4, -1.9, 1], [4, 1.9, 1], [-3.6, 2.3, .85], [3.6, -2.3, .85], [0, 0, 1.05]], CFG = { time: TIME, speed: 5.1, cool: 3, spot: (i) => (i ? [(i - 2) * 5, 3.6] : [0, -3.8]), bound: (p) => { U.rect(HX, HZ)(p); for (const [x, z, r] of ROCKS) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || .01, m = r + .42; if (d < m) { p.x = x + dx / d * m; p.z = z + dz / d * m; } } U.rect(HX, HZ)(p); } }, CAT = 4.5, REST = 5, PROUD = 2;
  const BOTS = { tranquille: { react: .39, fear: 3.85, help: 2.2, dash: .6 }, sport: { react: .32, fear: 4.2, help: 2.8, dash: 1.3 }, zinzin: { react: .28, fear: 4.25, help: 3.2, dash: 2.4 } }, HUNT = { tranquille: { react: .45, lead: .1, dash: .3, pace: .95 }, sport: { react: .28, lead: .2, dash: .9, pace: 1 }, zinzin: { react: .16, lead: .3, dash: 2, pace: 1 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); this.teams = [this.ids.slice(0, 1), this.ids.slice(1)]; this.boss = this.ids[0]; this.ice = {}; this.got = 0; this.proud = 0; this.changed = -9; for (const id of this.ids) this.p[id].help = 0; }
    get over() { return this.t >= TIME || (this.done !== undefined && this.t >= this.done); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) { const p = this.p[id]; if (this.ice[id]) { p.vx = p.vz = p.kx = p.kz = 0; continue; } const boss = id === this.boss, inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; this.move(p, boss && (this.t < START || this.t < this.proud) ? {} : inp, dt, ev, boss ? CAT : CFG.speed); if (boss && p.cool === CFG.cool) p.cool = REST; }
      if (this.done !== undefined) return ev;
      if (this.mine.includes(this.boss) && this.t >= START && this.t >= this.proud && this.p[this.boss].stun <= 0) for (const id of this.teams[1]) if (!this.ice[id] && this.t >= (this.p[id].free || 0) && U.near(this.p[this.boss], this.p[id], TOUCH)) { const e = { t: 'gel', id: this.boss, to: id, at: U.r3(this.t) }; this.apply(e); ev.push(e); break; }
      for (const id of this.mine) if (id !== this.boss && !this.ice[id]) { const p = this.p[id], q = this.teams[1].find((o) => o !== id && this.ice[o] && U.near(p, this.p[o], HELP)); p.help = q ? p.help + dt : 0; if (q && p.help >= THAW) { p.help = 0; const e = { t: 'libre', id, to: q, at: U.r3(this.t) }; this.apply(e); ev.push(e); } }
      return ev;
    }
    apply(e) {
      if (e.t === 'gel') { if (this.ice[e.to] || this.done !== undefined) return; this.ice[e.to] = true; this.got++; this.proud = this.t + PROUD; /* il savoure un instant */ this.changed = this.t; const p = this.p[e.to]; p.help = 0; p.stun = 0; if (this.teams[1].every((id) => this.ice[id])) this.done = Math.min(TIME, this.t + 1.3); }
      else if (e.t === 'libre') { if (!this.ice[e.to] || this.done !== undefined) return; delete this.ice[e.to]; this.changed = this.t; this.p[e.to].free = this.t + 1.7; this.p[e.to].safe = 1.7; } else super.apply(e);
    }
    shove(e) { if (e.to === this.boss) { if (this.mine.includes(e.to)) { const p = this.p[e.to]; if (p.safe <= 0) { p.kx = e.x * 9; p.kz = e.z * 9; p.stun = .35; p.safe = 3; } } } } // foncer sur le chat le repousse un instant
    world() { return { f: this.teams[1].reduce((s, id, i) => s + (this.ice[id] ? 1 << i : 0), 0), g: this.got }; }
    setWorld(w, s) { this.got = w.g; if (s !== null && this.t - this.changed < .9) return; this.teams[1].forEach((id, i) => { if (w.f >> i & 1) this.ice[id] = true; else delete this.ice[id]; }); if (w.f === 7) { if (this.done === undefined) this.done = Math.min(TIME, this.t + 1.3); } else this.done = undefined; }
    score(id) { return id === this.boss ? this.got : this.ice[id] ? 0 : 1; }
    result() { return { winner: this.teams[1].every((id) => this.ice[id]) ? 0 : 1 }; }
    away(p, h) { // le meilleur endroit où fuir : loin du chat, loin des coins, sans passer devant lui
      let best = -99, g = null; for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, q = { x: p.x + Math.sin(a) * 3.2, z: p.z + Math.cos(a) * 3.2 }; CFG.bound(q); const m = Math.hypot((q.x + p.x) / 2 - h.x, (q.z + p.z) / 2 - h.z), v = Math.hypot(q.x - h.x, q.z - h.z) + Math.min(m, 3) * 1.3 - Math.max(0, Math.abs(q.x) - HX + 2) * .45 - Math.max(0, Math.abs(q.z) - HZ + 1.6) * .45 + Math.min(3, Math.hypot(q.x - p.x, q.z - p.z)) * .5; if (v > best) { best = v; g = [q.x, q.z]; } } return g;
    }
    brain(p, dt) {
      const boss = p.id === this.boss, L = (boss ? HUNT : BOTS)[this.bots[p.id]]; p.think -= dt; if (p.think <= 0 || !p.goal) {
        p.think = L.react * (.7 + p.r() * .6); if (boss) { let best = 99, q = null; for (const id of this.teams[1]) if (!this.ice[id] && this.t >= (this.p[id].free || 0) - .5) { const o = this.p[id], l = Math.hypot(o.x - p.x, o.z - p.z) + p.r() * 1.2 - (o.help > .3 ? 1.5 : 0); if (l < best) { best = l; q = o; } } p.goal = q ? [q.x + q.vx * L.lead, q.z + q.vz * L.lead] : [0, 2]; p.hot = q ? Math.hypot(q.x - p.x, q.z - p.z) : 9; }
        else { const h = this.p[this.boss], l = Math.hypot(p.x - h.x, p.z - h.z) || .01, cold = this.teams[1].filter((id) => id !== p.id && this.ice[id]).map((id) => this.p[id]).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; p.hot = l; if (l < L.fear && !(cold && p.help > .7 && l > 1.8)) p.goal = this.away(p, h); else if (cold && (Math.hypot(cold.x - h.x, cold.z - h.z) > L.help || this.t > p.brave)) { p.goal = [cold.x + (p.x - cold.x) * .3, cold.z + (p.z - cold.z) * .3]; p.brave = this.t + 4; } else { let far = -1; for (let i = 0; i < 5; i++) { const a = p.r() * 6.28, x = Math.cos(a) * 5.6, z = Math.sin(a) * 3.2, v = Math.hypot(x - h.x, z - h.z); if (v > far) { far = v; p.goal = [x, z]; } } p.think += .3; } }
      }
      const o = this.toward(p, ...p.goal, .25); for (const [x, z, r] of ROCKS) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < r + 1 && o.x !== undefined && (dx * o.x + dz * o.z) / d > .5) { const s = Math.sign(dx * o.z - dz * o.x) || 1; o.x += dz / d * -s * .9; o.z += dx / d * s * .9; } } // contourne les blocs
      if (p.cool <= 0 && p.hot < 2.6 && p.r() < dt * L.dash) o.press = true; if (boss && o.x !== undefined) { o.x *= L.pace; o.z *= L.pace; } return o;
    }
  }

  /* ---------- Image : une patinoire la nuit ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#28407f', ground: '#dcecff', props: [['pine', -11.4, -6.6, 1, -.8], ['pine', -8.2, -8.6, 1.2, -.8], ['pine', 8.4, -8.8, 1.2, -.8], ['pine', 11.6, -6.4, 1, -.8], ['snowman', 0, -8.4, .9, -.8], ['lamp', -4.4, -7.2, .9, -.8], ['lamp', 4.4, -7.2, .9, -.8]], light: { HemisphereLight: ['#dbe8ff', 1.7], DirectionalLight: ['#fff1d0', 1.9] } });
    d.solid([[G.round(HX * 2 + 1.4, .7, HZ * 2 + 1.4, .3), '#ffffff', [0, -.38, 0]]]); d.flat(HX * 2 + .3, HZ * 2 + .3, { map: canvasTex(1024, 620, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#b9e6fb'); g.addColorStop(.5, '#93d0f2'); g.addColorStop(1, '#b4e2fa'); c.fillStyle = g; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 26; i++) { c.lineWidth = 2 + i % 3; c.beginPath(); c.arc(i * 211 % w, i * 137 % h, 40 + i * 13 % 90, i, i + 1.6); c.stroke(); } c.strokeStyle = '#ff5b7f'; c.lineWidth = 10; c.strokeRect(14, 14, w - 28, h - 28); }) }, 0, .02, 0);
    for (const [x, z, r] of ROCKS) d.solid([[G.ico(r, 1), '#e9f7ff', [0, r * .45, 0], [.3, r * 3, 0], [1, .95, 1]], [G.ico(r * .6, 1), '#bfe4fa', [r * .45, r * .3, r * .5], [1, 0, 0]], [G.sph(r * .62, 12, 8), '#fff', [0, r * 1.12, 0], [0, 0, 0], [1, .4, 1]]], x, 0, z);
    const ears = d.add(new THREE.Mesh(bake([...[-1, 1].flatMap((k) => [[G.cone(.3, .6, 4), '#6b4fd8', [k * .46, .2, 0], [0, .78, -k * .25]], [G.cone(.17, .4, 4), '#ffb3d6', [k * .46, .16, .12], [0, .78, -k * .25]]])]), d.mat)), glow = new THREE.Mesh(new THREE.RingGeometry(.95, 1.2, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#6b4fd8', transparent: true, depthWrite: false })); st.scene.add(glow);
    const cube = Object.fromEntries(sim.teams[1].map((id) => { const m = new THREE.Mesh(G.round(1.75, 2.7, 1.6, .22), new THREE.MeshLambertMaterial({ color: '#8fdcff', transparent: true, opacity: .55, emissive: '#2f8fd0', emissiveIntensity: .35 })), r = new THREE.Mesh(new THREE.RingGeometry(HELP - .16, HELP, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#25e06a', transparent: true, depthWrite: false })); m.visible = r.visible = false; st.scene.add(m, r); return [id, [m, r]]; }));
    return {
      camera: { look: [0, .5, 0], tilt: .9, halfW: 9, halfH: 5.5 },
      event(e) { const v = e.to && st.pilots[e.to].root.position; if (e.t === 'gel') { st.float(e.to, 'Gelé !', st.me !== sim.boss); st.burst({ x: v.x, y: 1.4, z: v.z }, 16, ['#bfeaff', '#fff', '#8fdcff']); if (e.to === st.me) { st.shake(.4); st.beat(0, true); } else st.beat(st.me === sim.boss ? 3 : 0); } if (e.t === 'libre') { st.float(e.to, 'Libre !', st.me === sim.boss); st.burst({ x: v.x, y: 1.4, z: v.z }, 16, ['#25e06a', '#fff']); if (e.to === st.me || e.id === st.me) st.beat(3); } },
      update(dt, T) {
        sim.ids.forEach((id, i) => { const p = sim.p[id], cold = sim.ice[id], v = st.pilots[id]; st.place(id, p.x, 0, p.z, p.dir, cold ? 0 : Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0 && !cold); v.root.visible = cold || !(sim.t < (p.free || 0) && Math.sin(T * 28) > .35); v.hands(...(cold ? U.HANDS.up : id === sim.boss ? [[-.4, 1.4, .7], [.4, 1.4, .7]] : U.HANDS.run(Math.sin(T * 13 + i)))); if (cube[id]) { const [m, r] = cube[id]; m.visible = r.visible = !!cold; if (cold) { m.position.set(p.x, 1.35, p.z); m.rotation.y = p.dir; r.position.set(p.x, .05, p.z); r.scale.setScalar(1 + Math.sin(T * 5) * .05); } } st.tag(id, id !== sim.boss && !cold && p.help > .1 ? '…' : ''); });
        const b = sim.p[sim.boss]; ears.position.set(b.x, 2.75, b.z); ears.rotation.y = st.pilots[sim.boss].root.rotation.y; glow.position.set(b.x, .05, b.z); glow.scale.setScalar(1 + Math.sin(T * 8) * .06);
        const n = Object.keys(sim.ice).length, boss = st.me === sim.boss; st.hint(boss ? (sim.t < 4 ? 'Touche-les tous les trois !' : n === 2 ? 'Plus qu\'un !' : '') : sim.ice[st.me] ? 'Gelé ! Un ami doit venir à côté de toi.' : n && sim.teams[1].includes(st.me) ? 'Va à côté du gelé pour le libérer !' : sim.t < 4 && sim.teams[1].includes(st.me) ? 'Fuis le chat aux oreilles violettes !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) {
    if (e.t === 'gel') return id === sim.boss && sim.teams[1].includes(e.to) && U.when(sim, e, x) && e.at >= START - .05 && U.near(sim.p[id], sim.p[e.to], TOUCH + 1.6 * x) ? { t: 'gel', id, to: e.to, at: e.at } : null;
    if (e.t === 'libre') return id !== sim.boss && e.to !== id && sim.teams[1].includes(e.to) && U.when(sim, e, x) && U.near(sim.p[id], sim.p[e.to], HELP + 1.6 * x) ? { t: 'libre', id, to: e.to, at: e.at } : null; return U.Walk.legal(sim, id, e, x);
  }
  const boss = (r) => r === 0;
  return { id: 'chat', legal, name: 'Chat Glacé', button: 'Foncer', stick: true, cool: (sim, id) => sim.p[id].cool / CFG.cool, camps: ['Le Chat gagne', 'Les Trois gagnent'], chip: (sim, id) => (id === sim.boss ? 'Chat' : sim.ice[id] ? 'Gelé' : ''), unit: () => '', rules: (r) => (boss(r) ? ['Tu es le chat : touche-les pour les geler !', 'Leurs amis peuvent les libérer.', 'Gèle les trois en même temps pour gagner.'] : ['Fuis le chat : il gèle ceux qu\'il touche.', 'Reste à côté d\'un gelé pour le libérer.', 'Tenez 45 s sans être tous gelés !']), Sim, view, BOTS };
});
