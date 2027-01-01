/* Rubans Fous : on avance sans pouvoir s'arrêter en laissant un ruban derrière soi. Toucher un ruban ou le bord élimine. Le dernier debout gagne.
   Règles en haut (testées dans Node), image en bas. En ligne : chaque téléphone dessine les rubans d'après les positions reçues, et chacun juge sa propre chute (« fall »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).rubans = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 45, R = 7.8, V = 3.9, TURN = 3.5, HOP = .55, GAP = .16, HIT = .4, START = .9, CFG = { time: TIME, speed: V, cool: 4, spot: U.ring(5.2), bound: () => {} };
  const BOTS = { tranquille: { react: .2, see: 2.3, hop: .5, noise: 1.1, deep: 0 }, sport: { react: .13, see: 2.9, hop: .75, noise: .5, deep: .35 }, zinzin: { react: .07, see: 4.2, hop: .97, noise: .1, deep: .8 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); this.falls = {}; this.trail = {}; for (const id of this.ids) { const p = this.p[id]; p.dir = Math.atan2(p.z, -p.x); p.hop = 0; p.cool = 1; this.trail[id] = []; } } // tout le monde part dans le même sens
    get over() { return this.t >= TIME || (this.done !== undefined && this.t >= this.done); }
    get keep() { return 1.5 + this.t * .13 + Math.max(0, this.t - 16) * .4; } // les rubans s'allongent avec le temps
    out(id) { return this.falls[id] !== undefined; }
    lay() { for (const id of this.ids) { const l = this.trail[id], p = this.p[id]; while (l.length && l[0].t < this.t - this.keep) l.shift(); if (this.out(id) || this.t < START) continue; const q = l[l.length - 1], d = q ? Math.hypot(p.x - q.x, p.z - q.z) : 9; if (d >= GAP) { const n = d < 1.6 ? Math.max(1, Math.round(d / GAP)) : 1; for (let i = 1; i <= n; i++) l.push({ x: n > 1 ? q.x + (p.x - q.x) * i / n : p.x, z: n > 1 ? q.z + (p.z - q.z) * i / n : p.z, t: this.t, air: p.hop > 0 }); } } }
    hits(p, x, z, near) { for (const id of this.ids) for (const q of this.trail[id]) if (!q.air && !(id === p.id && q.t > this.t - .5) && Math.abs(q.x - x) < near && Math.abs(q.z - z) < near && Math.hypot(q.x - x, q.z - z) < near) return true; return false; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) {
        if (this.out(id)) continue; const p = this.p[id], inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; p.cool = Math.max(0, p.cool - dt); p.hop = Math.max(0, p.hop - dt); const x = inp.x || 0, z = inp.z || 0;
        if (Math.hypot(x, z) > .25) { const a = Math.atan2(x, z), d = Math.atan2(Math.sin(a - p.dir), Math.cos(a - p.dir)); p.dir += U.clamp(d, -TURN * dt, TURN * dt); } if (inp.press && p.cool <= 0) { p.cool = CFG.cool; p.hop = HOP; ev.push({ t: 'hop', id }); }
        const k = Math.min(1, this.t / START); p.vx = Math.sin(p.dir) * V * k; p.vz = Math.cos(p.dir) * V * k; p.x += p.vx * dt; p.z += p.vz * dt;
        if (Math.hypot(p.x, p.z) > R - .2 || (p.hop <= 0 && this.hits(p, p.x, p.z, HIT))) { const e = { t: 'fall', id, at: this.t }; this.apply(e); ev.push(e); }
      }
      this.lay(); return ev;
    }
    apply(e) { if (e.t === 'fall') { if (this.out(e.id) || !this.p[e.id]) return; this.falls[e.id] = e.at; if (this.ids.filter((id) => !this.out(id)).length < Math.min(2, this.ids.length)) this.done = Math.min(TIME, Math.max(...Object.values(this.falls)) + 1.6); } else if (e.t === 'hop' && !this.mine.includes(e.id)) this.p[e.id].hop = HOP; }
    pose(id) { const { x, z, vx, vz, dir, hop } = this.p[id]; return { x, z, vx, vz, dir, hop }; }
    score(id) { return Math.floor(this.out(id) ? this.falls[id] : this.t); }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.out(id) ? Math.round(this.falls[id] * 10) / 10 : TIME + 1])) }; }
    free(p, a, see) { const s = Math.sin(a), c = Math.cos(a); let l = .45; for (; l < see; l += .3) { const x = p.x + s * l, z = p.z + c * l; if (Math.hypot(x, z) > R - .4 || this.hits(p, x, z, .52)) break; } return l; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]]; p.think -= dt; let press = false; if (p.think <= 0 || p.want === undefined) {
        p.think = L.react * (.7 + p.r() * .6); let best = -9; for (const o of [0, .35, -.35, .75, -.75, 1.25, -1.25, 1.9, -1.9]) { const a = p.dir + o, l = this.free(p, a, L.see); let v = l - Math.abs(o) * .25 + p.r() * L.noise; if (L.deep) { const q = { id: p.id, x: p.x + Math.sin(a) * l * .8, z: p.z + Math.cos(a) * l * .8 }; v -= L.deep * .25 * Math.max(0, Math.hypot(q.x, q.z) - 3); for (const id of this.ids) if (id !== p.id && !this.out(id)) { const h = this.p[id], d = Math.hypot(h.x + Math.sin(h.dir) * 1.5 - q.x, h.z + Math.cos(h.dir) * 1.5 - q.z); if (d < 2.6) v -= L.deep * (2.6 - d); } v += L.deep * [-1.4, -.7, 0, .7, 1.4].map((t) => this.free(q, a + t, L.see)).sort((m, n) => n - m).slice(0, 3).reduce((m, n) => m + n, 0) / 2; /* loin du bord, pas devant le nez d'un autre, et avec plusieurs sorties */ } if (v > best) { best = v; p.want = p.dir + o; } }
        if (p.cool <= 0 && this.free(p, p.dir, 1.2) < 1 && Math.hypot(p.x + Math.sin(p.dir) * 2.3, p.z + Math.cos(p.dir) * 2.3) < R - .5 && p.r() < L.hop) press = true;
      } return { x: Math.sin(p.want), z: Math.cos(p.want), press };
    }
  }

  /* ---------- Image : le grand gymnase ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#3a2a78', ground: '#2a1f5c', light: { HemisphereLight: ['#d9d4ff', 1.5], DirectionalLight: ['#fff0dc', 1.9] }, props: [['marquee', -12, -8, .7, -.8], ['marquee', 12, -8, .7, -.8], ['carousel', 0, -13, .8, -.8], ['drum', -10.4, 2.6, .5, -.8], ['drum', 10.6, 2.4, .5, -.8]] });
    d.solid([[G.cyl(R + .35, R + .6, .8, 64), '#ff5b8a', [0, -.41, 0]]]); d.disc(R, { map: canvasTex(1024, 1024, (c, S) => { const m = S / 2, g = c.createRadialGradient(m, m, 40, m, m, m); g.addColorStop(0, '#fdf6ff'); g.addColorStop(1, '#d9cdf7'); c.fillStyle = g; c.fillRect(0, 0, S, S); c.strokeStyle = 'rgba(120,90,200,.22)'; c.lineWidth = 6; for (let r = 90; r < m; r += 90) { c.beginPath(); c.arc(m, m, r, 0, 7); c.stroke(); } c.strokeStyle = '#ff2f5f'; c.lineWidth = 26; c.beginPath(); c.arc(m, m, m - 13, 0, 7); c.stroke(); }) });
    const MAX = 900, geo = new THREE.BoxGeometry(.3, .42, 1), bands = {}, o = new THREE.Object3D(), gone = {}; for (const id of sim.ids) { const m = bands[id] = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: id === st.me ? '#ff2fb0' : st.info[id].kart, emissive: id === st.me ? '#ff2fb0' : st.info[id].kart, emissiveIntensity: .35 }), MAX); m.count = 0; m.frustumCulled = false; st.scene.add(m); }
    return {
      camera: { look: [0, .4, .9], tilt: .98, halfW: 8.8, halfH: 7.2 },
      event(e) { if (e.t === 'hop' && e.id === st.me) st.beat(2); if (e.t === 'fall') { const p = sim.p[e.id]; gone[e.id] = 0; st.float(e.id, 'Emmêlé !', true); st.burst({ x: p.x, y: 1.2, z: p.z }, 20, [st.info[e.id].kart, '#ffffff', '#ffe14a']); if (e.id === st.me) { st.shake(.45); st.beat(0, true); } } },
      update(dt, T) {
        for (const id of sim.ids) { const l = sim.trail[id], m = bands[id], p = sim.p[id]; let n = 0; const seg = (a, b) => { const dx = b.x - a.x, dz = b.z - a.z, len = Math.hypot(dx, dz); if (a.air || b.air || len > 1.2 || len < .001 || n >= MAX) return; o.position.set((a.x + b.x) / 2, .22, (a.z + b.z) / 2); o.rotation.y = Math.atan2(dx, dz); o.scale.set(1, 1, len + .06); o.updateMatrix(); m.setMatrixAt(n++, o.matrix); }; for (let i = 1; i < l.length; i++) seg(l[i - 1], l[i]); if (l.length && !sim.out(id)) seg(l[l.length - 1], { x: p.x, z: p.z, air: p.hop > 0 }); m.count = n; m.instanceMatrix.needsUpdate = true; }
        sim.ids.forEach((id, i) => { const p = sim.p[id], v = st.pilots[id]; if (sim.out(id)) { gone[id] = (gone[id] === undefined ? 9 : gone[id]) + dt; const k = Math.min(1, gone[id] / .5); st.place(id, p.x, 0, p.z, p.dir, 0, gone[id] < 1.6); v.root.scale.setScalar(1 - k * .45); v.hands(...U.HANDS.sad); return; } const h = p.hop > 0 ? Math.sin(p.hop / HOP * Math.PI) * 1.5 : 0; if (!sim.mine.includes(id)) p.hop = Math.max(0, p.hop - dt); st.place(id, p.x, h, p.z, p.dir, h ? 0 : 1, false); v.hands(...(h ? U.HANDS.up : U.HANDS.run(Math.sin(T * 15 + i)))); });
        const left = sim.ids.filter((id) => !sim.out(id)).length; st.hint(sim.out(st.me) ? '' : sim.t < 4 ? 'Tu avances tout seul : tourne !' : sim.t < 8 ? 'Sauter : passe par-dessus un ruban' : left === 2 && sim.ids.length > 2 ? 'Plus que deux !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { return e.t === 'hop' ? { t: 'hop', id } : e.t === 'fall' ? { t: 'fall', id, at: U.when(sim, e, x) ? e.at : sim.t } : null; }
  function cheat(sim, id, p, t) { return !sim.out(id) && Math.hypot(p.x, p.z) > R + 1.2 ? { t: 'fall', id, at: t } : null; } // loin dehors sans rien dire
  return { id: 'rubans', legal, cheat, name: 'Rubans Fous', button: 'Sauter', stick: true, move: 'tourner', cool: (sim, id) => sim.p[id].cool / CFG.cool, out: (sim, id) => sim.out(id), chip: (sim, id) => (sim.out(id) ? 'Perdu' : ''), unit: (n) => (n >= TIME ? 'jusqu\'au bout' : `${n} s`), rules: ['Tu avances sans t\'arrêter.', 'Ne touche ni les rubans, ni le bord.', 'Coince les autres avec le tien !'], Sim, view, BOTS };
});
