/* Les Jumeaux : des cartes à l'envers, on en retourne deux à la fois pour trouver les paires. Une petite table, puis une grande. Chacun a les mêmes cartes. Règles en haut, image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).paires = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const SETS = [8, 12], PAIRS = [4, 6], LEN = 10, SHUT = .75, CFG = { time: 58, len: LEN, start: () => ({ d: 0, open: [], shut: 0, done: {}, know: {}, wait: 0, last: 0 }), pose: [] }, BOTS = { tranquille: { fast: .95, mem: .34 }, sport: { fast: .76, mem: .56 }, zinzin: { fast: .56, mem: .82 } };
  class Sim extends U.Race {
    constructor(o) { super(o, CFG); const r = U.random((o.seed || 1) * 23 + 19); const kinds = U.mix([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], r); this.sets = SETS.map((n, m) => U.mix(Array.from({ length: n }, (_, i) => kinds[(m ? 4 : 0) + (i >> 1)]), r)); }
    set(d) { return d < PAIRS[0] ? 0 : 1; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(CFG.time, this.t + dt);
      for (const id of this.ids) { const p = this.p[id]; if (p.shut > 0 && (p.shut -= dt) <= 0) this.close(p); p.wait = Math.max(0, p.wait - dt); }
      for (const id of this.mine) { const p = this.p[id]; if (this.fin[id] !== undefined || p.shut > 0 || p.wait > 0 || this.t < .3) continue; let c = (inputs[id] || {}).pick; if (this.bots[id]) { const L = BOTS[this.bots[id]]; if (p.go === undefined) p.go = this.t + L.fast * (.6 + p.r() * .8); if (this.t < p.go) continue; p.go = undefined; c = this.guess(p, L); } if (!this.can(p, c)) continue; const e = { t: 'carte', id, c, at: U.r3(this.t) }; this.apply(e); ev.push(e); this.cross(p, ev); }
      return ev;
    }
    can(p, c) { return Number.isInteger(c) && c >= 0 && p.d < LEN && c < SETS[this.set(p.d)] && !p.done[c] && !p.open.includes(c); }
    close(p) { p.open = []; p.shut = 0; }
    guess(p, L) { const s = this.sets[this.set(p.d)], all = s.map((_, i) => i).filter((i) => this.can(p, i)); if (p.open.length) { const a = p.open[0], b = all.find((i) => s[i] === s[a] && p.know[i]); if (b !== undefined) return b; } else for (const i of all) if (p.know[i] && all.some((j) => j !== i && p.know[j] && s[i] === s[j])) return i; const fresh = all.filter((i) => !p.know[i]), l = fresh.length ? fresh : all, c = l[Math.floor(p.r() * l.length)]; if (p.r() < L.mem) p.know[c] = 1; return c; }
    apply(e) {
      if (e.t !== 'carte') return super.apply(e); const p = this.p[e.id]; if (p.open.length > 1) this.close(p); if (!this.can(p, e.c)) return; const s = this.sets[this.set(p.d)]; p.last = e.at; p.open.push(e.c); if (p.open.length < 2) return; const [a, b] = p.open;
      if (s[a] === s[b]) { p.done[a] = p.done[b] = 1; p.open = []; p.d++; if (p.d === PAIRS[0]) { p.done = {}; p.know = {}; p.wait = .8; } } else p.shut = SHUT; // raté : on a le temps de les voir
    }
  }
  /* ---------- Image : une table de jeu ---------- */
  const INK = ['#e8262c', '#2f7df0', '#ffb300', '#2fae4e', '#a045d8', '#ff7a1f', '#12b5b0', '#ff4fa0', '#5a4bd8', '#8a5a37'];
  const glyph = (k) => canvasTex(200, 200, (c) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, 200, 200); c.translate(100, 100); c.fillStyle = c.strokeStyle = INK[k]; c.beginPath(); const star = (n, a, b) => { for (let i = 0; i < n * 2; i++) { const r = i % 2 ? b : a, t = i * Math.PI / n - Math.PI / 2; c.lineTo(Math.cos(t) * r, Math.sin(t) * r); } };
    [() => { c.moveTo(0, 70); c.bezierCurveTo(-110, -10, -60, -90, 0, -38); c.bezierCurveTo(60, -90, 110, -10, 0, 70); }, () => { c.arc(0, 0, 66, .7, 5.58); c.arc(36, 0, 48, 5.1, 1.18, true); }, () => star(5, 76, 34), () => { for (let i = 0; i < 4; i++) { c.moveTo(0, 0); c.arc(Math.cos(i * 1.571 + .785) * 36, Math.sin(i * 1.571 + .785) * 36, 33, 0, 7); } }, () => { c.moveTo(0, -76); c.bezierCurveTo(70, 10, 56, 70, 0, 70); c.bezierCurveTo(-56, 70, -70, 10, 0, -76); }, () => { c.moveTo(18, -78); c.lineTo(-48, 12); c.lineTo(-6, 12); c.lineTo(-20, 78); c.lineTo(48, -16); c.lineTo(6, -16); }, () => { c.rect(-22, -70, 44, 140); c.rect(-70, -22, 140, 44); }, () => star(12, 76, 52), () => { c.moveTo(0, -72); c.lineTo(74, 62); c.lineTo(-74, 62); }, () => { c.arc(0, 0, 70, 0, 7); c.moveTo(34, 0); c.arc(0, 0, 34, 0, 7, true); }][k](); c.closePath(); c.fill(); });
  function view(sim, st) {
    const d = U.decor(st, { sky: '#35205c', ground: '#281745', props: [['lantern', -9.4, -5, 1, -.4], ['lantern', 9.4, -5, 1, -.4]], light: { HemisphereLight: ['#fff0f8', 1.8], DirectionalLight: ['#ffe8c8', 1.8] } }), me = sim.ids.includes(st.me) ? st.me : sim.ids[0], n = sim.ids.length, pics = [...Array(10)].map((_, k) => new THREE.MeshBasicMaterial({ map: glyph(k) })), back = new THREE.MeshLambertMaterial({ map: canvasTex(200, 200, (c) => { c.fillStyle = '#ff12c4'; c.fillRect(0, 0, 200, 200); c.strokeStyle = '#ffd23f'; c.lineWidth = 12; c.strokeRect(16, 16, 168, 168); c.fillStyle = '#ffd23f'; c.font = '400 120px "Titan One",Fredoka,sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 100, 108); }) });
    d.solid([[G.round(19, .8, 9, .3), '#7a4a2a', [0, -.42, 0]], [G.round(10.6, 7.5, .4, .25), '#2f8f5b', [0, 3.75, -2.5]]]); const edge = new THREE.MeshLambertMaterial({ color: '#fff' }), face = new THREE.PlaneGeometry(1.84, 1.84), cards = [...Array(12)].map(() => { const g = new THREE.Group(), b = new THREE.Mesh(G.round(1.98, 1.98, .12, .06), edge), f = new THREE.Mesh(face, pics[0]), k = new THREE.Mesh(face, back); k.position.z = .08; f.position.z = -.08; f.rotation.y = Math.PI; g.add(b, f, k); g.a = 0; st.scene.add(g); return g; }); let shown = -1;
    return {
      camera: { look: [0, 4.1, -.5], tilt: .1, halfW: 8.4, halfH: 5.1 }, pick: (q) => { const i = U.touch(cards.filter((g) => g.on), 0)(q); return i; },
      event(e) { if (e.t !== 'carte') return; const p = sim.p[e.id]; if (!p.open.length) { st.float(e.id, `Paire ! ${p.d}/${LEN}`); if (e.id === st.me) st.beat(3); } else if (e.id === st.me) st.beat(p.open.length > 1 ? 0 : 1, p.open.length > 1); },
      update(dt, T) {
        const p = sim.p[me], wait = p.wait > 0 && p.d === PAIRS[0], m = wait ? 0 : sim.set(Math.min(LEN - 1, p.d)), s = sim.sets[m], full = p.d >= LEN; if (shown !== m) { shown = m; cards.forEach((g, i) => { g.on = i < s.length; g.visible = g.on; if (!g.on) return; g.children[1].material = pics[s[i]]; const rows = s.length / 4; g.position.set((i % 4 - 1.5) * 2.3, 3.75 + ((rows - 1) / 2 - Math.floor(i / 4)) * 2.3, -2); g.a = 0; }); }
        cards.forEach((g, i) => { if (!g.on) return; const done = wait || full || p.done[i], up = done || p.open.includes(i); g.a += ((up ? Math.PI : 0) - g.a) * Math.min(1, dt * 14); g.rotation.y = g.a; g.scale.setScalar(done ? .82 : 1); g.position.z = -2 + Math.sin(g.a) * 1; });
        sim.ids.forEach((id, i) => { const f = sim.fin[id] !== undefined, side = i < n / 2 ? -1 : 1; st.place(id, side * (n === 2 ? 6.9 : i % 2 ? 6.3 : 7.7), f ? Math.abs(Math.sin(T * 9)) * .4 : 0, n === 2 ? 1 : i % 2 ? .2 : 2, 0, 0, sim.p[id].shut > 0); st.pilots[id].hands(...(f ? U.HANDS.up : U.HANDS.run(Math.sin(T * 5 + i)))); });
        st.hint(sim.t < 5 ? 'Trouve les paires !' : wait ? 'Bravo ! Encore 6 paires…' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { if (e.t !== 'carte') return U.Race.legal(sim, id, e, x, 7); const p = sim.p[id], two = p.open.length > 1; return U.when(sim, e, x) && e.at >= p.last + (two ? SHUT * .8 : 0) && (two ? Number.isInteger(e.c) && e.c >= 0 && e.c < SETS[sim.set(p.d)] && !p.done[e.c] : sim.can(p, e.c)) ? { t: 'carte', id, c: e.c, at: e.at } : null; }
  return { id: 'paires', legal, name: 'Les Jumeaux', pick: true, picks: 12, verb: 'touche les cartes', keys: 'la souris', stick: false, chip: (sim, id) => `${sim.p[id].d}/${LEN}`, unit: (n) => (n > 500 ? U.metres(n) : `${n} paire${n > 1 ? 's' : ''}`), rules: ['Touche deux cartes pour les retourner.', 'Deux dessins pareils ? La paire reste ouverte.', 'Retiens bien où elles sont et finis le premier !'], Sim, view, BOTS };
});
