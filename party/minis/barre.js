/* La Barre Folle : sauter par-dessus une barre de bonbon qui tourne. En haut : les règles, testées dans Node. En bas : l'image.
   L'angle des barres ne dépend que de la graine et de l'heure (table calculée au départ) : il est donc le même sur tous les appareils.
   En ligne : chaque appareil décide si ses pilotes sont touchés et envoie fall. Le classement vient des heures de chute. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else (root.ZPMinis = root.ZPMinis || {}).barre = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const TIME = 60, R = 4, HALF = .55, LOW = .42, JUMP = 8.2, GRAV = 22, AIR = 2 * JUMP / GRAV, TURNS = 20, HIGH = 35, WARN = 1, FLIP = .5, HZ = 120; // HALF : demi-largeur touchée ; LOW : hauteur à dépasser
  const BOTS = { tranquille: { miss: .08, sway: .07 }, sport: { miss: .04, sway: .05 }, zinzin: { miss: .015, sway: .03 } };
  const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const wrap = (a, m) => { a %= m; if (a > m / 2) a -= m; if (a < -m / 2) a += m; return a; };

  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.bots = bots; this.mine = mine; this.time = TIME; this.t = 0; this.falls = {}; this.end = Infinity; const r = random(seed);
      this.p = {}; ids.forEach((id, i) => { const a = Math.PI / 4 + i / ids.length * 6.2832; this.p[id] = { id, a, x: Math.cos(a) * R, z: Math.sin(a) * R, y: 0, vy: 0, air: false, want: 0, r: random(seed * 31 + i * 7919 + 5), pass: null, plan: 0, shaken: false }; });
      // Table des angles : accélère, et change de sens seulement quand la barre est loin de tout le monde.
      this.flips = []; this.table = [0]; let a = 0, dir = r() < .5 ? -1 : 1, next = TURNS + r() * 3, start = null, from = dir;
      for (let n = 1; n <= (TIME + 2) * HZ; n++) {
        const t = n / HZ, w = (1.15 + 1.6 * Math.min(1, t / TIME)) * Math.min(1, t / 3); // démarre doucement : premier passage vers 1,9 s
        if (start === null && t >= next) { const b = a + dir * w * (WARN + FLIP / 2), free = Math.min(...ids.map((id) => Math.abs(wrap(b - this.p[id].a, Math.PI)))); if (free > .62) { start = t + WARN; from = dir; this.flips.push(start); } }
        let s = dir; if (start !== null && t >= start) { const k = Math.min(1, (t - start) / FLIP); s = from * (1 - 2 * k); if (k === 1) { dir = -from; start = null; next = t + 4 + r() * 4; } }
        a += s * w / HZ; this.table.push(a);
      }
    }
    get over() { return this.t >= this.end || this.t >= TIME; }
    out(id) { return this.falls[id] !== undefined; }
    angle(t = this.t) { const k = Math.min(this.table.length - 1.001, Math.max(0, t * HZ)), i = Math.floor(k); return this.table[i] + (this.table[i + 1] - this.table[i]) * (k - i); }
    get warn() { const f = this.flips.find((x) => this.t >= x - WARN && this.t < x + FLIP); return f === undefined ? 0 : Math.max(.01, Math.min(1, (this.t - f + WARN) / WARN)); }
    get high() { return Math.max(0, Math.min(1, (this.t - HIGH + 2) / 2)); } // la barre haute descend pendant 2 s, puis elle compte
    lowGap(p, t = this.t) { return wrap(this.angle(t) - p.a, Math.PI); }                       // la barre basse a deux bras
    highGap(p, t = this.t) { return wrap(this.angle(t) + Math.PI / 2 - p.a, 2 * Math.PI); }    // la barre haute n'en a qu'un, à angle droit

    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t += dt;
      for (const id of this.mine) if (!this.out(id)) {
        const p = this.p[id], press = this.bots[id] ? this.brain(p) : (inputs[id] || {}).press; p.want = press ? .1 : Math.max(0, p.want - dt); if (!p.air && p.want > 0) { p.air = true; p.vy = JUMP; p.want = 0; ev.push({ t: 'jump', id }); }
        if (p.air) { p.vy -= GRAV * dt; p.y += p.vy * dt; if (p.y <= 0) { p.y = 0; p.air = false; ev.push({ t: 'land', id }); } }
        const low = Math.abs(this.lowGap(p)) * R < HALF && p.y < LOW, high = this.t >= HIGH && Math.abs(this.highGap(p)) * R < HALF && p.y > .55;
        if (low || high) { const e = { t: 'fall', id, at: this.t, high: !low, dir: Math.sign(this.angle() - this.angle(this.t - .02)) || 1 }; this.apply(e); ev.push(e); }
      }
      return ev;
    }
    apply(e) { if (e.t === 'fall' && this.p[e.id] && !this.out(e.id)) { this.falls[e.id] = e.at; const left = this.ids.filter((id) => !this.out(id)).length; if (left <= 1) this.end = Math.min(TIME, Math.max(...Object.values(this.falls)) + (left ? 1 : .8)); } }
    score(id) { return Math.floor(this.out(id) ? this.falls[id] : this.t); }
    result() { const at = (id) => (this.out(id) ? this.falls[id] : Infinity), l = this.ids.slice().sort((a, b) => at(a) - at(b)), scores = {}; let n = 0; l.forEach((id, i) => { if (i && at(id) - at(l[i - 1]) >= .034) n++; scores[id] = n; }); return { scores }; } // tous debout à 60 s, ou touchés ensemble : ex aequo
    pose(id) { const { y, vy, air } = this.p[id]; return { y, vy, air }; }
    setPose(id, pose) { Object.assign(this.p[id], pose); }

    // Dans combien de temps la barre basse sera sur ce pilote (jusqu'à 1,2 s d'avance), d'après sa vitesse actuelle et un changement de sens annoncé.
    arrival(p) { let last = this.lowGap(p); for (let k = .02; k < 1.2; k += .02) { const g = this.lowGap(p, this.t + k); if (Math.abs(g) < .5 && Math.sign(g) !== Math.sign(last) && Math.abs(last) < .5) return k; last = g; } return null; }
    // Un robot décide une fois par passage : bien sauter, ou rater (trop tôt, trop tard). Deux fois plus d'erreurs juste après un changement de sens.
    brain(p) {
      const L = BOTS[this.bots[p.id]] || { miss: 0, sway: 0 }; if (p.air) return false; const k = this.arrival(p); if (k === null) { p.pass = null; return false; } const at = this.t + k;
      if (p.pass === null || Math.abs(at - p.pass) > .3) { p.pass = at; const turned = this.flips.some((f) => at > f && at < f + 2.5), bad = p.r() < L.miss * (turned ? 2 : 1); p.plan = AIR / 2 + (bad ? (p.r() < .5 ? .34 : -.33) : (p.r() + p.r() - 1) * L.sway); }
      return k <= p.plan;
    }
  }

  /* ---------- Image : un gâteau rond dans une mer de crème ---------- */
  function view(sim, st) {
    const { scene } = st, mat = MATTE(), add = (m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }; scene.background = new THREE.Color('#ff9fcb');
    const swirl = canvasTex(256, 256, (c, S) => { c.fillStyle = '#ffd3e6'; c.fillRect(0, 0, S, S); c.strokeStyle = '#ffffff'; c.lineWidth = 7; c.lineCap = 'round'; for (let i = 0; i < 9; i++) { c.globalAlpha = .55; const x = (i * 97) % 256, y = (i * 61) % 256; for (const [dx, dy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { c.beginPath(); c.arc(x + dx, y + dy, 18, .4, 4.2); c.stroke(); } } c.globalAlpha = 1; }, true); swirl.repeat.set(9, 9);
    const sea = add(new THREE.Mesh(new THREE.PlaneGeometry(90, 90), new THREE.MeshLambertMaterial({ map: swirl })), 0, -2.2, 0); sea.rotation.x = -Math.PI / 2; sea.castShadow = false;
    const topTex = canvasTex(1024, 1024, (c, S) => { const m = S / 2; c.fillStyle = '#fff3dc'; c.fillRect(0, 0, S, S); for (let i = 0; i < 16; i += 2) { c.beginPath(); c.moveTo(m, m); c.arc(m, m, m, i * Math.PI / 8, (i + 1) * Math.PI / 8); c.fillStyle = '#ffe2ba'; c.fill(); } const cols = ['#ff5fa0', '#3fb6ff', '#ffc21f', '#4fc96a', '#a56bff']; let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; c.lineCap = 'round'; c.lineWidth = 7; for (let i = 0; i < 90; i++) { const a = r() * 6.28, d = m * (.2 + r() * .74), x = m + Math.cos(a) * d, y = m + Math.sin(a) * d, b = r() * 3; c.globalAlpha = .75; c.strokeStyle = cols[i % 5]; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(b) * 15, y + Math.sin(b) * 15); c.stroke(); } c.globalAlpha = 1; });
    const disc = new THREE.CircleGeometry(6, 64); disc.rotateX(-Math.PI / 2); add(new THREE.Mesh(disc, new THREE.MeshLambertMaterial({ map: topTex })), 0, .01, 0).castShadow = false;
    const cake = [[G.cyl(6.05, 6.05, .5, 56), '#ff7fb5', [0, -.26, 0]], [G.cyl(5.8, 5.8, 1.3, 56), '#c98147', [0, -1.1, 0]], [G.cyl(5.95, 5.95, .3, 56), '#fff3dc', [0, -1.2, 0]], [G.cyl(6.3, 6.6, .4, 56), '#fff', [0, -2, 0]]]; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.2832, l = .5 + (i * 7 % 5) * .14; cake.push([G.cap(.36, l), '#ff7fb5', [Math.cos(a) * 5.86, -.35 - l / 2, Math.sin(a) * 5.86]]); } add(new THREE.Mesh(bake(cake), mat));
    for (const [k, x, z, s] of [['lolly', -11, -6, .8], ['candy', 11, -6.5, .95], ['cupcake', -7, -10.5, 1], ['cupcake', 7.5, -11, 1.1], ['lolly', 1, -13, .9], ['gum', -12.5, 1.5, 1.4], ['gum', 12.8, .5, 1.5], ['donut', 14, -10, .9]]) { const m = add(new THREE.Mesh(SCENERY[k](), mat), x, k === 'donut' ? .2 : -2.2, z); m.scale.setScalar(s); }
    // Barre basse : rouge et blanche, deux bras. Barre haute : bleue et blanche, un seul bras, avec des franges : on la reconnaît sans la couleur.
    const stripes = (len, y, c1, from) => { const n = Math.round(len / .55), l = []; for (let i = 0; i < n; i++) l.push([G.cyl(.27, .27, len / n + .01, 16), i % 2 ? '#fff' : c1, [from + (i + .5) * len / n, y, 0], [0, 0, Math.PI / 2]]); return l; };
    const low = add(new THREE.Mesh(bake([...stripes(11.6, .4, '#e8262c', -5.8), [G.sph(.42, 16, 12), '#ffd23f', [-5.85, .4, 0]], [G.sph(.42, 16, 12), '#ffd23f', [5.85, .4, 0]]]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35, emissive: '#ffb000', emissiveIntensity: 0 })));
    const high = add(new THREE.Mesh(bake([...stripes(5.8, 3.1, '#2f7df0', 0), [G.sph(.45, 16, 12), '#ffd23f', [5.85, 3.1, 0]], ...[1.4, 2.5, 3.6, 4.7].map((x, i) => [G.cone(.2, .42, 3), i % 2 ? '#ffd23f' : '#2f7df0', [x, 2.68, 0], [Math.PI, 0, 0], [1, 1, .4]])]), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .35 }))); high.visible = false;
    add(new THREE.Mesh(bake([[G.cyl(.5, .7, .9, 20), '#ff5fa0', [0, .45, 0]], [G.cyl(.16, .16, 3.4, 12), '#fff', [0, 1.7, 0]], [G.cyl(.85, .85, .35, 28), '#ffd23f', [0, 3.6, 0], [Math.PI / 2, 0, 0]], [G.tor(.5, .1, 24), '#ff5fa0', [0, 3.6, .18]], [G.tor(.2, .09, 16), '#ff5fa0', [0, 3.6, .18]]]), mat));
    // Flèches au sol : le sens de rotation, puis un clignotement avant qu'il change.
    const arrows = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(512, 512, (c, S) => { c.clearRect(0, 0, S, S); const m = S / 2; c.strokeStyle = c.fillStyle = '#d01f6a'; c.lineWidth = 26; for (const o of [0, Math.PI]) { c.beginPath(); c.arc(m, m, 190, o + .35, o + 2.2); c.stroke(); const a = o + 2.2, x = m + Math.cos(a) * 190, y = m + Math.sin(a) * 190, tx = -Math.sin(a), ty = Math.cos(a), nx = Math.cos(a), ny = Math.sin(a); c.beginPath(); c.moveTo(x + tx * 58, y + ty * 58); c.lineTo(x + nx * 42, y + ny * 42); c.lineTo(x - nx * 42, y - ny * 42); c.fill(); } }) })); const spin = new THREE.Group(); spin.add(arrows); arrows.rotation.x = -Math.PI / 2; spin.position.y = .04; scene.add(spin); let ground = 0;
    const lost = {}; let order = 0;

    return {
      camera: { look: [0, .5, .3], tilt: .72, halfW: 8, halfH: 5.6 },
      event(e) {
        if (e.t !== 'fall') return; const p = sim.p[e.id], n = order++; st.float(e.id, 'Boing !', true); st.burst({ x: p.x, y: 0, z: p.z }, 12, ['#ffffff', '#ff7fb5', '#ffd23f']); if (e.id === st.me) st.shake(.35);
        lost[e.id] = { t: 0, x: p.x, y: p.y, z: p.z, tx: (n % 2 ? 1 : -1) * 9.4, tz: n < 2 ? 1 : -3.2, spin: e.dir, splash: false }; // s'envole en tournant et atterrit dans la crème
      },
      update(dt, T) {
        const a = sim.angle(), w = (sim.angle(sim.t + .02) - a) / .02, warn = sim.warn; swirl.offset.set(T * .006, Math.sin(T * .2) * .03); low.rotation.y = -a; high.rotation.y = -(a + Math.PI / 2); const h = sim.high; high.visible = h > 0; high.position.y = (1 - h) * 6;
        const blink = warn && Math.sin(T * 22) > 0; low.material.emissiveIntensity = blink ? .7 : 0; const dir = warn > 0 && warn < 1 ? -Math.sign(w) : Math.sign(w); ground += w * dt * .5; arrows.scale.set(1, dir > 0 ? 1 : -1, 1); arrows.material.side = THREE.DoubleSide; spin.rotation.y = -ground; arrows.material.opacity = warn ? (blink ? 1 : .35) : .3;
        for (const id of sim.ids) {
          const p = sim.p[id], v = st.pilots[id], l = lost[id];
          if (!l) { st.place(id, p.x, p.y, p.z, Math.atan2(p.x, p.z) * .25, 0, false); v.hands(...(p.air ? [[-.68, 1.75, .1], [.68, 1.75, .1]] : [[-.5, .7, .32], [.5, .7, .32]])); v.root.scale.y = 1 + (p.air ? Math.max(-.06, Math.min(.1, p.vy * .012)) : 0); continue; }
          l.t += dt; const k = Math.min(1, l.t / 1.05), y = l.y + (-2.1 - l.y) * k + Math.sin(k * Math.PI) * 4.6; st.place(id, l.x + (l.tx - l.x) * k, k < 1 ? y : -2.15 + Math.sin(T * 2 + l.tx) * .06, l.z + (l.tz - l.z) * k, 0, 0, k === 1 && l.t < 2.4); v.root.scale.y = 1; v.root.rotation.z = k < 1 ? -l.spin * k * 12.566 : 0; v.root.rotation.y = k < 1 ? k * 9 : -Math.sign(l.tx) * .8; v.hands([-.66, 1.6 + Math.sin(T * 9) * .25, .2], [.66, 1.6 + Math.cos(T * 9) * .25, .2]); if (k === 1 && !l.splash) { l.splash = true; st.burst({ x: l.tx, y: -2.9, z: l.tz }, 16, ['#ffffff', '#ffd3e6', '#ff9fcb']); }
        }
        st.hint(sim.out(st.me) ? 'Dans la crème ! Qui va gagner ?' : warn > 0 && warn < 1 ? 'Attention, elle change de sens !' : sim.t > HIGH - 2 && sim.t < HIGH + 3 ? 'Barre bleue : ne saute pas !' : sim.t < 3 ? 'Saute quand la barre arrive !' : '');
      },
    };
  }
  // Contrôle du serveur.
  function legal(sim, id, e, x = 1) {
    if (e.t === 'jump' || e.t === 'land') return { t: e.t, id };
    return e.t === 'fall' ? { t: 'fall', id, at: Number.isFinite(e.at) && e.at >= sim.t - 3 * x && e.at <= sim.t + .6 * x ? e.at : sim.t, high: !!e.high, dir: e.dir < 0 ? -1 : 1 } : null;
  }
  // En plein sur la barre, sans avoir sauté : impossible, donc il est touché.
  function cheat(sim, id, p, t) { return (Math.abs(sim.lowGap(sim.p[id], t)) * R < HALF * .7 && p.y < LOW * .6) || (t > HIGH + .1 && Math.abs(sim.highGap(sim.p[id], t)) * R < HALF * .7 && p.y > .8) ? { t: 'fall', id, at: t, high: p.y > .5, dir: 1 } : null; }
  return { id: 'barre', legal, cheat, grav: GRAV, name: 'La Barre Folle', button: 'Sauter', stick: false, out: (sim, id) => sim.out(id), chip: (sim, id) => (sim.out(id) ? 'Boing' : ''), unit: (n) => `${n} s debout`,
    rules: ['Saute par-dessus la barre rouge.', 'Elle accélère, et elle change de sens !', 'Barre bleue, en hauteur : reste au sol.'], Sim, view, BOTS };
});
