/* Le Géant et les Trois : en haut, un géant lance des pastèques ; en bas, trois grimpeurs veulent sonner la cloche.
   En haut : les règles, testées dans Node. En bas : l'image.
   En ligne : une pastèque est un seul message (qui, où, quand), elle roule donc pareil partout. Chaque grimpeur juge ses propres chocs. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else (root.ZPMinis = root.ZPMinis || {}).geant = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const TIME = 45, HALF = 4.6, BOTTOM = 7, TOP = -7.4, GIANT = -8.6, CLIMB = .9, WALK = 4.6, GSPEED = 5.4, COOL = 1.2, ROLL = 8.4, HOLD = .25, SLIDE = 8, STUN = 1, GRAV = 24, JUMP = 7.8, REST = .5, WIDE = 1.5;
  const BOTS = { tranquille: { dodge: .5, wait: .42, react: .4 }, sport: { dodge: .68, wait: .25, react: .3 }, zinzin: { dodge: .82, wait: 0, react: .1 } };
  const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.teams = [ids.slice(0, 1), ids.slice(1)]; this.giant = ids[0]; this.bots = bots; this.mine = mine; this.time = TIME; this.t = 0; this.melons = []; this.rung = null; this.net = ''; this.p = {}; this.best = {};
      ids.forEach((id, i) => { this.p[id] = { id, x: i ? (i - (ids.length) / 2) * 3 : 0, z: i ? BOTTOM : GIANT, y: 0, vx: 0, vz: 0, vy: 0, air: false, cool: i ? 0 : .8, stun: 0, slide: 0, r: random(seed * 31 + i * 7919 + 5), think: 0, goal: 0, seen: {}, act: null, safe: 0 }; this.best[id] = BOTTOM; });
    }
    get over() { return this.t >= TIME || (this.rung !== null && this.t >= this.rung.at + 2); }
    at(m, t = this.t) { const k = t - m.at - HOLD; return k < 0 ? GIANT + .6 : GIANT + .6 + ROLL * k; } // où est une pastèque
    live() { return this.melons.filter((m) => this.at(m) < BOTTOM + 2.5); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t += dt; const live = this.live(), won = this.rung !== null;
      for (const id of this.mine) {
        const p = this.p[id], inp = won ? {} : this.bots[id] ? this.brain(p, dt, live) : inputs[id] || {}; let x = inp.x || 0, z = inp.z || 0; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } for (const k of ['cool', 'stun', 'slide', 'safe']) p[k] = Math.max(0, p[k] - dt);
        if (id === this.giant) { p.vx += (x * GSPEED - p.vx) * Math.min(1, dt * 14); p.x = Math.max(-HALF, Math.min(HALF, p.x + p.vx * dt)); if (inp.press && p.cool <= 0 && !won) { p.cool = COOL; const e = { t: 'throw', id, n: this.melons.length, x: Math.round(p.x * 100) / 100, at: this.t }; this.apply(e); ev.push(e); } continue; }
        if (p.stun > 0) x = z = 0; if (inp.press && !p.air && p.stun <= 0 && !won) { p.air = true; p.vy = JUMP; ev.push({ t: 'jump', id }); } if (p.air) { p.vy -= GRAV * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = p.vy = 0; p.air = false; } }
        const k = Math.min(1, dt * 14); p.vx += (x * WALK - p.vx) * k; p.vz = p.slide > 0 ? SLIDE / REST : p.vz + (z * (z < 0 ? CLIMB : WALK) - p.vz) * k; p.x += p.vx * dt; p.z = Math.min(BOTTOM, p.z + p.vz * dt); p.x = Math.max(-HALF, Math.min(HALF, p.x)); if (z < 0 && !p.air) this.best[id] = Math.min(this.best[id], p.z);
        for (const o of this.teams[1]) if (o !== id) { const q = this.p[o], dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || .01; if (d < .9) { p.x += (dx || .01) / d * (.9 - d) * .5; p.z = Math.min(BOTTOM, p.z + dz / d * (.9 - d) * .3); } }
        for (const m of live) if (!p.seen[m.n] && Math.abs(this.at(m) - p.z) < .8 && Math.abs(m.x - p.x) < WIDE && p.y < .75 && p.safe <= 0) { const e = { t: 'choc', id, n: m.n }; this.apply(e); ev.push(e); break; }
        if (p.z <= TOP + .3 && !won && this.rung === null) { const e = { t: 'ring', id, at: this.t }; this.apply(e); ev.push(e); }
      }
      return ev;
    }
    apply(e) {
      const p = this.p[e.id]; if (!p) return;
      if (e.t === 'throw') { if (!this.melons.some((m) => m.n === e.n)) this.melons.push({ n: e.n, x: e.x, at: e.at }); }
      else if (e.t === 'choc') { if (p.seen[e.n]) return; p.seen[e.n] = 1; p.hit = this.t; if (this.mine.includes(e.id)) { p.slide = REST; p.stun = STUN; p.safe = STUN + .5; p.act = null; } }
      else if (e.t === 'ring' && e.at <= TIME && (this.rung === null || e.at < this.rung.at)) this.rung = { id: e.id, at: e.at };
    }
    score(id) { return id === this.giant ? this.teams[1].reduce((s, o) => s + Object.keys(this.p[o].seen).length, 0) : Math.round(100 * Math.max(0, Math.min(1, (BOTTOM - Math.min(this.p[id].z, BOTTOM)) / (BOTTOM - TOP - .3)))); }
    result() { return { winner: this.rung === null ? 0 : 1 }; }
    pose(id) { const { x, y, z, vx, vy, vz, air, stun } = this.p[id]; return { x, y, z, vx, vy, vz, air, stun }; }
    setPose(id, pose) { Object.assign(this.p[id], pose); }

    brain(p, dt, live = this.live()) {
      const name = this.bots[p.id], L = BOTS[name], out = {}; p.think -= dt;
      if (p.id === this.giant) {
        if (p.think <= 0) {
          p.think = L.react + p.r() * .2; const l = this.teams[1].map((id) => this.p[id]).sort((a, b) => a.z - b.z), q = l[0];
          if (name === 'tranquille') { if (p.r() < .7) p.goal = p.r() < .75 ? q.x : (p.r() - .5) * 2 * HALF; } else if (name === 'sport') p.goal = q.x + (p.r() - .5) * .8;
          else { const n = l.map((o) => ({ o, v: (o.stun > 0 ? -6 : 0) + (BOTTOM - o.z) - Math.abs(o.x - p.x) * .4 })).sort((a, b) => b.v - a.v)[0].o, k = (n.z - GIANT) / ROLL + HOLD; p.goal = Math.max(-HALF, Math.min(HALF, n.x + n.vx * k * .45)); }
        }
        const x = p.goal - p.x; if (Math.abs(x) > .15) out.x = Math.max(-1, Math.min(1, x * 1.5)); if (p.cool <= 0 && Math.abs(x) < .5) { if (p.hold === undefined) p.hold = L.wait * p.r() * 2; p.hold -= dt; if (p.hold <= 0) { out.press = true; p.hold = undefined; } } return out;
      }
      // Grimpeur : une décision par pastèque dangereuse, éviter (de côté ou en sautant) ou ne pas la voir.
      const m = live.filter((o) => !p.seen[o.n] && this.at(o) < p.z + .5 && Math.abs(o.x - p.x) < WIDE + .25).sort((a, b) => this.at(b) - this.at(a))[0], gap = m ? p.z - this.at(m) : 99;
      if (m && gap < 6.5 && (!p.act || p.act.n !== m.n)) p.act = { n: m.n, good: p.r() < L.dodge, jump: p.r() < .5, dir: Math.abs(p.x) > HALF - 1.4 ? -Math.sign(p.x) : p.x >= m.x ? 1 : -1 };
      out.z = -1; if (p.think <= 0) { p.think = 1 + p.r() * 1.6; p.goal = (p.r() - .5) * 2 * (HALF - .6); } const x = p.goal - p.x; if (Math.abs(x) > .3) out.x = Math.sign(x) * .45;
      if (m && p.act && p.act.n === m.n && p.act.good) { if (p.act.jump) { out.x = 0; if (gap < 2.1) out.press = true; } else if (gap < 5) { out.x = p.act.dir; out.z = -.3; p.goal = p.x; } } return out;
    }
  }

  /* ---------- Image : une grande colline, un géant en haut, une corde de cloches ---------- */
  const RISE = .42, up = (z) => (BOTTOM + 1.5 - z) * RISE;
  function view(sim, st) {
    const { scene } = st, mat = MATTE(), add = (m, x = 0, y = 0, z = 0, to = scene) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; to.add(m); return m; }; scene.background = new THREE.Color('#8fdcff'); const A = Math.atan(RISE);
    const herbe = () => imageTex('herbe', 1024, 1024, (c, w, h) => { c.fillStyle = '#7fb53f'; c.fillRect(0, 0, w, h); }, null, true), ground = add(new THREE.Mesh(new THREE.PlaneGeometry(90, 60), new THREE.MeshLambertMaterial({ map: herbe() })), 0, -.06, 18); ground.rotation.x = -Math.PI / 2; ground.material.map.repeat.set(14, 9); ground.castShadow = false;
    const len = (BOTTOM + 1.5 - TOP) / Math.cos(A), mid = (BOTTOM + 1.5 + TOP) / 2, slope = add(new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2 + 1.4, len), new THREE.MeshLambertMaterial({ map: canvasTex(512, 1024, (c, w, h) => { c.fillStyle = '#f0cf8c'; c.fillRect(0, 0, w, h); for (let i = 0; i < 10; i++) { c.fillStyle = i % 2 ? '#e9c37a' : '#f4d79a'; c.fillRect(0, i * h / 10, w, h / 10); c.fillStyle = '#c99a52'; c.fillRect(0, i * h / 10, w, 7); } let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; c.fillStyle = 'rgba(160,110,50,.35)'; for (let i = 0; i < 70; i++) { c.beginPath(); c.ellipse(r() * w, r() * h, 6 + r() * 8, 4 + r() * 4, 0, 0, 7); c.fill(); } }) })), 0, up(mid), mid); slope.rotation.x = -Math.PI / 2 + A; slope.castShadow = false;
    for (const s of [-1, 1]) { const hill = add(new THREE.Mesh(new THREE.PlaneGeometry(26, len), new THREE.MeshLambertMaterial({ map: herbe() })), s * (HALF + .7 + 13), up(mid) - .04, mid); hill.rotation.x = -Math.PI / 2 + A; hill.material.map.repeat.set(4, 3); hill.castShadow = false; }
    const plat = up(TOP), parts = [[G.round(60, 1, 9, .2), '#6fae38', [0, plat - .52, TOP - 4.5]], [G.round(HALF * 2 + 1.4, .3, 2.6, .1), '#d9a45a', [0, plat - .1, GIANT]]]; for (const s of [-1, 1]) { parts.push([G.cyl(.2, .26, 3.4, 12), '#8f5a2e', [s * (HALF + .5), plat + 1.5, TOP + .1]], [G.sph(.34, 12, 10), '#ffd23f', [s * (HALF + .5), plat + 3.3, TOP + .1]]); for (let i = 0; i < 9; i++) { const z = TOP + 1 + i * 1.75; parts.push([G.cyl(.13, .15, 1.1, 8), '#a9713c', [s * (HALF + .55), up(z) + .4, z]]); if (i) parts.push([G.tube([[s * (HALF + .55), up(z) + .75, z], [s * (HALF + .55), up(z + -1.75) + .75, z - 1.75]], .05, 2), '#fff1d0']); } }
    add(new THREE.Mesh(bake(parts), mat)); for (const [k, x, z, s] of [['mango', -8.5, -2, 1], ['mango', 9, -4, 1.1], ['palm', 8, 4.5, .9], ['fern', -7.2, 4, .8], ['fern', 7, 0, .7], ['palm', -10.5, 2.5, 1]]) { const m = add(new THREE.Mesh(SCENERY[k](), mat), x, up(z), z); m.scale.setScalar(s); } for (const [x, s] of [[-7.5, 1.2], [7.5, 1.3], [-12, 1.1], [12, 1.1]]) { const m = add(new THREE.Mesh(SCENERY.mango(), mat), x, plat, GIANT - 2.8); m.scale.setScalar(s); }
    // La corde de cloches, juste devant le géant : la toucher suffit.
    const bells = new THREE.Group(); scene.add(bells); bells.position.set(0, plat, TOP + .1); bells.add(new THREE.Mesh(bake([[G.tube([[-HALF - .5, 1.5, 0], [0, 1.05, 0], [HALF + .5, 1.5, 0]], .05, 20), '#e8262c']]), mat)); const bellG = bake([[G.cyl(.12, .3, .4, 16), '#ffc21f', [0, -.25, 0]], [G.cyl(.34, .34, .07, 16), '#ffe07a', [0, -.46, 0]], [G.sph(.09, 8, 8), '#8c5a1a', [0, -.52, 0]]]), ring = [-3.4, -1.7, 0, 1.7, 3.4].map((x) => { const m = new THREE.Mesh(bellG, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, emissive: '#7a4a00', emissiveIntensity: .4 })); m.scale.setScalar(x ? 1.15 : 1.7); m.position.set(x, 1.08 + (x / 5) ** 2 * .45, 0); m.castShadow = true; bells.add(m); return m; });
    // Pastèques
    const melonG = bake([[G.sph(1.15, 24, 16), '#2f9e44', [0, 0, 0]], ...[0, 1, 2, 3, 4, 5].map((i) => [G.tor(1.155, .07, 28), i % 2 ? '#1c6b2c' : '#8fe07a', [0, 0, 0], [0, i * Math.PI / 6, 0]]), [G.cyl(.08, .1, .25, 8), '#8f5a2e', [0, 1.2, 0]]]), pool = [...Array(9)].map(() => { const m = add(new THREE.Mesh(melonG, mat)); m.visible = false; return m; }), held = new THREE.Mesh(melonG, mat), crown = new THREE.Mesh(bake([[G.cyl(.42, .38, .26, 20), '#ffc21f', [0, .13, 0]], ...[...Array(6)].map((_, i) => [G.cone(.1, .3, 6), '#ffc21f', [Math.cos(i * 1.047) * .37, .38, Math.sin(i * 1.047) * .37]])]), mat);
    const g = st.pilots[sim.giant]; g.root.scale.setScalar(1.75); crown.position.set(0, .82, 0); g.head.add(crown); held.position.set(0, 2.45, .15); held.scale.setScalar(.5); held.castShadow = true; g.body.add(held); let threw = 9, rang = -1; const hits = {}; for (const id of sim.ids) hits[id] = 9;

    return {
      camera: { look: [0, up(-1) + 1.5, -1], tilt: .3, halfW: 7, halfH: 6.6 },
      event(e) {
        const p = sim.p[e.id], pos = p && { x: p.x, y: up(p.z), z: p.z }; if (e.t === 'throw') threw = 0; if (e.t === 'choc') { hits[e.id] = 0; st.float(e.id, 'Splotch !', true); st.burst(pos, 14, ['#ff4d5e', '#2f9e44', '#ffffff']); if (e.id === st.me) { st.shake(.35); st.beat(0, true); } }
        if (e.t === 'ring') { rang = 0; st.float(e.id, 'Dring !'); st.burst(pos, 30); for (let i = 0; i < 4; i++) setTimeout(() => st.beat(3), i * 170); }
      },
      update(dt, T) {
        threw += dt; if (sim.rung && rang < 0) rang = 0; if (rang >= 0) rang += dt; ring.forEach((m, i) => { m.rotation.z = rang >= 0 ? Math.sin(T * 24 + i) * .6 : Math.sin(T * 2 + i) * .06; });
        const live = sim.live(); pool.forEach((m, i) => { const o = live[i]; m.visible = !!o; if (!o) return; const z = sim.at(o), k = Math.min(1, (sim.t - o.at) / HOLD), top = z < TOP ? plat : up(z); m.position.set(o.x, top + 1.1 + (k < 1 ? 2.2 * (1 - k) + Math.sin(k * Math.PI) * .4 : 0), z); m.rotation.set((z - GIANT) / 1.15, 0, .35); });
        for (const id of sim.ids) {
          const p = sim.p[id], v = st.pilots[id], win = sim.over ? false : sim.rung !== null && id !== sim.giant; hits[id] += dt;
          if (id === sim.giant) { st.place(id, p.x, plat + .05, GIANT, sim.rung ? 0 : p.vx * .06, Math.abs(p.vx) / GSPEED, false); const k = Math.min(1, threw / .3), carry = p.cool < .75 && threw > .45; v.hands(...(sim.rung ? [[-.4, .5, .3], [.4, .5, .3]] : threw < .3 ? [[-.35, 1.9 - k, .3 + k * .6], [.35, 1.9 - k, .3 + k * .6]] : carry ? [[-.45, 1.95, .15], [.45, 1.95, .15]] : [[-.6, .8, .35], [.6, .8, .35]])); held.visible = carry && !sim.rung; continue; }
          const slip = p.stun > 0; st.place(id, p.x, (p.z < TOP ? plat : up(p.z)) + p.y + (win ? Math.abs(Math.sin(T * 9)) * .5 : 0), p.z, win ? 0 : Math.hypot(p.vx, p.vz) > .4 && !slip ? Math.atan2(p.vx, p.vz) : Math.PI, slip ? 0 : Math.hypot(p.vx, p.vz) / 3, slip); if (slip && hits[id] < .7) v.body.rotation.x = -1.1 * Math.sin(Math.min(1, hits[id] / .7) * Math.PI); const s = Math.sin(T * 12); v.hands(...(win || p.air ? [[-.6, 1.9, .1], [.6, 1.9, .1]] : slip ? [[-.7, 1.3, 0], [.7, 1.3, 0]] : [[-.3, 1 + s * .15, .5], [.3, 1 - s * .15, .5]]));
        }
        const boss = st.me === sim.giant, p = sim.p[st.me]; st.hint(sim.rung ? (boss ? 'La cloche a sonné !' : 'La cloche ! Bravo !') : sim.t < 4 ? (boss ? 'Lance tes pastèques sur les trois !' : 'Monte jusqu\'aux cloches !') : !boss && p && p.stun > 0 ? 'Aïe ! Remonte vite !' : boss && Math.min(...sim.teams[1].map((id) => sim.p[id].z)) < -4 ? 'Attention, ils arrivent !' : sim.t > TIME - 10 && sim.t < TIME - 7 ? 'Plus que 10 secondes !' : '');
      },
    };
  }
  // Contrôle du serveur.
  function legal(sim, id, e, x = 1) {
    const at = Number.isFinite(e.at) && e.at >= sim.t - 3 * x && e.at <= sim.t + .6 * x, p = sim.p[id];
    if (e.t === 'jump') return { t: 'jump', id };
    if (e.t === 'throw') { const last = sim.melons[sim.melons.length - 1]; return id === sim.giant && at && e.n === sim.melons.length && Number.isFinite(e.x) && Math.abs(e.x) <= HALF && Math.abs(e.x - p.x) < 1.5 * x && (!last || e.at - last.at >= COOL - .05) ? { t: 'throw', id, n: e.n, x: e.x, at: e.at } : null; }
    if (id === sim.giant) return null; if (e.t === 'choc') return sim.melons.some((m) => m.n === e.n) ? { t: 'choc', id, n: e.n } : null;
    return e.t === 'ring' && at && e.at <= TIME && p.z < TOP + 1 + .8 * x && e.at >= (BOTTOM - TOP) / CLIMB * .95 ? { t: 'ring', id, at: e.at } : null;
  }
  // En plein sur une pastèque, au sol, sans rien dire : le serveur le fait glisser.
  function cheat(sim, id, p, t) { if (id === sim.giant || p.y > .3 || p.stun > 0) return null; const q = sim.p[id], m = sim.live().find((o) => !q.seen[o.n] && t - o.at > .6 && Math.abs(sim.at(o, t) - p.z) < .35 && Math.abs(o.x - p.x) < WIDE * .55); if (!m || (q.hit !== undefined && sim.t - q.hit < STUN + .8)) return null; return { t: 'choc', id, n: m.n }; }
  const boss = (r) => r === 0;
  return { id: 'geant', legal, cheat, grav: GRAV, name: 'Le Géant et les Trois', button: (r) => (boss(r) ? 'Lancer' : 'Sauter'), stick: true, move: (r) => (boss(r) ? 'marcher' : 'grimper'), cool: (sim, id) => (id === sim.giant ? sim.p[id].cool / COOL : 0), camps: ['Le Géant gagne', 'Les Trois gagnent'], chip: () => '', unit: () => '',
    rules: (r) => (boss(r) ? ['Tu es le Géant, en haut !', 'Lance des pastèques sur les trois.', 'Ils ne doivent pas toucher les cloches.'] : ['Grimpe jusqu\'aux cloches, tout en haut.', 'Évite ou saute les pastèques.', 'Si un seul arrive, vous gagnez !']), Sim, view, BOTS };
});
