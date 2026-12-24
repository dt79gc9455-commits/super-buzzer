/* Tir à la Corde, 2 contre 2 : appuyer quand le cercle se ferme. En haut : les règles, testées dans Node. En bas : l'image.
   En ligne : chaque téléphone juge l'appui de son joueur (écart avec le temps), la corde est la somme de tous les appuis : la même partout. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else (root.ZPMinis = root.ZPMinis || {}).corde = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const TIME = 40, BEST = .075, GOOD = .19, GOAL = 15, DELAY = .28, FALL = 2; // écarts en secondes ; GOAL : avance qui fait tomber dans le miel
  const BEATS = []; for (let t = 2.4; t < TIME - .4; t += t < 27 ? 1.2 : .8) BEATS.push(Math.round(t * 100) / 100);
  const BOTS = { tranquille: { good: .55, best: .1 }, sport: { good: .72, best: .25 }, zinzin: { good: .88, best: .45 } }; // part des temps réussis, et des parfaits
  const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.teams = [ids.slice(0, 2), ids.slice(2)]; this.bots = bots; this.mine = mine; this.time = TIME; this.t = 0; this.net = ''; this.stop = null; this.pulls = BEATS.map(() => ({}));
      this.plan = Object.fromEntries(ids.map((id, i) => { const r = random(seed * 31 + i * 7919 + 5); return [id, BEATS.map(() => [r(), r(), r()])]; }));
    }
    get over() { return this.stop !== null && this.t >= this.stop + FALL; }
    beat(t = this.t) { let n = 0; while (n < BEATS.length - 1 && t > (BEATS[n] + BEATS[n + 1]) / 2) n++; return n; } // le temps le plus proche
    quality(id, n) { const e = this.pulls[n][id]; return e === undefined ? 0 : Math.abs(e) <= BEST ? 2 : Math.abs(e) <= GOOD ? 1 : 0; }
    force(team, n) { const q = this.teams[team].map((id) => this.quality(id, n)); return q.reduce((a, b) => a + b, 0) + (q.length > 1 && q.every((v) => v === 2) ? 1 : 0); }
    get count() { return [0, 1].map((k) => BEATS.reduce((s, _, n) => s + this.force(k, n), 0)); }
    // Avance de l'équipe 0 (positive) ou 1 (négative), au moment t. Bornée : la corde ne va pas plus loin que le miel.
    lead(t = this.t) { let s = 0; for (let n = 0; n < BEATS.length && BEATS[n] + DELAY < t; n++) { const k = Math.min(1, (t - BEATS[n] - DELAY) / .35); s += (this.force(0, n) - this.force(1, n)) * k * (2 - k); if (Math.abs(s) >= GOAL && k === 1) return Math.sign(s) * GOAL; } return s; }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; const was = this.t; this.t += dt; if (this.stop !== null && this.t >= this.stop) { if (was < this.stop) ev.push({ t: 'show' }); return ev; } const n = this.beat();
      if (was < BEATS[n] && this.t >= BEATS[n]) ev.push({ t: 'show', n });
      for (const id of this.mine) if (this.pulls[n][id] === undefined) {
        let e = null; if (this.bots[id]) { const L = BOTS[this.bots[id]], [a, b, c] = this.plan[id][n], at = a < L.best ? (b - .5) * BEST * 1.8 : a < L.good ? (c < .5 ? -1 : 1) * (BEST + .012 + b * (GOOD - BEST - .03)) : (c < .5 ? -1 : 1) * (GOOD + .03 + b * .08); if (this.t >= BEATS[n] + at) e = at; } else if ((inputs[id] || {}).press) e = this.t - BEATS[n];
        if (e !== null) { const o = { t: 'pull', id, n, e: Math.round(e * 1000) / 1000 }; this.apply(o); ev.push(o); }
      }
      if (this.net !== 'ami' && this.stop === null && (Math.abs(this.lead(this.net ? this.t - .3 : this.t)) >= GOAL || this.t >= TIME + (this.net ? .3 : 0))) { const e = { t: 'end', at: this.t + (this.net ? .25 : 0) }; this.apply(e); ev.push(e); }
      return ev;
    }
    apply(e) { if (e.t === 'end') { if (this.stop === null) this.stop = e.at; } else if (e.t === 'pull' && this.pulls[e.n] && this.pulls[e.n][e.id] === undefined) this.pulls[e.n][e.id] = e.e; }
    score(id) { let s = 0; for (let n = 0; n < BEATS.length; n++) s += this.quality(id, n) === 2; return s; }
    result() { const l = this.lead(TIME + 2); return { winner: l > 0 ? 0 : l < 0 ? 1 : null }; }
    pose() { return {}; }
    setPose() { /* la corde décide de tout */ }
  }

  /* ---------- Image : deux tartines, une mare de miel, une corde. Mon équipe est toujours à gauche. ---------- */
  function view(sim, st) {
    const { scene } = st, mat = MATTE(), add = (m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }; scene.background = new THREE.Color('#8fd6ff'); const SIDE = (k) => (k === st.role ? -1 : 1), PULL = 2.5 / GOAL;
    const cloth = canvasTex(256, 256, (c, S) => { c.fillStyle = '#fff'; c.fillRect(0, 0, S, S); c.fillStyle = 'rgba(232,60,70,.55)'; c.fillRect(0, 0, 128, S); c.fillRect(0, 0, S, 128); }, true); cloth.repeat.set(16, 16); const table = add(new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshLambertMaterial({ map: cloth })), 0, -2.2, 0); table.rotation.x = -Math.PI / 2; table.castShadow = false;
    const bread = []; for (const s of [-1, 1]) bread.push([G.round(8.6, 1.5, 6.4, .5), '#c98744', [s * 6.6, -1.05, 0]], [G.round(8.2, .3, 6, .14), '#f7d9a0', [s * 6.6, -.2, 0]]); for (let i = 0; i < 16; i++) bread.push([G.sph(.12, 8, 6), '#e9bd77', [(i % 2 ? 1 : -1) * (3.4 + (i * 1.37) % 6.4), -.06, -2.6 + (i * .83) % 5.2], [0, 0, 0], [1.6, .3, 1]]); add(new THREE.Mesh(bake(bread), mat));
    const honey = add(new THREE.Mesh(G.round(6.5, 1.2, 7.4, .4), new THREE.MeshStandardMaterial({ color: '#ffae00', roughness: .12, emissive: '#c26a00', emissiveIntensity: .35 })), 0, -1.55, 0); honey.castShadow = false;
    const drip = []; for (let i = 0; i < 9; i++) for (const s of [-1, 1]) drip.push([G.cap(.2, .3 + (i * 7 % 4) * .16), '#ffb61a', [s * 2.45, -.6 - (i % 3) * .12, -2.6 + i * .65]]); add(new THREE.Mesh(bake(drip), honey.material.clone())).material.vertexColors = true;
    const jar = (x, z, s) => { const m = add(new THREE.Mesh(bake([[G.cyl(1.5, 1.5, 3, 28), '#ffb21f', [0, 1.5, 0]], [G.cyl(1.2, 1.2, .3, 28), '#fff3d6', [0, 3.1, 0]], [G.cyl(1.35, 1.35, .5, 28), '#e8262c', [0, 3.45, 0]], [G.cyl(1.53, 1.53, 1.2, 28), '#fff3d6', [0, 1.5, 0]], [G.sph(.34, 12, 8), '#ffb21f', [0, 1.5, 1.45], [0, 0, 0], [1, 1.2, .3]]]), mat), x, -2.2, z); m.scale.setScalar(s); }; jar(-9.5, -7.5, 1.1); jar(9, -8, 1.3); const cup = add(new THREE.Mesh(SCENERY.cupcake(), mat), 1.5, -2.2, -9.5); cup.scale.setScalar(1.2);
    // La corde et son foulard
    const rope = new THREE.Group(); scene.add(rope); const strand = []; for (let i = 0; i < 46; i++) strand.push([G.cap(.1, .22), i % 2 ? '#d9b27a' : '#c2925a', [-8.05 + i * .358, 0, 0], [0, 0, Math.PI / 2 - .5]]); rope.add(new THREE.Mesh(bake(strand), mat), new THREE.Mesh(bake([[G.sph(.24, 12, 10), '#ff12c4', [0, 0, 0]], [G.cone(.3, .8, 4), '#ff12c4', [0, -.5, .05], [0, 0, 0], [1, 1, .3]]]), mat)); rope.children[0].castShadow = true;
    for (const s of [-1, 1]) add(new THREE.Mesh(bake([[G.cyl(.09, .09, 2.2, 10), '#fff', [0, 1, 0]], [G.box(.95, .6, .06), st.TEAM[s < 0 ? st.role : 1 - st.role].color, [.46, 1.8, 0]]]), mat), s * 2.9 - .1, 0, -2.6);
    const pace = {}, spots = {}; sim.teams.forEach((t, k) => t.forEach((id, i) => { spots[id] = { x: SIDE(k) * (4.35 + i * 2.1), k }; pace[id] = 9; }));
    // Le cercle à suivre, bien visible, en haut au milieu
    const ring = document.createElement('div'); ring.className = 'tempo'; ring.innerHTML = '<i></i><b></b><span></span>'; st.host.replaceChildren(ring); const [zone, close, text] = ring.children; let said = 9; const say = (t, c) => { text.textContent = t; ring.dataset.q = c; said = 0; };

    return {
      camera: { look: [0, .55, 0], tilt: .3, halfW: 8.1, halfH: 4.3 },
      event(e) {
        if (e.t === 'show' && e.n !== undefined) st.beat(e.n % 4 ? 0 : 1);
        if (e.t === 'pull') { pace[e.id] = 0; const q = sim.quality(e.id, e.n); if (e.id === st.me) { say(['Raté !', 'Bien !', 'Parfait !'][q], q); st.beat(q ? 2 : 0, !q); if (q === 2 && navigator.vibrate) navigator.vibrate(20); } const t = sim.teams[st.side(e.id)]; if (t.length > 1 && t.every((id) => sim.quality(id, e.n) === 2)) { st.float(t[t.length - 1], 'Ensemble : +1 !'); st.burst(st.pilots[t[1]].root.position, 8); } }
      },
      update(dt, T) {
        const s = sim.lead() * PULL * SIDE(0), falls = sim.stop !== null && sim.t > sim.stop, f = falls ? sim.t - sim.stop : 0, lost = falls && Math.abs(sim.lead(TIME + 2)) >= GOAL ? (sim.lead(TIME + 2) > 0 ? 1 : 0) : -1, n = sim.beat(); rope.position.set(s, 1.02 + (falls && lost >= 0 ? -Math.min(.7, f * 2) : 0), .55); rope.position.y += Math.sin(T * 9) * .012; said += dt;
        for (const id of sim.ids) {
          const q = spots[id], h = (pace[id] += dt), pull = Math.max(0, 1 - h * 3.2), v = st.pilots[id], dir = q.x < 0 ? Math.PI / 2 : -Math.PI / 2, x = q.x + s, win = falls && lost !== q.k && (lost >= 0 || sim.result().winner === q.k), sink = lost === q.k ? Math.min(1, Math.max(0, f - Math.abs(Math.abs(q.x) - 4.35) * .12) * 1.6) : 0;
          st.place(id, x + (lost === q.k ? -Math.sign(q.x) * sink * (Math.abs(x) - (Math.abs(q.x) > 5 ? 1.5 : .3)) : 0), sink ? Math.sin(sink * Math.PI) * 1.3 - sink * 1.35 : win ? Math.abs(Math.sin(T * 8)) * .45 : 0, .1, falls ? 0 : dir, 0, false); v.body.rotation.x = falls ? 0 : -.2 - pull * .3; v.body.position.y = 0; v.hands(...(win ? [[-.6, 1.95, .2], [.6, 1.95, .2]] : sink ? [[-.66, 1.7 + Math.sin(T * 12) * .2, .2], [.66, 1.7 + Math.cos(T * 12) * .2, .2]] : [[-.2, .98, .72 - pull * .25], [.2, .92, .98 - pull * .25]]));
          if (sink > .98 && !q.wet) { q.wet = 1; st.burst(v.root.position, 16, ['#ffae00', '#ffd23f']); }
        }
        const from = sim.t < 1.2 ? 0 : 1, b = BEATS[sim.t > BEATS[n] + GOOD && n < BEATS.length - 1 ? n + 1 : n], k = (b - sim.t) / .95; ring.hidden = !!falls; close.style.transform = `scale(${1 + Math.max(-.25, k) * 1.75})`; close.style.opacity = String(from * Math.max(0, Math.min(1, 1.35 - k))); zone.classList.toggle('now', Math.abs(b - sim.t) < BEST); if (said > .55) { text.textContent = ''; ring.dataset.q = ''; }
        st.hint(falls ? (sim.result().winner === null ? 'Match nul !' : lost >= 0 ? 'Plouf, dans le miel !' : 'Temps écoulé !') : sim.t < 5 ? 'Appuie quand les cercles se touchent !' : sim.t > 27 && sim.t < 30 ? 'Ça accélère !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { // une traction par temps, à une heure déjà passée
    if (e.t !== 'pull' || !Number.isInteger(e.n) || !BEATS[e.n] || !Number.isFinite(e.e) || Math.abs(e.e) > .62 || sim.pulls[e.n][id] !== undefined || (sim.stop !== null && sim.t > sim.stop)) return null; const at = BEATS[e.n] + e.e; return at >= sim.t - 3 * x && at <= sim.t + .6 * x ? { t: 'pull', id, n: e.n, e: e.e } : null;
  }
  return { id: 'corde', legal, name: 'Tir à la Corde', button: 'Tirer', tap: true, stick: false, chip: () => '', unit: (n) => `${n} parfait${n > 1 ? 's' : ''}`, points: (sim, k) => sim.count[k],
    rules: ['Appuie quand les deux cercles se touchent.', 'Parfait : tu tires deux fois plus fort.', 'Fais tomber l\'autre équipe dans le miel !'], Sim, view, BOTS, BEATS };
});
