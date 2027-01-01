/* Départages : quatre autres façons de finir une égalité, en plus de « Tape ! » (mort.js). Un seul bouton, moins de 25 s, un seul premier.
   En ligne, même principe que « Tape ! » : chaque appareil note l'heure de ses appuis dans sa partie (événement « tap » : essai m, heure at depuis son début), donc une connexion lente ne fait pas perdre. Règles en haut, image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./commun')); else root.ZPDepartages = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const SHOW = 3.2, AGAIN = 1.4, ROUNDS = 3, WAIT = .6, LEVELS = ['tranquille', 'sport', 'zinzin'];

  /* Base commune. Chaque jeu donne : max (appuis permis), make(r, m) (un essai), plan(q, niveau, r, m) (heures d'appui d'un robot), ended(t) (fini à cette heure ?), rate(id) (un nombre, le plus grand gagne), label(id), void (personne n'a réussi : on recommence). */
  class Epreuve {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.bots = bots; this.mine = mine; this.t = this.k = this.m = this.from = 0; this.net = ''; this.kind = 'play'; this.finished = false; this.time = 60; this.stop = {}; const r = U.random(seed * 37 + 11); this.luck = Object.fromEntries(U.mix(ids.slice(), r).map((id, i) => [id, i / 1e6])); // seulement si deux joueurs font exactement pareil
      this.qs = [...Array(ROUNDS)].map((_, m) => { const q = this.make(r, m); q.plan = Object.fromEntries(ids.map((id, i) => { const b = U.random(seed * 31 + i * 7919 + m * 101 + 5); b(); return [id, Object.fromEntries(LEVELS.map((l) => [l, this.plan(q, l, b).map(U.r3)]))]; })); return q; }); this.clear();
    }
    clear() { this.taps = Object.fromEntries(this.ids.map((id) => [id, []])); }
    get q() { return this.qs[this.m]; }
    get at() { return this.t - this.from; } // l'heure depuis le début de l'essai
    get now() { return Math.min(this.at, this.stop[this.m] === undefined ? Infinity : this.stop[this.m] - this.from); }
    get over() { return this.finished; }
    get max() { return 1; }
    get void() { return !this.ids.some((id) => this.taps[id].length); }
    open() { return true; } // peut-on appuyer maintenant ?
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t += dt; const m = this.m, k = this.at;
      if (this.kind === 'play') {
        for (const id of this.mine) { const l = this.taps[id], b = this.bots[id] && this.q.plan[id][this.bots[id]], tap = (at) => { if (l.length >= this.max || !this.open(id, at)) return; const e = { t: 'tap', id, m, at }; this.apply(e); ev.push(e); }; if (b) { while (l.length < b.length && b[l.length] <= k) { const n = l.length; tap(b[n]); if (l.length === n) { b.splice(n, 1); } } } else for (let n = +(inputs[id] || {}).press || 0; n > 0; n--) tap(U.r3(k)); }
        if (this.net !== 'ami' && this.stop[m] === undefined && this.ended(k - WAIT)) { const e = { t: 'end', m, at: this.t + (this.net ? .3 : 0) }; this.apply(e); ev.push(e); }
        if (this.t >= this.stop[m]) { const no = this.m + 1 < ROUNDS && this.void; this.kind = no ? 'again' : 'end'; this.k = 0; ev.push({ t: no ? 'again' : 'show' }); }
      } else if ((this.k += dt) >= (this.kind === 'again' ? AGAIN : SHOW)) { if (this.kind === 'end') this.finished = true; else { this.kind = 'play'; this.m++; this.from = this.stop[m] + AGAIN; this.clear(); } }
      return ev;
    }
    apply(e) { if (e.t === 'tap') { if (e.m === this.m && this.taps[e.id] && this.taps[e.id].length < this.max) this.taps[e.id].push(e.at); } else if (e.t === 'end' && this.stop[e.m] === undefined) this.stop[e.m] = e.at; }
    score(id) { return this.rate(id) - this.luck[id]; }
    labels() { return Object.fromEntries(this.ids.map((id) => [id, this.label(id)])); }
    best() { return this.ids.slice().sort((a, b) => this.score(b) - this.score(a))[0]; }
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.score(id)])) }; }
    pose() { return {}; }
    setPose() { /* personne ne bouge */ }
  }
  const sec = (n) => `${n.toFixed(2).replace('.', ',')} s`;
  // Contrôle du serveur : à une heure déjà passée, dans l'ordre, et quand le jeu le permet.
  const legal = (sim, id, e, x = 1) => { const l = sim.taps[id]; return e.t === 'tap' && sim.kind === 'play' && e.m === sim.m && l && l.length < sim.max && Number.isFinite(e.at) && e.at >= 0 && e.at >= (l.length ? l[l.length - 1] : 0) && sim.open(id, e.at) && U.when(sim, { at: sim.from + e.at }, x) ? { t: 'tap', id, m: e.m, at: e.at } : null; };

  /* ---------- Décor commun : une scène dans la nuit, une trappe sous chaque joueur ---------- */
  function stage(sim, st, o) {
    const n = sim.ids.length, gap = n > 2 ? 2.5 : 3.6, X = (i) => (i - (n - 1) / 2) * gap, d = U.decor(st, { sky: o.sky, ground: null, light: { HemisphereLight: ['#dcd4ff', 1.35] } }), rest = Object.keys(st.pilots).filter((id) => !sim.ids.includes(id));
    d.solid([[G.round(15, .7, 5.2, .25), o.floor, [0, -.36, .3]], [G.round(15.3, .22, 5.5, .1), '#ffd23f', [0, -.62, .3]]]); for (let i = 0; i < 40; i++) { const m = new THREE.Mesh(G.sph(.05 + (i % 3) * .03, 6, 5), new THREE.MeshBasicMaterial({ color: '#fff3b0' })); m.position.set(Math.sin(i * 7.1) * 15, 1.5 + (i * 3.7) % 10, -12); st.scene.add(m); }
    if (rest.length) d.solid([[G.round(13, .7, 1.7, .2), '#4b2a8c', [0, .35, -3.6]]]);
    let win = null, mates = [], fall = 0, round = 0;
    return {
      n, X, d, rest, get win() { return win; }, get fall() { return fall; }, lost: (id) => !!win && !mates.includes(id),
      event(e) {
        if (e.t === 'again') round = -1;
        if (e.t === 'show') { win = sim.best(); const kin = st.teams.find((t) => t.includes(win)) || [win]; mates = kin.length > 1 ? kin : [win]; fall = 0; for (const id of sim.ids) { const s = sim.label(id); st.tag(id, s[0].toUpperCase() + s.slice(1), id === win ? 'good' : ''); } st.burst(st.pilots[win].root.position, 26); if (sim.ids.includes(st.me)) st.beat(mates.includes(st.me) ? 3 : 0, !mates.includes(st.me)); }
      },
      tick(dt) { if (win) fall += dt; if (sim.kind === 'play' && round !== sim.m) { round = sim.m; for (const id of sim.ids) st.tag(id, ''); return true; } return false; },
      place(id, i, y, T, hands, z = .9, dizzy = false) { const lost = win && !mates.includes(id), f = lost ? Math.max(0, fall - .9) : 0, dance = win && !lost ? Math.abs(Math.sin(T * 8)) * .4 : 0, p = st.pilots[id]; y -= Math.min(y + 9, f * f * 16); st.place(id, X(i), y + dance, z, 0, 0, dizzy); p.root.visible = y > -4; if (y < -.6) st.tag(id, ''); p.hands(...(win && !lost ? U.HANDS.up : lost ? [[-.7, 1.7, .1], [.7, 1.7, .1]] : hands)); },
      crowd(T) { rest.forEach((id, i) => { st.place(id, (i - (rest.length - 1) / 2) * 6.6 + (rest.length === 1 ? 5 : 0), .72 + Math.abs(Math.sin(T * 5 + i)) * .12, -3.6, 0, 0, false); st.pilots[id].hands(...U.HANDS.up); }); },
      hint(play, no) { st.hint(win ? (win === st.me ? 'Gagné, c\'est toi !' : `${st.info[win].name} gagne !`) : sim.kind === 'again' ? no : play); },
      pads(h = .12) { return sim.ids.map((id, i) => d.solid([[G.cyl(1, 1, h, 32), st.info[id].kart, [0, 0, 0]], [G.tor(1, .07, 32), id === st.me ? '#ff12c4' : '#ffffff', [0, h / 2, 0], [Math.PI / 2, 0, 0]]], X(i), h / 2, .9)); },
    };
  }
  const camera = (n) => ({ look: [0, 2.35, 0], tilt: .2, halfW: n > 2 ? 6.4 : 5.4, halfH: 4.5 });

  /* ---------- La Mèche : lâcher la bombe le plus tard possible ---------- */
  class Meche extends Epreuve {
    make(r) { const boom = U.r3(4.2 + r() * 3.4), cut = .35 + r() * .3; return { boom, mid: cut, far: cut + (r() - .5) * .3 }; }
    plan(q, l, r) { const B = { tranquille: [.5, 1.5, .1], sport: [.32, .9, .09], zinzin: [.18, .5, .07] }[l]; return r() < B[2] ? [] : [Math.max(.5, q.boom - B[0] - r() * B[1])]; }
    burnt(k = this.now) { const q = this.q, a = U.clamp(k / q.boom, 0, 1); return a < q.mid ? a / q.mid * q.far : q.far + (a - q.mid) / (1 - q.mid) * (1 - q.far); } // la mèche ne brûle pas à vitesse égale
    open(id, at) { return at >= .3 && at < this.q.boom; }
    ended(k) { return k > this.q.boom || (k > .3 && this.ids.every((id) => this.taps[id].length)); }
    rate(id) { const at = this.taps[id][0]; return at === undefined ? 0 : 100 - (this.q.boom - at) * 5; }
    label(id) { const at = this.taps[id][0]; return at === undefined ? 'boum !' : `${sec(this.q.boom - at)} avant`; }
  }
  function vueMeche(sim, st) {
    const s = stage(sim, st, { sky: '#2b1638', floor: '#c2452f' }), { d } = s; s.pads(); const BX = -2.2, BY = 3.9, bomb = d.add(new THREE.Mesh(bake([[G.sph(1.5, 28, 20), '#2a2440', [0, 0, 0]], [G.sph(.3, 12, 10), '#8d86b8', [-.55, .6, 1.15], [0, 0, 0], [1, 1, .4]], [G.cyl(.42, .5, .5, 16), '#57507c', [1.15, .95, 0], [0, 0, -.9]], [G.sph(.2, 10, 8), '#ffffff', [-.42, -.05, 1.4]], [G.sph(.2, 10, 8), '#ffffff', [.42, -.05, 1.4]], [G.sph(.1, 8, 6), '#111111', [-.42, -.05, 1.57]], [G.sph(.1, 8, 6), '#111111', [.42, -.05, 1.57]]]), d.mat), BX, BY, -2);
    const N = 34, P = (u) => [BX + 1.35 + u * 5.4, BY + 1.1 + Math.sin(u * 7) * .55 - u * .3, -2], rope = [...Array(N)].map((_, i) => d.add(new THREE.Mesh(G.sph(.15, 8, 6), new THREE.MeshLambertMaterial({ color: i % 2 ? '#f2d9a8' : '#d8b273' })), ...P(i / (N - 1)))), spark = d.add(new THREE.Mesh(G.sph(.34, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffd23f' })), 0, 0, 0, false); let blown = -1;
    return {
      camera: camera(s.n), event(e) { s.event(e); if (e.t === 'tap') { st.tag(e.id, 'Lâché !'); if (e.id === st.me) st.beat(2); } },
      update(dt, T) {
        s.tick(dt); const k = sim.kind === 'play' ? sim.at : 99, b = sim.burnt(k), left = 1 - b, dead = k >= sim.q.boom; rope.forEach((m, i) => { m.visible = !dead && i / (N - 1) <= left; }); spark.visible = !dead; spark.position.set(...P(left)); spark.scale.setScalar(.8 + Math.sin(T * 40) * .3); bomb.visible = !dead; bomb.scale.setScalar(1 + (b > .7 ? Math.sin(T * 30) * .05 * b : 0));
        if (sim.kind === 'play' && dead && blown !== sim.m) { blown = sim.m; st.burst({ x: BX, y: BY, z: -1.5 }, 40, ['#ff8a1f', '#ffd23f', '#fff', '#5a5470']); st.shake(.5); for (const id of sim.ids) if (!sim.taps[id].length) st.tag(id, 'Boum !', 'bad'); }
        sim.ids.forEach((id, i) => s.place(id, i, .12, T, sim.taps[id].length ? U.HANDS.up : dead ? U.HANDS.sad : U.HANDS.hold, .9, dead && !sim.taps[id].length)); s.crowd(T); s.hint(!sim.ids.includes(st.me) ? 'Égalité ! Qui lâchera en dernier ?' : sim.taps[st.me].length || dead ? '' : 'Lâche-la au dernier moment !', 'Tout le monde a sauté !');
      },
    };
  }

  /* ---------- Pile au Vert : arrêter le curseur au milieu ---------- */
  class Vert extends Epreuve {
    make(r) { return { w: 2.1 + r() * .7, p: r() < .5 ? 0 : Math.PI, len: 8 }; }
    where(k) { const q = this.q; return Math.cos(k * q.w + k * k * .07 + q.p); } // de -1 à 1, un peu plus vite avec le temps
    plan(q, l, r) { const B = { tranquille: .12, sport: .07, zinzin: .035 }[l], at = 1.6 + r() * 3.6; let best = at, d = 9; for (let k = at; k < at + 2.2; k += .01) { const v = Math.abs(Math.cos(k * q.w + k * k * .07 + q.p)); if (v < d) { d = v; best = k; } } return [best + (r() + r() - 1) * B]; }
    open(id, at) { return at >= .5 && at < this.q.len; }
    ended(k) { return k > this.q.len || (k > .5 && this.ids.every((id) => this.taps[id].length)); }
    gap(id) { return Math.abs(this.where(this.taps[id][0])); }
    rate(id) { return this.taps[id].length ? 100 - this.gap(id) * 50 : 0; }
    label(id) { return this.taps[id].length ? (this.gap(id) < .015 ? 'pile !' : `à ${Math.max(1, Math.round(this.gap(id) * 100))} cm`) : 'pas tapé'; }
  }
  function vueVert(sim, st) {
    const s = stage(sim, st, { sky: '#12314a', floor: '#2f8f7a' }), { d } = s; s.pads(); const Y = 4.9, W = 5, Z = -2.2, tex = canvasTex(1024, 128, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); for (const [a, k] of [[0, '#e8262c'], [.3, '#ff9d1f'], [.43, '#ffd23f'], [.47, '#2fd06a'], [.53, '#2fd06a'], [.57, '#ffd23f'], [.7, '#ff9d1f'], [1, '#e8262c']]) g.addColorStop(a, k); c.fillStyle = g; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff'; c.fillRect(w / 2 - 4, 0, 8, h); });
    d.solid([[G.round(W * 2 + 1.1, 1.7, .4, .25), '#ffc21f', [0, Y, Z - .25]]]); const bar = new THREE.Mesh(new THREE.PlaneGeometry(W * 2 + .5, 1.15), new THREE.MeshBasicMaterial({ map: tex })); bar.position.set(0, Y, Z); st.scene.add(bar); const cur = d.add(new THREE.Mesh(G.round(.24, 1.9, .3, .1), new THREE.MeshBasicMaterial({ color: '#1b1230' })), 0, Y, Z + .25, false), pins = sim.ids.map((id) => { const g = new THREE.Mesh(G.cone(.3, .75, 4), new THREE.MeshBasicMaterial({ color: id === st.me ? '#ff12c4' : st.info[id].kart })); g.visible = false; st.scene.add(g); return g; });
    return {
      camera: camera(s.n), event(e) { s.event(e); if (e.t === 'tap') { st.tag(e.id, 'Stop !'); if (e.id === st.me) st.beat(2); } },
      update(dt, T) {
        s.tick(dt); cur.visible = sim.kind === 'play' && sim.at < sim.q.len; cur.position.x = sim.where(sim.at) * W; pins.forEach((m, i) => { const at = sim.taps[sim.ids[i]][0]; m.visible = at !== undefined; if (m.visible) { m.position.set(sim.where(at) * W, Y + (i % 2 ? -1.25 : 1.25), Z + .3); m.rotation.z = i % 2 ? 0 : Math.PI; } });
        sim.ids.forEach((id, i) => s.place(id, i, .12, T, sim.taps[id].length ? U.HANDS.up : U.HANDS.hold)); s.crowd(T); s.hint(!sim.ids.includes(st.me) ? 'Égalité ! Qui visera le mieux ?' : sim.taps[st.me].length ? '' : 'Appuie au milieu du vert !', 'Personne n\'a tapé !');
      },
    };
  }

  /* ---------- La Fusée : taper le plus de fois en 5 secondes ---------- */
  const RUSH = 5.5, GO = .5;
  class Fusee extends Epreuve {
    make() { return {}; }
    get max() { return 110; }
    plan(q, l, r) { const B = { tranquille: 4.6, sport: 5.9, zinzin: 7.2 }[l] * (.86 + r() * .28), a = []; for (let k = GO + .15 + r() * .2; k < RUSH; k += (.75 + r() * .5) / B) a.push(k); return a; }
    open(id, at) { return at >= GO && at < RUSH && this.taps[id].length < 4 + (at - GO) * 18; } // pas plus vite qu'un vrai doigt
    ended(k) { return k > RUSH; }
    rate(id) { const l = this.taps[id]; return l.length ? l.length + .5 - l[l.length - 1] / 20 : 0; } // même nombre : le premier arrivé
    label(id) { const n = this.taps[id].length; return `${n} tape${n > 1 ? 's' : ''}`; }
  }
  function vueFusee(sim, st) {
    const s = stage(sim, st, { sky: '#16204f', floor: '#3f58c9' }), { d, X } = s, H = .15, col = sim.ids.map((id, i) => { const g = new THREE.Group(), m = new THREE.Mesh(bake([[G.cyl(.78, .78, 1, 24), st.info[id].kart, [0, -.5, 0]]]), d.mat), t = new THREE.Mesh(bake([[G.cyl(1, 1, .22, 32), '#fff', [0, -.1, 0]], [G.tor(1, .09, 32), id === st.me ? '#ff12c4' : '#ffd23f', [0, 0, 0], [Math.PI / 2, 0, 0]]]), d.mat); g.add(m, t); g.position.set(X(i), 0, .9); g.body = m; st.scene.add(g); return g; }), y = sim.ids.map(() => .12), cam = camera(s.n);
    return {
      camera: cam, event(e) { s.event(e); if (e.t === 'tap' && e.id === st.me) st.beat(1); },
      update(dt, T) {
        s.tick(dt); sim.ids.forEach((id, i) => { const n = sim.taps[id].length; y[i] += (.12 + n * H - y[i]) * Math.min(1, dt * 14); col[i].position.y = y[i]; col[i].body.scale.y = Math.max(.1, y[i]); if (sim.kind === 'play') st.tag(id, n ? String(n) : ''); s.place(id, i, y[i], T, U.HANDS.run(Math.sin(n * 2))); }); cam.look[1] = 2.35 + Math.max(0, Math.max(...y) - 2) * .8; cam.halfH = 4.5 + Math.max(0, Math.max(...y) - 2.6) * .6; s.crowd(T);
        s.hint(!sim.ids.includes(st.me) ? 'Égalité ! Qui montera le plus haut ?' : sim.at < RUSH ? 'Tape, tape, tape !' : 'Stop !', 'Personne n\'a tapé !');
      },
    };
  }

  /* ---------- Le Dernier Debout : sauter par-dessus les rondins ---------- */
  const AIR = .62, LOGS = 20;
  class Debout extends Epreuve {
    make(r) { const l = []; let t = 2.2, g = 1.55; for (let i = 0; i < LOGS; i++) { l.push(U.r3(t)); t += g * (.86 + r() * .28); g = Math.max(.72, g * .935); } return { logs: l }; }
    get max() { return 60; }
    plan(q, l, r) { const B = { tranquille: .15, sport: .085, zinzin: .05 }[l], a = []; for (let i = 0; i < LOGS; i++) { let at = q.logs[i] - .31 + (r() - .5) * .2; if (r() < B + i * .012) at += r() < .5 ? -.42 : .33; at = Math.max(at, (a[a.length - 1] ?? -1) + AIR + .01); a.push(at); } return a; }
    open(id, at) { const l = this.taps[id]; return at >= .2 && (!l.length || at >= l[l.length - 1] + AIR) && this.hit(id, at) === -1; }
    clears(id, a) { return this.taps[id].some((t) => a > t + .04 && a < t + AIR - .04); }
    hit(id, k = this.now) { const l = this.q.logs; for (let i = 0; i < LOGS && l[i] <= k; i++) if (!this.clears(id, l[i])) return i; return -1; } // numéro du rondin qui l'a renversé
    ended(k) { return k > this.q.logs[LOGS - 1] + .2 || (k > 0 && this.ids.filter((id) => this.hit(id, k) === -1).length <= (this.ids.length > 1 ? 1 : 0)); }
    get void() { return this.ids.every((id) => !this.taps[id].length); }
    rate(id) { const i = this.hit(id); if (i === -1) return 200; const a = this.q.logs[i], near = Math.min(1.5, ...this.taps[id].map((t) => Math.abs(t + AIR / 2 - a))); return i * 3 + 1.6 - near; } // même rondin : celui qui a sauté le moins mal
    label(id) { const i = this.hit(id), n = i === -1 ? this.q.logs.filter((a) => a <= this.now).length : i; return i === -1 ? 'debout !' : `${n} saut${n > 1 ? 's' : ''}`; }
  }
  function vueDebout(sim, st) {
    const s = stage(sim, st, { sky: '#3b1f4f', floor: '#4f9f45' }), { d, X } = s; s.pads(.06); const V = 9, geo = bake([[G.cyl(.34, .34, 12.4, 18), '#a8693a', [0, 0, 0], [0, 0, Math.PI / 2]], ...[-6.2, 6.2].map((x) => [G.cyl(.36, .36, .12, 18), '#f0cf96', [x, 0, 0], [0, 0, Math.PI / 2]]), ...[-4, 0, 4].map((x) => [G.cyl(.36, .36, .5, 18), '#ff5a3c', [x, 0, 0], [0, 0, Math.PI / 2]])]), pool = [...Array(5)].map(() => { const m = d.add(new THREE.Mesh(geo, d.mat)); m.visible = false; return m; }), told = {};
    return {
      camera: { look: [0, 1.5, -.4], tilt: .42, halfW: s.n > 2 ? 6.6 : 5.6, halfH: 4.2 }, event(e) { s.event(e); if (e.t === 'again') for (const k in told) delete told[k]; if (e.t === 'tap' && e.id === st.me) st.beat(1); },
      update(dt, T) {
        s.tick(dt); const k = sim.at, play = sim.kind === 'play'; let n = 0; for (const a of sim.q.logs) { const z = .9 + (k - a) * V; if (play && z > -11 && z < 7 && n < pool.length) { const m = pool[n++]; m.visible = true; m.position.set(0, z > 2.9 ? .36 - (z - 2.9) * (z - 2.9) * .5 : .36, z); m.rotation.x = z * 2.6; } } for (; n < pool.length; n++) pool[n].visible = false;
        sim.ids.forEach((id, i) => { const own = sim.mine.includes(id), at = own ? sim.now : sim.now - .4, h = sim.hit(id, at), l = sim.taps[id], last = l[l.length - 1], f = last === undefined ? 9 : (k - last) / AIR, y = .08 + (h === -1 && f >= 0 && f < 1 ? Math.sin(f * Math.PI) * 1.75 : 0); if (play && h !== -1 && !told[id]) { told[id] = 1; st.tag(id, 'Renversé !', 'bad'); st.burst({ x: X(i), y: 1, z: 1 }, 12); if (id === st.me) { st.shake(.35); st.beat(0, true); } } s.place(id, i, y, T, h !== -1 ? U.HANDS.sad : y > .2 ? U.HANDS.up : U.HANDS.hold, .9, h !== -1); });
        s.crowd(T); s.hint(!sim.ids.includes(st.me) ? 'Égalité ! Qui restera debout ?' : sim.hit(st.me) !== -1 ? '' : k < 6 ? 'Saute les rondins !' : '', 'Personne n\'a sauté !');
      },
    };
  }

  const one = (sim, id) => (sim.taps[id].length ? 1 : 0), base = { legal, tap: true, stick: false, clock: false, chip: () => '', unit: () => '' };
  return [
    { ...base, id: 'meche', name: 'La Mèche !', button: 'Lâcher', cool: one, rules: ['La mèche brûle, la bombe va sauter.', 'Lâche la bombe le plus tard possible.', 'Trop tard : boum !'], Sim: Meche, view: vueMeche },
    { ...base, id: 'vert', name: 'Pile au Vert !', button: 'Stop', cool: one, rules: ['Le curseur va et vient.', 'Appuie une seule fois.', 'Le plus près du milieu gagne !'], Sim: Vert, view: vueVert },
    { ...base, id: 'fusee', name: 'La Fusée !', button: 'Taper', cool: () => 0, rules: ['Tape le plus vite possible.', 'Chaque tape te fait monter.', 'Le plus haut gagne !'], Sim: Fusee, view: vueFusee },
    { ...base, id: 'debout', name: 'Le Dernier Debout !', button: 'Sauter', cool: () => 0, rules: ['Des rondins arrivent.', 'Saute par-dessus.', 'Le dernier debout gagne !'], Sim: Debout, view: vueDebout },
  ];
});
