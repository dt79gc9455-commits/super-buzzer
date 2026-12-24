/* Pile Dix : arrêter un chrono caché le plus près possible de 10 secondes, en 2 manches. De 2 à 4 joueurs.
   En haut : les règles, testées dans Node. En bas : l'image.
   En ligne : chaque appareil mesure l'appui de ses joueurs et envoie seulement { press, manche, centièmes }. Rien n'est montré avant la révélation. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else (root.ZPMinis = root.ZPMinis || {})['pile-dix'] = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const GOAL = 1000, HIDE = 3, LIMIT = 15, MISS = 500, ROUNDS = 2, INTRO = 1.4, FIRST = .9, EACH = 1, TAIL = 1.7; // en centièmes : GOAL et MISS ; en secondes : le reste
  const BOTS = { tranquille: 120, sport: 60, zinzin: 30 }; // écart moyen, en centièmes
  const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const sec = (n) => (n / 100).toFixed(2).replace('.', ',');

  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.bots = bots; this.mine = mine; this.t = 0; this.k = 0; this.round = 0; this.kind = 'intro'; this.shown = 0; this.press = Array.from({ length: ROUNDS }, () => ({})); this.time = ROUNDS * (INTRO + LIMIT + .5 + FIRST + (ids.length - 1) * EACH + TAIL);
      this.plan = Array.from({ length: ROUNDS }, (_, m) => Object.fromEntries(ids.map((id, i) => { const r = random(seed * 17 + m * 101 + i * 7919); r(); return [id, GOAL + Math.round((r() < .5 ? -1 : 1) * (BOTS[bots[id]] || 0) * (r() + r()))]; })));
    }
    get over() { return this.round >= ROUNDS; }
    get open() { return this.kind === 'run' && this.k >= HIDE && this.k < LIMIT; } // on peut appuyer dès que le chrono est caché
    gap(id, m) { const v = this.press[m][id]; return v === undefined ? MISS : Math.min(MISS, Math.abs(v - GOAL)); }
    order(m) { return this.ids.slice().sort((a, b) => this.gap(b, m) - this.gap(a, m) || this.ids.indexOf(a) - this.ids.indexOf(b)); } // révélation : du plus loin au plus près
    isShown(id, m) { return m < this.round || (m === this.round && this.kind === 'reveal' && this.order(m).indexOf(id) < this.shown); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t += dt; this.k += dt; const m = this.round;
      if (this.kind === 'intro' && this.k >= INTRO) { this.kind = 'run'; this.k = 0; }
      else if (this.kind === 'run') {
        for (const id of this.mine) if (this.open && this.press[m][id] === undefined) { const at = this.bots[id] ? (this.k * 100 >= this.plan[m][id] ? this.plan[m][id] : null) : inputs[id] && inputs[id].press ? Math.round(this.k * 100) : null; if (at !== null) { const e = { t: 'press', id, m, at }; this.apply(e); ev.push(e); } }
        if (this.last === undefined && this.ids.every((id) => this.press[m][id] !== undefined)) this.last = this.k;
        if (this.k >= LIMIT + .5 || this.k >= this.last + .5) { this.kind = 'reveal'; this.k = 0; this.shown = 0; this.last = undefined; }
      } else if (this.kind === 'reveal') {
        while (this.shown < this.ids.length && this.k >= FIRST + this.shown * EACH) { const id = this.order(m)[this.shown++]; ev.push({ t: 'show', id, gap: this.gap(id, m), best: this.shown === this.ids.length }); }
        if (this.k >= FIRST + (this.ids.length - 1) * EACH + TAIL) { this.round++; this.kind = 'intro'; this.k = 0; this.shown = 0; }
      }
      return ev;
    }
    apply(e) { if (e.t === 'press' && this.press[e.m] && this.ids.includes(e.id) && this.press[e.m][e.id] === undefined && e.at >= HIDE * 100 && e.at <= LIMIT * 100) this.press[e.m][e.id] = e.at; }
    score(id) { let n = 0; for (let m = 0; m < ROUNDS; m++) if (this.isShown(id, m)) n += this.gap(id, m); return n; } // ce qui est déjà révélé
    result() { return { scores: Object.fromEntries(this.ids.map((id) => { const g = this.press.map((_, m) => this.gap(id, m)); return [id, -(g.reduce((a, b) => a + b) * 1000 + Math.min(...g))]; })) }; } // plus petit total, puis meilleure manche
    pose() { return {}; }
    setPose() { /* personne ne bouge */ }
  }

  /* ---------- Image : une scène de théâtre et un grand chrono à rideau ---------- */
  function view(sim, st) {
    const { scene } = st, mat = MATTE(), n = sim.ids.length, gapX = n > 2 ? 2.35 : 6.2, X = (i) => (i - (n - 1) / 2) * gapX, add = (m, cast = true) => { m.castShadow = cast; m.receiveShadow = true; scene.add(m); return m; }; scene.background = new THREE.Color('#5b2a86');
    const floor = new THREE.CircleGeometry(9, 56); floor.rotateX(-Math.PI / 2); add(new THREE.Mesh(floor, new THREE.MeshLambertMaterial({ map: canvasTex(512, 512, (c, S) => { const u = S / 12; for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) { c.fillStyle = (i + j) % 2 ? '#ffe3b0' : '#ffb65c'; c.fillRect(i * u, j * u, u, u); } }) })), false);
    const parts = [[G.cyl(9, 9.4, .8, 56), '#c3202c', [0, -.42, 0]], [G.tor(9.05, .13, 72), '#ffd23f', [0, 0, 0], [Math.PI / 2, 0, 0]]]; for (let i = -11; i <= 11; i++) { const x = i * .78; parts.push([G.cyl(.42, .5, 9.4, 12), i % 2 ? '#e0303a' : '#b81d2b', [x, 4.6, -4.3 + Math.abs(x) * Math.abs(x) * .018]]); } parts.push([G.round(18.6, .9, .7, .2), '#ffd23f', [0, 9.2, -3.7]]);
    add(new THREE.Mesh(bake(parts), mat));
    const frame = [[G.round(6.1, 2.5, .5, .24), '#ffc21f', [0, 0, 0]], [G.round(5.6, 2, .3, .12), '#2a1a2e', [0, 0, .16]], ...[-1, 1].map((d) => [G.cyl(.14, .14, 3.4, 10), '#ffc21f', [d * 2.2, 2.6, -.1]])]; const box = new THREE.Group(); box.position.set(0, 5.35, -2.2); box.add(new THREE.Mesh(bake(frame), PAINT())); box.children[0].castShadow = true; scene.add(box);
    const bulbs = [...Array(26)].map((_, i) => { const k = i / 26 * 17, w = 5.86, h = 2.24, p = k < w ? [k - w / 2, h / 2] : k < w + h ? [w / 2, h / 2 - (k - w)] : k < 2 * w + h ? [w / 2 - (k - w - h), -h / 2] : [-w / 2, -h / 2 + Math.min(h, k - 2 * w - h)], m = new THREE.Mesh(G.sph(.1, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3b0' })); m.position.set(p[0], p[1], .3); box.add(m); return m; });
    let drawn = ''; const paint = (c, w, h, text, shut) => { // les chiffres, puis le rideau qui descend dessus
      c.fillStyle = '#1b0f24'; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle'; const small = text.length > 6; c.font = `400 ${small ? 62 : 132}px "Titan One", Fredoka, sans-serif`; c.fillStyle = small ? '#ffd23f' : '#7dff8a'; c.fillText(text, w / 2, h / 2 + (small ? 4 : 10));
      if (shut > 0) { const y = h * shut; for (let i = 0; i < 12; i++) { c.fillStyle = i % 2 ? '#e0303a' : '#b81d2b'; c.fillRect(i * w / 12, 0, w / 12 + 1, y); } c.fillStyle = '#ffd23f'; c.fillRect(0, y - 10, w, 10); c.font = '400 130px "Titan One", Fredoka, sans-serif'; c.fillText('?', w / 2, y - h / 2 + 10); }
    }, tex = canvasTex(512, 184, (c, w, h) => paint(c, w, h, '0,00', 0)), ctx = tex.image.getContext('2d'), face = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 1.94), new THREE.MeshBasicMaterial({ map: tex })); face.position.z = .33; box.add(face);
    const show = (text, shut) => { const key = text + '|' + shut.toFixed(2); if (key === drawn) return; drawn = key; paint(ctx, 512, 184, text, shut); tex.needsUpdate = true; };
    const stand = Object.fromEntries(sim.ids.map((id, i) => { const g = add(new THREE.Mesh(bake([[G.cyl(.92, 1.02, 1.6, 28), RACERS.find((r) => r.id === id) ? RACERS.find((r) => r.id === id).kart : '#2f7df0', [0, -.8, 0]], [G.cyl(1, 1, .14, 28), '#fff6e2', [0, -.05, 0]]]), mat)); g.position.set(X(i), .5, .4); return [id, { g, y: .5, mood: null, k: 9 }]; }));
    const REST = [[-.5, .62, .32], [.5, .62, .32]], UP = [[-.62, 1.95, .2], [.62, 1.95, .2]], THINK = [[-.16, 1.2, .56], [.5, .62, .32]]; let round = -1;

    return {
      camera: { look: [0, 3.15, 0], tilt: .2, halfW: 5, halfH: 4 },
      event(e) {
        if (e.t === 'press' && e.id === st.me) st.tag(e.id, 'C\'est noté !'); if (e.t !== 'show') return; // les autres appuis ne se voient pas
        const v = sim.press[sim.round][e.id], s = stand[e.id]; st.tag(e.id, v === undefined ? 'Trop tard !' : sec(v), e.gap <= 50 ? 'good' : e.gap > 150 ? 'bad' : ''); s.mood = e.best && e.gap < MISS ? 'top' : e.gap > 150 ? 'sad' : 'ok'; s.k = 0; if (s.mood === 'top') st.burst(st.pilots[e.id].root.position, 16); else if (s.mood === 'sad' && e.id === st.me) st.shake(.12);
      },
      update(dt, T) {
        if (sim.round !== round) { round = sim.round; for (const id of sim.ids) { st.tag(id, ''); stand[id].mood = null; } } const k = sim.k;
        if (sim.over) show('Fini !!!', 0); else if (sim.kind === 'intro') show(`Manche ${sim.round + 1} sur ${ROUNDS}`, 0); else if (sim.kind === 'run') show(k < HIDE + .3 ? sec(Math.floor(Math.min(k, HIDE) * 100)) : '…', Math.max(0, Math.min(1, (k - HIDE) / .3))); else show('Le but : 10,00', Math.max(0, 1 - k / .4));
        const hidden = sim.kind === 'run' && k > HIDE; bulbs.forEach((b, i) => b.material.color.set(sim.kind === 'reveal' ? ((i + Math.floor(T * 8)) % 3 ? '#fff3b0' : '#ff8a1f') : hidden ? '#8a6a3a' : '#fff3b0')); // aucun clignotement pendant l'attente : il aiderait à compter
        st.still = hidden; for (const id of sim.ids) {
          const s = stand[id], p = st.pilots[id], best = s.mood === 'top'; s.k += dt; s.y += ((best ? .95 : s.mood === 'sad' ? .12 : .5) - s.y) * Math.min(1, dt * 6); s.g.position.y = s.y; const j = best && s.k < 1.5 ? Math.abs(Math.sin(s.k * 8)) * .45 : 0;
          st.place(id, s.g.position.x, s.y + .02 + j, .4, 0, 0, false); p.hands(...(best ? UP : hidden ? THINK : REST)); p.head.rotation.set(s.mood === 'sad' ? .32 : hidden ? -.12 : 0, s.mood === 'sad' && s.k < 1 ? Math.sin(s.k * 16) * .35 : 0, hidden ? .1 : 0);
        }
      },
    };
  }
  return { id: 'pile-dix', name: 'Pile Dix', button: 'Stop !', verb: 'arrêter le chrono', stick: false, clock: false, cool: (sim, id) => (sim.open && sim.press[sim.round][id] === undefined ? 0 : 1), chip: (sim, id) => (sim.round || (sim.kind === 'reveal' && sim.isShown(id, 0)) ? sec(sim.score(id)) : '…'), unit: (n) => `${sec(n)} s d'écart`,
    rules: ['Le chrono démarre, puis se cache après 3 secondes.', 'Appuie quand tu penses être à 10 secondes pile.', '2 manches : le plus petit écart gagne.'], Sim, view, BOTS };
});
