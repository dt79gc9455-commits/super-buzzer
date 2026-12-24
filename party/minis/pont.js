/* Le Pont Caché : le bon chemin s'allume, puis s'éteint. Il faut traverser de mémoire : une mauvaise dalle casse et renvoie au départ. 3 manches.
   Règles en haut (testées dans Node), image en bas. En ligne : une dalle cassée l'est pour tous (« crac ») ; le serveur annonce la fin de chaque manche (« stop »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).pont = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const MAN = 3, SHOW = 2.8, RUN = 14, REST = 1.8, S = 1.45, C = 8, L = 5, HX = C * S / 2, HZ = L * S / 2, FAR = HX + 2.3, PTS = [3, 2, 1, 0], CFG = { time: 60, speed: 4.6, cool: 2.2, spot: (i, n) => [-HX - 1.2, (i - (n - 1) / 2) * 1.5], bound: (p) => { p.x = U.clamp(p.x, -FAR + .4, FAR - .4); p.z = U.clamp(p.z, -HZ + .3, HZ - .3); } };
  const BOTS = { tranquille: { know: .8, wait: .3, dash: .1 }, sport: { know: .9, wait: .13, dash: .35 }, zinzin: { know: .94, wait: .08, dash: .7 } };
  const center = (i) => [(Math.floor(i / L) + .5) * S - HX, (i % L + .5) * S - HZ];
  class Sim extends U.Walk {
    constructor(o) {
      super(o, CFG); const r = U.random((o.seed || 1) * 13 + 7); this.paths = Array.from({ length: MAN }, () => { const l = []; let k = Math.floor(r() * L); for (let c = 0; c < C; c++) { l.push(c * L + k); if (c < C - 1 && r() < .68) { const n = r() < .3 ? 2 : 1; let s = r() < .5 ? 1 : -1; if (k + s < 0 || k + s >= L) s = -s; for (let i = 0; i < n && k + s >= 0 && k + s < L; i++) { k += s; l.push(c * L + k); } } } return l; });
      this.m = 0; this.kind = 'show'; this.k = 0; this.stop = {}; this.came = this.paths.map(() => ({})); this.broken = this.paths.map(() => ({})); this.finished = false;
    }
    get over() { return this.finished; }
    in(id) { return this.came[this.m][id] !== undefined; }
    tile(x, z) { const u = (x + HX) / S, v = (z + HZ) / S, c = Math.floor(u), l = Math.floor(v), e = .05; return c < 0 || c >= C || l < 0 || l >= L || u - c < e || c + 1 - u < e || v - l < e || l + 1 - v < e ? null : c * L + l; }
    home(id, stun = 0) { const p = this.p[id], [x, z] = CFG.spot(p.k, this.ids.length); Object.assign(p, { x, z, vx: 0, vz: 0, kx: 0, kz: 0, dash: 0, stun, safe: stun + .8, dir: Math.PI / 2, goal: null, step: 0 }); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t += dt; this.k += dt; const m = this.m;
      if (this.kind === 'show' && this.k >= SHOW) { this.kind = 'run'; this.k -= SHOW; }
      else if (this.kind === 'run') {
        for (const id of this.mine) {
          const p = this.p[id]; if (this.in(id)) { this.move(p, this.toward(p, FAR - 1.1, p.z), dt, []); continue; } this.move(p, this.bots[id] ? this.brain(p, dt) : inputs[id] || {}, dt, ev); const i = this.tile(p.x, p.z);
          if (i !== null && !this.paths[m].includes(i)) { const e = { t: 'crac', id, m, i, x: p.x, z: p.z, at: this.t }; this.apply(e); ev.push(e); } else if (p.x > HX + .15) { const e = { t: 'vu', id, m, at: this.t }; this.apply(e); ev.push(e); }
        }
        if (this.net !== 'ami' && this.stop[m] === undefined && (this.k >= RUN || this.ids.every((id) => this.in(id)))) { const e = { t: 'stop', m, at: this.t + (this.net ? .35 : 0) }; this.apply(e); ev.push(e); }
        if (this.t >= this.stop[m]) { this.kind = 'end'; this.k = this.t - this.stop[m]; ev.push({ t: 'show', m }); }
      } else if (this.kind === 'end' && this.k >= REST) { if (m + 1 >= MAN) this.finished = true; else { this.m++; this.kind = 'show'; this.k -= REST; for (const id of this.ids) this.home(id); } }
      return ev;
    }
    shove(e) { if (this.kind === 'run' && !this.in(e.to)) super.shove(e); }
    apply(e) { if (e.t === 'crac') { this.broken[e.m][e.i] = 1; if (e.m === this.m) this.home(e.id, .9); } else if (e.t === 'vu') { if (this.came[e.m][e.id] === undefined) this.came[e.m][e.id] = e.at; } else if (e.t === 'stop') { if (this.stop[e.m] === undefined) this.stop[e.m] = e.at; } else super.apply(e); }
    points(id, m) { const c = this.came[m]; return c[id] === undefined ? 0 : PTS[this.ids.filter((o) => c[o] !== undefined && c[o] < c[id]).length]; }
    score(id) { return this.paths.reduce((s, _, m) => s + (m < this.m || this.kind === 'end' ? this.points(id, m) : 0), 0); }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.paths.reduce((s, _, m) => s + this.points(id, m), 0)])) }; }
    brain(p, dt) {
      const B = BOTS[this.bots[p.id]], path = this.paths[this.m]; if (p.stun > 0) return {}; p.think -= dt; const at = this.tile(p.x, p.z), n = path.indexOf(at); if (n >= 0 && n + 1 > (p.step || 0)) { p.step = n + 1; p.goal = null; p.think = B.wait * (.4 + p.r() * 1.2); }
      if (!p.goal) { const s = p.step || 0; if (s >= path.length) p.goal = [FAR - .8, center(path[path.length - 1])[1]]; else { p.goal = center(path[s]); if (s > 0 && p.r() > B.know) { const o = path[s - 1], l = [o + L, o % L ? o - 1 : -1, o % L < L - 1 ? o + 1 : -1].filter((i) => i >= 0 && i < C * L && !path.includes(i) && !this.broken[this.m][i]); if (l.length) p.goal = center(l[Math.floor(p.r() * l.length)]); } p.goal = [p.goal[0] + (p.r() - .5) * .3, p.goal[1] + (p.r() - .5) * .3]; } }
      if (p.think > 0) return {}; if (p.kx * p.kx + p.kz * p.kz > .5) return {}; const [a, b] = p.goal; if (at === null && p.x < -HX + .1 && Math.abs(b - p.z) > .25) return this.toward(p, Math.min(p.x, -HX - .5), b, .1); const o = this.toward(p, a, b, .12); if (o.x === undefined) p.goal = null;
      if (p.cool <= 0 && p.r() < dt * B.dash) for (const id of this.ids) if (id !== p.id && !this.in(id)) { const q = this.p[id], dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d < 1.3 && Math.abs(q.x) < HX && Math.abs(p.x) < HX) return { x: dx / d, z: dz / d, press: true }; } return o;
    }
  }

  /* ---------- Image : un canyon de nuages ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#8fc9ff', ground: null, props: [['spire', -11, -9, .9, -5], ['spire', 11, -9.6, 1, -5], ['tiki', -9.4, -3.9, .8, 0], ['tiki', 9.4, -3.9, .8, 0]] }); d.flat(140, 140, { color: '#cfe9ff' }, 0, -7, 0);
    for (const s of [-1, 1]) d.solid([[G.box(2.9, 3, HZ * 2 + 1.6), '#c98a4b', [0, -1.52, 0]], [G.box(2.9, .3, HZ * 2 + 1.6), s < 0 ? '#7fd06a' : '#ffd23f', [0, -.13, 0]]], s * (HX + 1.5), 0, 0); d.solid([-7, -3.5, 0, 3.5, 7].map((x, i) => [G.sph(1.8, 14, 10), '#ffffff', [x * 1.4, -5.6, 2 + (i % 2) * 2], [0, 0, 0], [1.5, .6, 1]]));
    const geo = G.round(S - .12, .34, S - .12, .08), tiles = [...Array(C * L)].map((_, i) => { const [x, z] = center(i), m = d.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: '#f3e3c3', emissive: '#29d17c', emissiveIntensity: 0 })), x, -.18, z); return { m, x, z, fall: 0, glow: 0 }; }), base = new THREE.Color('#f3e3c3'), alt = new THREE.Color('#e0c795'), good = new THREE.Color('#0fb457'), drops = {}; let shown = -1;
    return {
      camera: { look: [0, .1, .3], tilt: .92, halfW: 8.7, halfH: 5.1 },
      event(e) {
        if (e.t === 'crac') { drops[e.id] = { t: 0, x: e.x, z: e.z }; st.burst({ x: e.x, y: .2, z: e.z }, 10, ['#f3e3c3', '#c98a4b']); st.float(e.id, 'Crac !', true); if (e.id === st.me) { st.shake(.3); st.beat(0, true); } }
        if (e.t === 'vu') { st.float(e.id, 'Traversé !'); const p = sim.p[e.id]; st.burst({ x: p.x, y: 1.6, z: p.z }, 14, ['#ffd23f', '#fff']); if (e.id === st.me) st.beat(3); } if (e.t === 'show') for (const id of sim.ids) { const n = sim.points(id, e.m); if (n) st.float(id, `+${n}`); }
      },
      update(dt, T) {
        const m = sim.m, path = sim.paths[m]; if (shown !== m) { shown = m; tiles.forEach((t) => { t.fall = 0; }); }
        const under = new Set(sim.ids.map((id) => sim.tile(sim.p[id].x, sim.p[id].z)));
        tiles.forEach((t, i) => { const n = path.indexOf(i), on = sim.kind === 'show' ? n >= 0 && sim.k > .3 + n * .1 && sim.k < SHOW - .15 : sim.kind === 'end' ? n >= 0 : under.has(i) && n >= 0; t.glow += ((on ? 1 : 0) - t.glow) * Math.min(1, dt * 12); t.m.material.color.copy((Math.floor(i / L) + i % L) % 2 ? base : alt).lerp(good, t.glow); t.m.material.emissiveIntensity = t.glow * .3; if (sim.broken[m][i]) t.fall += dt; else t.fall = 0; t.m.position.y = -.18 - t.fall * t.fall * 14; t.m.rotation.x = t.fall * 2; t.m.visible = t.fall < .9; });
        sim.ids.forEach((id, i) => { const p = sim.p[id], o = drops[id]; if (o && (o.t += dt) < .75) { st.place(id, o.x, -o.t * o.t * 13, o.z, p.dir, 0, true); st.pilots[id].hands(...U.HANDS.up); return; } delete drops[id]; st.place(id, p.x, sim.in(id) ? Math.abs(Math.sin(T * 7 + i)) * .3 : 0, p.z, sim.in(id) ? 0 : p.dir, Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); st.pilots[id].hands(...(sim.in(id) ? U.HANDS.up : U.HANDS.run(Math.sin(T * 13 + i)))); });
        st.hint(sim.kind === 'show' ? 'Retiens le chemin vert !' : sim.kind === 'run' && !sim.in(st.me) && sim.k < 3 ? 'Traverse !' : sim.kind === 'end' && sim.k < REST - .2 ? (m + 1 < MAN ? `Manche ${m + 1} terminée` : '') : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) {
    if (e.t !== 'crac' && e.t !== 'vu') return U.Walk.legal(sim, id, e, x); if (!Number.isInteger(e.m) || !sim.paths[e.m] || Math.abs(e.m - sim.m) > 1 || !U.when(sim, e, x)) return null; // la fin d'une manche peut arriver un peu après
    if (e.t === 'vu') return sim.came[e.m][id] === undefined && (e.m !== sim.m || sim.p[id].x > HX - 3 * x) ? { t: 'vu', id, m: e.m, at: e.at } : null; return Number.isInteger(e.i) && e.i >= 0 && e.i < C * L && !sim.paths[e.m].includes(e.i) && Number.isFinite(e.x) && Number.isFinite(e.z) && Math.abs(e.x) < 12 && Math.abs(e.z) < 6 ? { t: 'crac', id, m: e.m, i: e.i, x: e.x, z: e.z, at: e.at } : null;
  }
  return { id: 'pont', legal, name: 'Le Pont Caché', button: 'Pousser', stick: true, left: (sim) => (sim.kind === 'run' ? Math.max(0, Math.ceil(RUN - sim.k)) : null), cool: (sim, id) => sim.p[id].cool / CFG.cool, unit: (n) => `${n} point${n > 1 ? 's' : ''}`, rules: ['Retiens le chemin vert.', 'Il s\'éteint : traverse de mémoire !', 'Mauvaise dalle : retour au départ.'], Sim, view, BOTS };
});
