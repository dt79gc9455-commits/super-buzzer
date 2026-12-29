/* Le Voleur de Dodo : la nuit, le Dodo dort, et chacun ramasse ses gâteaux dans le noir. La lampe montre les gâteaux, mais elle montre aussi où l'on est : un joueur éteint qui touche un joueur allumé lui vole un gâteau.
   Règles en haut (testées dans Node), image en bas. En ligne : le serveur compte les gâteaux et les vols (world), et n'envoie pas les joueurs que l'on ne peut pas voir (hide). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).voleur = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 50, HX = 8.2, HZ = 4.8, SHOWN = 8, SEE = 3, DARK = 1.15, TAKE = .8, TOUCH = 1.05, SAFE = 2.4, CFG = { time: TIME, speed: 4.8, cool: .35, spot: (i) => [[-6, -3], [6, -3], [-6, 3], [6, 3]][i], bound(p) { U.rect(HX, HZ)(p); const e = Math.hypot(p.x, p.z) || .01; if (e < 1.7) { p.x *= 1.7 / e; p.z *= 1.7 / e; } } };
  const BOTS = { tranquille: { react: .6, off: .25, hunt: .3 }, sport: { react: .35, off: .6, hunt: .75 }, zinzin: { react: .18, off: .8, hunt: 1 } };
  class Sim extends U.Walk {
    constructor(o) {
      super(o, CFG); const r = U.random((o.seed || 1) * 11 + 5); this.cakes = []; this.got = {}; this.bal = this.ids.map(() => 0); this.n = 0; for (const id of this.ids) Object.assign(this.p[id], { on: 0, robbed: 0 });
      for (let i = 0; i < 170; i++) { let x, z, k = 0; do { x = (r() * 2 - 1) * (HX - .9); z = (r() * 2 - 1) * (HZ - .8); } while (k++ < 40 && (Math.hypot(x, z) < 2.3 || this.cakes.slice(-SHOWN).some((q) => Math.hypot(q.x - x, q.z - z) < 2))); this.cakes.push({ i, x, z, n: i % 7 === 5 ? 3 : 1 }); }
    }
    shown() { return this.cakes.filter((q) => q.i < this.n + SHOWN && this.got[q.i] === undefined); }
    // Ce que voit un joueur : ce qui est près de lui, dans sa lampe, ou allumé.
    sees(id, q) { const p = this.p[id]; return Math.hypot(p.x - q.x, p.z - q.z) < (p.on ? SEE : DARK) + .25; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.ids) this.p[id].robbed = Math.max(0, this.p[id].robbed - dt);
      for (const id of this.mine) { const p = this.p[id], inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; this.move(p, { x: inp.x, z: inp.z }, dt, ev); if (inp.press && p.cool <= 0) { p.on = p.on ? 0 : 1; p.cool = CFG.cool; ev.push({ t: 'lampe', id }); } }
      if (this.net !== 'ami') {
        const l = this.ids.filter((id) => !this.p[id].gone); for (const q of this.shown()) { let best = null, d = TAKE; for (const id of l) { const e = Math.hypot(this.p[id].x - q.x, this.p[id].z - q.z); if (e < d) { d = e; best = id; } } if (best !== null) { this.got[q.i] = this.ids.indexOf(best); this.n++; } }
        for (const a of l) for (const b of l) { const p = this.p[a], q = this.p[b], k = this.ids.indexOf(b); if (a === b || p.on || !q.on || q.robbed > 0 || this.count(k) < 1 || !U.near(p, q, TOUCH)) continue; q.robbed = SAFE; this.bal[k]--; this.bal[this.ids.indexOf(a)]++; }
      }
      return ev;
    }
    apply(e) { if (e.t !== 'lampe') super.apply(e); }
    count(k) { let n = this.bal[k]; for (const i in this.got) if (this.got[i] === k) n += this.cakes[i].n; return n; }
    world() { return { g: Object.entries(this.got).map((q) => q.join(':')).join(), b: this.bal.slice(), r: this.ids.map((id) => U.r3(this.p[id].robbed)) }; }
    setWorld(w) { this.got = Object.fromEntries(w.g ? w.g.split(',').map((q) => q.split(':').map(Number)) : []); this.n = Object.keys(this.got).length; this.bal = w.b.slice(); this.ids.forEach((id, i) => { this.p[id].robbed = w.r[i]; }); }
    score(id) { return this.count(this.ids.indexOf(id)); }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.score(id)])) }; }
    pose(id) { const { on } = this.p[id]; return { ...super.pose(id), on }; }
    brain(p, dt) { // il ne sait que ce qu'il voit
      const L = BOTS[this.bots[p.id]], out = {}; p.think -= dt; const lit = this.ids.filter((id) => id !== p.id && this.p[id].on && !this.p[id].gone && this.p[id].robbed <= 0 && this.score(id) > 0);
      if (p.robbed > SAFE - .3) p.hide = 1.4; p.hide = Math.max(0, (p.hide || 0) - dt); if (p.mem && this.got[p.mem.i] !== undefined) p.mem = null;
      if (p.think <= 0) {
        p.think = L.react * (.7 + p.r() * .6); let best = p.mem ? Math.hypot(p.mem.x - p.x, p.mem.z - p.z) : 99; for (const q of this.shown()) if (this.sees(p.id, q)) { const d = Math.hypot(q.x - p.x, q.z - p.z) - (q.n - 1); if (d < best) { best = d; p.mem = q; } } p.prey = null; if (p.r() < L.hunt) { let d = 3.8; for (const id of lit) { const l = Math.hypot(this.p[id].x - p.x, this.p[id].z - p.z); if (l < d && l < best + 1.2) { d = l; p.prey = id; } } }
        const danger = this.ids.some((id) => id !== p.id && !this.p[id].on && U.near(p, this.p[id], 2) && this.sees(p.id, this.p[id])); p.want = p.prey || p.hide > 0 || (danger && p.r() < L.off) || (p.mem && p.r() < L.off) ? 0 : 1; if (!p.goal || Math.hypot(p.goal[0] - p.x, p.goal[1] - p.z) < 1) p.goal = [(p.r() * 2 - 1) * 7, (p.r() * 2 - 1) * 3.8];
      }
      if (p.want !== p.on && p.cool <= 0) out.press = true; const g = p.prey ? this.p[p.prey] : p.mem || { x: p.goal[0], z: p.goal[1] }; let { x, z } = g; const e = Math.hypot(p.x, p.z); if (e < 2.6 && (p.x * (x - p.x) + p.z * (z - p.z)) < -.5) { const s = Math.sign(p.x * z - p.z * x) || 1; x = p.x - p.z / e * s * 2 + p.x / e * .4; z = p.z + p.x / e * s * 2 + p.z / e * .4; } return { ...this.toward(p, x, z, .1), ...out };
    }
  }
  const hide = (sim, viewer, id) => id !== viewer && sim.t < TIME - .1 && !sim.p[id].on && !U.near(sim.p[viewer], sim.p[id], (sim.p[viewer].on ? SEE : DARK) + .9);

  /* ---------- Image : la cuisine du Dodo, la nuit. Pénombre, jamais noir. ---------- */
  function view(sim, st) {
    const { scene } = st, d = U.decor(st, { sky: '#151a3f', ground: null, light: { HemisphereLight: ['#9fb2ff', 1.35], DirectionalLight: ['#a9b8ff', .85] } }); d.flat(HX * 2 + .6, HZ * 2 + .6, { map: canvasTex(1024, 620, (c, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 13; x++) { c.fillStyle = (x + y) % 2 ? '#6a75b8' : '#5a64a6'; c.fillRect(x * w / 13, y * h / 8, w / 13 + 1, h / 8 + 1); } c.fillStyle = '#8a5bc9'; c.beginPath(); c.arc(w / 2, h / 2, 120, 0, 7); c.fill(); c.strokeStyle = '#ffd23f'; c.lineWidth = 8; c.beginPath(); c.arc(w / 2, h / 2, 108, 0, 7); c.stroke(); }) }, 0, 0, 0);
    d.solid([[G.round(HX * 2 + 1.4, .7, .5, .12), '#8a5a45', [0, .2, HZ + .5]], [G.round(HX * 2 + 1.4, 3.4, .5, .12), '#7a6fc0', [0, 1.6, -HZ - .5]], [G.round(.5, 1, HZ * 2 + 1.4, .12), '#8a5a45', [-HX - .5, .3, 0]], [G.round(.5, 1, HZ * 2 + 1.4, .12), '#8a5a45', [HX + .5, .3, 0]], ...[-5.4, 0, 5.4].flatMap((x) => [[G.round(3, .14, .8, .04), '#c98a4b', [x, 2.2, -HZ - .1]], [G.cyl(.25, .3, .6, 14), '#ff7a59', [x - .8, 2.55, -HZ - .1]], [G.sph(.3, 14, 10), '#4fc1b0', [x + .1, 2.5, -HZ - .1]], [G.cyl(.2, .2, .7, 14), '#ffd23f', [x + .9, 2.6, -HZ - .1]]])]);
    const dodo = d.add(new THREE.Mesh(bake([[G.cyl(1.35, 1.5, .4, 26), '#c98a4b', [0, .2, 0]], [G.tor(1.3, .2, 24), '#e8b36a', [0, .42, 0], [Math.PI / 2, 0, 0]], [G.sph(1, 22, 16), '#6fa8d6', [0, 1, 0], [0, 0, 0], [1.1, .85, 1.2]], [G.sph(.55, 18, 14), '#8fc0e6', [0, 1.35, 1]], [G.cone(.24, .7, 10), '#ffb01f', [0, 1.2, 1.6], [Math.PI / 2 + .35, 0, 0]], [G.box(.24, .05, .05), '#1c2438', [-.24, 1.5, 1.48]], [G.box(.24, .05, .05), '#1c2438', [.24, 1.5, 1.48]], [G.cone(.34, .9, 14), '#e8262c', [0, 2.05, .85], [-.35, 0, 0]], [G.sph(.13, 8, 6), '#ffffff', [0, 2.45, .68]]]), d.mat));
    const small = bake([[G.cyl(.3, .22, .3, 14), '#ffcf7a', [0, .16, 0]], [G.sph(.32, 14, 10), '#ff8ac0', [0, .38, 0], [0, 0, 0], [1, .8, 1]], [G.sph(.1, 8, 6), '#e8262c', [0, .68, 0]]]), big = bake([[G.cyl(.5, .5, .34, 20), '#ffffff', [0, .2, 0]], [G.cyl(.52, .52, .1, 20), '#ff5aa0', [0, .38, 0]], [G.cyl(.32, .32, .3, 18), '#ffffff', [0, .56, 0]], [G.cyl(.34, .34, .08, 18), '#ffd23f', [0, .72, 0]], [G.sph(.12, 8, 6), '#e8262c', [0, .84, 0]]]), mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffffff', emissiveIntensity: .28 }), shown = new Map(), had = new Set(), fade = {}, robbed = {}, glowT = canvasTex(256, 256, (c) => { const g = c.createRadialGradient(128, 128, 8, 128, 128, 128); g.addColorStop(0, 'rgba(255,240,170,.95)'); g.addColorStop(.7, 'rgba(255,205,90,.55)'); g.addColorStop(.92, 'rgba(255,190,70,.4)'); g.addColorStop(1, 'rgba(255,190,70,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); }), glow = Object.fromEntries(sim.ids.map((id) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(SEE * 2.2, SEE * 2.2), new THREE.MeshBasicMaterial({ map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .75 })); m.rotation.x = -Math.PI / 2; m.position.y = .05; scene.add(m); return [id, m]; })); let zed = 0;
    for (const id of sim.ids) { fade[id] = 1; robbed[id] = 0; const lamp = new THREE.Mesh(bake([[G.cyl(.16, .16, .3, 12), '#ffe98a', [0, 0, 0]], [G.cyl(.2, .2, .06, 12), '#c98a4b', [0, .18, 0]], [G.cyl(.2, .2, .06, 12), '#c98a4b', [0, -.18, 0]]]), new THREE.MeshBasicMaterial({ vertexColors: true })); lamp.position.set(.5, 1.25, .6); st.pilots[id].body.add(lamp); st.pilots[id].lampe = lamp; }
    return {
      camera: { look: [0, .4, -.4], tilt: .98, halfW: 9.2, halfH: 5.9 },
      event(e) { if (e.t === 'lampe' && e.id === st.me) st.beat(1); },
      update(dt, T) {
        const me = sim.p[st.me], end = sim.t > TIME - .1; for (const i in sim.got) if (!had.has(i)) { had.add(i); const q = sim.cakes[i], id = sim.ids[sim.got[i]]; if (id === st.me || (me && sim.sees(st.me, q))) st.burst({ x: q.x, y: .7, z: q.z }, q.n > 1 ? 16 : 8, ['#ff8ac0', '#ffd23f', '#ffffff']); if (id === st.me) { st.float(id, `+${q.n}`, false); st.beat(2); } }
        const now = new Set(); for (const q of sim.shown()) { if (!end && me && !sim.sees(st.me, q)) continue; now.add(q.i); let m = shown.get(q.i); if (!m) { m = d.add(new THREE.Mesh(q.n > 1 ? big : small, mat), q.x, 0, q.z); shown.set(q.i, m); } m.position.y = .08 + Math.abs(Math.sin(T * 3 + q.i)) * .1; m.rotation.y = T + q.i; } for (const [i, m] of shown) if (!now.has(i)) { scene.remove(m); shown.delete(i); }
        dodo.scale.set(1 + Math.sin(T * 1.7) * .025, 1 + Math.sin(T * 1.7) * .04, 1); zed -= dt; if (zed <= 0) { zed = 3.2; st.float(st.me, 'Zzz', false, { x: 0, y: .4, z: 0 }); }
        sim.ids.forEach((id, i) => {
          const p = sim.p[id], v = st.pilots[id], own = id === st.me, see = own || end || !me /* observateur : il voit tout le monde */ || (!p.gone && (p.on || (me && sim.sees(st.me, p)))); fade[id] = U.clamp(fade[id] + (see ? 9 : -6) * dt, 0, 1); v.root.visible = fade[id] > .05; st.place(id, p.x, 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, false); v.root.scale.setScalar(Math.max(.05, fade[id])); v.lampe.visible = !!p.on; glow[id].visible = !!p.on && v.root.visible; glow[id].position.x = p.x; glow[id].position.z = p.z; v.hands([-.45, .95 + Math.sin(T * 13 + i) * .1, .45], p.on ? [.5, 1.2, .55] : [.45, .95 - Math.sin(T * 13 + i) * .1, .45]);
          if (p.robbed > robbed[id] + .5) { if (v.root.visible) { st.float(id, 'Volé ! -1', true); st.burst({ x: p.x, y: 1.4, z: p.z }, 10, ['#ff8ac0', '#ffffff']); } if (own) { st.shake(.3); st.beat(0, true); } else { const q = sim.p[st.me]; if (q && !q.on && U.near(q, p, 2)) { st.float(st.me, 'Chipé ! +1', false); st.beat(3); } } } robbed[id] = p.robbed;
        });
        st.hint(!me ? '' : sim.t < 4.5 ? 'Allume ta lampe pour voir les gâteaux !' : sim.t < 9 ? 'Éteint, touche un joueur allumé pour le voler !' : me.robbed > SAFE - 1.2 ? 'Éteins ta lampe pour te cacher !' : sim.t > TIME - 8 && sim.t < TIME - 5 ? 'Le Dodo va se réveiller !' : '');
      },
    };
  }
  const legal = (sim, id, e) => (e.t === 'lampe' ? { t: 'lampe', id } : null);
  return { id: 'voleur', legal, hide, name: 'Le Voleur de Dodo', button: 'Lampe', verb: 'allumer ou éteindre', stick: true, cool: (sim, id) => sim.p[id].cool / CFG.cool, unit: (n) => `${n} gâteau${n > 1 ? 'x' : ''}`, rules: ['Trouve les gâteaux dans le noir.', 'Ta lampe les montre... et te montre aussi !', 'Éteint, touche un joueur allumé : tu lui en voles un.'], Sim, view, BOTS };
});
