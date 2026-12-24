/* Feu sur le Pont !, 1 contre 3 : un canonnier vise le pont d'un bateau avec une cible et tire des noix de coco. Les trois autres courent ; chacun a 2 cœurs. S'il en reste un debout à la fin, les trois gagnent.
   Règles en haut (testées dans Node), image en bas. En ligne : le canonnier annonce ses tirs (« fire »), celui qui est touché l'annonce (« hit »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).canon = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 45, HX = 7.6, HZ = 4.3, HEARTS = 2, FLY = .7, BLAST = 1.75, RELOAD = .55, SIGHT = 9, CFG = { time: TIME, speed: 4.6, cool: 2.6, spot: (i) => (i ? [(i - 2) * 4, i === 2 ? 1.6 : -.6] : [0, 0]), bound: U.rect(HX, HZ) };
  const BOTS = { tranquille: { react: .5, slow: .5, see: .5, dash: .5 }, sport: { react: .3, slow: .42, see: .75, dash: 1.3 }, zinzin: { react: .34, slow: .46, see: .75, dash: 2.5 } }, GUN = { tranquille: { react: .5, lead: .35, miss: 1.4, fire: 1.8 }, sport: { react: .3, lead: .55, miss: 1.05, fire: 3.4 }, zinzin: { react: .16, lead: .7, miss: .6, fire: 9 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); this.teams = [this.ids.slice(0, 1), this.ids.slice(1)]; this.boss = this.ids[0]; this.shots = []; this.lost = {}; this.taken = {}; for (const id of this.ids) { this.lost[id] = 0; this.taken[id] = {}; } this.last = -9; this.p[this.boss].cool = 1; }
    get over() { return this.t >= TIME || (this.done !== undefined && this.t >= this.done); }
    out(id) { return id === this.boss || this.lost[id] >= HEARTS; } // le canonnier n'est pas sur le pont
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id], boss = id === this.boss; if (!boss && this.out(id)) continue; const inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {};
        if (!boss) { this.move(p, inp, dt, ev); continue; }
        let x = inp.x || 0, z = inp.z || 0; const l = Math.hypot(x, z), k = Math.min(1, dt * 11); if (l > 1) { x /= l; z /= l; } p.cool = Math.max(0, p.cool - dt); p.vx += (x * SIGHT - p.vx) * k; p.vz += (z * SIGHT - p.vz) * k; p.x = U.clamp(p.x + p.vx * dt, -HX, HX); p.z = U.clamp(p.z + p.vz * dt, -HZ, HZ);
        if (inp.press && p.cool <= 0 && this.t > .8) { p.cool = RELOAD; const e = { t: 'fire', id, n: this.shots.length, x: p.x, z: p.z, at: this.t }; this.apply(e); ev.push(e); }
      }
      for (const s of this.shots) if (this.t >= s.at + FLY && this.t < s.at + FLY + 1.5) for (const id of this.mine) if (!this.out(id) && !s.seen[id]) { s.seen[id] = true; const p = this.p[id]; if (p.safe <= 0 && U.near(p, s, BLAST)) { const e = { t: 'hit', id, n: s.n, at: this.t }; this.apply(e); ev.push(e); } }
      return ev;
    }
    apply(e) {
      if (e.t === 'fire') { this.shots.push({ n: e.n, x: e.x, z: e.z, at: e.at, seen: {} }); this.last = e.at; }
      else if (e.t === 'hit') { if (this.out(e.id) || this.taken[e.id][e.n]) return; this.taken[e.id][e.n] = true; this.lost[e.id]++; if (this.mine.includes(e.id)) { const p = this.p[e.id], s = this.shots.find((q) => q.n === e.n), dx = s ? p.x - s.x : 1, dz = s ? p.z - s.z : 0, d = Math.hypot(dx, dz) || 1; p.kx = dx / d * 9; p.kz = dz / d * 9; p.stun = .5; p.safe = 1.9; } if (this.teams[1].every((id) => this.out(id))) this.done = Math.min(TIME, this.t + 1.4); } else super.apply(e);
    }
    shove(e) { if (e.to !== this.boss) super.shove(e); }
    hearts(id) { return HEARTS - this.lost[id]; }
    score(id) { return id === this.boss ? this.teams[1].reduce((s, q) => s + this.lost[q], 0) : this.hearts(id); }
    result() { return { winner: this.teams[1].every((id) => this.out(id)) ? 0 : 1 }; }
    brain(p, dt) {
      const boss = p.id === this.boss, L = (boss ? GUN : BOTS)[this.bots[p.id]]; p.think -= dt;
      if (boss) {
        if (p.think <= 0 || !p.goal) { p.think = L.react * (.7 + p.r() * .6); let best = 99, q = null; for (const id of this.teams[1]) if (!this.out(id)) { const o = this.p[id], v = Math.hypot(o.x - p.x, o.z - p.z) + o.safe * 4 + this.lost[id] * -1 + p.r() * 2; if (v < best) { best = v; q = o; } } if (!q) return {}; const a = p.r() * 6.283, m = p.r() * L.miss; p.goal = [U.clamp(q.x + q.vx * FLY * L.lead + Math.cos(a) * m, -HX, HX), U.clamp(q.z + q.vz * FLY * L.lead + Math.sin(a) * m, -HZ, HZ)]; }
        const o = this.toward(p, ...p.goal, .3); if (p.cool <= 0 && Math.hypot(p.goal[0] - p.x, p.goal[1] - p.z) < .8 && p.r() < dt * L.fire) o.press = true; return o;
      }
      if (p.think <= 0 || !p.goal) { // sort des ombres qu'il a vues, sinon il change souvent de direction
        p.think = L.react * (.8 + p.r() * .7); p.hot = 9; const risk = (x, z) => { let r = 0; for (const s of this.shots) if (this.t < s.at + FLY && this.t > s.at + L.slow && (s.n * 7919 + p.k * 131) % 100 < L.see * 100) r += Math.max(0, BLAST + .7 - Math.hypot(s.x - x, s.z - z)) * 5; const b = this.p[this.boss]; r += Math.max(0, 1.6 - Math.hypot(b.x - x, b.z - z)) * .35; return r + Math.max(0, Math.abs(x) - HX + 1) + Math.max(0, Math.abs(z) - HZ + 1) + (this.ids.some((id) => id !== p.id && !this.out(id) && Math.hypot(this.p[id].x - x, this.p[id].z - z) < 1.6) ? .7 : 0); };
        let best = 99; for (let i = 0; i < 9; i++) { const a = i / 8 * 6.283 + p.r() * .5, d = i === 8 ? 0 : 2.2, x = U.clamp(p.x + Math.sin(a) * d, -HX + .5, HX - .5), z = U.clamp(p.z + Math.cos(a) * d, -HZ + .5, HZ - .5), v = risk(x, z) + risk((x + p.x) / 2, (z + p.z) / 2) * .3 + p.r() * .8; if (v < best) { best = v; p.goal = [x, z]; } } p.hot = risk(p.x, p.z);
      }
      const o = this.toward(p, ...p.goal, .25); if (p.cool <= 0 && p.hot > 3 && p.hot < 9 && p.r() < dt * L.dash * 2) o.press = true; return o;
    }
  }

  /* ---------- Image : le pont d'un bateau, le canonnier en haut du mât ---------- */
  function view(sim, st) {
    const { scene } = st, d = U.decor(st, { sky: '#8fd8ff', ground: null, props: [['lighthouse', -15, -13, .7, -1.6], ['rock', 13, -9, 1, -1.8]] }); d.flat(140, 140, { color: '#1b8fc4' }, 0, -1.9, 0);
    d.solid([[G.round(HX * 2 + 2, 1.7, HZ * 2 + 1.6, .5), '#a8572c', [0, -.92, 0]], [G.round(HX * 2 + 2.2, .3, HZ * 2 + 1.8, .14), '#ffd23f', [0, -.75, 0]]]); d.flat(HX * 2 + .7, HZ * 2 + .7, { map: canvasTex(1024, 600, (c, w, h) => { for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#e9b877' : '#dfa963'; c.fillRect(0, i * h / 12, w, h / 12 + 1); c.fillStyle = 'rgba(120,66,24,.5)'; c.fillRect(0, i * h / 12, w, 3); for (let j = 0; j < 5; j++) c.fillRect((j * 220 + i % 2 * 110) % w, i * h / 12, 4, h / 12); } }) }, 0, .02, 0);
    const rail = []; for (let i = 0; i < 15; i++) for (const k of [-1, 1]) rail.push([G.cyl(.09, .11, .6, 8), '#fff4dc', [-7.7 + i * 1.1, .28, k * (HZ + .5)]]); for (const k of [-1, 1]) rail.push([G.cyl(.09, .09, 15.6, 8), '#fff4dc', [0, .6, k * (HZ + .5)], [0, 0, Math.PI / 2]]); d.solid(rail);
    const BX = 3.2, BY = 2, BZ = -HZ - 2.2; d.solid([[G.cyl(.34, .42, 5.2, 12), '#8a5a37', [BX, .3, BZ]], [G.cyl(1.35, 1.1, .7, 20), '#c98a4b', [BX, BY - .35, BZ]], [G.tor(1.35, .1, 26), '#ff4b3e', [BX, BY + .02, BZ], [Math.PI / 2, 0, 0]]]); const gun = d.add(new THREE.Mesh(bake([[G.cyl(.3, .42, 1.5, 16), '#33415c', [0, .2, .55], [Math.PI / 2 - .15, 0, 0]], [G.tor(.32, .09, 18), '#ffd23f', [0, .31, 1.28], [-.15, 0, 0]], [G.sph(.44, 14, 10), '#33415c', [0, .1, -.2]]]), d.mat), BX, BY + .15, BZ + 1);
    const flat = (g, c, o) => { g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); m.visible = false; scene.add(m); return m; }, cross = new THREE.Group(); for (const [g, c, o] of [[new THREE.RingGeometry(BLAST - .16, BLAST, 44), '#ff2f1f', .9], [new THREE.CircleGeometry(.17, 16), '#ff2f1f', 1]]) { const m = flat(g, c, o); m.visible = true; cross.add(m); } cross.position.y = .07; scene.add(cross);
    const nutG = bake([[G.sph(.42, 14, 10), '#7a4a21'], [G.sph(.1, 6, 5), '#3d220c', [.12, .3, .26]], [G.sph(.1, 6, 5), '#3d220c', [-.12, .3, .26]]]), pool = Array.from({ length: 6 }, () => ({ nut: d.add(new THREE.Mesh(nutG, d.mat)), dark: flat(new THREE.CircleGeometry(BLAST, 32), '#1a0f2e', .4), rim: flat(new THREE.RingGeometry(BLAST - .12, BLAST, 40), '#ff5a1f', .9), n: -1 })); pool.forEach((o) => { o.nut.visible = false; }); const down = {}, kick = { v: 0 };
    return {
      camera: { look: [0, .7, -1.5], tilt: .86, halfW: 8.9, halfH: 6.7 },
      event(e) { if (e.t === 'fire') { kick.v = 1; st.burst({ x: BX, y: BY + .6, z: BZ + 2.2 }, 8, ['#ffffff', '#ffd23f']); if (e.id === st.me) st.beat(1); } if (e.t === 'hit') { const v = st.pilots[e.id].root.position; st.float(e.id, sim.hearts(e.id) ? 'Aïe !' : 'Éliminé !', true); st.burst({ x: v.x, y: 1.2, z: v.z }, 14, ['#ff4f6d', '#ffffff']); if (e.id === st.me) { st.shake(.45); st.beat(0, true); } else if (st.me === sim.boss) st.beat(3); } },
      update(dt, T) {
        const b = sim.p[sim.boss]; cross.position.set(b.x, .07, b.z); cross.rotation.y = T; cross.scale.setScalar(1 + (b.cool > 0 ? .12 : Math.sin(T * 9) * .03)); kick.v = Math.max(0, kick.v - dt * 5); const a = Math.atan2(b.x - BX, b.z - BZ); gun.rotation.y = a; gun.position.set(BX + Math.sin(a) * (1 - kick.v * .4), BY + .15, BZ + Math.cos(a) * (1 - kick.v * .4));
        for (const s of sim.shots) if (sim.t < s.at + FLY && !pool.some((o) => o.n === s.n)) { const o = pool.find((q) => q.n < 0); if (o) o.n = s.n; }
        for (const o of pool) { const s = o.n >= 0 && sim.shots.find((q) => q.n === o.n), on = !!s && sim.t < s.at + FLY; if (o.n >= 0 && !on) { if (s) { st.burst({ x: s.x, y: .5, z: s.z }, 14, ['#ffb01f', '#7a4a21', '#ffffff']); } o.n = -1; } o.nut.visible = o.dark.visible = o.rim.visible = on; if (!on) continue; const k = (sim.t - s.at) / FLY; o.nut.position.set(BX + (s.x - BX) * k, BY + .6 + (.4 - BY - .6) * k + Math.sin(k * Math.PI) * 4, BZ + 1.6 + (s.z - BZ - 1.6) * k); o.nut.rotation.x = T * 9; o.dark.position.set(s.x, .05, s.z); o.dark.scale.setScalar(.35 + k * .65); o.rim.position.set(s.x, .06, s.z); o.rim.material.opacity = .5 + Math.sin(T * 26) * .4; }
        sim.ids.forEach((id, i) => { const p = sim.p[id], v = st.pilots[id]; if (id === sim.boss) { st.place(id, BX - Math.sin(a) * .15, BY, BZ - Math.cos(a) * .15, a, 0, false); v.root.scale.setScalar(.95); v.hands(...U.HANDS.hold); return; } if (sim.out(id)) { down[id] = Math.min(1, (down[id] || 0) + dt * 1.6); st.place(id, p.x, 0, p.z, 0, 0, true); v.body.position.y = -down[id] * .35; v.hands(...U.HANDS.sad); v.root.scale.setScalar(1 - down[id] * .25); return; } st.place(id, p.x, 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); v.root.visible = !(p.safe > 0 && p.stun <= 0 && Math.sin(T * 30) > .3); v.hands(...(p.stun > 0 ? U.HANDS.up : U.HANDS.run(Math.sin(T * 13 + i)))); });
        const boss = st.me === sim.boss, left = sim.teams[1].filter((id) => !sim.out(id)).length; st.hint(!boss && sim.out(st.me) && sim.teams[1].includes(st.me) ? 'Éliminé ! Les autres tiennent bon ?' : sim.t < 4 ? (boss ? 'Vise devant eux, puis tire !' : 'Sors des ombres !') : left === 1 && sim.t < TIME - 1 ? (boss ? 'Plus qu\'un !' : sim.teams[1].includes(st.me) ? 'Le dernier : tiens bon !' : '') : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) {
    const p = sim.p[id], ok = U.when(sim, e, x); if (e.t === 'fire') return id === sim.boss && ok && e.n === sim.shots.length && e.at >= sim.last + RELOAD * .85 && Math.abs(e.x) <= HX && Math.abs(e.z) <= HZ && U.near(p, e, 1.5 + 2.4 * x) ? { t: 'fire', id, n: e.n, x: e.x, z: e.z, at: e.at } : null;
    if (id === sim.boss) return null; if (e.t === 'hit') { const s = Number.isInteger(e.n) && sim.shots.find((q) => q.n === e.n); return s && ok && !sim.out(id) && !sim.taken[id][e.n] && e.at >= s.at + FLY - .05 ? { t: 'hit', id, n: e.n, at: e.at } : null; } return e.to === sim.boss ? null : U.Walk.legal(sim, id, e, x);
  }
  const boss = (r) => r === 0;
  return { id: 'canon', legal, name: 'Feu sur le Pont !', button: (r) => (boss(r) ? 'Tirer' : 'Foncer'), stick: true, move: (r) => (boss(r) ? 'viser' : 'courir'), cool: (sim, id) => sim.p[id].cool / (id === sim.boss ? RELOAD : CFG.cool), out: (sim, id) => id !== sim.boss && sim.out(id), camps: ['Le Canonnier gagne', 'Les Trois gagnent'], chip: (sim, id) => (id === sim.boss ? '' : '❤'.repeat(sim.hearts(id)) || 'Aïe'), unit: () => '', rules: (r) => (boss(r) ? ['Tu es le canonnier, en haut du mât !', 'Place la cible devant eux et tire.', 'Fais perdre leurs 2 cœurs à tous.'] : ['Sors vite des ombres rondes.', 'Tu as 2 cœurs.', 'Si un seul tient 45 s, vous gagnez !']), Sim, view, BOTS };
});
