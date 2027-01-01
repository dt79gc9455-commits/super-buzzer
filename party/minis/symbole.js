/* Le Bon Symbole : un symbole s'affiche, on court sur une case qui le porte ; toutes les autres tombent. Il y en a de moins en moins, et ça va de plus en plus vite.
   Règles en haut (testées dans Node), image en bas. En ligne : chacun annonce sa chute (« fall »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).symbole = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const NX = 4, NZ = 3, S = 3.3, HX = NX * S / 2, HZ = NZ * S / 2, SAFE = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1], WAIT = [3.7, 3.2, 2.8, 2.5, 2.3, 2.1, 2.1, 1.9, 1.8, 1.35, 1.15, .95, .85], DOWN = 1.5, BREAK = .8, SIGNS = 5, NAMES = ['l\'étoile', 'le cœur', 'la lune', 'la goutte', 'l\'éclair'], CFG = { time: 60, speed: 5.7, cool: 2.4, spot: U.ring(2.4), bound: U.rect(HX + .4, HZ + .4) };
  const BOTS = { tranquille: { react: .85, wrong: .1, dash: 0 }, sport: { react: .55, wrong: .04, dash: .05 }, zinzin: { react: .32, wrong: .015, dash: .12 } };
  const tile = (x, z) => { const i = Math.floor((x + HX) / S), j = Math.floor((z + HZ) / S); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; }, mid = (n) => [(n % NX + .5) * S - HX, (Math.floor(n / NX) + .5) * S - HZ];
  class Sim extends U.Walk {
    constructor(o) {
      super(o, CFG); const r = U.random((o.seed || 1) * 13 + 7); this.falls = {}; this.turns = []; let t = 1.4, was = [5, 6];
      SAFE.forEach((n, k) => { const reach = Math.max(3.5, (WAIT[k] - .75) * CFG.speed); let safe; for (let e = 0; e < 60; e++) { safe = U.mix([...Array(NX * NZ).keys()], r).slice(0, n); if (was.every((a) => safe.some((b) => Math.hypot(mid(a)[0] - mid(b)[0], mid(a)[1] - mid(b)[1]) < reach)) && (k < 6 || !safe.some((b) => was.includes(b)))) break; } const s = Math.floor(r() * SIGNS); this.turns.push({ s, safe, tiles: [...Array(NX * NZ)].map((_, i) => (safe.includes(i) ? s : (s + 1 + Math.floor(r() * (SIGNS - 1))) % SIGNS)), call: t, drop: t + WAIT[k], up: t + WAIT[k] + DOWN }); was = safe; t += WAIT[k] + DOWN + BREAK; }); this.time = t; // toujours une bonne case assez près
    }
    out(id) { return this.falls[id] !== undefined; }
    get left() { return this.ids.filter((id) => !this.out(id)); }
    get over() { return this.t >= this.time || (this.left.length <= 1 && this.t >= Math.max(...Object.values(this.falls)) + 1.3); }
    turnAt(t) { return Math.max(0, this.turns.findIndex((q) => t < q.up + BREAK)); }
    down(n, t = this.t) { const q = this.turns[this.turnAt(t)]; return n < 0 || (t >= q.drop && t < q.up && !q.safe.includes(n)); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(this.time, this.t + dt);
      for (const id of this.mine) { const p = this.p[id]; if (this.out(id)) continue; this.move(p, this.bots[id] ? this.brain(p, dt) : inputs[id] || {}, dt, ev); if (this.down(tile(p.x, p.z))) { const e = { t: 'fall', id, at: this.t }; this.apply(e); ev.push(e); } } return ev;
    }
    apply(e) { if (e.t === 'fall') { if (!this.out(e.id)) this.falls[e.id] = e.at; } else super.apply(e); }
    score(id) { return this.out(id) ? this.turns.filter((q) => q.up <= this.falls[id]).length : this.turns.filter((q) => q.drop <= this.t).length; }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.score(id) + (this.out(id) ? 0 : 1)])) }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], k = this.turnAt(this.t), q = this.turns[k]; if (this.t < q.call) { p.seen = null; return p.goal ? this.toward(p, ...p.goal, .3) : {}; }
      if (p.seen !== k) { p.seen = k; p.wait = L.react * (.7 + p.r() * .7); const l = p.r() < L.wrong ? [...Array(NX * NZ).keys()].filter((n) => !q.safe.includes(n)) : q.safe, best = l.map((n) => [n, Math.hypot(mid(n)[0] - p.x, mid(n)[1] - p.z) + p.r()]).sort((a, b) => a[1] - b[1])[0][0]; p.next = [mid(best)[0] + (p.r() - .5) * 1.5, mid(best)[1] + (p.r() - .5) * 1.5]; }
      if ((p.wait -= dt) > 0) return {}; p.goal = p.next; const o = this.toward(p, ...p.goal, .3); if (p.cool <= 0 && o.x === undefined && this.ids.some((id) => id !== p.id && !this.out(id) && U.near(p, this.p[id], 1.3)) && p.r() < dt * L.dash) o.press = true; if (o.press) { const v = this.ids.map((id) => this.p[id]).find((w) => w !== p && !this.out(w.id) && U.near(p, w, 1.3)); return { x: v.x - p.x, z: v.z - p.z, press: true }; } return o;
    }
  }

  /* ---------- Image : des dalles au-dessus d'une mer de nuages ---------- */
  const INK = ['#ffb800', '#ff3f6c', '#7d5bff', '#1f9fff', '#23b45a'], draw = (c, k, x, y, s) => { c.save(); c.translate(x, y); c.scale(s, s); c.fillStyle = INK[k]; c.strokeStyle = '#2a1a3e'; c.lineWidth = .12; c.lineJoin = 'round'; c.beginPath(); if (k === 0) for (let i = 0; i < 10; i++) { const a = i / 10 * 6.2832 - 1.5708, r = i % 2 ? .44 : 1; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); } else if (k === 1) { c.moveTo(0, .9); c.bezierCurveTo(-1.5, -.1, -.8, -1.2, 0, -.45); c.bezierCurveTo(.8, -1.2, 1.5, -.1, 0, .9); } else if (k === 2) { c.arc(0, 0, .95, .9, 5.4); c.arc(.42, 0, .74, 5, 1.28, true); } else if (k === 3) { c.moveTo(0, -1); c.bezierCurveTo(.4, -.35, .72, -.05, .72, .32); c.arc(0, .32, .7, 0, Math.PI); c.bezierCurveTo(-.72, -.05, -.4, -.35, 0, -1); } else for (const [a, b] of [[.25, -1], [-.65, .15], [-.08, .15], [-.3, 1], [.65, -.25], [.08, -.25]]) c.lineTo(a, b); c.closePath(); c.fill(); c.stroke(); c.restore(); };
  function view(sim, st) {
    const d = U.decor(st, { sky: '#8fd3ff', ground: null }), puff = []; for (let i = 0; i < 26; i++) puff.push([G.sph(1.6 + i % 4 * .5, 12, 8), i % 2 ? '#ffffff' : '#e6f4ff', [-15 + i * 7.3 % 30, -7, -13 + i * 4.7 % 22], [0, 0, 0], [1.5, .6, 1.1]]); d.solid(puff);
    const pics = INK.map((_, k) => canvasTex(256, 256, (c) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 256, 256); draw(c, k, 128, 128, 84); })), mats = pics.map((map) => new THREE.MeshLambertMaterial({ map })), top = new THREE.PlaneGeometry(S - .42, S - .42).rotateX(-Math.PI / 2), base = [bake([[G.round(S - .12, .7, S - .12, .16), '#b98cff', [0, -.36, 0]]]), bake([[G.round(S - .12, .7, S - .12, .16), '#ffb36b', [0, -.36, 0]]])];
    const tiles = [...Array(NX * NZ)].map((_, n) => { const g = new THREE.Group(), [x, z] = mid(n), a = new THREE.Mesh(base[(n + Math.floor(n / NX)) % 2], d.mat), b = new THREE.Mesh(top, mats[0]); b.position.y = .015; b.receiveShadow = a.receiveShadow = true; g.add(a, b); g.position.set(x, 0, z); st.scene.add(g); return g; });
    d.solid([[G.round(4, 4, .4, .16), '#ff8a1f', [0, 0, 0]], [G.cyl(.16, .16, 4, 8), '#8a5a37', [0, -3.6, -.1]]], 0, 3.3, -HZ - 1.6); const sign = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), new THREE.MeshBasicMaterial({ map: pics[0] })), none = canvasTex(64, 64, (c) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 64, 64); }); sign.position.set(0, 3.3, -HZ - 1.37); st.scene.add(sign); let last = -1;
    return {
      camera: { look: [0, .8, -1.1], tilt: .86, halfW: 7.6, halfH: 5.9 },
      event(e) { if (e.t === 'fall') { st.float(e.id, 'Tombé !', true); if (e.id === st.me) { st.shake(.4); st.beat(0, true); } } else if (e.t === 'bump' && e.to === st.me) st.shake(.2); },
      update(dt, T) {
        const t = sim.t, k = sim.turnAt(t), q = sim.turns[k], call = t >= q.call, sunk = t >= q.drop && t < q.up, left = q.drop - t; if (call && last !== k) { last = k; st.beat(2); } sign.material.map = call && t < q.up ? pics[q.s] : none; sign.scale.setScalar(call ? 1 + Math.max(0, .25 - (t - q.call)) : 1);
        tiles.forEach((g, n) => { const bad = !q.safe.includes(n), f = bad ? (sunk ? t - q.drop : t >= q.up ? Math.max(0, .5 - (t - q.up)) * 2 : 0) : 0; g.children[1].material = mats[t >= q.up && sim.turns[k + 1] ? sim.turns[k + 1].tiles[n] : q.tiles[n]]; g.position.y = sunk ? -f * f * 14 : -f * 5; g.visible = g.position.y > -13; g.rotation.z = bad && call && left > 0 && left < .8 ? Math.sin(T * 50 + n) * .025 : 0; });
        sim.ids.forEach((id, i) => { const p = sim.p[id], f = sim.out(id) ? t - sim.falls[id] : 0, v = st.pilots[id]; st.place(id, p.x, -f * f * 9, p.z, p.dir, f ? 0 : Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0 || f > 0); v.root.visible = f < 1.3; v.hands(...(f ? U.HANDS.up : U.HANDS.run(Math.sin(T * 13 + i)))); });
        st.hint(call && t < q.drop ? `Vite : ${NAMES[q.s]} !` : k === 0 && !call ? 'Attends le symbole…' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { return e.t === 'fall' ? (!sim.out(id) && U.when(sim, e, x) ? { t: 'fall', id, at: e.at } : null) : U.Walk.legal(sim, id, e, x); }
  function cheat(sim, id, q, s) { const k = sim.turns[sim.turnAt(s)]; return s > k.drop + .6 && s < k.up && sim.down(tile(q.x, q.z), s) ? { t: 'fall', id, at: sim.t } : null; }
  return { id: 'symbole', legal, cheat, name: 'Le Bon Symbole', button: 'Foncer', stick: true, clock: false, cool: (sim, id) => sim.p[id].cool / CFG.cool, out: (sim, id) => sim.out(id), chip: (sim, id) => (sim.out(id) ? 'Tombé' : ''), unit: (n) => `${n} tour${n > 1 ? 's' : ''} tenu${n > 1 ? 's' : ''}`, rules: ['Un symbole apparaît sur le panneau.', 'Cours sur une case qui le porte.', 'Les autres cases tombent !'], Sim, view, BOTS };
});
