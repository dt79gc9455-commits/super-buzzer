/* La Lampe et les Ombres : dans un grenier, trois ombres ramassent 5 clochettes ; le porteur de lampe les éclaire pour les renvoyer au départ.
   En haut : les règles, testées dans Node. En bas : l'image.
   En ligne : chaque ombre juge si elle est éclairée ; le serveur vérifie, et n'envoie au porteur que les ombres qu'il peut voir (hide). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else (root.ZPMinis = root.ZPMinis || {}).lampe = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const TIME = 50, HX = 8, HZ = 4.6, NEED = 5, BELLS = 6, HOLD = 2.55, GAP = 5, RANGE = 6, ANGLE = .42, BIG = .85, WIDE = 1, WCOOL = 6, DCOOL = 4, LIT = .95, JAIL = 3, SAFE = 1.2, WALK = 4.2, RUN = 4.3, REACH = .85;
  const TRUNKS = [[-4.2, -1.6, .95], [4.2, -1.6, .95], [0, 1.9, 1], [-4.6, 2.4, .7], [4.6, 2.4, .7], [0, -2.9, .75]], STARTS = [[-7.2, -3.7], [7.2, -3.7], [0, 4], [0, -.6]]; // coffres : ils arrêtent la lumière
  const BOTS = { tranquille: { react: .5, fear: .3, guard: .78, idle: .16 }, sport: { react: .32, fear: .7, guard: .8, idle: .06 }, zinzin: { react: .16, fear: .95, guard: .95, idle: 0 } };
  const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const turnTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  // Distance libre depuis (x, z) dans une direction, jusqu'au premier coffre.
  function ray(x, z, a, max) { const ux = Math.sin(a), uz = Math.cos(a); let d = max; for (const [cx, cz, r] of TRUNKS) { const k = (cx - x) * ux + (cz - z) * uz, h = Math.hypot(cx - x - ux * k, cz - z - uz * k); if (k > 0 && h < r) d = Math.min(d, Math.max(0, k - Math.sqrt(r * r - h * h) + .15)); } return d; }

  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.teams = [ids.slice(0, 1), ids.slice(1)]; this.lamp = ids[0]; this.bots = bots; this.mine = mine; this.time = TIME; this.t = 0; this.net = ''; this.taken = {}; this.picks = []; this.won = null; this.noise = null; this.caught = 0; this.p = {}; const r = random(seed);
      this.bells = []; for (let n = 0; this.bells.length < BELLS && n < 900; n++) { const x = (r() - .5) * 2 * (HX - .8), z = -HZ + .7 + r() * (HZ * 2 - 2.2); if (Math.hypot(x, z + .6) > 1.8 && TRUNKS.every(([a, b, c]) => Math.hypot(a - x, b - z) > c + .75) && STARTS.slice(0, 3).every(([a, b]) => Math.hypot(a - x, b - z) > 2.4) && this.bells.every((o) => Math.hypot(o.x - x, o.z - z) > 2.5 - n / 600)) this.bells.push({ x, z }); }
      ids.forEach((id, i) => { const s = i ? i - 1 : 3; this.p[id] = { id, home: STARTS[s], x: STARTS[s][0], z: STARTS[s][1], vx: 0, vz: 0, dir: i ? Math.PI : 0, cool: 0, dash: 0, wide: 0, lit: 0, jail: 0, safe: 0, gone: false, hold: 0, on: -1, r: random(seed * 31 + i * 7919 + 5), think: 0, goal: null, flee: 0, afraid: null, aim: 0 }; });
    }
    get over() { return this.t >= TIME || (this.won !== null && this.t >= this.won + 1.9); }
    get count() { return Object.keys(this.taken).length; }
    get light() { const p = this.p[this.lamp]; return p.wide > 0 ? BIG : ANGLE; }
    // Deux clochettes à la fois : la suivante apparaît un peu après chaque prise.
    appears(i) { if (i < 2) return 0; const l = this.picks[i - 2]; return l ? l.at + GAP : Infinity; }
    ready(i) { return this.taken[i] === undefined && this.t >= this.appears(i); }
    // Ce point est-il éclairé ? extra : marge, pour montrer une ombre un peu avant qu'elle soit dans la lumière.
    shines(x, z, extra = 0) { const l = this.p[this.lamp], dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz); if (d < 1 + extra) return true; const a = Math.atan2(dx, dz); return d < RANGE + extra && Math.abs(turnTo(l.dir, a)) < this.light + extra * .25 && ray(l.x, l.z, a, d) >= d - .1; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t += dt; const end = this.won !== null;
      for (const id of this.ids) { // ce qui est éclairé se calcule partout ; chacun n'annonce que pour lui
        const p = this.p[id]; for (const k of ['cool', 'dash', 'wide', 'safe']) p[k] = Math.max(0, p[k] - dt); if (p.jail > 0) { p.jail = Math.max(0, p.jail - dt); if (!p.jail) p.safe = SAFE; } if (id === this.lamp || p.gone) { p.lit = 0; continue; } p.lit = p.jail <= 0 && p.safe <= 0 && !end && this.shines(p.x, p.z) ? p.lit + dt : 0;
        const near = p.jail > 0 || end ? -1 : this.bells.findIndex((b, i) => this.ready(i) && Math.hypot(b.x - p.x, b.z - p.z) < REACH); p.hold = near >= 0 && near === p.on ? p.hold + dt : 0; p.on = near;
        const own = this.mine.includes(id); if (own ? p.lit >= LIT : this.net === 'hote' && p.lit >= LIT * 1.9) { const e = { t: 'caught', id, at: this.t }; this.apply(e); ev.push(e); }
      }
      for (const id of this.mine) {
        const p = this.p[id], lamp = id === this.lamp, inp = end || p.jail > 0 ? {} : this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; let x = inp.x || 0, z = inp.z || 0; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } if (l > .15) { const a = Math.atan2(x, z); p.dir = lamp ? p.dir + Math.max(-7 * dt, Math.min(7 * dt, turnTo(p.dir, a))) : a; }
        if (inp.press && p.cool <= 0 && p.jail <= 0 && !end) { p.cool = lamp ? WCOOL : DCOOL; if (lamp) p.wide = WIDE; else p.dash = .3; ev.push({ t: lamp ? 'wide' : 'dash', id }); }
        const k = Math.min(1, dt * 14), v = lamp ? WALK : RUN; if (p.dash > 0) { p.vx = Math.sin(p.dir) * 10; p.vz = Math.cos(p.dir) * 10; } else { p.vx += (x * v - p.vx) * k; p.vz += (z * v - p.vz) * k; } p.x += p.vx * dt; p.z += p.vz * dt; this.wall(p);
        if (!lamp && p.jail <= 0 && !end) { if (p.hold >= HOLD && this.ready(p.on)) { const e = { t: 'pick', id, i: p.on, at: this.t }; this.apply(e); ev.push(e); } }
      }
      return ev;
    }
    wall(p) { p.x = Math.max(-HX + .4, Math.min(HX - .4, p.x)); p.z = Math.max(-HZ + .4, Math.min(HZ - .4, p.z)); for (const [cx, cz, r] of TRUNKS) { const dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz) || .01, m = r + .42; if (d < m) { p.x = cx + dx / d * m; p.z = cz + dz / d * m; } } }
    apply(e) {
      const p = this.p[e.id]; if (!p) return;
      if (e.t === 'pick') { const b = this.bells[e.i], had = this.picks.find((q) => q.i === e.i); if (!b || e.at > TIME) return; if (had) Object.assign(had, { id: e.id, at: e.at }); /* deux ombres au même instant : le serveur a choisi */ else { if (this.won !== null && this.net !== 'ami') return; this.picks.push({ i: e.i, id: e.id, at: e.at }); this.noise = { ...b, at: this.t }; } this.settle(); }
      else if (e.t === 'caught') { if (p.jail > 0 || this.t - (p.last === undefined ? -9 : p.last) < 1) return; p.last = this.t; this.caught++; Object.assign(p, { jail: JAIL, lit: 0, dash: 0, vx: 0, vz: 0, x: p.home[0], z: p.home[1], goal: null, flee: 0 }); }
      else if (e.t === 'wide' && !this.mine.includes(e.id)) p.wide = WIDE;
    }
    settle() { this.picks.sort((a, b) => a.at - b.at); this.taken = {}; for (const q of this.picks) this.taken[q.i] = q.id; const last = this.picks[NEED - 1]; this.won = last ? last.at : null; }
    // En ligne : la liste du serveur. Une prise d'ici qu'il n'a pas reconnue au bout d'une seconde est annulée.
    world() { return { n: this.picks.map((q) => q.i).join() }; }
    setWorld(w, s) { if (s === null) return; const ok = w.n.split(','), keep = this.picks.filter((q) => q.at > s - 1.2 || ok.includes(String(q.i))); if (keep.length < this.picks.length) { this.picks = keep; this.settle(); } }
    score(id) { return id === this.lamp ? this.caught : Object.values(this.taken).filter((o) => o === id).length; }
    result() { return { winner: this.won === null ? 0 : 1 }; }
    pose(id) { const { x, z, vx, vz, dir } = this.p[id]; return { x, z, vx, vz, dir }; }
    setPose(id, pose) { const p = this.p[id]; Object.assign(p, pose); if (p.jail > 0) { p.x = p.home[0]; p.z = p.home[1]; } this.wall(p); }

    brain(p, dt) {
      const name = this.bots[p.id], L = BOTS[name], out = {}; p.think -= dt; const go = (x, z) => { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || .01; let a = Math.atan2(dx, dz); if (ray(p.x, p.z, a, Math.min(d, 2)) < Math.min(d, 2) - .05) { for (const k of [.5, -.5, .9, -.9, 1.3, -1.3]) if (ray(p.x, p.z, a + k, 2) >= 1.95) { a += k; break; } } out.x = Math.sin(a); out.z = Math.cos(a); return d; }, left = this.bells.filter((_, i) => this.ready(i));
      if (p.id === this.lamp) { // il ne sait que ce qu'il éclaire et ce qu'il entend
        const seen = this.teams[1].map((id) => this.p[id]).filter((q) => q.jail <= 0 && !q.gone && this.shines(q.x, q.z)).sort((a, b) => b.lit - a.lit)[0];
        if (seen) { p.prey = { x: seen.x + seen.vx * .2, z: seen.z + seen.vz * .2, at: this.t }; if (p.cool <= 0 && seen.lit > .12 && name !== 'tranquille') out.press = true; else if (p.cool <= 0 && p.r() < dt * 1.5) out.press = true; }
        if (p.prey && this.t - p.prey.at < (name === 'zinzin' ? .8 : .45)) { const d = Math.hypot(p.prey.x - p.x, p.prey.z - p.z); go(p.prey.x, p.prey.z); if (d < 1.6) { out.x *= .2; out.z *= .2; } return out; }
        if (p.think <= 0 || !p.goal || Math.hypot(p.goal[0] - p.x, p.goal[1] - p.z) < 1.3) {
          p.think = 1.2 + p.r() * 1.6; const heard = this.noise && this.t - this.noise.at < 2.6; let q = null; if (name === 'sport' && heard && p.r() < .5) q = this.noise; else if (p.r() < L.guard) { const l = left.slice().sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z)); q = l[Math.floor(p.r() * Math.min(4, l.length))]; } p.goal = q ? [q.x, q.z] : [(p.r() - .5) * 2 * (HX - 1), (p.r() - .5) * 2 * (HZ - 1)];
        }
        go(p.goal[0], p.goal[1]); return out;
      }
      // Ombre : la clochette la plus proche, en fuyant la lumière avec un temps de réaction.
      const l = this.p[this.lamp], dx = p.x - l.x, dz = p.z - l.z, d = Math.hypot(dx, dz) || .01, near = d < RANGE + .8 && Math.abs(turnTo(l.dir, Math.atan2(dx, dz))) < this.light + .28 && this.shines(p.x, p.z, .6);
      if (near) { if (p.afraid === null) p.afraid = p.r() < L.fear ? L.react * (.7 + p.r() * .6) : L.react * 3.2; p.afraid -= dt; if (p.afraid <= 0) { p.flee = .55; if (p.lit > .25 && p.cool <= 0) out.press = true; } } else p.afraid = null;
      if (p.flee > 0) { p.flee -= dt; const s = turnTo(l.dir, Math.atan2(dx, dz)) >= 0 ? 1 : -1, a = l.dir + s * 1.5; let x = Math.sin(a) + dx / d * .5, z = Math.cos(a) + dz / d * .5; if (Math.abs(p.x + x) > HX - .5) { x = 0; z = Math.sign(z) || 1; } if (Math.abs(p.z + z) > HZ - .5) { z = 0; x = Math.sign(x) || 1; } go(p.x + x * 3, p.z + z * 3); p.goal = null; return out; }
      if (p.think <= 0 || !p.goal || !this.ready(p.goal)) { p.think = .8 + p.r() * .8; p.rest = p.r() < L.idle; let best = 99; p.goal = null; this.bells.forEach((b, i) => { if (!this.ready(i)) return; const v = Math.hypot(b.x - p.x, b.z - p.z) + p.r() * 2 + (this.shines(b.x, b.z, .4) ? 7 * L.fear : 0) + (this.teams[1].some((id) => id !== p.id && this.p[id].goal === i) ? 3 : 0); if (v < best) { best = v; p.goal = i; } }); }
      if (p.goal !== null && !p.rest) { const b = this.bells[p.goal]; if (Math.hypot(b.x - p.x, b.z - p.z) > .4) go(b.x, b.z); } return out;
    }
  }

  /* ---------- Image : un grenier au clair de lune. Pénombre, jamais noir. ---------- */
  function view(sim, st) {
    const { scene } = st, mat = MATTE(), add = (m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }, boss = st.me === sim.lamp; scene.background = new THREE.Color('#1c1f4a');
    for (const l of scene.children) { if (l.isHemisphereLight) { l.intensity = 1.3; l.color.set('#9fb4ff'); l.groundColor.set('#4a3a72'); } if (l.isDirectionalLight) { l.intensity = 1.25; l.color.set('#b9c8ff'); } }
    const floor = add(new THREE.Mesh(new THREE.PlaneGeometry(HX * 2, HZ * 2), new THREE.MeshLambertMaterial({ map: canvasTex(1024, 640, (c, w, h) => { for (let i = 0; i < 10; i++) { c.fillStyle = ['#a9774a', '#9c6c42', '#b17e50'][i % 3]; c.fillRect(0, i * h / 10, w, h / 10); c.fillStyle = '#6d4527'; c.fillRect(0, i * h / 10, w, 4); for (let k = 0; k < 3; k++) c.fillRect((k * 380 + i * 170) % w, i * h / 10, 4, h / 10); } }) }))); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
    const B = [[G.round(HX * 2 + 1, .5, .5, .1), '#6b4528', [0, .1, HZ + .25]], [G.round(HX * 2 + 1, 4.6, .5, .1), '#7d5535', [0, 2.1, -HZ - .25]], [G.round(.5, .9, HZ * 2 + 1, .1), '#6b4528', [-HX - .25, .3, 0]], [G.round(.5, .9, HZ * 2 + 1, .1), '#6b4528', [HX + .25, .3, 0]]]; for (let i = -4; i <= 4; i++) B.push([G.box(.12, 4.2, .1), '#5f3d23', [i * 1.9, 2.2, -HZ + .03]]); for (const x of [-5.5, 5.5]) B.push([G.round(1.5, .14, .8, .04), '#8f633d', [x, 2.6, -HZ + .35]], [G.cyl(.22, .28, .6, 14), '#ff7a59', [x - .4, 2.95, -HZ + .35]], [G.sph(.3, 14, 10), '#4fc1b0', [x + .35, 2.93, -HZ + .35]]); add(new THREE.Mesh(bake(B), mat));
    const moon = new THREE.Mesh(new THREE.CircleGeometry(1.05, 36), new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (c, S) => { c.fillStyle = '#4a63c9'; c.fillRect(0, 0, S, S); c.fillStyle = '#fff6cf'; c.beginPath(); c.arc(140, 110, 56, 0, 7); c.fill(); c.fillStyle = '#fff'; for (const [x, y] of [[50, 60], [70, 190], [200, 200], [210, 60], [40, 130]]) c.fillRect(x, y, 7, 7); c.strokeStyle = '#5f3d23'; c.lineWidth = 16; c.beginPath(); c.moveTo(128, 0); c.lineTo(128, S); c.moveTo(0, 128); c.lineTo(S, 128); c.stroke(); }) })); moon.position.set(0, 2.9, -HZ + .05); scene.add(moon); const frame = add(new THREE.Mesh(bake([[G.tor(1.08, .12, 36), '#c98f55', [0, 0, 0]]]), mat), 0, 2.9, -HZ + .08); frame.castShadow = false;
    // Coffres, cartons et malles rondes
    const chest = []; TRUNKS.forEach(([x, z, r], i) => { const c = ['#c4553d', '#3d7fc4', '#8a5bc9', '#d09a3a', '#3fa06a', '#c4553d'][i]; chest.push([G.cyl(r, r, 1.15, 26), c, [x, .58, z]], [G.cyl(r + .06, r + .06, .16, 26), '#f0d9a8', [x, 1.1, z]], [G.cyl(r + .04, r + .04, .12, 26), '#f0d9a8', [x, .12, z]], [G.sph(r * .94, 22, 10), c, [x, 1.1, z], [0, 0, 0], [1, .32, 1]], [G.round(.3, .36, .1, .04), '#ffd23f', [x, .95, z + r + .03]]); }); add(new THREE.Mesh(bake(chest), mat));
    const homes = st.TEAM && sim.teams[1].map((id) => { const [x, z] = sim.p[id].home, m = new THREE.Mesh(new THREE.RingGeometry(.72, .86, 32), new THREE.MeshBasicMaterial({ color: '#c9b6ff', transparent: true, opacity: .55, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(x, .03, z); scene.add(m); return m; });
    const bellG = bake([[G.cyl(.14, .36, .46, 18), '#ffc21f', [0, .32, 0]], [G.cyl(.4, .4, .08, 18), '#fff0a8', [0, .08, 0]], [G.tor(.12, .04, 14), '#fff0a8', [0, .62, 0]]]), bells = sim.bells.map((b) => { const m = add(new THREE.Mesh(bellG, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#ffb300', emissiveIntensity: .55 })), b.x, .1, b.z); return m; });
    // La lumière : un éventail posé au sol, coupé par les coffres. Bien moins lourd qu'une vraie lampe.
    const RAYS = 44, geo = new THREE.BufferGeometry(), pos = new Float32Array((RAYS + 2) * 3), col = new Float32Array((RAYS + 2) * 4), idx = []; for (let i = 1; i <= RAYS; i++) idx.push(0, i, i + 1); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.setIndex(idx); const beam = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); beam.frustumCulled = false; beam.position.y = .06; scene.add(beam);
    const torch = new THREE.Mesh(bake([[G.cyl(.1, .1, .5, 14), '#e8262c', [0, 0, 0], [Math.PI / 2, 0, 0]], [G.cyl(.2, .12, .22, 18), '#ffd23f', [0, 0, .34], [Math.PI / 2, 0, 0]], [G.cyl(.18, .18, .03, 18), '#ffffff', [0, 0, .46], [Math.PI / 2, 0, 0]]]), mat); torch.position.set(.3, .98, .78); st.pilots[sim.lamp].body.add(torch); st.pilots[sim.lamp].hands([-.35, .9, .4], [.3, .95, .6]);
    const point = new THREE.Mesh(bake([[G.cone(.34, .7, 3), '#ffd23f', [0, 0, 1.5], [Math.PI / 2, 0, 0], [1, 1, .4]]]), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthTest: false })); point.visible = false; scene.add(point); let wide = ANGLE, heard = 9; const fade = {}; for (const id of sim.ids) fade[id] = 1;

    return {
      camera: { look: [0, .5, -.1], tilt: .98, halfW: 9, halfH: 5.5 },
      event(e) {
        const p = sim.p[e.id]; if (e.t === 'pick') { const b = sim.bells[e.i]; st.burst({ x: b.x, y: .4, z: b.z }, 14, ['#ffd23f', '#ffffff']); heard = 0; st.beat(3); if (!boss) st.float(e.id, 'Ding !'); }
        if (e.t === 'caught') { st.float(e.id, 'Vu !', e.id === st.me); st.burst({ x: p.home[0], y: .4, z: p.home[1] }, 8, ['#c9b6ff', '#ffffff']); if (e.id === st.me) { st.shake(.3); st.beat(0, true); } else if (boss) st.beat(2); }
      },
      update(dt, T) {
        const l = sim.p[sim.lamp]; wide += (sim.light - wide) * Math.min(1, dt * 14); heard += dt; pos[0] = l.x + Math.sin(l.dir) * .5; pos[1] = 0; pos[2] = l.z + Math.cos(l.dir) * .5; col.set([1, .86, .42, .75], 0); for (let i = 0; i <= RAYS; i++) { const a = l.dir - wide + 2 * wide * i / RAYS, d = ray(l.x, l.z, a, RANGE), k = (i + 1) * 3; pos[k] = Math.max(-HX, Math.min(HX, l.x + Math.sin(a) * d)); pos[k + 1] = 0; pos[k + 2] = Math.max(-HZ, Math.min(HZ, l.z + Math.cos(a) * d)); col.set([1, .8, .35, .5 - .32 * d / RANGE], (i + 1) * 4); } geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
        bells.forEach((m, i) => { m.visible = sim.ready(i); const k = Math.min(1, (sim.t - sim.appears(i)) * 3), on = sim.ids.some((id) => sim.p[id].on === i && (!boss || st.pilots[id].root.visible)); m.scale.setScalar(Math.max(.01, k) * (on ? 1.15 : 1)); if (on) { m.rotation.z = Math.sin(T * 30) * .35; m.position.y = .2; return; } m.position.y = .1 + Math.abs(Math.sin(T * 2.4 + i)) * .12; m.rotation.z = Math.sin(T * 5 + i * 2) * .14; });
        for (const id of sim.ids) {
          const p = sim.p[id], v = st.pilots[id], lamp = id === sim.lamp, win = sim.won !== null ? !lamp : false; let show = 1; if (boss && !lamp && p.jail <= 0 && sim.won === null) show = !p.gone && (p.safe > 0 ? Math.hypot(p.x - l.x, p.z - l.z) < 2 : sim.shines(p.x, p.z, .15)) ? 1 : 0; fade[id] = show ? Math.min(1, fade[id] + dt * 9) : Math.max(0, fade[id] - dt * 6);
          v.root.visible = fade[id] > .05; st.place(id, p.x, win ? Math.abs(Math.sin(T * 9)) * .5 : p.jail > 0 ? Math.sin(T * 3) * .05 : 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / RUN, p.jail > 0); v.root.scale.setScalar(Math.max(.05, fade[id])); if (!lamp) { const s = Math.sin(T * 13 + p.home[0]); v.hands(...(win ? [[-.6, 1.9, .2], [.6, 1.9, .2]] : p.lit > 0 ? [[-.42, 1.72, .42], [.42, 1.72, .42]] : [[-.4, 1.05 + s * .1, .5], [.4, 1.05 - s * .1, .5]])); st.tag(id, v.root.visible && p.lit > .05 ? '!'.repeat(1 + Math.min(2, Math.floor(p.lit * 3))) : v.root.visible && p.hold > 0 ? '●'.repeat(Math.min(3, 1 + Math.floor(p.hold / HOLD * 3))) + '○'.repeat(Math.max(0, 2 - Math.floor(p.hold / HOLD * 3))) : p.jail > 0 && id === st.me ? String(Math.ceil(p.jail)) : '', p.lit > 0 ? 'bad' : ''); }
        }
        point.visible = boss && !!sim.noise && heard < 2.4; if (point.visible) { point.position.set(l.x, 1.1, l.z); point.rotation.y = Math.atan2(sim.noise.x - l.x, sim.noise.z - l.z); point.material.opacity = Math.min(1, (2.4 - heard) * 2) * (.7 + Math.sin(T * 14) * .3); }
        const p = sim.p[st.me], n = NEED - sim.count; st.hint(sim.won !== null ? (boss ? 'Elles ont tout ramassé !' : 'Toutes les clochettes ! Bravo !') : sim.t < 4.5 ? (boss ? 'Garde une ombre 1 seconde dans ta lumière !' : 'Décroche les clochettes !') : !boss && p && p.jail > 0 ? 'Repéré ! Tu repars dans un instant' : !boss && p && p.lit > .1 ? 'Sors de la lumière !' : boss && heard < 2.4 ? 'Ding ! Ça vient de là !' : n === 1 ? 'Plus qu\'une clochette !' : sim.t > TIME - 10 && sim.t < TIME - 7 ? 'Plus que 10 secondes !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) {
    const at = Number.isFinite(e.at) && e.at >= sim.t - 3 * x && e.at <= sim.t + .6 * x, p = sim.p[id], lamp = id === sim.lamp;
    if (e.t === 'wide') return lamp ? { t: 'wide', id } : null; if (lamp) return null; if (e.t === 'dash') return { t: 'dash', id }; if (e.t === 'caught') return at ? { t: 'caught', id, at: e.at } : null;
    const b = e.t === 'pick' && Number.isInteger(e.i) && sim.bells[e.i]; return b && at && sim.taken[e.i] === undefined && p.jail <= 0 && e.at >= sim.appears(e.i) + HOLD - .05 && Math.hypot(b.x - p.x, b.z - p.z) < 2 * x ? { t: 'pick', id, i: e.i, at: e.at } : null;
  }
  // Au porteur, on n'envoie pas la place des ombres qu'il ne peut pas voir.
  function hide(sim, viewer, id) { const p = sim.p[id]; return viewer === sim.lamp && id !== sim.lamp && p.jail <= 0 && sim.won === null && !sim.shines(p.x, p.z, 1.3); }
  const boss = (r) => r === 0;
  return { id: 'lampe', legal, hide, name: 'La Lampe et les Ombres', button: (r) => (boss(r) ? 'Éclairer' : 'Filer'), verb: (r) => (boss(r) ? 'lumière plus large' : 'filer'), stick: true, cool: (sim, id) => sim.p[id].cool / (id === sim.lamp ? WCOOL : DCOOL), camps: ['Le porteur de lampe gagne', 'Les Ombres gagnent'], chip: () => '', versus: (sim) => `${sim.count} / ${NEED}`, unit: () => '', NEED,
    rules: (r) => (boss(r) ? ['Ta lampe éclaire devant toi.', 'Une ombre éclairée 1 seconde repart au début.', 'Empêche-les de prendre 5 clochettes !'] : ['Reste sur une clochette pour la décrocher.', 'Éclairé 1 seconde : tu repars au début.', '5 clochettes à vous trois : gagné !']), Sim, view, BOTS };
});
