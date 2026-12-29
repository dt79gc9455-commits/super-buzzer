/* Photo de Groupe : 3, 2, 1, flash ! Il faut poser, et être dans le cadre, juste à ce moment-là. Prendre la pose pousse les voisins. Le cadre rétrécit à chaque photo.
   Règles en haut (testées dans Node), image en bas. En ligne : les flashs ne dépendent que de l'heure ; chacun annonce sa pose (« pose ») et où il est au flash (« clic »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).photo = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const SHOTS = 7, FIRST = 5.4, EVERY = 5.6, HX = 7.6, HZ = 4.4, POSE = .7, COOL = 1.5, PUSH = 2.3, CFG = { time: FIRST + EVERY * (SHOTS - 1) + 1.8, speed: 5.2, cool: COOL, spot: U.ring(3.4), bound: U.rect(HX, HZ) }, SIZE = [2.6, 2.3, 2, 1.75, 1.5, 1.3, 1.15];
  const BOTS = { tranquille: { early: .5, miss: .3, push: .1 }, sport: { early: .3, miss: .12, push: .3 }, zinzin: { early: .16, miss: .03, push: .6 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); const r = U.random((o.seed || 1) * 17 + 3); this.cam = []; for (let n = 0; n < SHOTS; n++) { let x, z, k = 0; do { x = (r() * 2 - 1) * (HX - 2.8); z = (r() * 2 - 1) * (HZ - 2); } while (k++ < 30 && n && Math.hypot(x - this.cam[n - 1].x, z - this.cam[n - 1].z) < 3.4); this.cam.push({ x: n ? x : 0, z: n ? z : 0, r: SIZE[n], at: FIRST + n * EVERY + (r() - .5) * .8 }); } this.shots = this.cam.map(() => ({})); this.done = 0; for (const id of this.ids) Object.assign(this.p[id], { pose: 0 }); }
    get n() { let n = 0; while (n < SHOTS - 1 && this.t > this.cam[n].at + 1.3) n++; return n; }
    get left() { return this.cam[this.n].at - this.t; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; const was = this.t; this.t = Math.min(CFG.time, this.t + dt);
      for (const id of this.ids) if (!this.mine.includes(id)) this.p[id].pose = Math.max(0, this.p[id].pose - dt);
      for (const id of this.mine) {
        const p = this.p[id], inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}, say = (e) => { this.apply(e); ev.push(e); }; p.pose = Math.max(0, p.pose - dt); this.move(p, p.pose > 0 ? {} : { x: inp.x, z: inp.z }, dt, ev); if (inp.press && p.cool <= 0 && p.stun <= 0) say({ t: 'pose', id, x: U.r3(p.x), z: U.r3(p.z) });
        this.cam.forEach((c, n) => { if (was < c.at && this.t >= c.at) { const d = Math.hypot(p.x - c.x, p.z - c.z); say({ t: 'clic', id, n, d: U.r3(d), ok: p.pose > 0 && d <= c.r ? 1 : 0, at: this.t }); } });
      }
      while (this.done < SHOTS && this.t > this.cam[this.done].at + (this.net ? .45 : .02)) ev.push({ t: 'photo', n: this.done++ }); return ev;
    }
    shove() {}
    apply(e) {
      if (e.t === 'pose') { const p = this.p[e.id]; p.pose = POSE; p.cool = COOL; for (const id of this.mine) if (id !== e.id) { const q = this.p[id], dx = q.x - e.x, dz = q.z - e.z, d = Math.hypot(dx, dz) || .01; if (d < PUSH && q.safe <= 0) { const k = q.pose > 0 ? 8 : 13; q.kx = dx / d * k; q.kz = dz / d * k; q.safe = .6; } } }
      else if (e.t === 'clic') { if (!this.shots[e.n][e.id]) this.shots[e.n][e.id] = { d: e.d, ok: e.ok }; } else super.apply(e);
    }
    // Sur la photo : 2 points. Le mieux au milieu : 1 de plus.
    points(id, n) { const s = this.shots[n], m = s[id]; if (!m || !m.ok) return 0; return 2 + (this.ids.every((o) => o === id || !s[o] || !s[o].ok || s[o].d > m.d) ? 1 : 0); }
    score(id) { let n = 0; for (let k = 0; k < this.done; k++) n += this.points(id, k); return n; }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.shots.reduce((s, _, n) => s + this.points(id, n), 0)])) }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], n = this.n, c = this.cam[n], left = c.at - this.t; if (p.shot !== n) { p.shot = n; p.when = POSE * .55 - L.early * .4 + p.r() * L.early; if (p.r() < L.miss) p.when = -1; const a = p.r() * 6.28; p.off = [Math.cos(a) * c.r * .5, Math.sin(a) * c.r * .5]; }
      if (left < 0) return p.r() < .5 ? {} : this.toward(p, 0, 0, 2); const o = this.toward(p, c.x + p.off[0] * (left > .8 ? 1 : .3), c.z + p.off[1] * (left > .8 ? 1 : .3), .2); if (left < p.when && p.cool <= 0) o.press = true;
      if (left > COOL + .15 && left < 3 && p.cool <= 0 && this.ids.some((id) => id !== p.id && U.near(p, this.p[id], PUSH - .5) && this.p[id].safe <= 0) && p.r() < dt * L.push * 2) o.press = true; return o;
    }
  }

  /* ---------- Image : un studio photo ---------- */
  function view(sim, st) {
    const { scene } = st, d = U.decor(st, { sky: '#ffd6e6', ground: '#f29cb9', props: [['cupcake', -10.4, -6.6, .9, -.5], ['donut', 10.4, -6.6, 1, -.5], ['palm', -10.6, 1.6, .8, -.6], ['palm', 10.8, 1.6, .8, -.6]] });
    d.solid([[G.round(HX * 2 + 1.2, .6, HZ * 2 + 1.2, .2), '#8a5bc9', [0, -.32, 0]], [G.round(12, 5, .3, .1), '#4fc1b0', [0, 2.2, -HZ - .9]], ...[...Array(12)].map((_, i) => [G.sph(.3, 10, 8), ['#ffd23f', '#ff7f9f', '#ffffff'][i % 3], [-5.4 + i * .98, 4.6, -HZ - .7]])]); d.flat(HX * 2 + .7, HZ * 2 + .7, { map: canvasTex(1024, 600, (c, w, h) => { c.fillStyle = '#fff4e2'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffe3ec'; for (let y = 0; y < 7; y++) for (let x = 0; x < 12; x++) if ((x + y) % 2) c.fillRect(x * w / 12, y * h / 7, w / 12, h / 7); }) }, 0, .02, 0);
    const spot = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: '#ffe14a', transparent: true, opacity: .55, depthWrite: false })), rim = new THREE.Mesh(new THREE.RingGeometry(.93, 1, 56), new THREE.MeshBasicMaterial({ color: '#ff5a1f', transparent: true, depthWrite: false })), cross = new THREE.Mesh(new THREE.CircleGeometry(.2, 20), new THREE.MeshBasicMaterial({ color: '#ff5a1f' })); for (const m of [spot, rim, cross]) { m.rotation.x = -Math.PI / 2; scene.add(m); } const camera = d.add(new THREE.Mesh(bake([[G.round(1.5, 1, .7, .15), '#33415c', [0, 0, 0]], [G.cyl(.36, .42, .5, 20), '#1c2438', [0, 0, -.5], [Math.PI / 2, 0, 0]], [G.cyl(.28, .28, .06, 20), '#8fe6ff', [0, 0, -.76], [Math.PI / 2, 0, 0]], [G.round(.5, .3, .3, .06), '#ffffff', [.35, .62, 0]]]), d.mat));
    const flash = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, depthTest: false })); flash.rotation.x = -.95; flash.position.set(0, 4, 3); flash.renderOrder = 9; scene.add(flash); let white = 0, said = 9; const at = sim.cam[0], cur = { x: at.x, z: at.z, r: .1 }, waves = [...Array(4)].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.k = 1; scene.add(m); return m; }), STAR = [[[-.95, 1.9, .1], [.95, 1.9, .1]], [[-.3, 2, .3], [.95, 1.2, .2]], [[-.95, 1.1, .2], [.3, 2, .3]], [[-.8, .9, .5], [.8, .9, .5]]];
    return {
      camera: { look: [0, .8, -.8], tilt: .9, halfW: 8.8, halfH: 6 },
      event(e) {
        if (e.t === 'pose') { const i = sim.ids.indexOf(e.id), w = waves[i]; if (w) { w.k = 0; w.position.set(e.x, .08, e.z); } if (e.id === st.me) st.beat(1); }
        if (e.t === 'photo') { white = 1; for (const id of sim.ids) { const n = sim.points(id, e.n), s = sim.shots[e.n][id], c = sim.cam[e.n]; if (n || id === st.me) st.float(id, id !== st.me ? `+${n}` : n === 3 ? 'Superbe ! +3' : n ? 'Bien ! +2' : s && s.d <= c.r ? 'Pas de pose !' : 'Hors cadre !', !n); if (id === st.me) { if (n) { st.beat(2); setTimeout(() => st.beat(3), 130); } else st.beat(0, true); } } }
      },
      update(dt, T) {
        const n = sim.n, c = sim.cam[n], left = c.at - sim.t, k = Math.min(1, dt * 7); cur.x += (c.x - cur.x) * k; cur.z += (c.z - cur.z) * k; cur.r += (c.r - cur.r) * k; for (const m of [spot, rim]) { m.position.set(cur.x, m === rim ? .05 : .04, cur.z); m.scale.setScalar(cur.r); } cross.position.set(cur.x, .06, cur.z); const go = left > 0 && left < 3; spot.material.opacity = go ? .5 + Math.sin(T * 12) * .18 : .45; camera.position.set(cur.x * .7, 1.5 + Math.sin(T * 2) * .08, HZ + 1.1); white = Math.max(0, white - dt * 2.4); flash.material.opacity = white * .85; flash.visible = white > .01;
        const s = Math.ceil(left); if (left > 0 && s !== said && s <= 3) st.beat(s === 1 ? 2 : 1); said = s; for (const w of waves) { w.k = Math.min(1, w.k + dt * 3.4); w.scale.setScalar(.4 + w.k * PUSH); w.material.opacity = (1 - w.k) * .9; w.visible = w.k < 1; }
        sim.ids.forEach((id, i) => { const p = sim.p[id], on = p.pose > 0; st.place(id, p.x, on ? Math.sin(Math.min(1, (POSE - p.pose) * 6) * Math.PI) * .3 : 0, p.z, on ? 0 : p.dir, on ? 0 : Math.hypot(p.vx, p.vz) / CFG.speed, false); st.pilots[id].hands(...(on ? STAR[i % 4] : U.HANDS.run(Math.sin(T * 13 + i)))); if (on) st.pilots[id].body.rotation.z = [.12, -.15, .15, 0][i % 4]; });
        st.hint(left > 3 ? (n ? '' : 'Va dans le rond jaune !') : left > 0 ? `${s}${s === 1 && n < 2 ? ' ! Prends la pose !' : ''}` : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) {
    const p = sim.p[id]; if (e.t === 'pose') return Number.isFinite(e.x) && Number.isFinite(e.z) && U.near(p, e, 1.2 + 1.6 * x) ? { t: 'pose', id, x: e.x, z: e.z } : null; if (e.t !== 'clic') return null; const c = Number.isInteger(e.n) && sim.cam[e.n];
    return c && !sim.shots[e.n][id] && U.when(sim, e, x) && e.at >= c.at - .05 && e.at < c.at + .3 && Number.isFinite(e.d) && e.d >= 0 && Math.abs(Math.hypot(p.x - c.x, p.z - c.z) - e.d) < 1.2 + 2 * x ? { t: 'clic', id, n: e.n, d: e.d, ok: e.ok && e.d <= c.r ? 1 : 0, at: e.at } : null;
  }
  return { id: 'photo', legal, name: 'Photo de Groupe', button: 'Poser', stick: true, clock: false, cool: (sim, id) => sim.p[id].cool / COOL, unit: (n) => `${n} point${n > 1 ? 's' : ''}`, rules: ['Va dans le rond jaune.', '3, 2, 1... prends la pose juste au flash !', 'Ta pose pousse les autres : sors-les du cadre.'], Sim, view, BOTS };
});
