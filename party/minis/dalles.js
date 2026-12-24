/* Dalles Fondantes : rester debout sur des dalles de glace qui cèdent sous les pieds. En haut : les règles, testées dans Node. En bas : l'image.
   Une dalle touchée tombe après 0,8 s, puis regèle. À partir de 40 s, plus rien ne regèle et le bord s'écroule, anneau après anneau.
   En ligne : chaque appareil décide de la chute de ses pilotes et envoie ses pas (touch) et ses chutes (fall). Le classement vient des heures de chute. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else (root.ZPMinis = root.ZPMinis || {}).dalles = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const RINGS = 5, SIZE = .9, GAP = SIZE * Math.sqrt(3), SPEED = 4.9, JUMP = 6.6, GRAV = 21, HOLD = .8, LATE = 40, WARN = 1, TIME = 60, START = 2.5; // START : la glace tient bon le temps de se repérer
  const BOTS = { tranquille: { react: .7, see: 1, miss: .15, wait: .1, hurry: .12, edge: .03 }, sport: { react: .4, see: 2, miss: .07, wait: .25, hurry: .24, edge: .08 }, zinzin: { react: .25, see: 4, miss: .03, wait: .32, hurry: .42, edge: .5 } }; // réaction, dalles prévues d'avance, sauts ratés, patience sur une dalle, temps restant qui les fait partir, peur du bord à la fin
  const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const GRID = []; for (let q = -RINGS; q <= RINGS; q++) for (let r = -RINGS; r <= RINGS; r++) if (Math.abs(q + r) <= RINGS) GRID.push({ i: GRID.length, q, r, ring: Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r)), x: GAP * (q + r / 2), z: SIZE * 1.5 * r });
  const near = (g, d) => GRID.filter((h) => { const k = Math.hypot(h.x - g.x, h.z - g.z) / GAP; return k > .1 && k < d; }).map((h) => h.i); GRID.forEach((g) => { g.next = near(g, 1.1); g.far = near(g, 2.1).filter((i) => !g.next.includes(i)); });

  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.bots = bots; this.mine = mine; this.time = TIME; this.t = 0; this.falls = {}; this.end = Infinity; const r = random(seed);
      this.tiles = GRID.map((g) => ({ c: Infinity, doom: LATE + (RINGS - g.ring) * 3.2 + .6 + r() * 2.2 })); // c : heure du premier pas ; doom : heure où elle s'écroule seule
      this.p = {}; ids.forEach((id, i) => { const a = (i + .5) / ids.length * 6.2832, g = GRID[this.nearest(Math.cos(a) * 4.6, Math.sin(a) * 4.6)]; this.p[id] = { id, x: g.x, z: g.z, y: 0, vx: 0, vz: 0, vy: 0, dir: Math.atan2(-g.x, -g.z), air: false, want: 0, lost: false, r: random(seed * 31 + i * 7919 + 5), goal: null, hop: false, stay: 0, look: 0 }; });
    }
    get over() { return this.t >= this.end || this.t >= TIME; }
    out(id) { return this.falls[id] !== undefined; }
    regrow(c) { return c + HOLD + 3 + c / 10; } // regèle de plus en plus tard
    // 0 : solide ; 0 à 1 : fissurée ; 1 : tombée
    state(i, t = this.t) { const g = this.tiles[i]; if (t >= g.doom) return 1; let k = Math.max(0, 1 - (g.doom - t) / WARN); if (t >= g.c) { const back = this.regrow(g.c); if (t < g.c + HOLD) k = Math.max(k, .01 + (t - g.c) / HOLD * .98); else if (t < back || back > LATE) return 1; } return k; }
    nearest(x, z) { let b = 0, d = 1e9; for (const g of GRID) { const l = (g.x - x) ** 2 + (g.z - z) ** 2; if (l < d) { d = l; b = g.i; } } return b; }
    under(x, z) { let b = -1, d = (GAP * .5 + .3) ** 2; for (const g of GRID) { const l = (g.x - x) ** 2 + (g.z - z) ** 2; if (l < d && this.state(g.i) < 1) { d = l; b = g.i; } } return b; } // un peu de marge au bord

    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t += dt;
      for (const id of this.mine) if (!this.out(id)) {
        const p = this.p[id], inp = p.lost ? {} : this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; let x = inp.x || 0, z = inp.z || 0; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } if (l > .15) p.dir = Math.atan2(x, z);
        const k = Math.min(1, dt * (p.air ? 9 : 16)); p.vx += (x * SPEED - p.vx) * k; p.vz += (z * SPEED - p.vz) * k; p.want = inp.press ? .14 : Math.max(0, p.want - dt);
        if (!p.air && !p.lost && p.want > 0) { p.vy = JUMP; p.air = true; p.want = 0; ev.push({ t: 'jump', id }); }
        p.x += p.vx * dt; p.z += p.vz * dt; if (p.air || p.lost) { p.vy -= GRAV * dt; p.y += p.vy * dt; }
        for (const o of this.ids) if (o !== id && !this.out(o)) { const q = this.p[o], dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || .01; if (d < .8 && Math.abs(p.y - q.y) < 1) { p.x += dx / d * (.8 - d) * .4; p.z += dz / d * (.8 - d) * .4; } }
        if (!p.lost && p.y <= 0 && p.vy <= 0) { const i = this.under(p.x, p.z); if (i < 0) { p.lost = true; p.air = false; } else { if (p.air) ev.push({ t: 'land', id }); p.air = false; p.y = p.vy = 0; const c = this.tiles[i].c; if (this.t > START && !(this.t >= c && this.t < this.regrow(c))) { const e = { t: 'touch', i, at: this.t }; this.apply(e); ev.push(e); } } }
        if (p.y < -2.2) { const e = { t: 'fall', id, at: this.t }; this.apply(e); ev.push(e); }
      }
      return ev;
    }
    apply(e) {
      if (e.t === 'touch' && this.tiles[e.i]) { const g = this.tiles[e.i]; if (g.c === Infinity || e.at < g.c || e.at >= this.regrow(g.c)) g.c = e.at; }
      else if (e.t === 'fall' && this.p[e.id] && !this.out(e.id)) { this.falls[e.id] = e.at; const left = this.ids.filter((id) => !this.out(id)).length; if (left <= 1) this.end = Math.min(TIME, Math.max(...Object.values(this.falls)) + (left ? 1 : .8)); }
    }
    score(id) { return Math.floor(this.out(id) ? this.falls[id] : this.t); }
    result() { // 3 centièmes d'écart au plus : ex aequo
      const at = (id) => (this.out(id) ? this.falls[id] : Infinity), sorted = this.ids.slice().sort((a, b) => at(a) - at(b)), scores = {}; let n = 0; sorted.forEach((id, i) => { if (i && at(id) - at(sorted[i - 1]) >= .034) n++; scores[id] = n; }); return { scores };
    }
    pose(id) { const { x, y, z, vx, vz, vy, dir, lost, air } = this.p[id]; return { x, y, z, vx, vz, vy, dir, lost, air }; }
    setPose(id, pose) { Object.assign(this.p[id], pose); }

    /* Robot : choisit la dalle suivante en regardant quelques dalles plus loin. Il voit une fissure avec son temps de réaction. */
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], ok = (i) => this.state(i) === 0 || (this.state(i) < 1 && this.t - this.tiles[i].c < L.react && this.t < this.tiles[i].doom - WARN + L.react), here = this.nearest(p.x, p.z), out = {};
      if (p.goal !== null && !p.air) { const s = this.state(p.goal); if (p.goal !== here && (s === 1 || (s > 0 && !ok(p.goal)))) p.goal = null; }
      const g = p.goal === null ? null : GRID[p.goal], there = g && (Math.hypot(g.x - p.x, g.z - p.z) < .3 || (p.on = p.goal === here && !p.air ? (p.on || 0) + dt : 0) > .2);
      if (!p.air && (!g || there)) {
        if (there && !p.stayed) { p.stay = L.wait * (.7 + p.r() * .6); p.stayed = true; } p.stay -= dt; const c = this.tiles[here].c; if (this.state(here) > 0 && c + HOLD - this.t < L.hurry) p.stay = 0;
        if (!g || p.stay <= 0) {
          const open = (i, depth, seen) => { let best = 0, n = 0; for (const j of GRID[i].next) if (!seen.includes(j) && ok(j)) { n++; if (depth > 1) best = Math.max(best, open(j, depth - 1, seen.concat(j))); } return (n ? 1 : 0) + n * .06 + best; };
          const worth = (i, cost) => open(i, L.see, [here, i]) + p.r() * .5 - cost - GRID[i].ring * (this.t > LATE - 4 ? L.edge : .03) - (this.ids.some((o) => o !== p.id && !this.out(o) && Math.hypot(this.p[o].x - GRID[i].x, this.p[o].z - GRID[i].z) < 1.3) ? .8 : 0);
          let best = -1e9, goal = null, hop = false; for (const i of GRID[here].next) if (ok(i)) { const v = worth(i, 0); if (v > best) { best = v; goal = i; hop = false; } } for (const i of GRID[here].far) if (ok(i)) { const v = worth(i, .9); if (v > best) { best = v; goal = i; hop = true; } }
          if (goal !== null) { p.goal = goal; p.stayed = false; p.on = 0; if (hop) { p.dir = Math.atan2(GRID[goal].x - p.x, GRID[goal].z - p.z); out.press = p.r() >= L.miss; } }
        }
      }
      // Plus nulle part où aller : dernier saut pour gagner un instant, plus ou moins bien placé.
      const s = this.state(here); if (!p.air && (p.goal === null || p.goal === here) && s > 0) { if (!p.last) p.last = .72 + p.r() * L.miss * 3; if (s > p.last) { out.press = true; p.last = 0; } }
      if (p.goal !== null) { const h = GRID[p.goal], dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || .01, s = Math.min(1, d * 3) / d; out.x = dx * s; out.z = dz * s; } return out;
    }
  }

  /* ---------- Image ---------- */
  function view(sim, st) {
    const { scene } = st, mat = MATTE(), add = (m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }; scene.background = new THREE.Color('#0d84b8');
    let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, waves = canvasTex(256, 256, (c, w, h) => { c.fillStyle = '#1492c6'; c.fillRect(0, 0, w, h); c.strokeStyle = '#8fe4ff'; c.lineWidth = 3; for (let i = 0; i < 22; i++) { c.globalAlpha = .15 + rnd() * .3; const x = rnd() * 220, y = 10 + rnd() * 236; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 14, y - 8, x + 28, y); c.stroke(); } c.globalAlpha = 1; }, true); waves.repeat.set(10, 10);
    const sea = add(new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshLambertMaterial({ map: waves })), 0, -2.3, 0); sea.rotation.x = -Math.PI / 2; sea.castShadow = false;
    for (const [k, x, z, s] of [['ice', -13, -7, 1.5], ['ice', 13.5, -8, 1.7], ['ice', -15, 3, 1.1], ['ice', 15.5, 2.5, 1.2], ['snowman', -9.8, -10.5, .9], ['ice', 8, -13, 1.6], ['ice', -4, -14.5, 1.3]]) { const floe = add(new THREE.Mesh(G.cyl(2.3 * s, 2.6 * s, .9, 9), new THREE.MeshLambertMaterial({ color: '#eefaff' })), x, -2.1, z), m = add(new THREE.Mesh(SCENERY[k](), mat), x, -1.7, z); m.scale.setScalar(s * .8); floe.rotation.y = x; }

    // Deux couches : le bloc de glace, puis les fissures dessinées par-dessus.
    const hex = bake([[G.cyl(SIZE * .97, SIZE * .9, .5, 6), '#ffffff', [0, -.25, 0]]]), N = GRID.length, ice = new THREE.InstancedMesh(hex, new THREE.MeshStandardMaterial({ roughness: .28, vertexColors: true, emissive: '#1d5f86', emissiveIntensity: .22 }), N); ice.castShadow = ice.receiveShadow = true; ice.frustumCulled = false; scene.add(ice);
    const top = new THREE.CircleGeometry(SIZE * .92, 6, Math.PI / 6); top.rotateX(-Math.PI / 2); const cracks = [0, 1].map((heavy) => { const t = canvasTex(256, 256, (c, S) => { c.clearRect(0, 0, S, S); c.strokeStyle = '#0d3f66'; c.lineCap = 'round'; for (let i = 0; i < (heavy ? 9 : 5); i++) { let a = i / (heavy ? 9 : 5) * 6.2832 + .3, x = S / 2, y = S / 2; c.lineWidth = heavy ? 12 : 8; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 4; k++) { a += (rnd() - .5) * 1.2; x += Math.cos(a) * (heavy ? 30 : 22); y += Math.sin(a) * (heavy ? 30 : 22); c.lineTo(x, y); } c.stroke(); } }), m = new THREE.InstancedMesh(top, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), N); m.frustumCulled = false; scene.add(m); return m; });
    const o = new THREE.Object3D(), col = new THREE.Color(), tint = GRID.map((g) => ((g.q - g.r + 99) % 3 === 0 ? '#c4ecff' : (g.q - g.r + 99) % 3 === 1 ? '#a9e0fb' : '#dcf6ff')), sink = new Float32Array(N), buoy = {}; let order = 0;
    const ringGeo = bake([...Array(8)].map((_, i) => [new THREE.TorusGeometry(1.05, .3, 10, 6, Math.PI / 4), i % 2 ? '#ffffff' : '#ff5a3c', [0, 0, 0], [Math.PI / 2, 0, i * Math.PI / 4]]));

    return {
      camera: { look: [0, -.4, 1.1], tilt: .98, halfW: 10, halfH: 7.7 },
      event(e) {
        if (e.t === 'jump') st.pilots[e.id].hop = 1; if (e.t !== 'fall') return; const p = sim.p[e.id]; st.burst({ x: p.x, y: -2.6, z: p.z }, 18, ['#ffffff', '#9fe8ff', '#4fc4e8']); st.float(e.id, 'Plouf !', true); if (e.id === st.me) st.shake(.3);
        const n = order++, m = add(new THREE.Mesh(ringGeo, PAINT())); buoy[e.id] = { m, x: (n % 2 ? 1 : -1) * 10.6, z: n < 2 ? -1.6 : -5.4, t: 0 }; // le perdant regarde la fin dans une bouée
      },
      update(dt, T) {
        waves.offset.set(Math.sin(T * .2) * .05, T * .01); let any = 0;
        GRID.forEach((g, i) => {
          const s = sim.state(i), gone = s === 1, w = sim.tiles[i]; sink[i] = gone ? Math.min(3, sink[i] + dt * (2 + sink[i] * 4)) : Math.max(0, sink[i] > 1 ? 1 : sink[i] - dt * 3); const shaky = s > 0 && !gone ? s * .05 : 0, back = sink[i] > 0 && !gone ? 1 - sink[i] : 1;
          o.position.set(g.x + Math.sin(T * 60 + i) * shaky, gone ? -sink[i] : -s * .1, g.z + Math.cos(T * 53 + i) * shaky); o.rotation.set(gone ? sink[i] * .25 : 0, 0, gone ? sink[i] * .18 : 0); o.scale.setScalar(gone && sink[i] >= 2.9 ? .0001 : Math.max(.0001, back)); o.updateMatrix(); ice.setMatrixAt(i, o.matrix);
          col.set(tint[i]); if (s > 0 && !gone) col.lerp(new THREE.Color(w.doom - sim.t < WARN ? '#ff9d5c' : '#ffffff'), Math.min(1, s * 1.4)); ice.setColorAt(i, col); o.position.y += .012; const heavy = s > .5 ? 1 : 0; for (const h of [0, 1]) { if (s === 0 || gone || h !== heavy) { o.scale.setScalar(.0001); o.updateMatrix(); cracks[h].setMatrixAt(i, o.matrix); } } if (s > 0 && !gone) { o.scale.setScalar(1); o.updateMatrix(); cracks[heavy].setMatrixAt(i, o.matrix); any++; }
        });
        ice.instanceMatrix.needsUpdate = ice.instanceColor.needsUpdate = true; for (const c of cracks) c.instanceMatrix.needsUpdate = true;
        for (const id of sim.ids) {
          const p = sim.p[id], v = st.pilots[id], b = buoy[id]; if (b) { b.t += dt; const y = -1.75 + Math.sin(T * 1.8 + b.x) * .1 - Math.max(0, 1 - b.t * 1.5) * 2; st.place(id, b.x, y, b.z, -Math.sign(b.x) * .9, 0, false); b.m.position.set(b.x, y + .55, b.z); b.m.rotation.z = Math.sin(T * 1.8) * .06; v.hands([-.62, 1.5 + Math.sin(T * 6) * .3, .3], [.62, 1.5 + Math.cos(T * 6) * .3, .3]); continue; }
          st.place(id, p.x, p.y, p.z, p.dir, p.air || p.lost ? 0 : Math.hypot(p.vx, p.vz) / SPEED, false); if (p.air || p.lost) v.hands([-.7, 1.7, .1], [.7, 1.7, .1]); else v.hands([-.5, .75, .3], [.5, .75, .3]);
        }
        st.hint(sim.out(st.me) ? 'À l\'eau ! Qui va gagner ?' : sim.t > LATE - 2 && sim.t < LATE + 1.5 ? 'Attention, le bord casse !' : sim.t < 3 ? 'Cours ! La glace va casser' : '');
      },
    };
  }
  // Contrôle du serveur. x : vitesse du jeu (1, sauf dans les tests).
  function legal(sim, id, e, x = 1) {
    const num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b, at = num(e.at, sim.t - 3 * x, sim.t + .6 * x), p = sim.p[id], near = (o, d) => Math.hypot(p.x - o.x, p.z - o.z) < d * x;
    if (e.t === 'jump' || e.t === 'land') return { t: e.t, id };
    if (e.t === 'touch') { const g = Number.isInteger(e.i) && GRID[e.i]; return g && at && near(g, 2.4) ? { t: 'touch', i: e.i, at: e.at } : null; }
    return e.t === 'fall' ? { t: 'fall', id, at: at ? e.at : sim.t } : null;
  }
  // Debout là où il n'y a plus de dalle depuis plus d'une seconde : impossible, donc il tombe.
  function cheat(sim, id, p, t) { return !p.lost && p.y <= 0 && t > 3 && GRID.every((g) => Math.hypot(g.x - p.x, g.z - p.z) > 1.3 || (sim.state(g.i, t) === 1 && sim.state(g.i, t - 1.2) === 1)) ? { t: 'fall', id, at: t } : null; }
  return { id: 'dalles', legal, cheat, grav: GRAV, name: 'Dalles Fondantes', button: 'Sauter', stick: true, out: (sim, id) => sim.out(id), chip: (sim, id) => (sim.out(id) ? 'Plouf' : ''), unit: (n) => `${n} s debout`,
    rules: ['Les dalles cassent sous tes pieds : ne t\'arrête pas !', 'Saute par-dessus les trous.', 'Le dernier debout gagne.'], Sim, view, BOTS };
});
