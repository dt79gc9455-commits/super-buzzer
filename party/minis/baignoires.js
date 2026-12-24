/* Course de Baignoires : on descend la rivière, on évite, on saute, on prend les vagues. En haut : les règles, testées dans Node. En bas : l'image.
   En ligne : la rivière sort de la graine, chacun court sa propre course et date son arrivée. x : place dans la largeur, -z : distance parcourue. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else (root.ZPMinis = root.ZPMinis || {}).baignoires = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const LEN = 262, HALF = 4.3, SPEED = 6.6, STEER = 6.2, GRAV = 26, JUMP = 9.2, SLOW = 1, BOOST = 1.1, PLUS = 5, TIME = 50, STEP = 9.5; // la bosse d'un saut dure 0,7 s
  const BOTS = { tranquille: { dodge: .6, wave: .3 }, sport: { dodge: .78, wave: .55 }, zinzin: { dodge: .9, wave: .8 } };
  const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const SIZE = { canard: 1.35, bouee: .95 }; // distance de choc, baignoire comprise

  // La rivière : une rangée tous les 9,5 m. Corde de bouées : il faut sauter. Canards : il faut les contourner. Vague : à prendre.
  function river(seed) {
    const r = random(seed), things = [], rows = []; let last = '';
    for (let d = 26; d < LEN - 10; d += STEP) {
      let kind; do kind = ['corde', 'canards', 'canards', 'bouees', 'vague', 'vague'][Math.floor(r() * 6)]; while (kind === last && kind !== 'canards'); last = kind; const row = { d, kind, items: [] }, put = (k, x) => { const o = { i: things.length, k, x, d }; things.push(o); row.items.push(o); };
      if (kind === 'corde') put('corde', 0); else if (kind === 'canards') { const gap = (r() - .5) * 2 * (HALF - 1.2); for (const x of [gap - 3, gap + 3]) if (Math.abs(x) < HALF - .3) put('canard', x); } else if (kind === 'bouees') { const c = (r() - .5) * 5; for (const k of [-1, 0, 1]) put('bouee', Math.max(-HALF + .4, Math.min(HALF - .4, c + k * 1.5))); } else { const x = (r() - .5) * 5.6; put('vague', x); const q = x > 0 ? x - 3.4 : x + 3.4; if (r() < .7) put('canard', q); }
      rows.push(row);
    }
    return { things, rows };
  }

  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.bots = bots; this.mine = mine; this.time = TIME; this.t = 0; Object.assign(this, river(seed)); this.finish = {}; this.p = {};
      ids.forEach((id, i) => { this.p[id] = { id, x: (i - (ids.length - 1) / 2) * 2.3, y: 0, z: 0, vx: 0, vy: 0, vz: 0, air: false, slow: 0, boost: 0, seen: {}, r: random(seed * 31 + i * 7919 + 5), row: null, goal: null, jump: false, spin: 9 }; });
    }
    get over() { const l = this.ids.map((id) => this.finish[id]); return this.t >= TIME || (l.every((v) => v !== undefined) && this.t >= Math.max(...l) + 1.6); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t += dt; for (const id of this.ids) this.p[id].spin += dt;
      for (const id of this.mine) {
        const p = this.p[id], done = this.finish[id] !== undefined, inp = done ? {} : this.bots[id] ? this.brain(p) : inputs[id] || {}; p.slow = Math.max(0, p.slow - dt); p.boost = Math.max(0, p.boost - dt);
        const top = done ? Math.max(0, 3 * (1 - (-p.z - LEN) / 9)) : SPEED * (p.slow > 0 ? .32 : 1) + (p.boost > 0 ? PLUS : 0), x = Math.max(-1, Math.min(1, inp.x || 0)); p.vz += (-top - p.vz) * Math.min(1, dt * (p.slow > 0 ? 12 : 5)); p.vx += (x * STEER - p.vx) * Math.min(1, dt * 9);
        if (inp.press && !p.air && !done) { p.air = true; p.vy = JUMP; ev.push({ t: 'jump', id }); } if (p.air) { p.vy -= GRAV * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = p.vy = 0; p.air = false; ev.push({ t: 'land', id }); } }
        const was = p.z; p.x += p.vx * dt; p.z += p.vz * dt; for (const o of this.ids) if (o !== id) { const q = this.p[o], dx = p.x - q.x, dz = p.z - q.z; if (Math.abs(dx) < 1.5 && Math.abs(dz) < 1.7 && Math.abs(p.y - q.y) < .8) p.x += (dx || (this.ids.indexOf(id) > this.ids.indexOf(o) ? .1 : -.1)) > 0 ? (1.5 - Math.abs(dx)) * .2 : -(1.5 - Math.abs(dx)) * .2; }
        if (Math.abs(p.x) > HALF) { p.x = Math.sign(p.x) * HALF; p.vx = 0; }
        for (const o of this.things) {
          if (p.seen[o.i] || Math.abs(o.d + p.z) > 2) continue; const dx = Math.abs(o.x - p.x), dz = o.d + p.z;
          if (o.k === 'corde') { if (-was < o.d && -p.z >= o.d) { p.seen[o.i] = 1; if (p.y < .55) this.bang(p, o, ev); } }
          else if (o.k === 'vague') { if (dx < 1.35 && Math.abs(dz) < 1.1 && p.y < .5) { p.seen[o.i] = 1; p.boost = BOOST; p.slow = 0; ev.push({ t: 'boost', id, i: o.i }); } }
          else if (Math.hypot(dx, dz) < SIZE[o.k] && (o.k === 'canard' || p.y < .6)) { p.seen[o.i] = 1; this.bang(p, o, ev); }
        }
        if (!done && p.z <= -LEN) { const e = { t: 'finish', id, at: this.t }; this.apply(e); ev.push(e); }
      }
      return ev;
    }
    bang(p, o, ev) { p.slow = SLOW; p.boost = 0; p.spin = 0; ev.push({ t: 'hit', id: p.id, i: o.i }); }
    apply(e) { if (!this.p[e.id]) return; if (e.t === 'finish') { if (this.finish[e.id] === undefined) this.finish[e.id] = e.at; } else if (e.t === 'hit') { this.p[e.id].spin = 0; this.p[e.id].boost = 0; } else if (e.t === 'boost') this.p[e.id].boost = BOOST; }
    value(id) { return this.finish[id] !== undefined ? 1000 - Math.round(this.finish[id] * 100) / 100 : Math.max(0, Math.min(LEN, -this.p[id].z)); }
    score(id) { return this.value(id); }
    rank(id) { const v = this.value(id); return 1 + this.ids.filter((o) => this.value(o) > v).length; }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.value(id)])) }; }
    pose(id) { const { x, y, z, vx, vy, vz, air } = this.p[id]; return { x, y, z, vx, vy, vz, air }; }
    setPose(id, pose) { Object.assign(this.p[id], pose); }

    brain(p) { // une décision par rangée : éviter ou non, prendre la vague ou non
      const L = BOTS[this.bots[p.id]], d = -p.z, row = this.rows.find((q) => q.d > d - .4), out = {}; if (!row || row.d - d > 13) return out;
      if (p.row !== row) {
        p.row = row; const good = p.r() < L.dodge, w = row.items.find((o) => o.k === 'vague'), bad = row.items.filter((o) => o.k !== 'vague'), a = p.r(), b = p.r(); p.jump = false; p.goal = p.x;
        if (row.kind === 'corde') p.jump = good; else if (w && p.r() < L.wave) p.goal = w.x + (a - .5) * .8;
        else if (good) { // la place libre la plus proche
          let best = 99; for (let x = -HALF + .2; x <= HALF; x += .3) if (bad.every((o) => Math.abs(o.x - x) > SIZE[o.k] + .25) && (!w || Math.abs(w.x - x) > 1.6 || p.r() < .1) && Math.abs(x - p.x) < best) { best = Math.abs(x - p.x); p.goal = x; } if (best === 99) p.jump = true;
        } else p.goal = bad.length ? bad[Math.floor(b * bad.length)].x : p.x;
      }
      const x = p.goal - p.x; if (Math.abs(x) > .12) out.x = Math.max(-1, Math.min(1, x * 1.6)); if (p.jump && (row.d - d) / Math.max(1, -p.vz) < .3) { out.press = true; p.jump = false; } return out;
    }
  }

  /* ---------- Image : une rivière d'eau savonneuse. La caméra suit ma baignoire. ---------- */
  const bend = (z) => { const d = -z, k = Math.max(0, Math.min(1, (d - 8) / 30, (LEN - d) / 25)); return k * k * (3 - 2 * k) * (Math.sin(d / 27) * 4.6 + Math.sin(d / 13) * 1.2); };
  function view(sim, st) {
    const { scene } = st, mat = MATTE(), add = (m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }; scene.background = new THREE.Color('#9fe3ff'); scene.fog = new THREE.Fog('#9fe3ff', 34, 75);
    const sun = scene.children.find((o) => o.isDirectionalLight); scene.add(sun.target);
    // Un ruban qui suit les virages, de x0 à x1.
    const ribbon = (x0, x1, y0, y1, m, u = 1) => { const N = 170, pos = [], uv = [], idx = []; for (let i = 0; i <= N; i++) { const z = 22 - i * (LEN + 70) / N, b = bend(z); pos.push(b + x0, y0, z, b + x1, y1, z); uv.push(0, -z / 8, u, -z / 8); if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const q = add(new THREE.Mesh(g, m)); q.castShadow = false; q.frustumCulled = false; q.material.side = THREE.DoubleSide; return q; };
    const waterTex = canvasTex(256, 256, (c, S) => { c.fillStyle = '#2cb6e8'; c.fillRect(0, 0, S, S); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 6; c.lineCap = 'round'; for (let i = 0; i < 10; i++) { const x = (i * 83) % 230 + 8, y = (i * 57) % 256; for (const o of [-256, 0, 256]) { c.beginPath(); c.moveTo(x, y + o); c.quadraticCurveTo(x + 14, y + o - 10, x + 28, y + o); c.stroke(); } } }, true); const W = HALF + 1.4; ribbon(-W, W, 0, 0, new THREE.MeshLambertMaterial({ map: waterTex }));
    const grass = new THREE.MeshLambertMaterial({ map: imageTex('herbe', 1024, 1024, (c, w, h) => { c.fillStyle = '#7fb53f'; c.fillRect(0, 0, w, h); }, null, true) }); ribbon(-W - 30, -W - .7, .35, .35, grass, 4); ribbon(W + .7, W + 30, .35, .35, grass, 4); const sand = new THREE.MeshLambertMaterial({ color: '#f6dc9a' }); ribbon(-W - .8, -W + .1, .37, -.1, sand); ribbon(W - .1, W + .8, -.1, .37, sand);
    const at = (m, x, y, z) => { m.position.set(bend(z) + x, y, z); return m; }, many = (g, list) => { const m = new THREE.InstancedMesh(g, mat, list.length), o = new THREE.Object3D(); list.forEach(([x, z, s], i) => { o.position.set(bend(z) + x, .3, z); o.rotation.y = i * 2.4; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = true; m.frustumCulled = false; scene.add(m); }, r = random(77), spots = { palm: [], mango: [], fern: [] };
    for (let z = 10; z > -LEN - 40; z -= 4.6) for (const s of [-1, 1]) { const k = r(); spots[k < .3 ? 'palm' : k < .6 ? 'mango' : 'fern'].push([s * (W + 2.6 + r() * 6), z + r() * 3, .7 + r() * .4]); } for (const k in spots) many(SCENERY[k](), spots[k]);
    // Obstacles
    const duck = bake([[G.sph(.95, 20, 14), '#ffd21f', [0, .55, 0], [0, 0, 0], [1, .8, 1.2]], [G.sph(.6, 18, 14), '#ffd21f', [0, 1.55, .5]], [G.cone(.3, .5, 14), '#ff7a1a', [0, 1.47, 1.15], [Math.PI / 2, 0, 0], [1.3, 1, .6]], [G.sph(.1, 8, 8), '#1b1424', [.26, 1.72, .96]], [G.sph(.1, 8, 8), '#1b1424', [-.26, 1.72, .96]], [G.cone(.32, .7, 12), '#ffd21f', [0, 1, -1.1], [-.9, 0, 0]], [G.sph(.45, 12, 10), '#ffbe0a', [.82, .7, -.1], [0, 0, 0], [.35, .7, 1.2]], [G.sph(.45, 12, 10), '#ffbe0a', [-.82, .7, -.1], [0, 0, 0], [.35, .7, 1.2]]]);
    const buoy = bake([...Array(8)].map((_, i) => [G.tor(.5, .2, 8, Math.PI / 4), i % 2 ? '#ffffff' : '#e8262c', [0, .16, 0], [Math.PI / 2, 0, i * Math.PI / 4]])), rope = [[G.cyl(.05, .05, W * 2, 8), '#fff', [0, .3, 0], [0, 0, Math.PI / 2]]]; for (let i = 0; i < 12; i++) rope.push([G.sph(.31, 12, 10), i % 2 ? '#e8262c' : '#fff', [-W + .5 + i * (W * 2 - 1) / 11, .28, 0]]); for (const s of [-1, 1]) rope.push([G.cyl(.14, .16, 1.9, 10), '#8f5a2e', [s * W, .9, 0]], [G.sph(.22, 10, 8), '#ffd23f', [s * W, 1.95, 0]]); const ropeG = bake(rope);
    const waveTex = canvasTex(256, 256, (c, S) => { c.clearRect(0, 0, S, S); c.fillStyle = '#ffe14a'; c.strokeStyle = '#ffffff'; c.lineWidth = 11; c.lineJoin = 'round'; for (const y of [20, 98, 176]) { c.beginPath(); c.moveTo(S / 2, y); c.lineTo(S - 26, y + 58); c.lineTo(S - 26, y + 84 > 250 ? 250 : y + 84); c.lineTo(S / 2, y + 28); c.lineTo(26, y + 84 > 250 ? 250 : y + 84); c.lineTo(26, y + 58); c.closePath(); c.fill(); c.stroke(); } }), waveG = new THREE.PlaneGeometry(2.5, 2.4), waveM = new THREE.MeshBasicMaterial({ map: waveTex, transparent: true, depthWrite: false }); waveG.rotateX(-Math.PI / 2);
    const things = sim.things.map((o) => { const m = add(new THREE.Mesh(o.k === 'canard' ? duck : o.k === 'bouee' ? buoy : o.k === 'corde' ? ropeG : waveG, o.k === 'vague' ? waveM : mat)); m.castShadow = o.k !== 'vague'; at(m, o.x, o.k === 'vague' ? .05 : 0, -o.d); return { o, m, hit: 9 }; });
    // Départ et arrivée
    const flag = canvasTex(512, 128, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 512, 128); c.fillStyle = '#1b1424'; for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) c.fillRect(i * 32, j * 32, 32, 32); }), arch = bake([[G.cyl(.3, .36, 6, 14), '#ff4fa0', [-W - .3, 2.8, 0]], [G.cyl(.3, .36, 6, 14), '#ff4fa0', [W + .3, 2.8, 0]], [G.sph(.5, 14, 10), '#ffd23f', [-W - .3, 6, 0]], [G.sph(.5, 14, 10), '#ffd23f', [W + .3, 6, 0]]]); at(add(new THREE.Mesh(arch, mat)), 0, 0, -LEN); const banner = at(add(new THREE.Mesh(new THREE.PlaneGeometry(W * 2 + .4, 1.5), new THREE.MeshBasicMaterial({ map: flag, side: THREE.DoubleSide }))), 0, 5, -LEN); banner.castShadow = false; const line = at(add(new THREE.Mesh(new THREE.PlaneGeometry(W * 2, 1), new THREE.MeshBasicMaterial({ map: flag, transparent: true, opacity: .8 }))), 0, .06, -LEN); line.rotation.x = -Math.PI / 2;
    // Une baignoire par pilote, à sa couleur, pleine de mousse
    const tub = (c) => { const g = bake([[G.sph(1, 24, 16), c, [0, .72, 0], [0, 0, 0], [.86, .66, 1.16]], [G.tor(.88, .11, 30), '#ffffff', [0, .84, 0], [Math.PI / 2, 0, 0], [.98, 1.3, 1]], ...[[-.5, .5], [.5, .5], [-.5, -.6], [.5, -.6]].map(([x, z]) => [G.sph(.17, 10, 8), '#ffd23f', [x, .14, z]]), ...[...Array(13)].map((_, i) => [G.sph(.2 + (i % 3) * .06, 10, 8), '#ffffff', [Math.cos(i * .483) * .62, .9 + (i % 2) * .06, Math.sin(i * .483) * .86]]), [G.tube([[.0, .9, -1.05], [0, 1.5, -1.12], [0, 1.6, -.85]], .07, 10), '#c5ccd4'], [G.sph(.13, 8, 8), '#e8262c', [.18, 1.12, -1.12]]]); const m = new THREE.Mesh(g, mat); m.castShadow = true; return m; };
    for (const id of sim.ids) st.pilots[id].body.add(tub(st.info[id].kart)); const wet = {}; for (const id of sim.ids) wet[id] = 0; let cam = null; const eye = [0, 1, 0];

    return {
      camera: { look: eye, tilt: .5, halfW: 6.2, halfH: 4.3 },
      event(e) {
        const p = sim.p[e.id], pos = p && { x: bend(p.z) + p.x, y: .3, z: p.z }; if (!pos) return;
        if (e.t === 'hit') { st.float(e.id, 'Boum !', true); st.burst(pos, 12, ['#ffffff', '#8fdcff']); things[e.i].hit = 0; if (e.id === st.me) st.shake(.35); } if (e.t === 'boost') { st.burst(pos, 10, ['#ffffff', '#ffd23f']); if (e.id === st.me) st.float(e.id, 'Vroum !'); } if (e.t === 'land') st.burst(pos, 6, ['#ffffff', '#8fdcff']);
        if (e.t === 'finish') { st.burst(pos, 24); st.float(e.id, `${sim.rank(e.id)}${sim.rank(e.id) === 1 ? 'er' : 'e'} !`); }
      },
      update(dt, T) {
        waterTex.offset.y = T * .12; const lead = sim.ids.includes(st.me) ? st.me : sim.ids.reduce((a, b) => (sim.p[b].z < sim.p[a].z ? b : a)), me = sim.p[lead], z = me.z - 3.4, x = bend(z) * .75 + bend(me.z) * .25 + me.x * .55, k = cam ? 1 - Math.exp(-7 * dt) : 1; cam = cam || [x, z]; cam[0] += (x - cam[0]) * k; cam[1] += (z - cam[1]) * (cam[1] - z > 6 || z > cam[1] + 6 ? 1 : 1 - Math.exp(-14 * dt)); eye[0] = cam[0]; eye[2] = cam[1]; sun.position.set(cam[0] + 7, 22, cam[1] + 9); sun.target.position.set(cam[0], 0, cam[1] - 3);
        for (const h of things) { h.hit += dt; const { o, m } = h, near = o.d + me.z > -8 && o.d + me.z < 60; m.visible = near; if (!near) continue; if (o.k === 'canard') { m.position.y = Math.sin(T * 2 + o.i) * .1; m.rotation.y = Math.sin(T * .9 + o.i * 2) * .5; m.rotation.z = h.hit < .8 ? Math.sin(h.hit * 26) * .3 * (1 - h.hit / .8) : 0; } else if (o.k === 'bouee') { m.position.y = Math.sin(T * 2.4 + o.i) * .07 - (h.hit < .5 ? .3 : 0); m.rotation.z = Math.sin(T * 1.7 + o.i) * .12; } else if (o.k === 'corde') m.position.y = Math.sin(T * 2) * .05; }
        waveM.opacity = .85 + Math.sin(T * 8) * .15;
        for (const id of sim.ids) {
          const p = sim.p[id], v = st.pilots[id], b = bend(p.z), turn = Math.atan2(bend(p.z - .5) - b + p.vx * .05, .5) * .7, wob = p.spin < .9 ? Math.sin(p.spin * 22) * .3 * (1 - p.spin / .9) : 0; v.root.visible = p.z - me.z < 14;
          st.place(id, b + p.x, p.y + Math.sin(T * 3 + p.x) * .05 - .08, p.z, Math.PI - turn, 0, p.spin < .9); v.body.rotation.set(p.air ? -.12 * Math.sign(p.vy) : p.boost > 0 ? -.16 : 0, 0, -p.vx * .035 + wob); v.hands(...(p.boost > 0 || sim.finish[id] !== undefined ? [[-.6, 1.9, .2], [.6, 1.9, .2]] : [[-.72, 1.02, .42], [.72, 1.02, .42]]));
          wet[id] += dt; if (wet[id] > (p.boost > 0 ? .1 : .28) && p.y < .1 && p.vz < -3 && Math.abs(p.z - me.z) < 14) { wet[id] = 0; st.burst({ x: b + p.x, y: .02, z: p.z + 1 }, 1, ['#ffffff']); }
        }
        const p = sim.p[st.me], next = p && sim.rows.find((q) => q.d + p.z > 0 && q.d + p.z < 15);
        st.hint(!p ? '' : sim.finish[st.me] !== undefined ? 'Arrivé ! Regarde les autres' : sim.t < 2.6 ? 'À gauche, à droite : évite !' : next && sim.t < 24 ? { corde: 'Une corde : saute !', canards: 'Contourne les canards !', bouees: 'Évite ou saute !', vague: 'Prends les flèches !' }[next.kind] : '');
      },
    };
  }
  // Contrôle du serveur : arrivée au bout, pas plus tôt que la course parfaite (toutes les vagues prises).
  function legal(sim, id, e, x = 1) {
    if (e.t === 'jump' || e.t === 'land') return { t: e.t, id }; if (e.t === 'hit' || e.t === 'boost') return Number.isInteger(e.i) && sim.things[e.i] ? { t: e.t, id, i: e.i } : null;
    const best = (LEN - sim.things.filter((o) => o.k === 'vague').length * BOOST * PLUS * 1.25) / SPEED; return e.t === 'finish' && Number.isFinite(e.at) && e.at >= best && e.at >= sim.t - 3 * x && e.at <= sim.t + .6 * x && -sim.p[id].z > LEN - 14 * x ? { t: 'finish', id, at: e.at } : null;
  }
  return { id: 'baignoires', legal, grav: GRAV, far: LEN + 40, name: 'Course de Baignoires', button: 'Sauter', stick: true, chip: (sim, id) => `${sim.rank(id)}${sim.rank(id) === 1 ? 'er' : 'e'}`, unit: (n) => (n > 500 ? `${(1000 - n).toFixed(1).replace('.', ',')} s` : `${Math.floor(n)} m`), verb: 'sauter', move: 'tourner', LEN,
    rules: ['La baignoire avance toute seule : dirige-la !', 'Saute les cordes, contourne les canards.', 'Flèches jaunes : coup de vitesse.'], Sim, view, BOTS };
});
