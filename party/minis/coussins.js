/* Coussins Musicaux : la musique joue, on court. Elle s'arrête : des coussins tombent du ciel, un de moins que de joueurs. Vite, assis ! Le dernier debout est éliminé.
   Règles en haut (testées dans Node), image en bas. En ligne : le premier arrivé garde le coussin (heure de chaque « sit ») ; le serveur annonce la fin de la manche (« end »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).coussins = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const R = 6.4, REACH = .85, DROP = .7, LATE = 6, REST = 2.2, CFG = { time: 60, speed: 5.4, cool: 2, spot: U.ring(4), bound: U.round(R) };
  const BOTS = { tranquille: { react: .8, aim: .5 }, sport: { react: .55, aim: .25 }, zinzin: { react: .32, aim: .08 } };
  class Sim extends U.Walk {
    constructor(o) {
      super(o, CFG); const r = U.random(o.seed || 1), n = this.ids.length; this.m = 0; this.start = 0; this.losers = {}; this.ends = {}; this.claims = []; this.owner = {};
      this.rounds = Array.from({ length: n - 1 }, (_, m) => { const l = [], want = n - 1 - m; for (let k = 0; l.length < want && k < 900; k++) { const a = r() * 6.2832, d = Math.sqrt(r()) * (R - 1.4), x = Math.cos(a) * d, z = Math.sin(a) * d; if (l.every((c) => Math.hypot(c.x - x, c.z - z) > 3.4 - k / 400)) l.push({ x, z }); } return { music: 4 + r() * 4.5, l }; });
    }
    get over() { return this.t >= 60 || (this.finish !== undefined && this.t >= this.finish); }
    out(id) { return this.losers[id] !== undefined; }
    get stopAt() { return this.start + this.rounds[this.m].music; }
    get kind() { return this.ends[this.m] && this.t >= this.ends[this.m].at ? 'end' : this.t < this.stopAt ? 'music' : 'rush'; }
    get alive() { return this.ids.filter((id) => !this.out(id)); }
    seat(id) { const k = Object.keys(this.owner).find((i) => this.owner[i] === id); return k === undefined ? null : Number(k); }
    settle() { this.owner = {}; const got = {}; for (const c of this.claims.filter((q) => q.m === this.m).sort((a, b) => a.at - b.at || this.ids.indexOf(a.id) - this.ids.indexOf(b.id))) if (this.owner[c.i] === undefined && !got[c.id]) { this.owner[c.i] = c.id; got[c.id] = 1; } }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t += dt; let e = this.ends[this.m]; if (e && this.t >= e.at + REST && this.finish === undefined && this.m + 1 < this.rounds.length) { this.start = e.at + REST; this.m++; this.settle(); e = undefined; }
      const l = this.rounds[this.m].l, rush = this.kind === 'rush' && this.t >= this.stopAt + DROP;
      for (const id of this.mine) if (!this.out(id)) {
        const p = this.p[id], s = this.seat(id); if (s !== null) { p.x = l[s].x; p.z = l[s].z; p.vx = p.vz = p.kx = p.kz = 0; p.dir = 0; continue; } this.move(p, this.bots[id] ? this.brain(p, dt) : inputs[id] || {}, dt, ev);
        if (rush) l.forEach((c, i) => { if (this.owner[i] === undefined && this.seat(id) === null && U.near(p, c, REACH) && p.stun <= 0) { const q = { t: 'sit', id, m: this.m, i, at: this.t }; this.apply(q); ev.push(q); } });
      }
      if (this.net !== 'ami' && !e && this.kind === 'rush') { const full = l.every((_, i) => this.owner[i] !== undefined); if (full && this.full === undefined) this.full = this.t; if (!full) this.full = undefined; if ((full && this.t >= this.full + (this.net ? .45 : .25)) || this.t >= this.stopAt + DROP + LATE) { const left = this.alive.filter((id) => this.seat(id) === null), q = { t: 'end', m: this.m, at: this.t + (this.net ? .25 : 0), out: left.length === this.alive.length ? [] : left }; this.full = undefined; this.apply(q); ev.push(q); } }
      return ev;
    }
    apply(e) {
      if (e.t === 'sit') { if (!this.claims.some((c) => c.m === e.m && c.i === e.i && c.id === e.id)) { this.claims.push({ m: e.m, i: e.i, id: e.id, at: e.at }); this.settle(); } }
      else if (e.t === 'end') { if (this.ends[e.m]) return; this.ends[e.m] = { at: e.at, out: e.out }; for (const id of e.out) if (!this.out(id)) this.losers[id] = e.m; if (this.alive.length <= 1 || e.m + 1 >= this.rounds.length) this.finish = e.at + 1.4; }
      else super.apply(e);
    }
    shove(e) { if (this.seat(e.to) === null) super.shove(e); } // assis, on ne bouge plus
    score(id) { return this.out(id) ? this.losers[id] : Object.keys(this.ends).length; }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.out(id) ? this.losers[id] : 9])) }; }
    brain(p, dt) {
      const L = BOTS[this.bots[p.id]], since = this.t - this.stopAt; p.think -= dt;
      if (this.kind !== 'rush' || since < L.react) { p.want = null; if (p.think <= 0 || !p.goal) { p.think = .7 + p.r(); const a = Math.atan2(p.z, p.x) + .5 + p.r() * .5, d = 1.8 + p.r() * 2.6; p.goal = [Math.cos(a) * d, Math.sin(a) * d]; } return this.kind === 'end' ? {} : this.toward(p, ...p.goal, .3); }
      if (p.think <= 0 || p.want === null || this.owner[p.want] !== undefined) { p.think = .5 + L.react; let best = 99; p.want = null; this.rounds[this.m].l.forEach((c, i) => { if (this.owner[i] !== undefined) return; const me = Math.hypot(c.x - p.x, c.z - p.z), rival = Math.min(...this.alive.filter((o) => o !== p.id && this.seat(o) === null).map((o) => Math.hypot(c.x - this.p[o].x, c.z - this.p[o].z)), 99), v = me + (rival < me ? 1.6 : 0) + p.r() * L.aim * 5; if (v < best) { best = v; p.want = i; } }); }
      if (p.want === null) return {}; const c = this.rounds[this.m].l[p.want], d = Math.hypot(c.x - p.x, c.z - p.z), o = this.toward(p, c.x, c.z, .1); if (d > 2.4 && p.cool <= 0 && p.r() < dt * 4) o.press = true; return o;
    }
  }

  /* ---------- Image : un grand salon ---------- */
  function view(sim, st) {
    const d = U.decor(st, { sky: '#5b2f9e', ground: '#6d3bb8', props: [['lolly', -10.5, -5, .8, -.8], ['lolly', 10.5, -5, .8, -.8], ['drum', -9.4, -.4, .75, -.8], ['drum', 9.4, -.4, .75, -.8], ['drum', -7.4, -7.4, .6, -.8], ['drum', 7.4, -7.4, .6, -.8]] });
    const rug = canvasTex(1024, 1024, (c, S) => { const m = S / 2, cols = ['#ff7eb0', '#ffb454', '#ffe27a', '#7ddc9a', '#6fc3ff', '#b99bff']; for (let i = 0; i < 12; i++) { c.fillStyle = cols[i % 6]; c.beginPath(); c.moveTo(m, m); c.arc(m, m, m, i * Math.PI / 6, (i + 1) * Math.PI / 6); c.fill(); } c.globalAlpha = .55; c.fillStyle = '#fff6e6'; c.beginPath(); c.arc(m, m, m * .82, 0, 7); c.fill(); c.globalAlpha = 1; c.strokeStyle = '#fff'; c.lineWidth = 18; for (const r of [.82, .3]) { c.beginPath(); c.arc(m, m, m * r, 0, 7); c.stroke(); } }); d.solid([[G.cyl(R + .5, R + .7, .8, 60), '#fff0d8', [0, -.41, 0]]]); d.disc(R + .3, { map: rug });
    const cush = [], cols = ['#ff3f7f', '#2f8bff', '#ffb01f']; const cg = (c) => bake([[G.sph(1, 26, 16), c, [0, .2, 0], [0, 0, 0], [.98, .3, .98]], [G.tor(.92, .07, 30), '#fff', [0, .2, 0], [Math.PI / 2, 0, 0]], [G.sph(.13, 10, 8), '#ffd23f', [0, .5, 0]]]); cols.forEach((c) => { cush.push(d.add(new THREE.Mesh(cg(c), d.mat))); });
    const ringM = new THREE.RingGeometry(.9, 1.1, 36); ringM.rotateX(-Math.PI / 2); const marks = cush.map(() => { const m = new THREE.Mesh(ringM, new THREE.MeshBasicMaterial({ color: '#2a1a2e', transparent: true, opacity: .5, depthWrite: false })); st.scene.add(m); return m; });
    const notes = [...Array(6)].map((_, i) => { const m = d.add(new THREE.Mesh(bake([[G.sph(.2, 12, 8), '#fff', [0, 0, 0], [0, 0, 0], [1.2, .9, .7]], [G.box(.07, .75, .07), '#fff', [.2, .36, 0]], [G.box(.32, .12, .07), '#fff', [.34, .7, 0], [0, 0, -.4]]]), new THREE.MeshBasicMaterial({ vertexColors: true, color: ['#ffe27a', '#7ddc9a', '#ff9ec4'][i % 3] })), 0, 0, 0, false); return m; }); let beat = 0, was = '', benched = {};
    return {
      camera: { look: [0, .4, .3], tilt: .86, halfW: 8.4, halfH: 6.4 },
      event(e) { if (e.t === 'sit' && sim.seat(e.id) !== null) { st.float(e.id, '✔ Assis !'); if (e.id === st.me) st.beat(3); } if (e.t === 'end') for (const id of e.out) { st.float(id, '✘ Éliminé !', true); if (id === st.me) { st.shake(.3); st.beat(0, true); } } if (e.t === 'bump') st.burst(st.pilots[e.to].root.position, 5, ['#ffffff', '#ffd23f']); },
      update(dt, T) {
        const kind = sim.kind, l = sim.rounds[sim.m].l, since = sim.t - sim.stopAt; if (!st.musique(kind === 'music') && kind === 'music') { beat -= dt; if (beat <= 0) { beat = .26; st.beat([0, 2, 1, 3, 0, 1, 2, 1][Math.floor(T / .26) % 8]); } } if (kind !== was) { was = kind; }
        cush.forEach((m, i) => { const c = l[i], k = Math.min(1, since / DROP); m.visible = marks[i].visible = !!c && kind !== 'music'; if (!c) return; m.position.set(c.x, (1 - k * k) * 9, c.z); marks[i].position.set(c.x, .04, c.z); marks[i].material.opacity = k < 1 ? .5 : sim.owner[i] === undefined ? .3 + Math.sin(T * 14) * .2 : 0; m.scale.y = sim.owner[i] === undefined ? 1 : .7; });
        notes.forEach((m, i) => { m.visible = kind === 'music'; const a = T * .9 + i * 1.05; m.position.set(Math.cos(a) * 7.6, 1.8 + Math.sin(T * 5 + i) * .5, Math.sin(a) * 6.4 - .8); m.rotation.z = Math.sin(T * 6 + i) * .3; });
        sim.ids.forEach((id, i) => { const p = sim.p[id], v = st.pilots[id]; if (sim.out(id)) { benched[id] = Math.min(1, (benched[id] || 0) + dt * 1.6); const k = benched[id], x = (i - (sim.ids.length - 1) / 2) * 2.4; st.place(id, p.x + (x - p.x) * k, Math.sin(k * Math.PI) * 2 - .8 * k, p.z + (-8.2 - p.z) * k, 0, 0, false); v.hands(...U.HANDS.sad); return; } const s = sim.seat(id), sit = s !== null && kind !== 'music'; st.place(id, p.x, sit ? .28 : 0, p.z, sit ? 0 : p.dir, sit ? 0 : Math.hypot(p.vx, p.vz) / CFG.speed, p.stun > 0); v.root.scale.y = sit ? .82 : 1; v.hands(...(sit ? U.HANDS.up : U.HANDS.run(Math.sin(T * 13 + i)))); });
        const sat = sim.ids.includes(st.me) && sim.seat(st.me) !== null; st.hint(sim.out(st.me) ? 'Éliminé ! Qui va gagner ?' : kind === 'music' ? (sim.m ? 'Ça repart : cours !' : 'Cours, prépare-toi !') : kind === 'rush' ? (sat ? 'Ouf, tu es assis !' : 'STOP ! Assieds-toi !') : '');
      },
    };
  }
  function legal(sim, id, e, x = 1) { if (e.t !== 'sit') return U.Walk.legal(sim, id, e, x); const c = e.m === sim.m && Number.isInteger(e.i) && sim.rounds[sim.m].l[e.i]; return c && !sim.out(id) && !(sim.ends[e.m] && sim.t >= sim.ends[e.m].at) && !sim.ends[e.m] && U.when(sim, e, x) && e.at >= sim.stopAt + DROP - .05 && U.near(sim.p[id], c, REACH + 1.1 * x) ? { t: 'sit', id, m: e.m, i: e.i, at: e.at } : null; }
  return { id: 'coussins', legal, name: 'Coussins Musicaux', button: 'Foncer', stick: true, clock: false, cool: (sim, id) => sim.p[id].cool / CFG.cool, out: (sim, id) => sim.out(id), chip: (sim, id) => (sim.out(id) ? 'Sorti' : ''), unit: (n) => `${n} manche${n > 1 ? 's' : ''}`, rules: ['La musique joue : cours !', 'Elle s\'arrête : assieds-toi vite.', 'Pas de coussin ? Tu es éliminé.'], Sim, view, BOTS };
});
