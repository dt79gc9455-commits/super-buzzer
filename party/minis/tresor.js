/* Cherche, Creuse ! : des trésors sont cachés sous le sable. Le détecteur chauffe quand on s'approche ; on creuse au bon endroit. Pièce : 1 point, coffre : 3.
   Règles en haut (testées dans Node), image en bas. En ligne : chacun annonce ses trous (« dig ») ; un trésor revient au premier qui l'a déterré, selon l'heure. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).tresor = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 45, HX = 8.3, HZ = 4.9, HIDDEN = 5, DIG = .55, REACH = .95, WARM = 4, CFG = { time: TIME, speed: 4.8, cool: DIG, spot: (i, n) => { const a = (i + .5) / n * 6.2832; return [Math.cos(a) * 4, Math.sin(a) * 2.6]; }, bound: U.rect(HX, HZ) };
  const BOTS = { tranquille: { miss: 2.3, wait: 1.2, big: 0 }, sport: { miss: 1.6, wait: .7, big: .8 }, zinzin: { miss: 1.1, wait: .35, big: 2 } }; // miss : erreur du premier trou ; big : envie du coffre
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); const r = U.random(o.seed || 1); this.loot = []; for (let i = 0; i < 140; i++) { let x, z, n = 0; do { x = (r() * 2 - 1) * (HX - .9); z = (r() * 2 - 1) * (HZ - .8); } while (n++ < 40 && this.loot.slice(-HIDDEN).some((q) => Math.hypot(q.x - x, q.z - z) < 2.6)); this.loot.push({ i, x, z, n: i % 5 === 3 ? 3 : 1 }); } this.own = {}; this.holes = []; this.last = {}; for (const id of this.ids) { this.p[id].dig = 0; this.last[id] = -9; } }
    get found() { return Object.keys(this.own).length; }
    hidden() { const n = this.found + HIDDEN; return this.loot.filter((q) => q.i < n && !this.own[q.i]); } // toujours 5 trésors cachés
    heat(id) { const p = this.p[id]; let d = 99; for (const q of this.hidden()) d = Math.min(d, Math.hypot(q.x - p.x, q.z - p.z)); return U.clamp(1 - (d - REACH * .7) / WARM, 0, 1); } // 0 : froid ; 1 : c'est là
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id], inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {};
        if (p.dig > 0) { p.dig = Math.max(0, p.dig - dt); this.move(p, {}, dt, ev); if (p.dig === 0) { let hit = null, d = REACH; for (const q of this.hidden()) { const l = Math.hypot(q.x - p.x, q.z - p.z); if (l < d) { d = l; hit = q; } } const e = { t: 'dig', id, i: hit ? hit.i : -1, x: p.x, z: p.z, at: this.t }; this.apply(e); ev.push(e); } continue; }
        this.move(p, { x: inp.x, z: inp.z }, dt, ev); if (inp.press && this.t < TIME - DIG) p.dig = DIG;
      }
      return ev;
    }
    apply(e) { if (e.t !== 'dig') return super.apply(e); this.last[e.id] = e.at; this.holes.push({ x: e.x, z: e.z, t: this.t }); if (this.holes.length > 40) this.holes.shift(); if (e.i >= 0) { const o = this.own[e.i]; if (!o || e.at < o.at) this.own[e.i] = { id: e.id, at: e.at }; } } // à deux sur le même trésor : le premier, même si son message arrive après
    score(id) { let n = 0; for (const i in this.own) if (this.own[i].id === id) n += this.loot[i].n; return n; }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.score(id)])) }; }
    pose(id) { return { ...super.pose(id), dig: this.p[id].dig }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], go = () => { let best = 99, q = null; for (const o of this.hidden()) { const v = Math.hypot(o.x - p.x, o.z - p.z) - (o.n > 1 ? L.big : 0) + p.r() * 2.5; if (v < best) { best = v; q = o; } } if (!q) return; p.i = q.i; p.err = L.miss * (.4 + p.r() * .9); aim(q); }, aim = (q) => { const a = p.r() * 6.283; p.goal = [U.clamp(q.x + Math.cos(a) * p.err, -HX + .5, HX - .5), U.clamp(q.z + Math.sin(a) * p.err, -HZ + .5, HZ - .5)]; p.think = L.wait * (.5 + p.r()); };
      if (!p.goal || this.own[p.i]) go(); if (p.dig > 0) { p.dug = true; return {}; } if (p.dug) { p.dug = false; if (!this.own[p.i]) { p.err *= .55; aim(this.loot[p.i]); } } // raté : le détecteur chauffe encore, il essaie plus près
      const o = this.toward(p, ...p.goal, .2); if (Math.hypot(p.goal[0] - p.x, p.goal[1] - p.z) < .9) { // tout près suffit : un autre peut occuper la place
        p.think -= dt; if (p.think <= 0) o.press = true; } return o;
    }
  }

  /* ---------- Image : une grande plage ---------- */
  function view(sim, st) {
    const { scene } = st, d = U.decor(st, { sky: '#9fe6f5', ground: '#2bb6cf', props: [['palm', -10.8, -7.8, .85, -.5], ['palm', 10.8, -8, .9, -.5], ['wreck', 0, -10.4, .55, -.6], ['parasol', -7, -7.4, .9, -.4], ['rock', 7.4, -7.4, .7, -.5]] });
    d.solid([[G.round(HX * 2 + 3, .8, HZ * 2 + 5, .3), '#f6dba0', [0, -.42, -1]]]); d.flat(HX * 2 + .6, HZ * 2 + .6, { map: canvasTex(1024, 620, (c, w, h) => { c.fillStyle = '#f8dc9d'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(214,170,98,.45)'; c.lineWidth = 5; for (let y = 14; y < h; y += 26) { c.beginPath(); for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin(x / 70 + y) * 6); c.stroke(); } c.strokeStyle = '#e39a4e'; c.setLineDash([36, 22]); c.lineWidth = 12; c.strokeRect(9, 9, w - 18, h - 18); }) }, 0, .02, 0);
    const holeG = new THREE.CircleGeometry(.55, 20), rimG = new THREE.TorusGeometry(.6, .13, 7, 22); holeG.rotateX(-Math.PI / 2); rimG.rotateX(-Math.PI / 2); const holeM = new THREE.MeshBasicMaterial({ color: '#8b5a2b' }), rimM = new THREE.MeshLambertMaterial({ color: '#efc77c' }), pits = Array.from({ length: 24 }, () => { const g = new THREE.Group(); g.add(new THREE.Mesh(holeG, holeM), new THREE.Mesh(rimG, rimM)); g.children[0].position.y = .04; g.children[1].position.y = .03; g.visible = false; scene.add(g); return { g, t: 9 }; }); let pit = 0;
    const coinG = bake([[G.cyl(.42, .42, .12, 24), '#ffc928', [0, 0, 0], [Math.PI / 2, 0, 0]], [G.cyl(.28, .28, .15, 20), '#ffe88a', [0, 0, 0], [Math.PI / 2, 0, 0]]]), boxG = bake([[G.round(1, .55, .7, .08), '#a5552a', [0, 0, 0]], [G.round(1.04, .3, .74, .1), '#c26a34', [0, .38, 0]], [G.box(.16, .9, .78), '#ffd23f', [0, .1, 0]]]), pops = [];
    const ring = new THREE.Mesh(new THREE.RingGeometry(.98, 1.5, 44), new THREE.MeshBasicMaterial({ transparent: true, opacity: .9, depthWrite: false })); ring.rotation.x = -Math.PI / 2; scene.add(ring); const cold = new THREE.Color('#4aa8ff'), hot = new THREE.Color('#ff2f1f'); let tick = 0;
    const spade = () => d.add(new THREE.Mesh(bake([[G.cyl(.05, .05, .95, 7), '#8a5a37', [0, .45, 0]], [G.round(.38, .46, .1, .04), '#c9d3da', [0, -.12, 0]], [G.cyl(.05, .05, .34, 7), '#e8262c', [0, .94, 0], [0, 0, Math.PI / 2]]]), d.mat)), tools = Object.fromEntries(sim.ids.map((id) => [id, spade()]));
    return {
      camera: { look: [0, .4, -.6], tilt: .95, halfW: 9.3, halfH: 6.5 },
      event(e) { if (e.t !== 'dig') return; const q = pits[pit++ % pits.length]; q.t = 0; q.g.position.set(e.x, 0, e.z); q.g.visible = true; const mine = e.i >= 0 && sim.own[e.i].id === e.id; if (mine) { const l = sim.loot[e.i], m = d.add(new THREE.Mesh(l.n > 1 ? boxG : coinG, d.mat), e.x, 1, e.z); pops.push({ m, t: 0, id: e.id }); st.float(e.id, `+${l.n}`, false); st.burst({ x: e.x, y: 1, z: e.z }, l.n > 1 ? 22 : 10, ['#ffd23f', '#fff2b0', '#ffffff']); if (e.id === st.me) st.beat(3); } else { st.burst({ x: e.x, y: .4, z: e.z }, 6, ['#f0c987', '#d9a860']); if (e.id === st.me) st.beat(0); } },
      update(dt, T) {
        for (const q of pits) { q.t += dt; if (q.g.visible) { const k = q.t < 7 ? 1 : Math.max(0, 8 - q.t); q.g.scale.setScalar(Math.max(.001, k)); q.g.visible = k > 0; } } for (let i = pops.length - 1; i >= 0; i--) { const o = pops[i], p = sim.p[o.id]; o.t += dt; o.m.position.set(p.x, 2.6 + o.t * 1.6, p.z); o.m.rotation.y = T * 6; if (o.t > 1) { scene.remove(o.m); pops.splice(i, 1); } }
        const me = sim.p[st.me], h = me ? sim.heat(st.me) : 0; ring.visible = !!me; if (me) { ring.position.set(me.x, .06, me.z); ring.material.color.copy(cold).lerp(hot, h * h); ring.scale.setScalar(1 + Math.sin(T * (4 + h * h * 26)) * (.05 + h * .1)); tick -= dt; if (h > .12 && tick <= 0 && !sim.over) { tick = 1.1 - h * .92; st.beat(h > .8 ? 2 : 1); } }
        sim.ids.forEach((id, i) => { const p = sim.p[id], dig = p.dig > 0, k = Math.abs(Math.sin(p.dig * 17)), s = tools[id]; st.place(id, p.x, 0, p.z, p.dir, dig ? 0 : Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); if (dig) st.pilots[id].body.rotation.x = .25 + k * .3; st.pilots[id].hands(...(dig ? [[-.2, .8 + k * .35, .75], [.2, .8 + k * .35, .75]] : U.HANDS.run(Math.sin(T * 13 + i)))); s.position.set(p.x + Math.sin(p.dir) * (dig ? .95 : -.55), dig ? .2 + k * .45 : .9, p.z + Math.cos(p.dir) * (dig ? .95 : -.55)); s.rotation.set(0, p.dir, dig ? 0 : .5); });
        st.hint(sim.t < 5 ? 'Le rond rouge : c\'est là !' : h > .86 && sim.t < 20 && me && me.dig <= 0 ? 'Creuse !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { const p = sim.p[id]; if (e.t !== 'dig' || !Number.isInteger(e.i) || e.i < -1 || !U.when(sim, e, x) || e.at < sim.last[id] + DIG * .9 || !U.near(p, e, 1.2 + 1.5 * x)) return null; if (e.i >= 0) { const q = sim.loot[e.i], o = sim.own[e.i]; if (!q || e.i >= sim.found + HIDDEN + 1 || !U.near(q, e, REACH + .05) || (o && Math.abs(o.at - e.at) > 2 * x)) return null; } return { t: 'dig', id, i: e.i, x: e.x, z: e.z, at: e.at }; }
  return { id: 'tresor', legal, name: 'Cherche, Creuse !', button: 'Creuser', stick: true, cool: (sim, id) => sim.p[id].dig / DIG, unit: (n) => `${n} point${n > 1 ? 's' : ''}`, rules: ['Des trésors sont cachés sous le sable.', 'Ton rond devient rouge ? Creuse !', 'Une pièce : 1 point. Un coffre : 3.'], Sim, view, BOTS };
});
