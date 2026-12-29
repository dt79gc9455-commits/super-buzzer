/* La Pieuvre, 1 contre 3 : la pieuvre garde ses perles au milieu et abat ses tentacules en ligne droite. Les trois autres lui volent des perles et les rapportent au bord.
   Règles en haut (testées dans Node), image en bas. En ligne : la pieuvre annonce ses coups (« slam ») ; chaque voleur juge s'il est touché (« ouch »), s'il prend (« grab ») et s'il rapporte (« home »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).pieuvre = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 50, R = 6.6, CORE = 1.7, TAKE = 2.75, HOME = 5.9, NEED = 19, WARN = .55, WIDTH = .95, COOL = .85, TURN = 4.2, GRAB = 1.2, LOADED = 2.6, CFG = { time: TIME, speed: 4.9, cool: 2.2, spot: (i) => (i ? [Math.cos(i * 2.094 + .5) * 6, Math.sin(i * 2.094 + .5) * 6] : [0, 0]), bound(p) { U.round(R + .3)(p); const e = Math.hypot(p.x, p.z) || .01; if (e < CORE + .4) { p.x *= (CORE + .4) / e; p.z *= (CORE + .4) / e; } } }, turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const BOTS = { tranquille: { react: .4, see: .5, dash: .5 }, sport: { react: .28, see: .7, dash: 1.4 }, zinzin: { react: .15, see: .8, dash: 3 } }, BOSS = { tranquille: { react: .45, aim: .26, fire: 2, lead: .28 }, sport: { react: .26, aim: .155, fire: 3.6, lead: .55 }, zinzin: { react: .12, aim: .1, fire: 8, lead: .7 } };
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); this.teams = [this.ids.slice(0, 1), this.ids.slice(1)]; this.boss = this.ids[0]; this.slams = []; this.has = {}; this.won = 0; this.by = {}; this.last = -9; for (const id of this.ids) { this.by[id] = 0; this.p[id].dig = 0; } this.p[this.boss].cool = 1; this.p[this.boss].dir = 0; }
    get over() { return this.t >= TIME || (this.done !== undefined && this.t >= this.done); }
    out(id) { return id === this.boss; } // la pieuvre ne court pas avec les autres
    lies(s, p) { const x = Math.sin(s.a), z = Math.cos(s.a), on = p.x * x + p.z * z; return on > 0 && Math.abs(p.x * z - p.z * x) < WIDTH; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id], inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {};
        if (id === this.boss) { p.cool = Math.max(0, p.cool - dt); const l = Math.hypot(inp.x || 0, inp.z || 0); if (l > .15) { const w = turn(Math.atan2(inp.x, inp.z) - p.dir); p.dir = turn(p.dir + U.clamp(w, -TURN * dt, TURN * dt)); } if (inp.press && p.cool <= 0 && this.done === undefined) { const e = { t: 'slam', id, n: this.slams.length, a: U.r3(p.dir), at: this.t }; this.apply(e); ev.push(e); } continue; }
        this.move(p, inp, dt, ev, this.has[id] ? LOADED : CFG.speed); const e = Math.hypot(p.x, p.z), say = (o) => { this.apply(o); ev.push(o); };
        if (this.done === undefined && p.stun <= 0) { p.dig = !this.has[id] && e < TAKE ? p.dig + dt : 0; if (p.dig > GRAB) { p.dig = 0; say({ t: 'grab', id, at: this.t }); } else if (this.has[id] && e > HOME) say({ t: 'home', id, at: this.t }); }
        for (const s of this.slams) if (this.t >= s.at + WARN && this.t < s.at + WARN + 1 && !s.seen[id]) { s.seen[id] = true; if (p.safe <= 0 && this.lies(s, p)) say({ t: 'ouch', id, n: s.n, at: this.t }); }
      }
      return ev;
    }
    apply(e) {
      if (e.t === 'slam') { if (this.slams[e.n]) return; this.slams[e.n] = { n: e.n, a: e.a, at: e.at, seen: {} }; this.last = e.at; this.p[this.boss].cool = COOL; } else if (e.t === 'grab') this.has[e.id] = true;
      else if (e.t === 'home') { if (!this.has[e.id]) return; this.has[e.id] = false; this.won++; this.by[e.id]++; if (this.won >= NEED && this.done === undefined) this.done = Math.min(TIME, this.t + 1.6); }
      else if (e.t === 'ouch') { this.has[e.id] = false; if (this.mine.includes(e.id)) { const p = this.p[e.id], l = Math.hypot(p.x, p.z) || 1; p.stun = 1; p.safe = 1.7; p.dig = 0; p.kx = p.x / l * 9; p.kz = p.z / l * 9; } } else super.apply(e);
    }
    shove(e) { if (e.to !== this.boss) super.shove(e); }
    score(id) { return id === this.boss ? this.won : this.by[id]; }
    result() { return { winner: this.won >= NEED ? 1 : 0 }; }
    brain(p, dt) {
      p.think -= dt; if (p.id === this.boss) {
        const L = BOSS[this.bots[p.id]]; if (p.think <= 0) { p.think = L.react * (.8 + p.r() * .6); let best = 99; p.prey = null; for (const id of this.teams[1]) { const q = this.p[id], e = Math.hypot(q.x, q.z); if (q.safe > .5 || (e > HOME && !this.has[id])) continue; const w = Math.abs(turn(Math.atan2(q.x, q.z) - p.dir)) * 1.4 + e * .25 - (this.has[id] ? 1.6 : 0) + p.r() * .8; if (w < best) { best = w; p.prey = id; } } p.miss = (p.r() + p.r() - 1) * L.aim; }
        const q = p.prey && this.p[p.prey]; if (!q) return {}; const x = q.x + q.vx * WARN * L.lead, z = q.z + q.vz * WARN * L.lead, a = Math.atan2(x, z) + (p.miss || 0), o = { x: Math.sin(a), z: Math.cos(a) }; if (Math.abs(turn(a - p.dir)) < .12 && p.cool <= 0 && p.r() < dt * L.fire) o.press = true; return o;
      }
      const L = BOTS[this.bots[p.id]], e = Math.hypot(p.x, p.z) || .01, a = Math.atan2(p.x, p.z); if (p.think <= 0) { p.think = L.react * (.7 + p.r() * .6); p.flee = 0; for (const s of this.slams) if (this.t > s.at + .12 && this.t < s.at + WARN && (s.n * 7919 + p.k * 131) % 100 < L.see * 100) { const w = turn(a - s.a); if (Math.abs(w) < Math.PI / 2 && Math.abs(Math.sin(w)) * e < WIDTH + .5) p.flee = Math.sign(w) || 1; } p.wave = (p.r() - .5) * 1.2; }
      const boss = this.p[this.boss], k = this.has[p.id] ? 1 : -1; if (p.flee) { const f = a + p.flee * Math.PI / 2, o = { x: Math.sin(f) + Math.sin(a) * k * .3, z: Math.cos(f) + Math.cos(a) * k * .3 }; if (p.cool <= 0 && p.r() < dt * L.dash * 3) o.press = true; return o; }
      const w = turn(a - boss.dir), side = Math.abs(w) < .7 ? (Math.sign(w) || 1) * 1.1 : p.wave || 0, f = a + side * (e > 3 ? 1 : .3); return { x: Math.sin(a) * k + Math.cos(f) * side * .8 * 1, z: Math.cos(a) * k - Math.sin(f) * side * .8 };
    }
  }

  /* ---------- Image : un récif, la pieuvre au milieu ---------- */
  function view(sim, st) {
    const { scene } = st, d = U.decor(st, { sky: '#3fb4dd', ground: null, props: [['rock', -10.6, -7, 1, -1.6], ['rock', 11, -6.6, .9, -1.6], ['palm', -9.6, -8.6, .9, -1.4], ['palm', 10, -9, 1, -1.4]] }), boss = st.me === sim.boss; d.flat(140, 140, { color: '#1586b8' }, 0, -1.6, 0);
    d.solid([[G.cyl(R + .7, R + 1.1, 1.2, 60), '#f2d08f', [0, -.61, 0]]]); d.disc(R + .6, { map: canvasTex(1024, 1024, (c, S) => { const m = S / 2, k = m / (R + .6); c.fillStyle = '#ffe9b4'; c.fillRect(0, 0, S, S); c.fillStyle = '#5fd0d6'; c.beginPath(); c.arc(m, m, HOME * k, 0, 7); c.fill(); c.fillStyle = '#39b3cb'; c.beginPath(); c.arc(m, m, 4.2 * k, 0, 7); c.fill(); c.fillStyle = '#f7b7d8'; c.beginPath(); c.arc(m, m, TAKE * k, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 7; for (const r of [HOME, 4.2, TAKE]) { c.beginPath(); c.arc(m, m, r * k, 0, 7); c.stroke(); } c.fillStyle = '#ffd98a'; for (let i = 0; i < 40; i++) { c.beginPath(); c.arc(m + Math.cos(i * 2.4) * 6.7 * k, m + Math.sin(i * 2.4) * 6.7 * k, 6 + i % 3 * 4, 0, 7); c.fill(); } }) });
    const skin = '#b04ad8', body = d.add(new THREE.Mesh(bake([[G.sph(1.25, 26, 18), skin, [0, 1.5, 0], [0, 0, 0], [1, 1.15, 1]], [G.cyl(.95, 1.5, .8, 24), skin, [0, .4, 0]], [G.sph(.34, 14, 10), '#ffffff', [-.45, 1.75, 1.02]], [G.sph(.34, 14, 10), '#ffffff', [.45, 1.75, 1.02]], [G.sph(.17, 10, 8), '#2a1a2e', [-.42, 1.72, 1.3]], [G.sph(.17, 10, 8), '#2a1a2e', [.42, 1.72, 1.3]], [G.tor(.3, .06, 14, Math.PI), '#6b1f8f', [0, 1.05, 1.2], [0, 0, Math.PI]], ...[...Array(9)].map((_, i) => [G.sph(.13, 8, 6), '#ffd23f', [Math.sin(i * 1.3) * .9, 2.1 + Math.cos(i * 2) * .3, -.5 - Math.cos(i * 1.3) * .3]])]), d.mat));
    const pearlG = G.sph(.2, 14, 10), pearlM = new THREE.MeshStandardMaterial({ color: '#fff6ff', roughness: .15, metalness: .1, emissive: '#ffb7ec', emissiveIntensity: .25 }), heap = [...Array(NEED)].map((_, i) => { const m = d.add(new THREE.Mesh(pearlG, pearlM), Math.cos(i / NEED * 6.283) * 2.25, .2, Math.sin(i / NEED * 6.283) * 2.25); return m; }), held = Object.fromEntries(sim.teams[1].map((id) => { const m = d.add(new THREE.Mesh(pearlG, pearlM)); m.scale.setScalar(1.7); return [id, m]; }));
    const legs = [...Array(7)].map((_, i) => d.add(new THREE.Mesh(bake([[G.cone(.34, 2.1, 10), '#9a3cc4', [0, .22, 1.4], [Math.PI / 2, 0, 0]], [G.sph(.1, 6, 5), '#ffd0f5', [0, .5, 1.1]], [G.sph(.08, 6, 5), '#ffd0f5', [0, .45, 1.6]]]), d.mat))), LEN = R + .3, armG = bake([[G.cone(.62, LEN, 14), skin, [0, .3, LEN / 2 + .6], [Math.PI / 2, 0, 0]], ...[...Array(6)].map((_, i) => [G.sph(.19 - i * .018, 8, 6), '#ffd0f5', [0, .78 - i * .09, 1.8 + i * .85]])]), arms = [...Array(4)].map(() => { const m = d.add(new THREE.Mesh(armG, d.mat)), f = new THREE.Mesh(new THREE.PlaneGeometry(WIDTH * 2, R + .2), new THREE.MeshBasicMaterial({ color: '#c81e4f', transparent: true, opacity: .45, depthWrite: false })); f.rotation.order = 'YXZ'; f.rotation.x = -Math.PI / 2; scene.add(f); m.visible = f.visible = false; m.rotation.order = 'YXZ'; return { m, f }; }); const sight = new THREE.Mesh(new THREE.PlaneGeometry(.16, R - 1.4), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .7, depthWrite: false })); sight.rotation.order = 'YXZ'; sight.rotation.x = -Math.PI / 2; scene.add(sight); const done = new Set();
    return {
      camera: { look: [0, .2, .35], tilt: .95, halfW: 8.6, halfH: 7.5 },
      event(e) {
        const v = st.pilots[e.id].root.position; if (e.t === 'grab' && e.id === st.me) st.beat(2); if (e.t === 'home') { st.float(e.id, 'Et une !', boss); st.burst({ x: v.x, y: 1.4, z: v.z }, 14, ['#ffffff', '#ffb7ec', '#ffd23f']); if (e.id === st.me) st.beat(3); } if (e.t === 'ouch') { st.float(e.id, 'Splash !', true); st.burst({ x: v.x, y: 1, z: v.z }, 14, ['#ffffff', '#b04ad8']); if (e.id === st.me) { st.shake(.4); st.beat(0, true); } else if (boss) st.beat(3); } if (e.t === 'slam' && boss) st.beat(1);
      },
      update(dt, T) {
        const b = sim.p[sim.boss]; body.rotation.y = b.dir; body.position.y = Math.sin(T * 2.2) * .06; body.scale.set(1 + Math.sin(T * 2.2) * .02, 1 - Math.sin(T * 2.2) * .03, 1 + Math.sin(T * 2.2) * .02); sight.position.set(Math.sin(b.dir) * (R / 2 + .7), .07, Math.cos(b.dir) * (R / 2 + .7)); sight.rotation.y = b.dir; sight.visible = boss && b.cool < .3; legs.forEach((m, i) => { m.rotation.y = i / 7 * 6.283 + Math.sin(T * 1.6 + i) * .16; });
        const live = sim.slams.filter((s) => s && sim.t < s.at + WARN + .45); arms.forEach(({ m, f }, i) => { const s = live[i]; m.visible = f.visible = !!s; if (!s) return; const k = (sim.t - s.at) / WARN, up = k < 1 ? 1.35 * (1 - k * k * k) + .02 : k < 1.5 ? 0 : -(k - 1.5) * .5; m.rotation.set(-up, s.a, 0); f.visible = k < 1; f.position.set(Math.sin(s.a) * (R / 2 + .5), .06, Math.cos(s.a) * (R / 2 + .5)); f.rotation.y = s.a; f.material.opacity = .28 + Math.abs(Math.sin(T * 22)) * .35; if (k >= 1 && !done.has(s.n)) { done.add(s.n); for (const l of [2.5, 4.2, 5.8]) st.burst({ x: Math.sin(s.a) * l, y: .3, z: Math.cos(s.a) * l }, 5, ['#ffffff', '#8fe6f2']); } });
        const n = NEED - sim.won - sim.teams[1].filter((id) => sim.has[id]).length; heap.forEach((m, i) => { m.visible = i < n; });
        sim.ids.forEach((id, i) => { const p = sim.p[id], v = st.pilots[id]; if (id === sim.boss) { st.place(id, 0, 2.75 + body.position.y, 0, b.dir, 0, false); v.root.scale.setScalar(.72); v.hands(...U.HANDS.hold); return; } const has = sim.has[id]; st.place(id, p.x, 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); v.root.visible = !(p.safe > 0 && p.stun <= 0 && Math.sin(T * 30) > .3); v.hands(...(p.dig > .05 ? [[-.3 + Math.sin(T * 22) * .15, .6, .7], [.3 - Math.sin(T * 22) * .15, .6, .7]] : has ? U.HANDS.up : p.stun > 0 ? U.HANDS.sad : U.HANDS.run(Math.sin(T * 13 + i)))); st.tag(id, p.dig > .05 ? '●'.repeat(1 + Math.floor(p.dig / GRAB * 2.9)) : ''); held[id].visible = !!has; held[id].position.set(p.x, 2.95, p.z); });
        const left = NEED - sim.won; st.hint(sim.done !== undefined ? (boss ? 'Toutes tes perles sont parties !' : 'Toutes les perles ! Bravo !') : sim.t < 4.5 ? (boss ? 'Tourne-toi vers eux et tape !' : 'Prends une perle au milieu !') : !boss && sim.has[st.me] && sim.t < 14 ? 'Vite, rapporte-la sur le sable !' : left <= 3 ? (left === 1 ? 'Plus qu\'une perle !' : `Plus que ${left} perles !`) : sim.t > TIME - 10 && sim.t < TIME - 7 ? 'Plus que 10 secondes !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) {
    const p = sim.p[id], ok = U.when(sim, e, x), r = Math.hypot(p.x, p.z); if (e.t === 'slam') return id === sim.boss && ok && e.n === sim.slams.length && Number.isFinite(e.a) && e.at >= sim.last + COOL * .85 ? { t: 'slam', id, n: e.n, a: e.a, at: e.at } : null; if (id === sim.boss) return null;
    if (e.t === 'grab') return ok && !sim.has[id] && r < TAKE + 1.5 * x ? { t: 'grab', id, at: e.at } : null; if (e.t === 'home') return ok && sim.has[id] && r > HOME - 1.5 * x ? { t: 'home', id, at: e.at } : null;
    if (e.t === 'ouch') { const s = Number.isInteger(e.n) && sim.slams[e.n]; return s && ok && e.at >= s.at + WARN - .05 ? { t: 'ouch', id, n: e.n, at: e.at } : null; } return e.to === sim.boss ? null : U.Walk.legal(sim, id, e, x);
  }
  const boss = (r) => r === 0;
  return { id: 'pieuvre', legal, name: 'La Pieuvre', button: (r) => (boss(r) ? 'Taper' : 'Foncer'), stick: true, move: (r) => (boss(r) ? 'tourner' : 'courir'), cool: (sim, id) => sim.p[id].cool / (id === sim.boss ? COOL : CFG.cool), camps: ['La Pieuvre gagne', 'Les Voleurs gagnent'], versus: (sim) => `${sim.won} / ${NEED}`, chip: (sim, id) => (id === sim.boss ? '' : String(sim.by[id])), unit: (n) => `${n} perle${n > 1 ? 's' : ''}`, rules: (r) => (boss(r) ? ['Tu es la pieuvre : garde tes perles !', 'Tourne-toi, puis tape avec ton tentacule.', 'Touché : le voleur perd sa perle.'] : ['Reste un instant au milieu pour prendre une perle.', 'Rapporte-la sur le sable, au bord.', `À trois, il en faut ${NEED}. Évite les bandes rouges !`]), Sim, view, BOTS };
});
