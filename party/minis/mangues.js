/* Pluie de Mangues. En haut : les règles, sans image, testées dans Node. En bas : l'image en 3D.
   En ligne : la même graine donne les mêmes chutes à tous. Chaque appareil calcule ses pilotes (mine), envoie leurs
   événements (step les renvoie) et rejoue ceux des autres (apply). Le score se recalcule depuis le journal des prises,
   trié par heure : il est donc le même partout, quel que soit l'ordre d'arrivée des messages. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else (root.ZPMinis = root.ZPMinis || {}).mangues = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const R = 7, TOP = 11, SPEED = 5.6, REACH = 1, POINTS = { mangue: 1, doree: 3, piment: -2 }, COOL = 2, STUN = 1, lerp = (a, b, k) => a + (b - a) * k;
  // Robots : réaction (s), erreur de visée, part des piments pas vus, envie de bousculer, hésitations. Rien d'autre ne les distingue d'un joueur.
  const BOTS = { tranquille: { react: .7, aim: .6, blind: .4, push: .04, idle: .12 }, sport: { react: .4, aim: .45, blind: .2, push: .1, idle: .1 }, zinzin: { react: .25, aim: .45, blind: .08, push: .16, idle: .2 } };
  const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids, time = 45 }) {
      this.ids = ids; this.time = time; this.t = 0; this.bots = bots; this.mine = mine; this.claims = []; this.points = {}; this.golds = {}; this.owner = {};
      const r = random(seed); this.falls = [];
      for (let t = 1.2; t < time - .5; t += lerp(.85, .3, t / time) * (.8 + r() * .4)) {
        const k = t / time, d = Math.sqrt(r()) * (R - .9), a = r() * 6.2832, x = r(); // toutes les valeurs sont tirées à chaque tour : les chutes ne dépendent de rien d'autre
        this.falls.push({ i: this.falls.length, at: t + lerp(1.9, 1.25, k), fall: lerp(1.9, 1.25, k), x: Math.cos(a) * d, z: Math.sin(a) * d, kind: t < 4 ? 'mangue' : x < .11 ? 'doree' : x < .29 ? 'piment' : 'mangue' });
      }
      this.falls = this.falls.filter((f) => f.at <= time);
      this.p = {}; ids.forEach((id, i) => { const a = (i + .5) / ids.length * 6.2832; this.p[id] = { id, x: Math.cos(a) * 3.6, z: Math.sin(a) * 3.6, vx: 0, vz: 0, dir: Math.atan2(-Math.cos(a), -Math.sin(a)), stun: 0, safe: 0, cool: 0, dash: 0, hit: null, kx: 0, kz: 0, r: random(seed * 31 + i * 7919 + 5), think: 0, goal: null, press: false }; });
      this.recount();
    }
    get over() { return this.t >= this.time; }
    height(f) { const k = (f.at - this.t) / f.fall; return k > 0 ? TOP * (.6 * k + .4 * k * k) : 0; }
    // En l'air ou juste posées : visibles et encore prenables 0,3 s après la chute (sauf les piments).
    live() { return this.falls.filter((f) => this.owner[f.i] === undefined && this.t > f.at - f.fall && this.t < f.at + (f.kind === 'piment' ? 0 : .3)); }

    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(this.time, this.t + dt); const live = this.live();
      for (const id of this.mine) { const p = this.p[id]; this.move(p, this.bots[id] ? this.brain(p, live, dt) : inputs[id] || {}, dt, ev); }
      for (const f of live) if (this.height(f) < 2.1) { // le plus proche attrape
        let best = null, d = REACH; for (const id of this.mine) { const p = this.p[id], l = Math.hypot(p.x - f.x, p.z - f.z); if (l < d && p.stun <= 0) { d = l; best = id; } } if (best !== null) ev.push({ t: 'catch', i: f.i, id: best, at: this.t });
      }
      for (const e of ev) this.apply(e, true); return ev;
    }
    move(p, inp, dt, ev) {
      let x = inp.x || 0, z = inp.z || 0; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; }
      for (const k of ['stun', 'safe', 'cool', 'dash']) p[k] = Math.max(0, p[k] - dt); if (p.stun > 0) x = z = 0; else if (l > .15) p.dir = Math.atan2(x, z);
      if (inp.press && p.cool <= 0 && p.stun <= 0) { p.cool = COOL; p.dash = .22; p.hit = {}; ev.push({ t: 'dash', id: p.id }); }
      const k = Math.min(1, dt * 16); if (p.dash > 0) { p.vx = Math.sin(p.dir) * 11; p.vz = Math.cos(p.dir) * 11; } else { p.vx += (x * SPEED - p.vx) * k; p.vz += (z * SPEED - p.vz) * k; }
      const f = Math.exp(-6 * dt); p.kx *= f; p.kz *= f; p.x += (p.vx + p.kx) * dt; p.z += (p.vz + p.kz) * dt;
      for (const id of this.ids) if (id !== p.id) { // on se pousse un peu ; pendant l'élan, on bouscule
        const q = this.p[id], dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || .01; if (d < .95) { p.x += dx / d * (.95 - d) * .5; p.z += dz / d * (.95 - d) * .5; }
        if (p.dash > 0 && d < 1.3 && !p.hit[id]) { p.hit[id] = 1; ev.push({ t: 'bump', id: p.id, to: id, x: Math.sin(p.dir), z: Math.cos(p.dir) }); }
      }
      const e = Math.hypot(p.x, p.z), m = R - .45; if (e > m) { p.x *= m / e; p.z *= m / e; }
    }
    // Un événement d'ici ou d'un autre appareil. Reçu deux fois, il ne compte qu'une fois.
    apply(e, own) {
      if (e.t === 'catch') {
        const f = this.falls[e.i]; if (!f || !this.p[e.id] || this.claims.some((c) => c.i === e.i && c.id === e.id)) return; this.claims.push({ i: e.i, id: e.id, at: e.at }); this.recount();
        if (f.kind === 'piment' && this.mine.includes(e.id)) { const p = this.p[e.id]; p.stun = STUN; p.safe = STUN + .8; }
      } else if (e.t === 'bump' && this.mine.includes(e.to)) { const p = this.p[e.to]; if (p.safe > 0) return; p.kx = e.x * 13; p.kz = e.z * 13; p.stun = .45; p.safe = 1.4; }
      else if (e.t === 'dash' && !own) Object.assign(this.p[e.id], { dash: .22, hit: {} });
    }
    recount() { // une mangue va au premier qui l'a touchée ; on ne descend jamais sous 0
      const first = {}; for (const c of this.claims) { const b = first[c.i]; if (!b || c.at < b.at || (c.at === b.at && this.ids.indexOf(c.id) < this.ids.indexOf(b.id))) first[c.i] = c; }
      for (const id of this.ids) this.points[id] = this.golds[id] = 0; this.owner = {};
      for (const c of Object.values(first).sort((a, b) => a.at - b.at || a.i - b.i)) { const k = this.falls[c.i].kind; this.owner[c.i] = c.id; this.points[c.id] = Math.max(0, this.points[c.id] + POINTS[k]); if (k === 'doree') this.golds[c.id]++; }
    }
    score(id) { return this.points[id]; }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.points[id] + this.golds[id] / 1000])) }; } // égalité : le plus de mangues dorées
    pose(id) { const { x, z, vx, vz, dir, stun } = this.p[id]; return { x, z, vx, vz, dir, stun }; }
    setPose(id, pose) { Object.assign(this.p[id], pose); }

    brain(p, live, dt) { // le robot ne voit que ce qui tombe depuis plus longtemps que son temps de réaction
      const L = BOTS[this.bots[p.id]], out = { press: false }; p.think -= dt;
      if (p.think <= 0) {
        p.think = L.react * (.7 + p.r() * .6); p.goal = null; p.push = false; let best = 0; const near = this.bots[p.id] === 'tranquille' && p.r() < .5;
        if (p.r() >= L.idle) for (const f of live) {
          if (this.t < f.at - f.fall + L.react) continue; p.seen = p.seen || {}; const s = p.seen[f.i] = p.seen[f.i] || { bad: f.kind === 'piment' && p.r() >= L.blind, ox: (p.r() - .5) * 2 * L.aim, oz: (p.r() - .5) * 2 * L.aim }; if (s.bad) continue;
          const d = Math.hypot(f.x - p.x, f.z - p.z), late = d / SPEED - (f.at + .2 - this.t); if (late > 0) continue;
          const v = near ? 1 / (1 + d) : (f.kind === 'doree' ? 3 : 1) / (.5 + Math.max(d / SPEED, f.at - this.t - .3)); if (v > best) { best = v; p.goal = { x: f.x + s.ox, z: f.z + s.oz }; }
        }
        if (!p.goal && p.r() < .5) p.goal = { x: (p.r() - .5) * 6, z: (p.r() - .5) * 6 };
        for (const id of this.ids) if (id !== p.id && p.cool <= 0 && p.r() < L.push) { const q = this.p[id]; if (Math.hypot(q.x - p.x, q.z - p.z) < 2) { p.goal = { x: q.x, z: q.z }; p.push = true; } }
      }
      if (p.goal) { const dx = p.goal.x - p.x, dz = p.goal.z - p.z, d = Math.hypot(dx, dz), s = Math.min(1, d * 2.5) / (d || 1); if (d > .12) { out.x = dx * s; out.z = dz * s; } if (p.push) { out.press = true; p.push = false; } }
      for (const f of live) if (p.seen && p.seen[f.i] && p.seen[f.i].bad && f.at - this.t < .7) { const dx = p.x - f.x, dz = p.z - f.z, d = Math.hypot(dx, dz) || .1; if (d < 1.5) { out.x = dx / d; out.z = dz / d; } } // piment vu : on s'écarte
      return out;
    }
  }

  /* ---------- Image ---------- */
  function view(sim, st) {
    const { scene } = st, put = (m, x = 0, y = 0, z = 0, cast = true) => { m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; }, mat = MATTE(), items = new Map(), baskets = {};
    const floor = canvasTex(1024, 1024, (c, S) => { // natte tressée, claire pour bien voir les ombres
      const m = S / 2; c.fillStyle = '#ffeec4'; c.fillRect(0, 0, S, S); for (let i = 0; i < 24; i += 2) { c.beginPath(); c.moveTo(m, m); c.arc(m, m, m, i * Math.PI / 12, (i + 1) * Math.PI / 12); c.fillStyle = '#fce0a2'; c.fill(); }
      c.strokeStyle = 'rgba(196,132,58,.2)'; c.lineWidth = 3; for (let r = 30; r < m; r += 30) { c.beginPath(); c.arc(m, m, r, 0, 7); c.stroke(); } c.strokeStyle = '#ff9d2e'; c.lineWidth = 26; c.beginPath(); c.arc(m, m, m - 16, 0, 7); c.stroke(); c.strokeStyle = '#4faa3c'; c.lineWidth = 10; c.beginPath(); c.arc(m, m, m - 40, 0, 7); c.stroke();
    });
    const disc = new THREE.CircleGeometry(R + .25, 64); disc.rotateX(-Math.PI / 2); put(new THREE.Mesh(disc, new THREE.MeshLambertMaterial({ map: floor })), 0, .02, 0, false);
    const grass = new THREE.Mesh(new THREE.CylinderGeometry(15, 16.5, 2, 56), [new THREE.MeshLambertMaterial({ color: '#e9c886' }), new THREE.MeshLambertMaterial({ map: imageTex('herbe', 1024, 1024, (c, w, h) => { c.fillStyle = '#8bbd42'; c.fillRect(0, 0, w, h); }, null, true) }), new THREE.MeshLambertMaterial({ color: '#e9c886' })]); grass.material[1].map.repeat.set(4, 4); put(grass, 0, -1.02, 0, false);
    const N = 26, posts = []; for (let i = 0; i < N; i++) { const a = i / N * 6.2832, b = (i + 1) / N * 6.2832, r = R + .55, P = (q, y) => [Math.cos(q) * r, y, Math.sin(q) * r], [x, , z] = P(a, 0), m = (a + b) / 2; posts.push([G.cyl(.09, .12, .8, 8), '#8f5a2e', [x, .4, z]], [G.sph(.14, 10, 8), '#ffd23f', [x, .84, z]], [G.tube([P(a, .7), [Math.cos(m) * r, .52, Math.sin(m) * r], P(b, .7)], .035, 6), '#fff4dc'], [G.cone(.16, .3, 3), ['#e8262c', '#2f7df0', '#2fa84a', '#ff5fa0'][i % 4], [Math.cos(m) * r, .38, Math.sin(m) * r], [Math.PI, -m, 0], [1, 1, .3]]); } put(new THREE.Mesh(bake(posts), mat));
    for (const [k, x, z, s, r] of [['mango', -10.4, -4.4, 1, 0], ['mango', 10.4, -4.8, 1.05, 2], ['mango', -4.6, -10.6, 1.1, 4], ['mango', 5.2, -10.8, 1, 1], ['palm', 0, -12, .9, 1], ['palm', -12, 2, .8, 3], ['palm', 12.2, 1.6, .8, 0], ['fern', -8.8, 5, .6, 0], ['fern', 9, 4.6, .6, 1]]) { const m = put(new THREE.Mesh(SCENERY[k](), mat), x, 0, z); m.scale.setScalar(s); m.rotation.y = r; }

    const fruit = (c, side) => bake([[G.sph(.46, 18, 12), c, [0, 0, 0], [0, 0, .35], [1, 1.22, .92]], [G.sph(.3, 12, 8), side, [.2, -.06, .16], [0, 0, .35], [1, 1.15, .9]], [G.cyl(.04, .05, .2, 6), '#7a4a22', [-.17, .58, 0], [0, 0, .3]], [G.sph(.2, 10, 6), '#3f9b36', [.06, .62, 0], [0, 0, .3], [1.3, .22, .7]]]), shiny = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, ...o });
    const LOOK = { mangue: [fruit('#ff9a1f', '#f2542d'), shiny()], doree: [fruit('#ffd21f', '#fff2a0'), shiny({ roughness: .2, metalness: .2, emissive: '#a86a00', emissiveIntensity: .6 })], piment: [ITEMS.piment.geo(), shiny()] };
    const shade = (kind) => canvasTex(128, 128, (c, S) => { const m = S / 2; c.clearRect(0, 0, S, S); c.fillStyle = 'rgba(60,30,20,.62)'; c.beginPath(); c.arc(m, m, 40, 0, 7); c.fill(); // la forme dit ce qui tombe : rond, étoile ou croix
      if (kind === 'mangue') return; c.lineWidth = 9; c.strokeStyle = kind === 'doree' ? '#f08a00' : '#e8262c'; c.beginPath(); c.arc(m, m, 54, 0, 7); c.stroke(); c.lineCap = 'round';
      if (kind === 'doree') { c.fillStyle = '#ffd94a'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 14 : 32; c.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r); } c.fill(); } else { c.lineWidth = 13; c.strokeStyle = '#ff5a4a'; c.beginPath(); c.moveTo(m - 20, m - 20); c.lineTo(m + 20, m + 20); c.moveTo(m + 20, m - 20); c.lineTo(m - 20, m + 20); c.stroke(); } });
    const SHADE = Object.fromEntries(Object.keys(LOOK).map((k) => [k, shade(k)])), flat = new THREE.PlaneGeometry(1, 1); flat.rotateX(-Math.PI / 2);
    const bGeo = bake([[new THREE.CylinderGeometry(.44, .32, .42, 18, 1, true), '#c98a45', [0, 0, 0]], [new THREE.CylinderGeometry(.4, .3, .4, 18, 1, true), '#8f5a2e', [0, .01, 0]], [G.cyl(.32, .32, .04, 18), '#8f5a2e', [0, -.18, 0]], [G.tor(.43, .05, 20), '#e3ab62', [0, .21, 0], [Math.PI / 2, 0, 0]], [G.tor(.38, .035, 20), '#e3ab62', [0, 0, 0], [Math.PI / 2, 0, 0]]]), bMat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    for (const id of sim.ids) { const b = new THREE.Group(), m = new THREE.Mesh(bGeo, bMat), pile = new THREE.Mesh(bake([[0, 0, 0], [.2, .03, .1], [-.2, .02, .08], [.05, .05, -.2], [-.05, .2, .02]].map(([x, y, z]) => [G.sph(.17, 10, 8), '#ff9a1f', [x, y, z]])), mat); m.castShadow = true; pile.position.y = .1; b.add(m, pile); b.position.set(0, .98, .78); st.pilots[id].body.add(b); st.pilots[id].hands([-.42, .98, .72], [.42, .98, .72]); baskets[id] = { b, pile, k: 0 }; }

    return {
      camera: { look: [0, .4, .2], tilt: .93, halfW: R + 2, halfH: R - .3 },
      event(e) {
        if (e.t === 'bump') { st.burst(st.pilots[e.to].root.position, 6, ['#fff']); st.shake(.12); } if (e.t !== 'catch') return;
        const f = sim.falls[e.i], n = POINTS[f.kind]; st.float(e.id, n > 0 ? '+' + n : 'Piment !', n < 0); st.burst({ x: f.x, y: .2, z: f.z }, f.kind === 'doree' ? 12 : 5, f.kind === 'piment' ? ['#e8262c', '#ff8a1f'] : ['#ffb02e', '#ffd94a']); baskets[e.id].k = 1; if (n < 0 && e.id === st.me) st.shake(.25);
      },
      update(dt, T) {
        const live = new Set(sim.live()); for (const f of live) if (!items.has(f.i)) { const m = new THREE.Mesh(...LOOK[f.kind]), s = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: SHADE[f.kind], transparent: true, depthWrite: false })); m.castShadow = false; s.position.set(f.x, .05 + f.i % 7 * .002, f.z); m.position.set(f.x, TOP, f.z); m.scale.setScalar(f.kind === 'piment' ? .85 : f.kind === 'doree' ? 1.2 : 1); scene.add(m, s); items.set(f.i, { f, m, s }); }
        for (const [i, { f, m, s }] of items) { if (!live.has(f)) { if (sim.owner[i] === undefined) st.burst({ x: f.x, y: -.9, z: f.z }, 5, f.kind === 'piment' ? ['#e8262c'] : ['#ffb02e', '#f2542d']); scene.remove(m, s); s.material.dispose(); items.delete(i); continue; } const k = Math.max(0, (f.at - sim.t) / f.fall); m.position.y = .5 + sim.height(f); m.rotation.set(k * 5, k * 4 + i, 0); s.scale.setScalar(lerp(2.1, 1.1, k)); s.material.opacity = lerp(1, .6, k); }
        for (const id of sim.ids) { const p = sim.p[id], v = st.pilots[id], b = baskets[id], run = Math.hypot(p.vx, p.vz) / SPEED; st.place(id, p.x, 0, p.z, p.dir, run, p.stun > 0); b.k = Math.max(0, b.k - dt * 4); b.b.scale.setScalar(1 + Math.sin(b.k * Math.PI) * .3); b.pile.visible = sim.points[id] > 0; b.pile.scale.setScalar(Math.min(1.25, .5 + sim.points[id] * .05)); }
      },
    };
  }

  // Le serveur vérifie ce qu'un téléphone annonce. x : vitesse du jeu (1, sauf dans les tests). Renvoie l'événement nettoyé, ou null.
  function legal(sim, id, e, x = 1) {
    const num = (v, a, b) => Number.isFinite(v) && v >= a && v <= b, at = num(e.at, sim.t - 3 * x, sim.t + .6 * x), p = sim.p[id], near = (o, d) => Math.hypot(p.x - o.x, p.z - o.z) < d * x;
    if (e.t === 'dash') return { t: 'dash', id };
    if (e.t === 'catch') { const f = Number.isInteger(e.i) && sim.falls[e.i]; return f && at && num(e.at, f.at - f.fall * .6, f.at + .35) && near(f, REACH + 1.2) ? { t: 'catch', id, i: e.i, at: e.at } : null; }
    if (e.t === 'bump') { const q = e.to !== id && sim.ids.includes(e.to) && sim.p[e.to], l = Math.hypot(e.x, e.z); return q && near(q, 3.5) && num(l, .5, 1.5) ? { t: 'bump', id, to: e.to, x: e.x / l, z: e.z / l } : null; }
    return null;
  }
  return { id: 'mangues', legal, name: 'Pluie de Mangues', button: 'Bousculer', stick: true, time: 45, cool: (sim, id) => sim.p[id].cool / COOL, unit: (n) => `${n} mangue${n > 1 ? 's' : ''}`,
    rules: ['Cours sous les ombres pour attraper les mangues.', 'Étoile : mangue dorée, 3 points.', 'Croix rouge : piment, tu en perds 2 !'], Sim, view, BOTS };
});
