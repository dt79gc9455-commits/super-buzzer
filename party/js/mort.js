/* Mort Subite : départage les joueurs à égalité pour la première place, à la fin d'un mini-jeu. Un panneau dit « Attends », parfois « Pas encore ! » pour piéger, puis « TAPE ! ».
   Le premier qui tape gagne ; taper avant le signal fait passer derrière tous les autres. Ce n'est pas un mini-jeu du tirage : il est rangé à part (ZPMort).
   En ligne : chaque appareil mesure la réaction de son joueur, à l'heure de sa partie ; une connexion lente ne fait donc pas perdre. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./commun'), require('./departages')); else root.ZPMort = factory(root.ZPCommun, root.ZPDepartages);
})(typeof self !== 'undefined' ? self : this, function (U, AUTRES) {
  'use strict';
  const FIRST = 2.6, MORE = 3.2, LIMIT = 2.5, SHOW = 3.2, TRAP = .55, AGAIN = 1.4, ROUNDS = 3; // en secondes
  const BOTS = { tranquille: { base: .52, more: .3, trap: .2 }, sport: { base: .36, more: .24, trap: .12 }, zinzin: { base: .27, more: .17, trap: .06 } };
  const sec = (n) => `${n.toFixed(2).replace('.', ',')} s`;

  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.bots = bots; this.mine = mine; this.t = this.k = this.m = this.from = 0; this.net = ''; this.kind = 'play'; this.finished = false; this.taps = {}; this.stop = {}; this.time = 30; const r = U.random(seed * 29 + 3);
      const luck = U.mix(ids.slice(), r); this.luck = Object.fromEntries(luck.map((id, i) => [id, i / 1e6])); // seulement si deux joueurs font exactement pareil
      this.signs = [...Array(ROUNDS)].map((_, m) => { // chaque essai : le signal, les pièges et ce que feront les robots, en secondes depuis son début
        const go = U.r3(FIRST + r() * MORE), traps = []; for (let at = 1.1 + r() * .8; at + TRAP + .35 < go; at += TRAP + .6 + r() * 1.2) if (r() < .6) traps.push(U.r3(at));
        return { go, traps, plan: Object.fromEntries(ids.map((id, i) => { const b = U.random(seed * 31 + i * 7919 + m * 101 + 5), l = {}; b(); for (const n in BOTS) { const B = BOTS[n], trap = traps.find(() => b() < B.trap); l[n] = U.r3(trap !== undefined ? trap + .25 + b() * .2 : go + B.base + b() * B.more); } return [id, l]; })) };
      });
    }
    get over() { return this.finished; }
    get go() { return this.from + this.signs[this.m].go; }
    get sign() { const k = this.t - this.from, q = this.signs[this.m]; return k >= q.go ? 'go' : q.traps.some((a) => k >= a && k < a + TRAP) ? 'trap' : 'wait'; }
    early(id) { return this.taps[id] < this.signs[this.m].go; }
    get void() { return this.m + 1 < ROUNDS && !this.ids.some((id) => this.taps[id] >= this.signs[this.m].go); } // personne n'a tapé au bon moment : on recommence
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t += dt; const m = this.m, q = this.signs[m], k = this.t - this.from;
      if (this.kind === 'play') {
        for (const id of this.mine) if (this.taps[id] === undefined && k < q.go + LIMIT) { const b = this.bots[id] && q.plan[id][this.bots[id]], at = b ? (k >= b ? b : null) : (inputs[id] || {}).press ? U.r3(k) : null; if (at !== null) { const e = { t: 'tap', id, m, at }; this.apply(e); ev.push(e); } }
        if (this.net !== 'ami' && this.stop[m] === undefined && k >= (this.ids.every((id) => this.early(id)) ? 0 : q.go + (this.ids.every((id) => this.taps[id] !== undefined) ? 0 : LIMIT)) + .5) { const e = { t: 'end', m, at: this.t + (this.net ? .3 : 0) }; this.apply(e); ev.push(e); }
        if (this.t >= this.stop[m]) { this.kind = this.void ? 'again' : 'end'; this.k = 0; ev.push({ t: this.void ? 'again' : 'show' }); }
      } else if ((this.k += dt) >= (this.kind === 'again' ? AGAIN : SHOW)) { if (this.kind === 'end') this.finished = true; else { this.kind = 'play'; this.m++; this.from = this.stop[m] + AGAIN; this.taps = {}; } }
      return ev;
    }
    apply(e) { if (e.t === 'tap') { if (e.m === this.m && this.taps[e.id] === undefined) this.taps[e.id] = e.at; } else if (e.t === 'end' && this.stop[e.m] === undefined) this.stop[e.m] = e.at; }
    score(id) { const at = this.taps[id], go = this.signs[this.m].go; return (at === undefined ? 50 : at < go ? at : 100 - (at - go)) - this.luck[id]; } // le plus rapide, puis personne n'a tapé, puis trop tôt
    label(id) { const at = this.taps[id], go = this.signs[this.m].go; return at === undefined ? 'pas tapé' : at < go ? 'trop tôt' : sec(at - go); }
    labels() { return Object.fromEntries(this.ids.map((id) => [id, this.label(id)])); }
    best() { return this.ids.slice().sort((a, b) => this.score(b) - this.score(a))[0]; }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.score(id)])) }; }
    pose() { return {}; }
    setPose() { /* personne ne bouge */ }
  }

  /* ---------- Égalités ---------- */
  // Qui doit se départager ? Solo et duel : les premiers, s'ils lisent le même score à l'écran. Équipes : tout le monde si le match est nul. Sinon null.
  function ties(game, kind, sim) {
    if (kind === 'team') { const w = sim.result().winner; return w === 0 || w === 1 ? null : sim.ids.slice(); } if (kind !== 'solo') return null;
    const s = sim.result().scores, first = sim.ids.slice().sort((a, b) => s[b] - s[a])[0], l = sim.ids.filter((id) => game.unit(sim.score(id)) === game.unit(sim.score(first))); return l.length > 1 ? l : null;
  }
  // Résultat du mini-jeu une fois la mort subite jouée : l'ordre du mini-jeu, et celui de la mort subite entre ex aequo.
  // Plus bas dans le classement, même score affiché : même place, donc mêmes pièces. Sans « mort » : pas d'égalité en tête.
  function resolve(game, kind, sim, mort) {
    if (kind !== 'solo' && !mort) return sim.result(); if (kind === 'team') return { winner: sim.ids.indexOf(mort.best()) < 2 ? 0 : 1 }; const s = sim.result().scores, text = (id) => game.unit(sim.score(id)), top = {}; for (const id of sim.ids) top[text(id)] = Math.max(top[text(id)] ?? -Infinity, s[id]);
    const l = Object.keys(top).sort((a, b) => top[a] - top[b]); return { scores: Object.fromEntries(sim.ids.map((id) => [id, l.indexOf(text(id)) * 1000 + (mort && mort.ids.includes(id) ? mort.score(id) : 0)])) };
  }
  function auto(o) { const m = new Sim(o); while (!m.over) m.step(1 / 60); return m; } // entre robots : calculée d'un coup

  /* ---------- Image : une scène dans la nuit, un panneau, une trappe sous chaque joueur ---------- */
  function view(sim, st) {
    const { scene } = st, n = sim.ids.length, gap = n > 2 ? 2.5 : 3.6, X = (i) => (i - (n - 1) / 2) * gap, d = U.decor(st, { sky: '#1d1440', ground: null, light: { HemisphereLight: ['#cfc4ff', 1.25] } }), rest = Object.keys(st.pilots).filter((id) => !sim.ids.includes(id));
    d.solid([[G.round(15, .7, 5.2, .25), '#7a3fd1', [0, -.36, .3]], [G.round(15.3, .22, 5.5, .1), '#ffd23f', [0, -.62, .3]]], 0, 0, 0); for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(G.sph(.05 + (i % 3) * .03, 6, 5), new THREE.MeshBasicMaterial({ color: '#fff3b0' })); m.position.set(Math.sin(i * 7.1) * 15, 1.5 + (i * 3.7) % 10, -9); scene.add(m); }
    if (rest.length) d.solid([[G.round(13, .7, 1.7, .2), '#4b2a8c', [0, .35, -3.6]]], 0, 0, 0);
    const lids = sim.ids.map((id, i) => { const g = d.solid([[G.cyl(1, 1, .12, 32), st.info[id].kart, [0, 0, 0]], [G.tor(1, .07, 32), '#ffffff', [0, .02, 0], [Math.PI / 2, 0, 0]]], X(i), .04, .9), hole = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: '#120a26' })); hole.rotation.x = -Math.PI / 2; hole.position.set(X(i), .02, .9); scene.add(hole); return g; });
    const SIGNS = { wait: ['#c3202c', 'Attends…', '#ffffff'], trap: ['#ff9d1f', 'Pas encore !', '#2a1a2e'], go: ['#17b84a', 'TAPE !', '#ffffff'], end: ['#2f7df0', 'Terminé !', '#ffffff'], again: ['#2f7df0', 'On recommence', '#ffffff'] };
    const paint = (c, w, h, s) => { const [bg, text, ink] = SIGNS[s]; c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = ink; c.lineWidth = 12; c.strokeRect(16, 16, w - 32, h - 32); c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `400 ${s === 'go' ? 118 : text.length > 10 ? 58 : 74}px "Titan One", Fredoka, sans-serif`; c.fillText(text, w / 2, h / 2 + 6); };
    let shown = 'wait'; const tex = canvasTex(512, 200, (c, w, h) => paint(c, w, h, 'wait')), box = new THREE.Group(), face = new THREE.Mesh(new THREE.PlaneGeometry(6, 2.34), new THREE.MeshBasicMaterial({ map: tex })); box.add(new THREE.Mesh(bake([[G.round(6.6, 2.9, .5, .25), '#ffc21f', [0, 0, 0]], ...[-1, 1].map((s) => [G.cyl(.15, .15, 4.2, 10), '#ffc21f', [s * 2.4, -3, -.15]])]), d.mat), face); face.position.z = .27; box.position.set(0, 5.5, -2.3); scene.add(box);
    let k = 0, round = 0, win = null, mates = [], fall = 0;
    return {
      camera: { look: [0, 3.05, 0], tilt: .2, halfW: n > 2 ? 6.2 : 5.4, halfH: 4.3 },
      event(e) {
        if (e.t === 'tap') { const bad = sim.early(e.id); if (bad) { st.tag(e.id, 'Trop tôt !', 'bad'); if (e.id === st.me) { st.shake(.2); st.beat(0, true); } } else if (e.id === st.me) { st.tag(e.id, 'Tapé !'); st.beat(2); } }
        if (e.t === 'again') round = -1;
        if (e.t === 'show') { win = sim.best(); const kin = st.teams.find((t) => t.includes(win)); mates = kin.length > 1 ? kin : [win]; fall = 0; for (const id of sim.ids) st.tag(id, sim.label(id)[0].toUpperCase() + sim.label(id).slice(1), id === win ? 'good' : sim.early(id) ? 'bad' : ''); st.burst(st.pilots[win].root.position, 26); if (sim.ids.includes(st.me)) st.beat(mates.includes(st.me) ? 3 : 0, !mates.includes(st.me)); }
      },
      update(dt, T) {
        if (sim.kind === 'play' && round !== sim.m) { round = sim.m; for (const id of sim.ids) st.tag(id, ''); } const s = sim.kind === 'play' ? sim.sign : sim.kind; if (s !== shown) { shown = s; k = 0; paint(tex.image.getContext('2d'), 512, 200, s); tex.needsUpdate = true; } k += dt; box.scale.setScalar(1 + (s === 'go' ? .16 : .06) * Math.max(0, 1 - k * 4)); if (win) fall += dt;
        const mine = sim.taps[st.me] !== undefined, play = sim.ids.includes(st.me); st.hint(win ? (win === st.me ? 'Le plus rapide, c\'est toi !' : `${st.info[win].name} est le plus rapide !`) : sim.kind === 'again' ? 'Personne au bon moment !' : !play ? 'Égalité ! Qui sera le plus rapide ?' : sim.early(st.me) ? 'Trop tôt !' : mine ? '' : s === 'go' ? 'Tape !' : 'Égalité ! Tape dès que c\'est vert');
        sim.ids.forEach((id, i) => { const p = st.pilots[id], lost = win && !mates.includes(id), f = lost ? Math.max(0, fall - .9) : 0, y = .1 - Math.min(9, f * f * 16) + (win && !lost ? Math.abs(Math.sin(T * 8)) * .4 : 0); st.place(id, X(i), y, .9, 0, 0, false); p.root.visible = y > -4; if (y < -.6) st.tag(id, ''); lids[i].rotation.x = Math.min(1.45, f * 9); lids[i].position.set(X(i), .04 - Math.sin(lids[i].rotation.x), .9 - (1 - Math.cos(lids[i].rotation.x))); p.hands(...(win && !lost ? U.HANDS.up : lost ? [[-.7, 1.7, .1], [.7, 1.7, .1]] : sim.taps[id] !== undefined && (sim.early(id) || id === st.me) ? U.HANDS.sad : U.HANDS.hold)); });
        rest.forEach((id, i) => { st.place(id, (i - (rest.length - 1) / 2) * 6.6 + (rest.length === 1 ? 5 : 0), .72 + Math.abs(Math.sin(T * 5 + i)) * .12, -3.6, 0, 0, false); st.pilots[id].hands(...U.HANDS.up); });
      },
    };
  }
  // Contrôle du serveur : une seule tape, à une heure déjà passée.
  const legal = (sim, id, e, x = 1) => (e.t === 'tap' && sim.kind === 'play' && e.m === sim.m && sim.taps[id] === undefined && Number.isFinite(e.at) && e.at >= 0 && e.at <= sim.signs[sim.m].go + LIMIT && U.when(sim, { at: sim.from + e.at }, x) ? { t: 'tap', id, m: e.m, at: e.at } : null);
  // Les cinq départages. « draw » en tire un sans revoir les derniers : le sac est vidé avant d'être rempli, et jamais deux fois de suite.
  const list = [], get = (id) => list.find((g) => g.id === id);
  function draw(bag, rnd = Math.random) { const last = bag.last; if (!bag.length) { const l = list.map((g) => g.id); for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } if (l[l.length - 1] === last) l.unshift(l.pop()); bag.push(...l); } bag.last = bag.pop(); return get(bag.last); }
  const self = { id: 'mort', legal, name: 'Mort subite !', button: 'Taper', tap: true, stick: false, clock: false, cool: (sim, id) => (sim.taps[id] === undefined ? 0 : 1), chip: (sim, id) => (sim.kind === 'end' && sim.ids.length < 4 ? sim.label(id) : ''), unit: () => '', rules: ['Attends le signal vert.', 'Tape le premier pour gagner.', 'Trop tôt : tu perds !'], Sim, view, BOTS, ties, resolve, auto, list, get, draw };
  list.push(self, ...AUTRES); return self;
});
