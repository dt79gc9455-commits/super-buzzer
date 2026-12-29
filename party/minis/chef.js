/* Le Chef d'Orchestre, 1 contre 3 : le Chef fait des gestes, quand il veut et de plus en plus vite ; les trois musiciens doivent aussitôt faire le même. 4 cœurs chacun.
   Règles en haut (testées dans Node), image en bas. En ligne : le délai d'un musicien part du moment où SON téléphone montre le geste ; une connexion lente ne fait donc pas perdre. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).chef = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 45, HEARTS = 4, PAD = .2, FORCE = 2.4, wait = (n) => Math.max(.78, 1.5 - n * .032), SIGNS = ['←', '↑', '↓', '→'], NAMES = ['Gauche', 'Haut', 'Bas', 'Droite'], COLORS = ['#e8262c', '#2f7df0', '#ffb81f', '#2fae4f'];
  const BOTS = { tranquille: { at: .72, more: .6, err: .198 }, sport: { at: .56, more: .4, err: .18 }, zinzin: { at: .42, more: .36, err: .17 } }, BOSS = { tranquille: .75, sport: .35, zinzin: .12 };
  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.teams = [ids.slice(0, 1), ids.slice(1)]; this.boss = ids[0]; this.bots = bots; this.mine = mine; this.time = TIME; this.t = 0; this.net = ''; this.calls = []; this.lost = {}; this.ans = {}; this.p = {};
      ids.forEach((id, i) => { this.lost[id] = 0; this.ans[id] = {}; this.p[id] = { id, k: i, r: U.random(seed * 31 + i * 7919 + 5) }; });
    }
    get over() { return this.t >= TIME || (this.done !== undefined && this.t >= this.done); }
    out(id) { return id !== this.boss && this.lost[id] >= HEARTS; }
    get call() { return this.calls[this.calls.length - 1]; }
    get ready() { const c = this.call; return c ? c.heard + wait(c.n) + PAD : 1; } // l'heure du prochain geste possible
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt); if (this.done !== undefined) return ev; const say = (e) => { this.apply(e); ev.push(e); };
      for (const id of this.mine) {
        const p = this.p[id], inp = this.bots[id] ? this.brain(p, dt) : inputs[id] || {}, g = Number.isInteger(inp.pick) && inp.pick >= 0 && inp.pick < 4 ? inp.pick : null;
        if (id === this.boss) { if (this.t >= this.ready && this.t < TIME - 1.2) { const late = this.t > this.ready + FORCE; if (g !== null || late) say({ t: 'geste', id, n: this.calls.length, g: g === null ? Math.floor(p.r() * 4) : g, at: this.t }); } continue; }
        if (this.out(id)) continue; for (const c of this.calls) if (!this.ans[id][c.n]) { const lastOne = c === this.call; if (!lastOne) say({ t: 'rep', id, n: c.n, g: -1, ok: 1, at: this.t }); /* un geste arrivé trop groupé : personne n'est puni */ else if (g !== null) say({ t: 'rep', id, n: c.n, g, ok: g === c.g ? 1 : 0, at: this.t }); else if (this.t > c.heard + wait(c.n)) say({ t: 'rep', id, n: c.n, g: -1, ok: 0, at: this.t }); }
      }
      return ev;
    }
    apply(e) {
      if (e.t === 'geste') { if (e.n === this.calls.length) this.calls.push({ n: e.n, g: e.g, at: e.at, heard: this.t }); }
      else if (e.t === 'rep') { if (this.ans[e.id][e.n]) return; this.ans[e.id][e.n] = { g: e.g, ok: e.ok, at: e.at }; if (!e.ok) this.lost[e.id]++; if (this.done === undefined && this.teams[1].every((id) => this.out(id))) this.done = Math.min(TIME, this.t + 1.6); }
    }
    hearts(id) { return Math.max(0, HEARTS - this.lost[id]); }
    score(id) { return id === this.boss ? this.teams[1].reduce((s, q) => s + this.lost[q], 0) : this.hearts(id); }
    result() { return { winner: this.teams[1].every((id) => this.out(id)) ? 0 : 1 }; }
    pose() { return {}; }
    setPose() { /* personne ne bouge */ }
    brain(p) {
      const v = this.bots[p.id], c = this.call; if (p.id === this.boss) { if (p.n !== this.calls.length) { p.n = this.calls.length; p.at = this.ready + p.r() * BOSS[v] * 2; } return this.t >= p.at ? { pick: Math.floor(p.r() * 4) } : {}; }
      if (!c || this.ans[p.id][c.n]) return {}; const L = BOTS[v]; if (p.n !== c.n) { p.n = c.n; p.at = c.heard + L.at + p.r() * p.r() * L.more; p.g = p.r() < L.err ? (c.g + 1 + Math.floor(p.r() * 3)) % 4 : c.g; } return this.t >= p.at ? { pick: p.g } : {};
    }
  }

  /* ---------- Image : une scène de concert ---------- */
  function view(sim, st) {
    const { scene } = st, boss = st.me === sim.boss, d = U.decor(st, { sky: '#4a1f6b', ground: null, light: { HemisphereLight: ['#ffe6f5', 1.5] } }); d.solid([[G.round(16, .7, 9, .25), '#c98a4b', [0, -.36, -.4]], [G.round(16.3, .2, 9.3, .08), '#ffd23f', [0, -.62, -.4]], [G.cyl(1.5, 1.7, .8, 30), '#e8262c', [0, .4, -3]], [G.cyl(1.55, 1.55, .14, 30), '#ffd23f', [0, .82, -3]], ...[...Array(17)].map((_, i) => [G.cyl(.55, .55, 8, 12), i % 2 ? '#b3203a' : '#d62c4a', [-8 + i, 3.4, -5.2]]), ...[-6.6, 6.6].flatMap((x) => [[G.cyl(.8, .8, 1.1, 22), '#2f7df0', [x, .55, -1.6]], [G.cyl(.84, .84, .12, 22), '#ffffff', [x, 1.1, -1.6]]])]);
    const paint = (c, g, ok) => { c.clearRect(0, 0, 256, 256); if (g < 0) return; c.fillStyle = COLORS[g]; c.beginPath(); c.arc(128, 128, 120, 0, 7); c.fill(); c.lineWidth = 14; c.strokeStyle = '#ffffff'; c.stroke(); c.save(); c.translate(128, 128); c.rotate([-Math.PI / 2, 0, Math.PI, Math.PI / 2][g]); c.fillStyle = '#ffffff'; c.beginPath(); c.moveTo(0, -78); c.lineTo(66, -4); c.lineTo(28, -4); c.lineTo(28, 72); c.lineTo(-28, 72); c.lineTo(-28, -4); c.lineTo(-66, -4); c.closePath(); c.fill(); c.restore(); }, tex = canvasTex(256, 256, (c) => paint(c, -1)), sign = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 2.3), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); sign.position.set(0, 4.35, -2.4); scene.add(sign);
    const POSE = [[[-1.15, 1.45, .2], [-.3, 1.5, .6]], [[-.4, 2.05, .2], [.4, 2.05, .2]], [[-.5, .5, .4], [.5, .5, .4]], [[.3, 1.5, .6], [1.15, 1.45, .2]]], act = {}, spots = Object.fromEntries(sim.teams[1].map((id, i) => [id, (i - 1) * 3.4])), box = document.createElement('div'); box.className = 'choix'; st.host.replaceChildren(box); box.innerHTML = `<span></span><div class="a nombres">${SIGNS.map((s, i) => `<div data-pick="${i}" aria-label="${NAMES[i]}" style="--c:${COLORS[i]}"><i>${s}</i><span>${NAMES[i]}</span></div>`).join('')}</div>`; const keys = [...box.querySelectorAll('[data-pick]')]; let shown = -1, drawn = '';
    return {
      camera: { look: [0, 1.75, -.9], tilt: .3, halfW: 7.6, halfH: 4.9 }, pick(point, e) { const b = e.target.closest('[data-pick]'); return b ? Number(b.dataset.pick) : null; },
      event(e) {
        if (e.t === 'geste') { act[e.id] = { g: e.g, t: .7 }; st.beat(e.g); } if (e.t !== 'rep' || (e.g < 0 && e.ok)) return; if (e.g >= 0) act[e.id] = { g: e.g, t: .6 }; const x = spots[e.id];
        if (e.ok) { if (e.id === st.me) { st.beat(3); st.burst({ x, y: 1.6, z: 1.2 }, 6, ['#ffd23f', '#ffffff']); } } else { st.float(e.id, e.g < 0 ? 'Trop tard !' : 'Raté !', true); st.burst({ x, y: 1.6, z: 1.2 }, 8, ['#ff4f6d', '#ffffff']); if (e.id === st.me) { st.shake(.3); st.beat(0, true); } else if (boss) st.beat(2); }
      },
      update(dt, T) {
        const c = sim.call, live = c && sim.t < c.heard + wait(c.n) && sim.done === undefined, n = live ? c.n : -1; if (n !== shown) { shown = n; paint(tex.image.getContext('2d'), live ? c.g : -1); tex.needsUpdate = true; } if (live) { const k = (sim.t - c.heard) / wait(c.n); sign.scale.setScalar(Math.min(1, k * 9) * (1.12 - k * .35)); }
        const mine = sim.ans[st.me] && c && sim.ans[st.me][c.n], can = boss ? sim.t >= sim.ready && sim.done === undefined : live && !mine && !sim.out(st.me) && sim.ids.includes(st.me), key = [can, mine && mine.g, n].join(); if (key !== drawn) { drawn = key; keys.forEach((b, i) => { b.className = mine && mine.g === i && live ? (mine.ok ? 'ok' : 'mine') : can ? '' : 'off'; }); }
        for (const id of sim.ids) { const a = act[id], on = a && (a.t -= dt) > 0, v = st.pilots[id], lost = sim.out(id); st.place(id, id === sim.boss ? 0 : spots[id], (id === sim.boss ? .88 : 0) + (on && a.g === 1 ? .25 : 0), id === sim.boss ? -3 : 1.2, 0, 0, lost); v.hands(...(lost ? U.HANDS.sad : on ? POSE[a.g] : U.HANDS.run(Math.sin(T * 5 + v.root.position.x)))); if (on) v.body.position.y = a.g === 2 ? -.25 : 0; if (on && a.g % 3 === 0) v.body.rotation.z = a.g ? -.22 : .22; }
        st.hint(sim.done !== undefined ? 'Tous les musiciens ont craqué !' : !boss && sim.out(st.me) ? 'Plus de cœur ! Les autres tiennent bon ?' : sim.t < 4 ? (boss ? 'Choisis un geste, surprends-les !' : 'Fais comme le Chef !') : boss && can && sim.t > sim.ready + 1 ? 'À toi : choisis un geste !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) {
    if (!U.when(sim, e, x) || !Number.isInteger(e.n) || !Number.isInteger(e.g) || e.g > 3) return null; if (e.t === 'geste') { const c = sim.call; return id === sim.boss && e.g >= 0 && e.n === sim.calls.length && (!c || e.at >= c.at + wait(c.n) * .9) ? { t: 'geste', id, n: e.n, g: e.g, at: e.at } : null; }
    const c = sim.calls[e.n]; if (e.t !== 'rep' || id === sim.boss || sim.out(id) || !c || sim.ans[id][e.n] || e.g < -1 || e.at < c.at) return null; return { t: 'rep', id, n: e.n, g: e.g, ok: e.g >= 0 ? (e.g === c.g ? 1 : 0) : e.ok && sim.calls.length > e.n + 1 ? 1 : 0, at: e.at };
  }
  const boss = (r) => r === 0;
  return { id: 'chef', legal, name: 'Le Chef d\'Orchestre', pick: true, stick: false, verb: (r) => (boss(r) ? 'choisis tes gestes' : 'refais le geste'), keys: 'les flèches', out: (sim, id) => sim.out(id), camps: ['Le Chef gagne', 'Les Musiciens gagnent'], chip: (sim, id) => (id === sim.boss ? '' : '♥'.repeat(sim.hearts(id)) || 'Aïe'), unit: () => '', rules: (r) => (boss(r) ? ['Tu es le Chef : choisis un geste.', 'Change de rythme pour les surprendre !', 'Fais perdre leurs 4 cœurs à tous.'] : ['Regarde le geste du Chef.', 'Fais vite le même. Raté : un cœur en moins.', 'Si un seul de vous tient 45 s, vous gagnez !']), Sim, view, BOTS };
});
