/* Suis le Tambour : refaire une suite de 3, 4, 5 puis 6 tambours. Une erreur : éliminé. De 2 à 4 joueurs.
   En haut : les règles, testées dans Node. En bas : l'image.
   En ligne : chaque appareil date les coups de son joueur. Le serveur décide seulement de la fin de chaque manche (événement « end »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else (root.ZPMinis = root.ZPMinis || {}).tambour = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const NOTES = [3, 4, 5, 6], BEAT = [.66, .6, .54, .5], ROUNDS = NOTES.length, INTRO = 1.1, LIMIT = 8, TAIL = 1.7; // secondes
  const BOTS = { tranquille: { miss: .08, beat: .85 }, sport: { miss: .04, beat: .62 }, zinzin: { miss: .015, beat: .45 } }; // erreur par note, temps par note
  const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const hear = (m) => NOTES[m] * BEAT[m] + .25;

  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.bots = bots; this.mine = mine; this.t = 0; this.k = 0; this.round = 0; this.kind = 'intro'; this.net = ''; this.stop = {}; this.finished = false; this.time = NOTES.reduce((s, n, m) => s + INTRO + hear(m) + LIMIT + .5 + TAIL, 0);
      const r = random(seed); this.seq = NOTES.map((n) => { const l = []; while (l.length < n) { const c = Math.floor(r() * 4); if (l.length > 1 && l[l.length - 1] === c && l[l.length - 2] === c) continue; l.push(c); } return l; }); // jamais trois fois le même de suite
      this.hits = NOTES.map(() => Object.fromEntries(ids.map((id) => [id, []]))); this.plan = Object.fromEntries(ids.map((id, i) => { const b = random(seed * 31 + i * 7919 + 5); return [id, NOTES.map((n) => Array.from({ length: n }, () => [b(), b(), b()]))]; }));
    }
    get over() { return this.finished; }
    get note() { const n = this.kind === 'listen' ? Math.floor(this.k / BEAT[this.round]) : -1; return n < NOTES[this.round] ? n : -1; } // note montrée en ce moment
    wrong(id, m) { return this.hits[m][id].some((h, k) => h.c !== this.seq[m][k]); }
    done(id, m) { return this.hits[m][id].length === NOTES[m] && !this.wrong(id, m); }
    closed(m) { return m < this.round || (m === this.round && this.kind === 'end'); }
    out(id) { for (let m = 0; m <= this.round && m < ROUNDS; m++) if (this.wrong(id, m) || (this.closed(m) && !this.done(id, m))) return true; return false; }
    busy(id) { return this.kind === 'play' && this.k < LIMIT && !this.out(id) && !this.done(id, this.round); }
    get alive() { return this.ids.filter((id) => !this.out(id)); }

    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t += dt; this.k += dt; const m = this.round;
      if (this.kind === 'intro' && this.k >= INTRO) { this.kind = 'listen'; this.k = 0; }
      else if (this.kind === 'listen' && this.k >= hear(m)) { this.kind = 'play'; this.k = 0; }
      else if (this.kind === 'play') {
        for (const id of this.mine) if (this.busy(id)) {
          const l = this.hits[m][id], n = l.length; let c = null;
          if (this.bots[id]) { const L = BOTS[this.bots[id]], [a, b, x] = this.plan[id][m][n]; if (this.k >= (n ? l[n - 1].at : .35) + L.beat * (.7 + a * .6)) c = b < L.miss ? (this.seq[m][n] + 1 + Math.floor(x * 3)) % 4 : this.seq[m][n]; }
          else { const v = (inputs[id] || {}).pick; if (Number.isInteger(v) && v >= 0 && v < 4) c = v; }
          if (c !== null) { const e = { t: 'hit', id, m, n, c, at: Math.round(this.k * 1000) / 1000 }; this.apply(e); ev.push(e); }
        }
        if (this.last === undefined && !this.ids.some((id) => this.busy(id))) this.last = this.k;
        if (this.net !== 'ami' && this.stop[m] === undefined && (this.k >= LIMIT + .5 || this.k >= this.last + .5)) { const e = { t: 'end', m, at: this.t + (this.net ? .3 : 0) }; this.apply(e); ev.push(e); }
        if (this.t >= this.stop[m]) { this.kind = 'end'; this.k = this.t - this.stop[m]; this.last = undefined; ev.push({ t: 'show', m }); }
      } else if (this.kind === 'end' && this.k >= TAIL) { if (m + 1 >= ROUNDS || this.alive.length <= 1) this.finished = true; else { this.round++; this.kind = 'intro'; this.k = 0; } }
      return ev;
    }
    apply(e) {
      if (e.t === 'end') { if (this.stop[e.m] === undefined) this.stop[e.m] = e.at; } else if (e.t === 'hit' && this.hits[e.m] && this.hits[e.m][e.id]) { const l = this.hits[e.m][e.id]; if (e.n === l.length && l.length < NOTES[e.m] && !this.wrong(e.id, e.m)) l.push({ c: e.c, at: e.at }); }
    }
    passed(id) { let n = 0; while (n < ROUNDS && this.done(id, n)) n++; return n; }
    spent(id) { let s = 0; for (let m = 0; m < this.passed(id); m++) s += this.hits[m][id][NOTES[m] - 1].at; return s; }
    score(id) { return this.passed(id) + Math.min(.999, Math.round(this.spent(id) * 10) / 1000); } // manches réussies, et le temps en décimales
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.passed(id) * 1000 - Math.round(this.spent(id) * 100) / 100])) }; }
    pose() { return {}; }
    setPose() { /* personne ne bouge */ }
  }

  /* ---------- Image : une clairière en fête, 4 grands tambours devant, les pilotes derrière ---------- */
  const COLORS = ['#e8262c', '#2f7df0', '#ffc21f', '#2fae4e'], AT = (i) => (i - 1.5) * 3.35;
  const shape = (c, i, S, r) => { const m = S / 2; c.beginPath(); if (i === 0) c.arc(m, m, r, 0, 7); else if (i === 1) { c.moveTo(m, m - r * 1.12); c.lineTo(m + r * 1.12, m + r * .85); c.lineTo(m - r * 1.12, m + r * .85); } else if (i === 2) c.rect(m - r * .88, m - r * .88, r * 1.76, r * 1.76); else for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5 - Math.PI / 2, q = k % 2 ? r * .52 : r * 1.22; c.lineTo(m + Math.cos(a) * q, m + Math.sin(a) * q); } c.closePath(); };
  function view(sim, st) {
    const { scene } = st, mat = MATTE(), add = (m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }; scene.background = new THREE.Color('#1d6f63');
    const grass = add(new THREE.Mesh(new THREE.CircleGeometry(34, 48), new THREE.MeshLambertMaterial({ map: imageTex('herbe', 1024, 1024, (c, w, h) => { c.fillStyle = '#7fb53f'; c.fillRect(0, 0, w, h); }, null, true) })), 0, -.42, 0); grass.rotation.x = -Math.PI / 2; grass.material.map.repeat.set(7, 7); grass.castShadow = false;
    const planks = []; for (let i = -9; i <= 9; i++) planks.push([G.round(.98, .4, 5.4, .08), i % 2 ? '#d99a55' : '#c98744', [i, -.2, -2.2]]); for (const x of [-9.4, 9.4]) planks.push([G.cyl(.2, .24, 5.6, 12), '#8f5a2e', [x, 2.4, -4.2]], [G.sph(.34, 12, 10), '#ffd23f', [x, 5.3, -4.2]]);
    planks.push([G.tube([[-9.4, 5, -4.2], [-4.7, 3.9, -4.4], [0, 3.6, -4.5], [4.7, 3.9, -4.4], [9.4, 5, -4.2]], .05, 40), '#fff4dc']); for (let i = 1; i < 18; i++) { const x = -9.4 + i * 1.045, y = 3.6 + (x / 9.4) ** 2 * 1.4; planks.push([G.cone(.36, .72, 3), COLORS[i % 4], [x, y - .42, -4.4], [Math.PI, 0, 0], [1, 1, .25]]); } add(new THREE.Mesh(bake(planks), mat));
    for (const [k, x, z, s] of [['palm', -12.5, -5, 1.15], ['palm', 12.6, -5.4, 1.2], ['mango', -8.2, -9.6, 1.2], ['mango', 8.4, -9.8, 1.25], ['fern', -10.6, .6, .8], ['fern', 10.8, .4, .8], ['mango', 0, -11.5, 1.2]]) { const m = add(new THREE.Mesh(SCENERY[k](), mat), x, -.4, z); m.scale.setScalar(s); }

    // Tambours : couleur et forme différentes. La peau est tournée vers nous.
    const drums = COLORS.map((color, i) => {
      const g = new THREE.Group(); g.position.set(AT(i), .1, 3); g.rotation.x = .62; scene.add(g); const body = add(new THREE.Mesh(bake([[G.cyl(1.36, .94, 1.5, 32), color, [0, -.2, 0]], [G.tor(1.38, .1, 36), '#fff4dc', [0, .55, 0], [Math.PI / 2, 0, 0]], [G.tor(1.0, .09, 32), '#fff4dc', [0, -.88, 0], [Math.PI / 2, 0, 0]], ...[...Array(10)].map((_, k) => { const a = k * .6283; return [G.tube([[Math.cos(a) * 1.4, .5, Math.sin(a) * 1.4], [Math.cos(a + .31) * 1.02, -.86, Math.sin(a + .31) * 1.02]], .035, 3), '#fff4dc']; })]), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: color, emissiveIntensity: 0 })));
      const top = new THREE.CircleGeometry(1.32, 40); top.rotateX(-Math.PI / 2); const skin = new THREE.Mesh(top, new THREE.MeshBasicMaterial({ map: canvasTex(256, 256, (c, S) => { c.fillStyle = '#fff6e2'; c.fillRect(0, 0, S, S); c.fillStyle = color; c.strokeStyle = '#2a1a2e'; c.lineWidth = 9; c.lineJoin = 'round'; shape(c, i, S, 62); c.fill(); c.stroke(); }) })); skin.position.y = .6; g.add(body, skin);
      const wave = new THREE.Mesh(new THREE.RingGeometry(1.34, 1.62, 40), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false })); wave.rotation.x = -Math.PI / 2; wave.position.y = .64; g.add(wave); return { g, body, skin, wave, k: 9, bad: false };
    });
    const small = bake([[G.cyl(.46, .34, .56, 20), '#a4632f', [0, .62, .82]], [G.cyl(.48, .48, .08, 20), '#fff6e2', [0, .92, .82]], [G.tor(.47, .045, 20), '#ffd23f', [0, .88, .82], [Math.PI / 2, 0, 0]]]), n = sim.ids.length, PX = (i) => (i - (n - 1) / 2) * (n > 2 ? 3 : 5), beat = {}; for (const id of sim.ids) { const m = new THREE.Mesh(small, mat); m.castShadow = true; st.pilots[id].body.add(m); beat[id] = 9; }
    const strike = (i, bad) => { const d = drums[i]; d.k = 0; d.bad = !!bad; d.wave.material.color.set(bad ? '#ff2b2b' : '#ffffff'); st.beat(i, bad); }; let shown = -1, round = -1;

    return {
      camera: { look: [0, 1.7, 0], tilt: .42, halfW: 7.4, halfH: 4.4 },
      // Tambour touché : le plus proche du doigt, dans la moitié basse de l'écran.
      pick([x, y]) { const [, H] = Scene.size; if (y < H * .42) return null; const l = drums.map((d) => Math.abs(Scene.project(d.g.position, .4)[0] - x)); return l.indexOf(Math.min(...l)); },
      event(e) {
        if (e.t === 'hit') { beat[e.id] = 0; const bad = e.c !== sim.seq[e.m][e.n]; if (e.id === st.me) { strike(e.c, bad); if (bad) st.shake(.35); } if (bad) { st.tag(e.id, 'Raté !', 'bad'); st.burst(st.pilots[e.id].root.position, 10, ['#9aa6b2', '#ffffff']); } else if (sim.done(e.id, e.m)) st.tag(e.id, 'Réussi !', 'good'); } // les autres : on voit s'ils avancent, jamais quelle couleur ils touchent
        if (e.t === 'show') for (const id of sim.ids) if (sim.done(id, e.m)) st.burst(st.pilots[id].root.position, 12);
      },
      update(dt, T) {
        const m = sim.round, note = sim.note; if (note !== shown || m !== round) { if (note >= 0) strike(sim.seq[m][note]); shown = note; } if (m !== round) { round = m; for (const id of sim.ids) if (!sim.out(id)) st.tag(id, ''); }
        const mine = sim.ids.includes(st.me), busy = mine && sim.busy(st.me);
        drums.forEach((d, i) => { d.k += dt; const k = Math.min(1, d.k / .34), lit = d.k < .3 && !d.bad, hush = sim.kind === 'listen' && !lit; d.g.scale.setScalar(1 + Math.sin(k * Math.PI) * (d.bad ? -.1 : .2)); d.g.position.x = AT(i) + (d.bad && k < 1 ? Math.sin(d.k * 60) * .12 : 0); d.body.material.emissiveIntensity = lit ? .75 : 0; d.skin.material.color.set(hush || (sim.kind === 'play' && mine && !busy) ? '#a9a39a' : '#ffffff'); d.wave.scale.setScalar(1 + k * .75); d.wave.material.opacity = d.k < .34 ? 1 - k : 0; d.wave.visible = d.k < .34; });
        for (const [i, id] of sim.ids.entries()) {
          const out = sim.out(id), v = st.pilots[id], h = (beat[id] += dt), done = sim.done(id, m), jump = sim.kind === 'end' && done ? Math.abs(Math.sin(T * 9)) * .35 : 0; st.place(id, PX(i), jump, -2, 0, 0, false); const l = Math.max(0, 1 - h * 6), odd = sim.hits[m][id].length % 2; v.hands(...(out ? [[-.55, .45, .25], [.55, .45, .25]] : done && sim.kind !== 'listen' ? [[-.6, 1.9, .2], [.6, 1.9, .2]] : [[-.3, 1.42 - (odd ? l : 0) * .4, .78], [.3, 1.42 - (odd ? 0 : l) * .4, .78]])); v.head.rotation.set(out ? .35 : 0, 0, sim.kind === 'listen' && !out ? Math.sin(T * 6) * .1 : 0);
          if (sim.kind === 'play' && !out && !done) { const g = sim.hits[m][id].length; st.tag(id, '●'.repeat(g) + '○'.repeat(NOTES[m] - g)); }
          else if (out && sim.kind !== 'end') st.tag(id, 'Raté !', 'bad'); else if (sim.kind === 'end' && out && sim.closed(m) && !sim.wrong(id, m) && sim.hits[m][id].length < NOTES[m] && (m === 0 || sim.done(id, m - 1))) st.tag(id, 'Trop tard !', 'bad');
        }
        st.hint(sim.over ? '' : sim.kind === 'intro' ? `Manche ${m + 1} : ${NOTES[m]} tambours` : sim.kind === 'listen' ? 'Regarde bien la suite…' : sim.kind === 'play' ? (!mine ? '' : sim.out(st.me) ? 'Raté ! Regarde les autres' : busy ? 'À toi : refais la suite !' : 'Bravo ! Attends les autres…') : sim.alive.length > 1 && m + 1 < ROUNDS ? 'Une de plus à la prochaine !' : 'C\'est fini !');
      },
    };
  }
  // Contrôle du serveur : la bonne manche, la note suivante, à une heure déjà passée et pas plus vite que des doigts.
  function legal(sim, id, e, x = 1) {
    if (e.t !== 'hit' || e.m !== sim.round || !Number.isInteger(e.c) || e.c < 0 || e.c > 3 || !Number.isFinite(e.at)) return null; const l = sim.hits[e.m][id], k = sim.kind === 'play' ? sim.k : sim.kind === 'listen' ? sim.k - hear(e.m) : -9;
    return e.n === l.length && e.at >= (l.length ? l[l.length - 1].at + .04 : 0) && e.at <= LIMIT + .05 && e.at <= k + .6 * x ? { t: 'hit', id, m: e.m, n: e.n, c: e.c, at: e.at } : null;
  }
  return { id: 'tambour', legal, name: 'Suis le Tambour', pick: true, verb: 'touche les tambours', keys: 'flèches (gauche, haut, bas, droite) ou 1 à 4', stick: false, out: (sim, id) => sim.out(id),
    left: (sim) => (sim.kind === 'play' ? Math.max(0, Math.ceil(LIMIT - sim.k)) : null), chip: (sim, id) => (sim.out(id) ? 'Raté' : String(sim.passed(id))), unit: (n) => { const r = Math.floor(n + 1e-6), s = (n - r) * 100; return `${r} manche${r > 1 ? 's' : ''}${r ? ` en ${s.toFixed(1).replace('.', ',')} s` : ''}`; },
    rules: ['Regarde la suite de tambours.', 'Refais-la en touchant les tambours.', 'Une erreur et tu es éliminé !'], Sim, view, BOTS };
});
