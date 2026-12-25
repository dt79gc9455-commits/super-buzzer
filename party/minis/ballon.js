/* Ballon Géant, 2 contre 2 : pousser un énorme ballon dans le but adverse. En haut : les règles, testées dans Node. En bas : l'image.
   En ligne : un seul ballon compte, celui du serveur. Chaque téléphone le calcule aussi, pour réagir tout de suite, puis se recale en douceur
   sur celui du serveur (world, setWorld), en comparant au même instant du jeu. L'équipe 0 marque à droite (+x). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else (root.ZPMinis = root.ZPMinis || {}).ballon = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const TIME = 60, HX = 9, HZ = 5, POST = 2.6, R = 1.45, BODY = .45, SPEED = 5.4, COOL = 2, PUSH = .8, DASH = 1.05, DRAG = .5, WALL = .62, REPLAY = 2, MAX = 13;
  const BOTS = { tranquille: { react: .55, aim: 1.1, roles: 0, dash: .25, pace: .86 }, sport: { react: .32, aim: .6, roles: .45, dash: .5, pace: .95 }, zinzin: { react: .16, aim: .22, roles: 1, dash: .8, pace: 1 } };
  const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const SPOTS = [[-4.2, -1.8], [-6.2, 1.8], [4.2, 1.8], [6.2, -1.8]];

  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.teams = [ids.slice(0, 2), ids.slice(2)]; this.bots = bots; this.mine = mine; this.time = TIME; this.t = 0; this.net = ''; this.goals = []; this.p = {}; this.ball = { x: 0, z: 0, vx: 0, vz: 0 }; this.past = []; this.slip = { x: 0, z: 0 }; // slip : écart entre le ballon affiché et le vrai, après une correction du serveur
      ids.forEach((id, i) => { this.p[id] = { id, x: 0, z: 0, vx: 0, vz: 0, dir: 0, cool: 0, dash: 0, k: i, r: random(seed * 31 + i * 7919 + 5), think: 0, goal: [0, 0], old: 9, press: false }; }); this.reset(ids); const r = random(seed); this.ball.z = (r() - .5) * .6; // un petit rien pour que deux parties ne se ressemblent pas
    }
    reset(ids) { for (const id of ids) { const p = this.p[id], [x, z] = SPOTS[p.k % 4]; Object.assign(p, { x, z, vx: 0, vz: 0, dir: x < 0 ? Math.PI / 2 : -Math.PI / 2, dash: 0, think: 0 }); } }
    get over() { return this.t >= TIME; }
    get last() { return this.goals[this.goals.length - 1]; }
    get frozen() { return !!this.last && this.t >= this.last.at && this.t < this.last.at + REPLAY; } // après un but, 2 s pour se replacer
    count(k) { return this.goals.filter((g) => g.team === k).length; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; const was = this.t; this.t = Math.min(TIME, this.t + dt); const b = this.ball, g = this.last, back = g && was < g.at + REPLAY / 2 && this.t >= g.at + REPLAY / 2;
      if (back) { this.reset(this.ids); Object.assign(b, { x: 0, z: 0, vx: 0, vz: 0 }); this.past = []; ev.push({ t: 'show', back: 1 }); }
      const stop = this.frozen, still = stop && this.t >= g.at + REPLAY / 2;
      const turn = (this.n = (this.n || 0) + 1) % 2 ? this.ids : this.ids.slice().reverse(); // personne n'est toujours servi en premier
      for (const id of turn) {
        const p = this.p[id], own = this.mine.includes(id); p.old += dt; if (!own) { if (this.net === 'hote' && p.old < .2 && !still) { p.x += p.vx * dt; p.z += p.vz * dt; this.wall(p); } continue; } // entre deux messages, il continue tout droit
        const inp = stop ? {} : this.bots[id] ? this.brain(p, dt) : inputs[id] || {}; let x = inp.x || 0, z = inp.z || 0; const l = Math.hypot(x, z); if (l > 1) { x /= l; z /= l; } if (l > .15) p.dir = Math.atan2(x, z); p.cool = Math.max(0, p.cool - dt); p.dash = Math.max(0, p.dash - dt);
        if (inp.press && p.cool <= 0 && !stop) { p.cool = COOL; p.dash = .26; ev.push({ t: 'dash', id }); } const k = Math.min(1, dt * 15), v = SPEED * (this.bots[id] ? BOTS[this.bots[id]].pace : 1); if (p.dash > 0) { p.vx = Math.sin(p.dir) * 11.5; p.vz = Math.cos(p.dir) * 11.5; } else { p.vx += (x * v - p.vx) * k; p.vz += (z * v - p.vz) * k; } p.x += p.vx * dt; p.z += p.vz * dt;
        for (const o of this.ids) if (o !== id) { const q = this.p[o], dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz) || .01; if (d < .9) { p.x += dx / d * (.9 - d) * .5; p.z += dz / d * (.9 - d) * .5; } } this.wall(p);
      }
      if (!still) { // le ballon : lourd, il garde son élan, rebondit sur les bords et n'entre que par les buts
        for (const id of turn) { const p = this.p[id], dx = b.x - p.x, dz = b.z - p.z, d = Math.hypot(dx, dz) || .01, gap = R + BODY - d; if (gap <= 0) continue; const nx = dx / d, nz = dz / d, rel = (p.vx - b.vx) * nx + (p.vz - b.vz) * nz; if (rel > 0) { const m = p.dash > 0 || Math.hypot(p.vx, p.vz) > 8 ? DASH : PUSH; b.vx += nx * rel * m; b.vz += nz * rel * m; } b.x += nx * gap * .6; b.z += nz * gap * .6; if (this.mine.includes(id)) { p.x -= nx * gap * .4; p.z -= nz * gap * .4; this.wall(p); } }
        const f = Math.exp(-DRAG * dt), v = Math.hypot(b.vx, b.vz); if (v > MAX) { b.vx *= MAX / v; b.vz *= MAX / v; } b.vx *= f; b.vz *= f; b.x += b.vx * dt; b.z += b.vz * dt; const mouth = Math.abs(b.z) < POST - .35, deep = Math.abs(b.x) > HX - R + .25;
        if (Math.abs(b.z) > HZ - R) { b.z = Math.sign(b.z) * (HZ - R); b.vz *= -WALL; } if (deep && Math.abs(b.x) > HX - R + .5 && Math.abs(b.z) > POST - .35) { b.z = Math.sign(b.z) * (POST - .35); b.vz *= -.3; } if (Math.abs(b.x) > HX - R && !mouth && !(deep && Math.abs(b.z) <= POST)) { b.x = Math.sign(b.x) * (HX - R); b.vx *= -WALL; } if (Math.abs(b.x) > HX + R) { b.x = Math.sign(b.x) * (HX + R); b.vx *= -.2; }
        if (this.net !== 'ami' && !stop && Math.abs(b.x) > HX - .1 && !this.goals.some((q) => q.at > this.t)) { const e = { t: 'goal', team: b.x > 0 ? 0 : 1, at: Math.round((this.t + (this.net ? .2 : 0)) * 1000) / 1000 }; this.apply(e); ev.push(e); }
      }
      this.past.push([this.t, b.x, b.z, b.vx, b.vz]); if (this.past.length > 120) this.past.shift(); return ev;
    }
    wall(p) { p.x = Math.max(-HX + BODY, Math.min(HX - BODY, p.x)); p.z = Math.max(-HZ + BODY, Math.min(HZ - BODY, p.z)); }
    apply(e) { if (e.t === 'goal') { if (!this.goals.some((g) => g.at === e.at)) this.goals.push({ team: e.team, at: e.at }); } else if (e.t === 'dash' && !this.mine.includes(e.id) && this.p[e.id]) this.p[e.id].dash = .26; }
    world() { return { ...this.ball }; }
    // Le ballon du serveur à l'instant s. On regarde où était le nôtre au même instant, et on corrige une partie de l'écart.
    setWorld(w, s) {
      const b = this.ball; if (s === null) { Object.assign(b, w); this.past = []; return; } const g = this.last; if (g && (s < g.at + REPLAY / 2) !== (this.t < g.at + REPLAY / 2)) return; // l'un a déjà remis le ballon au centre, pas l'autre
      if (s > this.t || !this.past.length || this.past[0][0] - s > .3) return; let i = this.past.length - 1; while (i > 0 && this.past[i][0] > s) i--; const u = this.past[i], v = this.past[i + 1], m = v ? Math.max(0, (s - u[0]) / (v[0] - u[0])) : 0, h = v ? u.map((x, j) => x + (v[j] - x) * m) : u; // entre deux images, à l'instant exact
      const dx = w.x - h[1], dz = w.z - h[2], k = Math.hypot(dx, dz) > 3 ? 1 : .6, ux = (w.vx - h[3]) * k, uz = (w.vz - h[4]) * k; b.x += dx * k; b.z += dz * k; this.slip.x -= dx * k; this.slip.z -= dz * k; b.vx += ux; b.vz += uz; for (const q of this.past) { q[1] += dx * k; q[2] += dz * k; q[3] += ux; q[4] += uz; }
    }
    score(id) { return this.count(this.teams[0].includes(id) ? 0 : 1); }
    result() { const a = this.count(0), b = this.count(1), x = this.ball.x; return { winner: a > b ? 0 : b > a ? 1 : Math.abs(x) < .05 ? null : x > 0 ? 0 : 1 }; } // égalité : perd celui qui a le ballon le plus près de son but
    pose(id) { const { x, z, vx, vz, dir } = this.p[id]; return { x, z, vx, vz, dir }; }
    setPose(id, pose, s = this.t) { const p = this.p[id], late = this.net === 'hote' ? Math.max(0, Math.min(.15, this.t - s)) : 0; Object.assign(p, pose); p.x += p.vx * late; p.z += p.vz * late; /* le message a voyagé : il a avancé depuis */ p.old = 0; this.wall(this.p[id]); }

    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], me = this.teams[0].includes(p.id) ? 0 : 1, s = me ? -1 : 1, b = this.ball, out = {}; p.think -= dt;
      if (p.think <= 0) {
        p.think = L.react * (.7 + p.r() * .6); const mate = this.teams[me].find((id) => id !== p.id), q = mate && this.p[mate], far = (o) => Math.hypot(o.x - (b.x - s * 1.6), o.z - b.z), guard = q && p.r() < L.roles && (far(p) > far(q) + .4 || (Math.abs(far(p) - far(q)) <= .4 && p.k % 2)), miss = (p.r() - .5) * 2 * L.aim, bx = b.x + b.vx * .25, bz = b.z + b.vz * .25;
        if (guard && s * b.x > -3) p.goal = [-s * Math.max(2.5, HX - 2.6 - Math.max(0, s * bx) * .3), bz * .45 + miss]; // il reste derrière, entre le ballon et le but
        else { const ax = s * HX - bx, az = Math.max(-.8, Math.min(.8, bz)) * -.6 - bz * .4 + miss * .6, l = Math.hypot(ax, az) || 1, wx = bx - ax / l * (R + BODY + .15), wz = bz - az / l * (R + BODY + .15), behind = s * (bx - p.x) > .5; if (behind && Math.hypot(wx - p.x, wz - p.z) < 1) { p.goal = [bx + ax / l * 2, bz + az / l * 2]; p.press = p.r() < L.dash * .5; } else if (!behind && Math.abs(p.z - bz) < R + .9) p.goal = [bx - s * 2.6, bz + (p.z >= bz ? 1 : -1) * (Math.abs(bz) > HZ - R - 1 ? -Math.sign(bz) * (p.z >= bz ? 1 : -1) : 1) * (R + 1.1)]; else p.goal = [wx, wz + miss * .5]; }
      }
      const x = p.goal[0] - p.x, z = p.goal[1] - p.z, d = Math.hypot(x, z); if (d > .15) { out.x = x / d; out.z = z / d; } if (p.press) { out.press = true; p.press = false; } return out;
    }
  }

  /* ---------- Image : un terrain de plage entouré de boudins gonflables. Mon but est toujours à gauche. ---------- */
  function view(sim, st) {
    const { scene } = st, mat = MATTE(), add = (m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }, C = st.TEAM.map((t) => t.color); scene.background = new THREE.Color('#35bfe0'); const flip = st.role === 1;
    const sea = add(new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshLambertMaterial({ color: '#35bfe0' })), 0, -.9, 0); sea.rotation.x = -Math.PI / 2; sea.castShadow = false; const isle = add(new THREE.Mesh(bake([[G.cyl(1, 1.06, .8, 60), '#f8e2a8', [0, -.46, 0], [0, 0, 0], [14.5, 1, 10.5]], [G.cyl(1, 1.04, .3, 60), '#c8f3f2', [0, -.8, 0], [0, 0, 0], [15.6, 1, 11.6]]]), mat)); isle.castShadow = false;
    const field = add(new THREE.Mesh(new THREE.PlaneGeometry(HX * 2, HZ * 2), new THREE.MeshLambertMaterial({ map: canvasTex(1152, 640, (c, w, h) => { for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#7cc650' : '#8bd45c'; c.fillRect(i * w / 12, 0, w / 12 + 1, h); } c.strokeStyle = '#fff'; c.lineWidth = 9; c.strokeRect(5, 5, w - 10, h - 10); c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke(); c.beginPath(); c.arc(w / 2, h / 2, 100, 0, 7); c.stroke(); for (const [x, k] of [[0, 0], [w, 1]]) { c.globalAlpha = .55; c.fillStyle = C[k]; c.beginPath(); c.arc(x, h / 2, 190, 0, 7); c.fill(); c.globalAlpha = 1; c.stroke(); } }) })), 0, .01, 0); field.rotation.x = -Math.PI / 2; field.castShadow = false;
    const tubes = [], seg = (x, z, l, turn, c, i) => tubes.push([G.cap(.36, l), c, [x, .34, z], turn ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2]]); for (const s of [-1, 1]) { for (let i = 0; i < 12; i++) seg(-HX + .75 + i * 1.5, s * (HZ + .4), 1.0, false, i % 2 ? '#fff' : '#ff5f7a'); for (const k of [-1, 1]) for (let i = 0; i < 2; i++) seg(s * (HX + .4), k * (POST + .85 + i * 1.4), .85, true, i % 2 ? '#fff' : '#ff5f7a'); } add(new THREE.Mesh(bake(tubes), mat));
    // Buts : à la couleur de l'équipe qui les défend, avec un filet.
    const net = canvasTex(128, 128, (c, S) => { c.clearRect(0, 0, S, S); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 7; for (let i = 0; i <= 4; i++) { c.beginPath(); c.moveTo(i * 32, 0); c.lineTo(i * 32, S); c.moveTo(0, i * 32); c.lineTo(S, i * 32); c.stroke(); } }, true); net.repeat.set(2, 1.4); const netM = new THREE.MeshBasicMaterial({ map: net, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    [-1, 1].forEach((s, k) => { const c = C[k]; add(new THREE.Mesh(bake([[G.cyl(.2, .2, 3.3, 14), c, [s * HX, 1.6, -POST - .1]], [G.cyl(.2, .2, 3.3, 14), c, [s * HX, 1.6, POST + .1]], [G.cyl(.2, .2, POST * 2 + .5, 14), c, [s * HX, 3.25, 0], [Math.PI / 2, 0, 0]], [G.round(3, .1, POST * 2 + .3, .04), '#f4d79a', [s * (HX + 1.5), 0, 0]], [G.sph(.3, 12, 10), '#ffd23f', [s * HX, 3.3, -POST - .1]], [G.sph(.3, 12, 10), '#ffd23f', [s * HX, 3.3, POST + .1]]]), mat)); const back = new THREE.Mesh(new THREE.PlaneGeometry(POST * 2, 3.2), netM); back.position.set(s * (HX + 2.9), 1.6, 0); back.rotation.y = Math.PI / 2; const top = new THREE.Mesh(new THREE.PlaneGeometry(2.9, POST * 2), netM); top.position.set(s * (HX + 1.45), 3.2, 0); top.rotation.x = Math.PI / 2; scene.add(back, top); });
    for (const [k, x, z, s] of [['palm', -12, -7, 1.1], ['palm', 12.2, -7, 1.15], ['palm', -12, 7, .9], ['palm', 12.2, 7, .9], ['fern', -5, -8, .8], ['fern', 5.5, -8, .8], ['fern', -5, 8, .7], ['fern', 5.5, 8, .7]]) { const m = add(new THREE.Mesh(SCENERY[k](), mat), x, -.1, z); m.scale.setScalar(s); if (z > 0 !== flip && k === 'palm') m.visible = false; } // pas d'arbre devant la caméra
    // Le ballon : tranches de couleurs, il roule vraiment.
    const cols = ['#ff4d5e', '#ffffff', '#ffd23f', '#ffffff', '#2f9bff', '#ffffff'], ballT = canvasTex(768, 256, (c) => { cols.forEach((k, i) => { c.fillStyle = k; c.fillRect(i * 128, 0, 128, 256); }); c.fillStyle = '#ff4fa0'; c.fillRect(0, 0, 768, 26); c.fillRect(0, 230, 768, 26); }), ball = add(new THREE.Mesh(new THREE.SphereGeometry(R, 36, 24), new THREE.MeshStandardMaterial({ map: ballT, roughness: .35 }))), axis = new THREE.Vector3(), turn = new THREE.Quaternion(); let bx = 0, bz = 0, party = 9;
    const ghost = new THREE.Mesh(new THREE.RingGeometry(R * .96, R * 1.07, 40), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .5, depthWrite: false })); ghost.rotation.x = -Math.PI / 2; ghost.position.y = .04; scene.add(ghost); const arrow = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 1.7), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(256, 128, (c, w, h) => { c.clearRect(0, 0, w, h); c.fillStyle = '#fff'; for (const x of [18, 92, 166]) { c.beginPath(); c.moveTo(x, 14); c.lineTo(x + 26, 14); c.lineTo(x + 72, 64); c.lineTo(x + 26, 114); c.lineTo(x, 114); c.lineTo(x + 46, 64); c.fill(); } }) })); arrow.rotation.set(-Math.PI / 2, 0, flip ? Math.PI : 0); arrow.position.set(flip ? -5.4 : 5.4, .05, 0); scene.add(arrow);

    return {
      flip, camera: { look: [0, .3, flip ? -.3 : .3], tilt: .92, halfW: 10.6, halfH: 6.1 },
      event(e) {
        if (e.t === 'dash') st.burst(st.pilots[e.id].root.position, 4, ['#ffffff']);
        if (e.t === 'goal') { party = 0; const ours = e.team === st.role; for (const id of sim.teams[e.team]) st.float(id, 'But !', !ours); st.burst({ x: (e.team ? -1 : 1) * HX, y: 1, z: 0 }, 34, [C[e.team], '#ffffff', '#ffd23f']); st.shake(.3); if (ours) [1, 2, 3].forEach((n, i) => setTimeout(() => st.beat(n), i * 130)); else st.beat(0, true); }
      },
      update(dt, T) {
        party += dt; const b = sim.ball, q = sim.slip, k = Math.exp(-9 * dt); q.x *= k; q.z *= k; if (Math.hypot(q.x, q.z) > 2) q.x = q.z = 0; /* une correction se rattrape en glissant */ const nx = b.x + q.x, nz = b.z + q.z, jump = Math.hypot(nx - bx, nz - bz) > 2.5, dx = nx - bx, dz = nz - bz, d = Math.hypot(dx, dz); if (!jump && d > 1e-4) { axis.set(dz / d, 0, -dx / d); turn.setFromAxisAngle(axis, d / R); ball.quaternion.premultiply(turn); } bx = nx; bz = nz; ball.position.set(bx, R + (jump ? 0 : Math.min(.12, Math.hypot(b.vx, b.vz) * .012) * Math.abs(Math.sin(T * 9))), bz); ghost.position.set(bx, .04, bz); arrow.material.opacity = sim.t < 6 ? .55 + Math.sin(T * 7) * .35 : 0; arrow.visible = sim.t < 6;
        const g = sim.last, cheer = sim.frozen; for (const id of sim.ids) { const p = sim.p[id], win = cheer && g.team === st.side(id), near = Math.hypot(b.x - p.x, b.z - p.z) < R + BODY + .35; st.place(id, p.x, win && party < 1.6 ? Math.abs(Math.sin(T * 9)) * .5 : 0, p.z, p.dir, Math.hypot(p.vx, p.vz) / SPEED, false); const s = Math.sin(T * 13 + p.k); st.pilots[id].hands(...(win ? [[-.6, 1.9, .2], [.6, 1.9, .2]] : near ? [[-.4, 1.3, .72], [.4, 1.3, .72]] : [[-.45, .95 + s * .12, .45], [.45, .95 - s * .12, .45]])); }
        st.hint(cheer ? (g.team === st.role ? 'But pour vous !' : 'But pour les autres !') : sim.t < 5 ? 'Pousse le ballon à droite, dans le but !' : sim.t > TIME - 10 && sim.count(0) === sim.count(1) && sim.t < TIME - 5 ? 'Égalité : éloigne le ballon de ton but !' : '');
      },
    };
  }
  function legal(sim, id, e) { return e.t === 'dash' ? { t: 'dash', id } : null; } // les buts, c'est le serveur
  return { id: 'ballon', legal, name: 'Ballon Géant', button: 'Foncer', stick: true, cool: (sim, id) => sim.p[id].cool / COOL, chip: () => '', points: (sim, k) => sim.count(k), unit: (n) => `${n} but${n > 1 ? 's' : ''}`,
    rules: ['Poussez le ballon géant dans le but de droite.', 'Foncer : une grosse poussée.', 'Égalité : gagne celui qui a repoussé le ballon.'], Sim, view, BOTS };
});
