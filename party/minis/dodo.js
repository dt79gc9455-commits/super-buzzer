/* Chut, Il Dort ! Un gros paresseux garde un tas de mangues. On court en voler une quand il dort, et on la ramène au panier. S'il ouvre les yeux, on ne bouge plus !
   Règles en haut (testées dans Node), image en bas. Ses réveils viennent de la graine : les mêmes pour tous. Chacun juge s'il est vu ; le serveur contrôle. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).dodo = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const TIME = 50, HX = 8, HZ = 3.7, FAR = 5.9, HOME = -6.3, YAWN = .8, GRACE = .3, MOVES = 1.1, CFG = { time: TIME, speed: 4.6, cool: 3, spot: (i, n) => [-7.3, (i - (n - 1) / 2) * 1.8], bound: U.rect(HX, HZ) };
  const BOTS = { tranquille: { react: .72, wild: .42, wake: .7 }, sport: { react: .58, wild: .33, wake: .4 }, zinzin: { react: .42, wild: .25, wake: .15 } }; // arrêt après le début du bâillement
  class Sim extends U.Walk {
    constructor(o) { super(o, CFG); const r = U.random(o.seed || 1); this.naps = []; for (let t = 2.4 + r() * 1.4; t < TIME;) { const open = t + YAWN, close = open + 1 + r() * 1.1; this.naps.push({ yawn: t, open, close, fake: r() < .16 }); t = close + 1.5 + r() * 2.2; } this.count = {}; this.seen = {}; for (const id of this.ids) { this.count[id] = this.seen[id] = 0; this.p[id].carry = 0; this.p[id].dir = Math.PI / 2; } }
    nap(t = this.t) { return this.naps.find((n) => t >= n.yawn && t < n.close); }
    awake(t = this.t, late = 0) { const n = this.nap(t); return !!n && !n.fake && t >= n.open + late; } // fake : il bâille, puis se rendort
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t = Math.min(TIME, this.t + dt);
      for (const id of this.mine) {
        const p = this.p[id]; this.move(p, this.bots[id] ? this.brain(p, dt) : inputs[id] || {}, dt, ev); const own = Math.hypot(p.vx, p.vz); // être poussé ne compte pas
        if (own > MOVES && this.awake(this.t, GRACE) && p.stun <= 0) { const e = { t: 'caught', id, at: this.t }; this.apply(e); ev.push(e); }
        else if (!p.carry && p.x > FAR) { const e = { t: 'take', id, at: this.t }; this.apply(e); ev.push(e); } else if (p.carry && p.x < HOME) { const e = { t: 'drop', id, at: this.t }; this.apply(e); ev.push(e); }
      }
      return ev;
    }
    apply(e) {
      const p = this.p[e.id]; if (e.t === 'take') { p.carry = 1; p.took = e.at; } else if (e.t === 'drop') { if (p.carry) { p.carry = 0; this.count[e.id]++; p.done = e.at; } }
      else if (e.t === 'caught') { if (this.t - (p.last === undefined ? -9 : p.last) < .9) return; p.last = this.t; this.seen[e.id]++; p.carry = 0; [p.x, p.z] = CFG.spot(p.k, this.ids.length); p.vx = p.vz = p.kx = p.kz = p.dash = 0; p.stun = 1.2; p.dir = Math.PI / 2; } else super.apply(e);
    }
    score(id) { return this.count[id]; }
    result() { /* égalité : une mangue en route, puis la dernière livrée le plus tôt */ return { scores: Object.fromEntries(this.ids.map((id) => [id, this.count[id] + this.p[id].carry / 10 - Math.round((this.p[id].done || 0) * 100) / 1e5])) }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], n = this.nap(), k = this.naps.indexOf(n); if (n && p.nap !== k) { p.nap = k; p.halt = n.yawn + L.react + (p.r() + p.r() - .6) * L.wild; p.go = n.close + L.wake * (.5 + p.r()); }
      if (p.nap !== undefined && this.t >= p.halt && this.t < p.go) return {}; if (p.lane === undefined || p.was !== p.carry) { p.was = p.carry; p.lane = U.clamp((p.k - (this.ids.length - 1) / 2) * 1.7 + (p.r() - .5), -HZ + .6, HZ - .6); }
      const o = this.toward(p, p.carry ? -HX + .3 : HX - .3, p.lane, .1), late = this.t - (n ? n.yawn : 0); if (p.cool <= 0 && !n && late > 0 && p.r() < dt * .8) o.press = true; return o;
    }
  }

  /* ---------- Image : une clairière à la tombée du jour ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#ffb27a', ground: '#4f9a44', props: [['mango', -9.4, -8, 1.1, -.4], ['mango', 2.4, -9.6, 1.3, -.4], ['mango', 9.6, -8.4, 1.1, -.4], ['fern', -4, -6.4, .9, -.3], ['fern', 5.4, -6.2, .9, -.3], ['fern', -9.8, 5, .8, -.3], ['fern', 6, 5.8, .7, -.3], ['rock', -5.8, -7.4, .6, -.3]] });
    d.flat(HX * 2 + 1, HZ * 2 + .8, { map: canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#e8c27c'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(160,105,45,.25)'; for (let i = 0; i < 120; i++) c.fillRect((i * 173) % w, (i * 97) % h, 26, 7); c.fillStyle = '#7ed36b'; c.fillRect(0, 0, 118, h); c.fillStyle = '#ffd95c'; c.fillRect(w - 145, 0, 145, h); c.strokeStyle = '#fff'; c.lineWidth = 10; c.setLineDash([34, 22]); for (const x of [118, w - 145]) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); } }) }, 0, .02, 0);
    const mango = bake([[G.sph(.3, 14, 10), '#ff9d1f', [0, 0, 0], [0, 0, .3], [1.15, 1, 1]], [G.sph(.2, 10, 8), '#ff5f3a', [.13, .1, .08]], [G.cone(.07, .3, 5), '#3fa04a', [.06, .4, 0], [0, 0, -.7]]]); d.solid([...Array(24)].map((_, i) => { const y = i < 12 ? 0 : i < 20 ? 1 : 2, a = i * 2.4; return [G.sph(.42, 12, 9), i % 3 ? '#ff9d1f' : '#ffb63a', [Math.cos(a) * (1.1 - y * .4), .3 + y * .5, Math.sin(a) * (1.7 - y * .6)]]; }), 8.5, 0, 0);
    // Le paresseux : grosse boule de poils, paupières et yeux séparés
    const boss = new THREE.Group(); boss.position.set(11, 0, -1.6); boss.rotation.y = -Math.PI / 2 + .55; st.scene.add(boss); const body = d.solid([[G.sph(2.1, 28, 20), '#a98463', [0, 1.7, 0], [0, 0, 0], [1.1, 1, .95]], [G.sph(1.5, 22, 16), '#d9bd98', [0, 1.5, .85], [0, 0, 0], [1, .95, .8]], ...[-1, 1].flatMap((k) => [[G.cap(.42, 1.5), '#97734f', [k * 1.9, 1.3, .7], [.7, 0, k * .5]], [G.cap(.12, .3), '#f6ead2', [k * 2.1, .45, 1.45], [1.2, 0, 0]]])], 0, 0, 0), head = new THREE.Group(); head.position.set(0, 3.6, .5); const face = new THREE.Mesh(bake([[G.sph(1.35, 26, 20), '#b18c69', [0, 0, 0], [0, 0, 0], [1.12, .95, 1]], [G.sph(1.1, 22, 16), '#f0dcba', [0, -.05, .42], [0, 0, 0], [1.05, .85, .85]], ...[-1, 1].map((k) => [G.sph(.42, 14, 10), '#6d4c33', [k * .5, .08, 1.02], [0, 0, k * -.5], [1.25, .85, .6]]), [G.sph(.2, 12, 8), '#2a1a12', [0, -.22, 1.38], [0, 0, 0], [1.3, .9, .8]]]), d.mat); face.castShadow = true; const eyes = new THREE.Mesh(bake([-1, 1].flatMap((k) => [[G.sph(.3, 16, 12), '#fff', [k * .5, .1, 1.13]], [G.sph(.15, 12, 8), '#e8262c', [k * .47, .1, 1.36]], [G.sph(.07, 8, 6), '#111', [k * .46, .1, 1.49]]])), new THREE.MeshBasicMaterial({ vertexColors: true })), lids = new THREE.Mesh(bake([-1, 1].map((k) => [G.tor(.22, .05, 12, Math.PI), '#2a1a12', [k * .5, .2, 1.3], [0, 0, Math.PI]])), d.mat), mouth = new THREE.Mesh(G.sph(.3, 16, 12), new THREE.MeshBasicMaterial({ color: '#7a2030' })); mouth.position.set(0, -.62, 1.22); head.add(face, eyes, lids, mouth); boss.add(body, head);
    const beamM = new THREE.MeshBasicMaterial({ color: '#ff3b30', transparent: true, opacity: 0, depthWrite: false }), beam = new THREE.Mesh(new THREE.PlaneGeometry(HX * 2 + 1, HZ * 2 + .8), beamM); beam.rotation.x = -Math.PI / 2; beam.position.y = .05; st.scene.add(beam); const zz = canvasTex(128, 128, (c) => { c.clearRect(0, 0, 128, 128); c.font = '400 96px "Titan One",Fredoka,sans-serif'; c.textAlign = 'center'; c.lineWidth = 14; c.strokeStyle = '#2a1a2e'; c.strokeText('Z', 64, 98); c.fillStyle = '#fff'; c.fillText('Z', 64, 98); }), zs = [0, 1, 2].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: zz, transparent: true })); st.scene.add(s); return s; });
    const loads = {}; for (const id of sim.ids) { loads[id] = d.add(new THREE.Mesh(mango, d.mat)); loads[id].scale.setScalar(1.35); } d.solid(sim.ids.map((_, i) => [G.cyl(.62, .46, .6, 16), i % 2 ? '#c98a4b' : '#b9773b', [0, .3, (i - (sim.ids.length - 1) / 2) * 1.8]]), -8.6, 0, 0); let red = 0, up = false;
    return {
      camera: { look: [1.9, 1.1, -.2], tilt: .74, halfW: 11.1, halfH: 5.3 },
      event(e) { if (e.t === 'caught') { st.float(e.id, 'Vu !', true); if (e.id === st.me) { st.shake(.35); st.beat(0, true); } } if (e.t === 'take' && e.id === st.me) { st.float(e.id, 'Chipé !'); st.beat(2); } if (e.t === 'drop') { st.float(e.id, '+1 mangue'); st.burst(st.pilots[e.id].root.position, 10, ['#ff9d1f', '#ffd23f']); if (e.id === st.me) st.beat(3); } },
      update(dt, T) {
        const n = sim.nap(), wake = sim.awake(), yawn = n && !wake && sim.t < n.open + (n.fake ? .3 : 0); if (wake && !up) st.beat(0); up = wake; red += ((wake ? .3 : 0) - red) * Math.min(1, dt * 14); beamM.opacity = red; eyes.visible = wake; lids.visible = !wake; mouth.scale.setScalar(yawn ? 1.3 + Math.sin(T * 9) * .15 : wake ? .5 : .28); head.rotation.set(wake ? .12 : .32 + Math.sin(T * 1.8) * .05, wake ? Math.sin(T * 3) * .22 : 0, wake ? 0 : .16); head.position.y = wake ? 3.95 : 3.6; body.scale.y = 1 + Math.sin(T * 1.8) * .02;
        zs.forEach((s, i) => { const k = (T * .45 + i / 3) % 1; s.visible = !wake && !yawn; s.position.set(9.6 - k * 1.4, 4.6 + k * 1.6, -1.2); s.scale.setScalar(.45 + k * .75); s.material.opacity = Math.min(1, (1 - k) * 2); });
        sim.ids.forEach((id, i) => { const p = sim.p[id]; st.place(id, p.x, 0, p.z, p.dir, wake && p.stun <= 0 && Math.hypot(p.vx, p.vz) < MOVES ? 0 : Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); st.pilots[id].hands(...(p.carry ? U.HANDS.up : U.HANDS.run(Math.sin(T * 13 + i) * Math.min(1, Math.hypot(p.vx, p.vz))))); const m = loads[id]; m.visible = !!p.carry; m.position.set(p.x, 3, p.z); });
        const me = sim.p[st.me]; st.hint(yawn ? 'Il bâille… STOP !' : wake ? 'Ne bouge plus !' : sim.t < 2.4 ? 'Va voler une mangue, à droite !' : me && me.carry && !sim.count[st.me] ? 'Ramène-la à gauche !' : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { const p = sim.p[id], at = U.when(sim, e, x); if (e.t === 'take') return at && !p.carry && p.x > FAR - 2.2 * x ? { t: 'take', id, at: e.at } : null; if (e.t === 'drop') return at && p.carry && p.x < HOME + 2.2 * x && e.at - p.took > 1.2 ? { t: 'drop', id, at: e.at } : null; return e.t === 'caught' ? (at ? { t: 'caught', id, at: e.at } : null) : U.Walk.legal(sim, id, e, x); }
  // Il court en plein sous ses yeux, sans rien dire : le serveur le renvoie.
  function cheat(sim, id, q, t) { const p = sim.p[id]; return Math.hypot(q.vx, q.vz) > 3 && q.stun <= 0 && sim.awake(t, .75) && sim.t - (p.last === undefined ? -9 : p.last) > 1.6 ? { t: 'caught', id, at: t } : null; }
  return { id: 'dodo', legal, cheat, name: 'Chut, Il Dort !', button: 'Foncer', stick: true, cool: (sim, id) => sim.p[id].cool / CFG.cool, unit: (n) => `${n} mangue${n > 1 ? 's' : ''}`, rules: ['Vole une mangue et ramène-la à gauche.', 'Il bâille ? Arrête-toi vite !', 'S\'il te voit bouger : retour au départ.'], Sim, view, BOTS };
});
