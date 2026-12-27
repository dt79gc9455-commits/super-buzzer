/* La base commune des mini-jeux : règles avec démonstration en direct, essai libre, compte à rebours, chrono, commandes, résultat.
   Un mini-jeu (party/minis/*.js) fournit : id, name, rules, button, stick, unit, cool, Sim (règles) et view (image).
   Minis.run() renvoie le résultat attendu par ZPEngine.gains().
   En ligne (net) : on calcule seulement son pilote, à l'heure du serveur ; les autres arrivent par messages et sont avancés jusqu'à l'instant présent. */
'use strict';
const Minis = (() => {
  const S = Scene, app = document.getElementById('app'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, STEP = 1 / 60, el = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
  const MUTE = ['tambour', 'corde'], CALM = ['pile-dix', 'lampe', 'coffres', 'cocos', 'crabes', 'dodo', 'gonfle', 'tresor'];
  const DEMO = ['sport', 'sport', 'zinzin', 'tranquille'];

  let part = 0; const rulesOf = (game) => (typeof game.rules === 'function' ? game.rules(part) : game.rules);
  const TEAM = [{ name: 'orange', color: '#ff8a1f' }, { name: 'bleue', color: '#2f7df0' }];

  // Un mini-jeu, puis une mort subite si des joueurs sont à égalité (en ligne, c'est le serveur qui la lance).
  async function run(o) {
    const r = await play(o); if (!r || !r.tie) return r;
    return play({ ...o, game: ZPMort, order: r.tie, skipRules: true, seed: o.seed + 77, mort: { game: o.game, kind: r.kind, ids: r.ids, teams: r.teams, points: (id) => r.sim.score(id), resolve: (m) => ZPMort.resolve(o.game, r.kind, r.sim, m) } });
  }
  // mort : cette manche est une mort subite ; il dit de quel mini-jeu elle vient et qui y jouait.
  function play({ game: G0, players, me, seed, faces, gain, onPause, skipRules, free, net, order, mort }) {
    // Équipes : 2 contre 2 (les deux premiers contre les deux autres) ou 1 contre 3 (le premier contre les autres). Hors partie, elles sont tirées au sort.
    const kind = mort ? mort.kind : (ZPEngine.MINIS.find((m) => m.id === G0.id) || {}).kind || 'solo', draw = () => { const l = players.map((p) => p.id); if (kind !== 'solo') { let s = seed >>> 0; for (let i = l.length - 1; i > 0; i--) { s = (Math.imul(s, 1103515245) + 12345) >>> 0; const j = (s >>> 16) % (i + 1); [l[i], l[j]] = [l[j], l[i]]; } } return l; };
    const ids = net ? net.ids : order || draw(), /* en ligne : l'ordre du serveur, il décide des places de départ */ info = Object.fromEntries(players.map((p) => [p.id, p])), teams = kind === 'team' ? [ids.slice(0, 2), ids.slice(2)] : kind === 'giant' ? [ids.slice(0, 1), ids.slice(1)] : ids.map((id) => [id]), sideOf = (id) => teams.findIndex((t) => t.includes(id)), role = kind === 'solo' ? 0 : Math.max(0, sideOf(me)), of = (v) => (typeof v === 'function' ? v(role) : v), game = kind === 'solo' ? G0 : { ...G0, rules: of(G0.rules), button: of(G0.button), verb: of(G0.verb), move: of(G0.move) }, human = ids.includes(me), esc = (t) => String(t).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    part = role; const chip = (p) => `<div data-id="${p.id}" class="${p.id === me ? 'me' : ''}${kind === 'team' ? ` t${sideOf(p.id)}` : ''}"><img src="${faces[p.racer]}" alt="${esc(p.name)}"><b>0</b></div>`, own = kind === 'solo' ? [players.filter((p) => ids.includes(p.id))] : [role, 1 - role].map((n) => teams[n].slice().sort((a, b) => (b === me) - (a === me)).map((id) => info[id]));
    const ui = el('section', 'mini', `<div class="chips">${own.map((l) => l.map(chip).join('')).join('<strong class="versus"></strong>')}</div><div class="clock" role="timer"></div><button class="pause" aria-label="Pause"><i></i><i></i></button><div class="play"></div><div class="floats" aria-hidden="true"></div><div class="splat" aria-hidden="true"></div><div class="hint" role="status" hidden></div><div class="big-word" role="status"></div>
      <div class="pad" hidden><div class="stick"><i></i></div></div><button class="act" hidden><span>${game.button || ''}</span></button><button class="skip" hidden>Passer</button><button class="go big" hidden>Commencer</button><div class="side"></div>`), $ = (q) => ui.querySelector(q);
    ui.setAttribute('aria-label', game.name); ui.dataset.jeu = game.id; ui.classList.toggle('touche', !!game.pick); ui.classList.toggle('mort', !!mort); app.insertBefore(ui, document.getElementById('card') || document.getElementById('load')); $('.pause').onclick = () => onPause && onPause();

    /* ---------- Commandes : joystick sous le pouce gauche, bouton à droite, ou flèches et Espace ---------- */
    const input = { x: 0, z: 0, press: 0 /* appuis depuis l'image d'avant */ }, hold = () => (view.flip ? { ...input, x: -input.x, z: -input.z } : input), /* terrain vu de l'autre côté : les commandes aussi */ keys = new Set(), CODES = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }, pad = $('.pad'), stick = $('.stick'); let finger = null, origin = null;
    const axis = () => { if (finger !== null) return; input.x = input.z = 0; for (const k of keys) { input.x += CODES[k][0]; input.z += CODES[k][1]; } };
    const down = (e) => { if (!playing() && phase !== 'compte') return; const digit = game.pick && (/^(?:Digit|Numpad)([1-9])$/.exec(e.code) || [])[1]; if (digit > (game.picks || 4)) return; if (game.pick && (digit || ARROWS.includes(e.code))) { e.preventDefault(); if (!e.repeat) input.pick = digit ? digit - 1 : ARROWS.indexOf(e.code); } else if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) input.press++; } else if (CODES[e.code]) { e.preventDefault(); keys.add(e.code); axis(); } }, up = (e) => { if (keys.delete(e.code)) axis(); }, blur = () => { keys.clear(); drop(); };
    const ARROWS = ['ArrowLeft', 'ArrowUp', 'ArrowDown', 'ArrowRight']; // jeux où l'on touche directement un des 4 choix
    if (game.pick) ui.onpointerdown = (e) => { if (e.target.closest('button') || !playing()) return; e.preventDefault(); const v = view.pick(S.point(e), e); if (v !== null) input.pick = v; };
    if (game.tap) ui.onpointerdown = (e) => { if (!e.target.closest('button') && playing()) { e.preventDefault(); input.press++; } }; // tout l'écran sert de bouton
    ui.addEventListener('pointerdown', (e) => { if (!tomato() || e.target.closest('button')) return; const [x, y] = S.point(e); let best = null, d = 120; for (const id of targets(me)) { const [a, b] = S.project(st.pilots[id].root.position, 1.2), l = Math.hypot(a - x, b - y); if (l < d) { d = l; best = id; } } if (best) toss(best); }); $('.skip').onclick = () => { $('.skip').hidden = true; for (const id in blind) { sim.bots[id] = blind[id].level; delete blind[id]; } for (let i = 0; i < 2e4 && !sim.over; i++) sim.step(STEP); };
    addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', blur);
    // Le socle reste où le pouce s'est posé, seule la boule bouge, sans sortir du cercle. Un petit geste suffit pour courir à fond.
    const FULL = 28, EDGE = 46, drop = () => { finger = null; stick.style.cssText = ''; stick.classList.remove('on'); stick.firstChild.style.transform = ''; axis(); };
    const drag = (e) => {
      const q = S.point(e); let dx = q[0] - origin[0], dy = q[1] - origin[1], l = Math.hypot(dx, dy); if (l > EDGE) { dx *= EDGE / l; dy *= EDGE / l; l = EDGE; }
      stick.style.cssText = `left:${origin[0]}px;top:${origin[1]}px;bottom:auto`; stick.firstChild.style.transform = `translate(${dx}px,${dy}px)`; const k = l < 5 ? 0 : Math.min(1, l / FULL) / l; input.x = dx * k; input.z = dy * k;
    };
    // Un nouveau doigt prend toujours la main, et on écoute toute la page : le joystick ne reste jamais bloqué sur un doigt perdu.
    pad.onpointerdown = (e) => { finger = e.pointerId; origin = S.point(e); stick.classList.add('on'); drag(e); }; const slide = (e) => { if (e.pointerId === finger) drag(e); }, lift = (e) => { if (e.pointerId === finger) drop(); };
    addEventListener('pointermove', slide); addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
    $('.act').onpointerdown = (e) => { e.preventDefault(); Son.play('touche'); input.press++; };
    for (const e of [pad, $('.act')]) for (const n of ['touchstart', 'touchmove']) e.addEventListener(n, (t) => { if (t.cancelable) t.preventDefault(); }, { passive: false }); // ni défilement, ni loupe, ni geste de l'application autour

    /* ---------- Scène commune : lumière, mer, pilotes ---------- */
    let sim, view, st, phase = 'demo', T = 0, late = 0, shake = 0, W = 0, H = 0; const playing = () => phase === 'essai' || phase === 'jeu';
    let said = null, beaten = false; const tell = (e) => { said = null; beaten = false; view.event(e); if (said && !beaten) Son.play(said, .8); }; // un signal pour moi : le tambour du mini-jeu, sinon un son simple
    /* where : l'endroit, si le pilote n'y est pas encore. Deux textes au même endroit se mettent l'un sous l'autre, et jamais sur les scores. */ const flying = new Set(), float = (id, text, bad, where) => { if (phase === 'demo') return; if (id === me) said = bad ? 'perte' : 'piece'; const b = el('b', bad ? 'bad' : ''), v = where ? new THREE.Vector3(where.x, where.y || 0, where.z) : st.pilots[id].root.position.clone(), [fx, fy] = S.project(v, 2.9), f = { x: fx, y: Math.max(84, fy), row: 0 }; for (let again = true; again;) { again = false; for (const o of flying) if (o.row === f.row && Math.abs(o.x - f.x) < 135 && Math.abs(o.y - f.y) < 40) { f.row++; again = true; } } flying.add(f); b.textContent = text; b.style.opacity = '0'; $('.floats').append(b); S.tween(900, (k) => { const [x, y] = S.project(v, 2.9 + k * 1.2); b.style.transform = `translate(${x}px,${Math.max(84, y) + f.row * 34}px) translate(-50%,-50%) scale(${(id === me ? 1.15 : .8) * Math.min(1, .5 + k * 5)})`; b.style.opacity = String(Math.min(1, (1 - k) * 3)); }).then(() => { b.remove(); flying.delete(f); }); };
    const tags = {}, tag = (id, text, cls = '', small = '') => { if (!text) { if (tags[id]) tags[id].remove(); delete tags[id]; return; } if (!tags[id]) $('.floats').append(tags[id] = el('em', '')); const key = text + '|' + cls + '|' + small; if (tags[id].key === key) return; tags[id].key = key; /* rien de neuf : on n'y touche pas */ tags[id].textContent = text; tags[id].className = cls; if (small) { const i = document.createElement('small'); i.textContent = small; tags[id].append(i); } }; // étiquette qui reste au-dessus d'un pilote
    function build(bots, s, mine = ids) {
      if (st) st.clear(); for (const id of ids) tag(id, ''); const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .5, 200), sun = new THREE.DirectionalLight('#fff2cf', 2.4); scene.background = new THREE.Color('#19b4ca'); scene.add(new THREE.HemisphereLight('#eefaff', '#e8cf9c', 1.6), sun); sun.position.set(7, 22, 9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 4, far: 45 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .04;
      const pilots = {}, mark = new THREE.RingGeometry(.6, .78, 36), stars = bake([0, 1, 2].map((i) => [G.ico(.14), '#ffd94a', [Math.cos(i * 2.094) * .62, 0, Math.sin(i * 2.094) * .62]])); mark.rotateX(-Math.PI / 2);
      for (const p of players) { const k = makePilot(RACERS[p.racer]), ring = new THREE.Mesh(mark, new THREE.MeshBasicMaterial({ color: kind === 'team' ? TEAM[sideOf(p.id)].color : RACERS[p.racer].kart, transparent: true, opacity: kind === 'team' ? .95 : .6, depthWrite: false })); ring.position.y = .07; k.dizzy = new THREE.Mesh(stars, new THREE.MeshBasicMaterial({ vertexColors: true })); k.dizzy.position.y = 2.75; k.dizzy.visible = false; k.root.add(k.dizzy); if (p.id !== me) k.root.add(ring); else { S.glow(k); k.arrow = new THREE.Mesh(bake([[G.cone(.4, .62, 4), '#fff', [0, 0, 0], [Math.PI, 0, 0]]]), new THREE.MeshBasicMaterial({ color: S.FLUO })); k.root.add(k.arrow); } scene.add(k.root); pilots[p.id] = k; }
      st = { scene, cam, me, pilots, host: $('.play'), side: sideOf, role, teams, TEAM, still: false, info: Object.fromEntries(players.map((p) => [p.id, { name: p.name, kart: RACERS[p.racer].kart, face: faces[p.racer] }])), float, tag, hint: (s) => { if (tomato() && T - lostAt < 6) s = 'Éliminé ! Lance des tomates'; const t = s && s.replace(/ ([!?:])/g, '\u00a0$1'), h = $('.hint'); if (h.textContent !== t) h.textContent = t; h.hidden = !t || phase === 'compte' || phase === 'fin'; }, burst: (pos, n, colors) => { if (phase !== 'demo') Son.play('pop', .5); S.burst(pos, n, { coins: false, colors, up: .7, ms: 650 }); }, beat: (i, bad) => { if (phase !== 'demo') { beaten = true; Son.play(bad ? 'faux' : 'tam' + i); } }, shake: (v) => { if (phase === 'demo') return; Son.play('choc', .7); if (!calm) shake = Math.max(shake, v); }, musique: (on) => { Son.gel(!on); return !!Son.reglages.musique; },
        // Pose un pilote : direction, course (0 à 1), étourdi.
        place(id, x, y, z, dir, pace, dizzy) { const k = pilots[id], r = k.root, d = Math.atan2(Math.sin(dir - r.rotation.y), Math.cos(dir - r.rotation.y)); r.position.set(x, y, z); r.rotation.y += d * .3; k.body.position.y = calm ? 0 : Math.abs(Math.sin(T * 13 + x)) * .16 * Math.min(1, pace); k.body.rotation.set(Math.min(1, pace) * .16, 0, calm ? 0 : dizzy ? Math.sin(T * 16) * .14 : Math.sin(T * 13 + x) * .06 * Math.min(1, pace)); k.dizzy.visible = dizzy; k.dizzy.rotation.y = T * 7; if (k.arrow && !st.still) { S.pulse(k); k.arrow.position.y = 3.3 + (calm ? 0 : Math.sin(T * 5) * .1); k.arrow.rotation.y = T * 2; } },
        clear() { const seen = new Set(); scene.traverse((o) => { if (o.geometry) seen.add(o.geometry); }); seen.forEach((g) => g.dispose()); sun.shadow.map && sun.shadow.map.dispose(); }, frame, sim: () => sim };
      sim = new game.Sim({ ids, seed: s, bots, mine }); view = game.view(sim, st); guard = {}; blind = {}; turns = {}; flying.clear(); S.stage = st; W = 0; late = 0; score();
    }
    function camera() {
      const [w, h] = S.size, cam = st.cam, c = view.camera; if (w !== W || h !== H) { W = w; H = h; cam.aspect = w / h; cam.updateProjectionMatrix(); }
      const t = Math.tan(cam.fov * Math.PI / 360), side = phase === 'demo' && !mort, d = Math.max(c.halfW / (t * cam.aspect) * (side ? 1.75 : 1), c.halfH / t) + 2, j = shake * Math.sin(T * 60); shake = Math.max(0, shake - .02);
      cam.position.set(c.look[0] + j, c.look[1] + Math.sin(c.tilt) * d, c.look[2] + Math.cos(c.tilt) * d * (view.flip ? -1 : 1)); cam.lookAt(c.look[0] + j, c.look[1], c.look[2]); if (side) cam.setViewOffset(w, h, -w * .23, 0, w, h); else if (cam.view && cam.view.enabled) cam.clearViewOffset();
    }
    /* ---------- Éliminé : des tomates pour gêner ceux qui restent ----------
       Un robot touché ne voit plus rien un instant ; un joueur touché a de la tomate plein l'écran. Le lanceur attend, et la cible est ensuite tranquille un moment. */
    const TOM = { wait: 3.5, safe: 5, blind: .7 }, lostNow = (id) => !!game.out && !mort && ids.includes(id) && game.out(sim, id), tomato = () => human && !!sim && !sim.over && playing() && lostNow(me), targets = (id) => ids.filter((o) => o !== id && !lostNow(o) && (kind === 'solo' || sideOf(o) !== sideOf(id)));
    let lostAt = 0, wasOut = false, reload = 0, dirty = -9, guard = {}, blind = {}, turns = {};
    const toss = (to) => { if (reload > 0) return; to = to || targets(me).sort(() => Math.random() - .5)[0]; if (!to) return; reload = TOM.wait; Son.play('envol', .6); if (net) net.send({ t: 'tom', to }); else splat(me, to); };
    function splat(from, to) { // la tomate part du lanceur et s'écrase sur sa cible
      const here = st, m = new THREE.Mesh(bake([[G.sph(.42, 14, 10), '#e8262c', [0, 0, 0], [0, 0, 0], [1.1, .95, 1.1]], [G.cone(.2, .16, 5), '#2f9e3f', [0, .4, 0]]]), new THREE.MeshBasicMaterial({ vertexColors: true })), a = st.pilots[from].root.position.clone(), b = st.pilots[to].root.position; a.y = Math.max(a.y, -1) + 1.5; st.scene.add(m);
      S.tween(520, (k) => { m.position.set(a.x + (b.x - a.x) * k, a.y + (b.y + 1.3 - a.y) * k + Math.sin(k * Math.PI) * 2.6, a.z + (b.z - a.z) * k); m.rotation.x = k * 12; }).then(() => {
        here.scene.remove(m); m.geometry.dispose(); if (here !== st || !playing() || lostNow(to)) return; st.burst({ x: b.x, y: b.y + 1.5, z: b.z }, 14, ['#e8262c', '#ff6a4d', '#ffd0c2']); float(to, 'Splash !', to === me);
        if (to === me) { if (T - dirty < 4) return; dirty = T; /* jamais l'écran sali sans arrêt */ Son.play('choc', .7); const s = $('.splat'); s.classList.remove('on'); void s.offsetWidth; s.style.setProperty('--r', `${Math.floor(Math.random() * 4) * 90}deg`); s.classList.add('on'); } else if (!net && sim.bots[to] && !blind[to]) { blind[to] = { at: T + TOM.blind, level: sim.bots[to] }; delete sim.bots[to]; }
      });
    }
    function tomatoes(dt) {
      if (!playing()) return; const out = tomato(); reload = Math.max(0, reload - dt); if (net) for (const q of net.tom.splice(0)) if (st.pilots[q.id] && st.pilots[q.to]) splat(q.id, q.to);
      if (out !== wasOut) { wasOut = out; lostAt = T; reload = out ? 1 : 0; $('.act').firstChild.textContent = out ? 'Tomate !' : game.button || ''; $('.act').hidden = !out && !!game.pick; $('.skip').hidden = !out || !!net || phase !== 'jeu'; }
      if (out) { if (input.press) toss(); input.press = 0; } if (net) return;
      for (const id in blind) if (T >= blind[id].at) { sim.bots[id] = blind[id].level; delete blind[id]; }
      for (const id of ids) if (sim.bots[id] && lostNow(id)) { turns[id] = (turns[id] === undefined ? 3 + Math.random() * 4 : turns[id]) - dt; if (turns[id] <= 0) { turns[id] = 6 + Math.random() * 5; const l = targets(id).filter((o) => !(guard[o] > T)), to = l[Math.floor(Math.random() * l.length)]; if (to) { guard[to] = T + TOM.safe; splat(id, to); } } }
    }

    let done = null;
    /* ---------- En ligne ---------- */
    const FORCED = ['catch', 'fall', 'press', 'touch', 'reveal', 'choc', 'caught'], ends = () => net.dead || net.result, until = async (f) => { while (!f()) await new Promise((r) => setTimeout(r, 40)); }, clock = () => Math.max(0, (net.now() - net.at) / 1000 * net.x), last = {}; let sent = 0, fresh = [], asked = false, at = null;
    // Mon heure avance au rythme des images et rejoint celle du serveur petit à petit : un réseau irrégulier ne fait ni figer ni sauter mon pilote.
    const steady = (dt) => { const c = clock(); if (at === null || Math.abs(c - at) > .25 * net.x) at = c; else { at += dt * net.x; at += (c - at) * Math.min(1, dt * 1.5); } return at; };
    function receive() { // événements des autres, puis dernière position connue de chacun
      for (const m of net.box.splice(0)) {
        for (const [id, e] of m.e) { if (id === me && human && (!FORCED.includes(e.t) || (e.t === 'fall' && sim.out(me)))) continue; const known = id === me && human && e.t !== 'fall'; sim.apply(e); if (!known) tell(e); }
        for (const id in m.p) if (id !== me || !human) { if (sim.p && sim.p[id]) sim.p[id].gone = !m.p[id]; if (m.p[id]) last[id] = m.p[id]; else delete last[id]; } /* null : pilote caché pour moi */
        if (m.w && sim.setWorld && sim.t > m.w[0] - 1) sim.setWorld(m.w[1], m.w[0]); // ce que seul le serveur calcule (le ballon)
      }
    }
    function ahead(id, dt) { // la position reçue a un petit retard : on la prolonge jusqu'à maintenant, puis on s'en approche en douceur
      if (!last[id]) return; const [s, q] = last[id], p = sim.p && sim.p[id]; if (!p) return; const d = Math.max(0, Math.min(.35, sim.t - s)), o = { ...q }, k = 1 - Math.exp(-18 * dt);
      if (o.vx !== undefined) { o.x += o.vx * d; o.z += o.vz * d; } if (o.y !== undefined && (o.air || o.lost)) { o.y += o.vy * d - game.grav * d * d / 2; if (!o.lost && o.y < 0) o.y = 0; }
      for (const a of ['x', 'y', 'z']) if (o[a] !== undefined && Math.abs(o[a] - p[a]) < 3) o[a] = p[a] + (o[a] - p[a]) * k; sim.setPose(id, o);
    }
    function online(dt) {
      receive(); if (phase === 'fin') return; const t = steady(dt); if (asked) return; if (human && !sim.over && t - sim.t > 2.5 * net.x) { asked = true; net.send({ t: 'msync' }); return; } // longue absence : le serveur renvoie toute la partie
      for (const id of ids) if (id !== me || !human) ahead(id, dt);
      const gap = t - sim.t, n = gap > .003 ? Math.ceil(gap / STEP / 1.3) : 0; /* une image = un pas, de la durée exacte de l'image */ for (let i = 0; i < n && !sim.over; i++) { for (const e of sim.step(gap / n, { [me]: hold() })) { if (e.t !== 'show') fresh.push(e); tell(e); } input.press = 0; input.pick = null; }
      if (human && (performance.now() - sent >= 30 || sim.over)) flush();
    }
    function flush() { sent = performance.now(); do net.send({ t: 'mp', k: net.k, e: fresh.splice(0, 20), p: sim.pose(me), s: sim.t }); while (fresh.length); }
    function replay() { // retour en pleine partie : on rejoue les événements jusqu'à maintenant, puis on reprend son pilote là où il est
      const log = net.log.slice(), end = clock(); sim.mine = []; while (sim.t < end && !sim.over) { while (log.length && log[0][0] <= sim.t) sim.apply(log.shift()[2]); const t = sim.t; sim.step(STEP); if (sim.t === t) break; } for (const l of log) sim.apply(l[2]); if (net.w && sim.setWorld) sim.setWorld(net.w[1], null);
      sim.mine = human ? [me] : []; for (const id of ids) sim.setPose(id, net.pos[id]);
    }
    const paper = (text) => { const s = $('.side'), row = s.querySelector('.row'), p = el('p', 'wait', esc(text)); p.setAttribute('role', 'status'); if (row) row.replaceWith(p); else s.replaceChildren(el('div', 'paper', `<h3>${game.name}</h3>`)), s.firstChild.append(p); };
    function frame(dt) { // appelé par la scène à chaque image ; en pause, la vitesse vaut 0
      const real = dt * S.speed * (!net && phase === 'jeu' && human && game.out && game.out(sim, me) ? 2 : 1); /* éliminé : la fin passe deux fois plus vite */ T += real; tomatoes(real); if (net && (phase === 'jeu' || phase === 'fin')) online(dt); else if (phase !== 'compte' && phase !== 'fin') { late += real; while (late >= STEP && !sim.over) { late -= STEP; for (const e of sim.step(STEP, { [me]: hold() })) tell(e); input.press = 0; input.pick = null; } }
      if (real) view.update(real, T); camera(); score(); if (++looks % 6 === 0) clear(); for (const id in tags) { const [x, y] = S.project(st.pilots[id].root.position, 3.45); tags[id].style.transform = `translate(${x}px,${Math.max(84, y)}px) translate(-50%,-50%)`; }
      if (sim.over) { if (phase === 'demo') build(botsFor(true), seed + 101 + Math.floor(T)); else if (phase === 'essai') build(botsFor(), seed + 7 + Math.floor(T)); else if (phase === 'jeu' && done) { const f = done; done = null; f(); } }
    }
    // Mon pilote passe sous un bouton ou un message : celui-ci devient transparent.
    let looks = 0; const over = ['.act', '.stick', '.hint'].map($); function clear() { const k = human && playing() && st.pilots[me]; for (const e of over) { let hit = false; if (k && !e.hidden && e.offsetWidth) { const r = k.root.position, [x, y] = S.project(r, 0), [, h] = S.project(r, 2.8), p = e.offsetParent, l = e.offsetLeft + (p === ui || !p ? 0 : p.offsetLeft), t = e.offsetTop + (p === ui || !p ? 0 : p.offsetTop), w = e.matches('.hint') ? e.offsetWidth / 2 : 0; hit = x > l - w - 14 && x < l + e.offsetWidth - w + 14 && y > t && h < t + e.offsetHeight; } if (e.voile !== hit) { e.voile = hit; e.classList.toggle('voile', hit); } } }
    const botsFor = (all) => Object.fromEntries(players.filter((p) => all || p.bot).map((p, i) => [p.id, p.bot || DEMO[i % 4]]));
    let tick = null; function score() { const own = game.left ? game.left(sim) : undefined, left = game.left ? own : Math.max(0, Math.ceil(sim.time - sim.t)); $('.clock').hidden = game.clock === false || own === null; $('.chips').hidden = game.chip === false; if (left !== tick) { tick = left; if (phase === 'jeu' && !game.left && left > 0 && left <= 5 && game.clock !== false) Son.play('presse'); } $('.clock').textContent = left; $('.clock').classList.toggle('hot', phase === 'jeu' && left <= (game.left ? 3 : 10)); const mid = $('.versus'); if (mid) { const t = game.versus ? game.versus(sim) : game.points ? `${game.points(sim, role)} – ${game.points(sim, 1 - role)}` : 'contre'; if (mid.textContent !== t) mid.textContent = t; } for (const c of $('.chips').children) if (c.dataset.id) { const id = c.dataset.id, n = game.chip === false ? '' : game.chip ? game.chip(sim, id) : String(sim.score(id)), b = c.lastChild; if (b.textContent !== n) b.textContent = n; b.hidden = !n; c.classList.toggle('out', !!game.out && game.out(sim, id)); } ui.classList.toggle('lost', human && !!game.out && game.out(sim, me)); if (game.cool && human) $('.act').style.setProperty('--k', String(tomato() ? 1 - reload / TOM.wait : 1 - game.cool(sim, me)));  else if (human) $('.act').style.setProperty('--k', String(tomato() ? 1 - reload / TOM.wait : 1)); }
    function setPhase(p) { phase = p; ui.dataset.phase = p; $('.hint').hidden = true; const on = human && playing(), ready = human && (on || p === 'compte'); /* on peut poser le pouce pendant le compte à rebours */ pad.hidden = !ready || !game.stick; $('.act').hidden = !on || !!game.pick; $('.act').firstChild.textContent = game.button || ''; $('.skip').hidden = true; wasOut = false; if (p === 'fin') $('.splat').classList.remove('on'); $('.go').hidden = p !== 'essai'; $('.side').hidden = p !== 'demo'; input.press = 0; input.pick = null; W = 0; if (!ready) { keys.clear(); drop(); } }
    const word = async (t, ms) => { const w = $('.big-word'); w.textContent = t; Son.play(/^\d$/.test(t) ? 'bip' : { 'Partez !': 'partez', 'Terminé !': 'termine' }[t] || 'bien'); w.classList.add('on'); await S.wait(ms); w.classList.remove('on'); }, click = (host) => new Promise((ok) => { host.onclick = (e) => { const b = e.target.closest('button'); if (b) { host.onclick = null; ok(b.dataset.v); } }; });

    // Musique : pétillante, ou discrète quand il faut réfléchir ; aucune quand le rythme se joue à l'oreille
    const before = Son.voulu, tune = MUTE.includes(G0.id) ? null : CALM.includes(G0.id) ? 'suspense' : 'folie'; Son.gel(false); Son.air(tune);
    return (async () => {
      if (net) await playNet(); else await playHere(); if (net && !net.result) { if (net.tie) { setPhase('fin'); await word('Égalité !', 1300); } return leave(null); }
      const tie = net || mort ? null : ZPMort.ties(G0, kind, sim); if (tie && tie.includes(me)) { setPhase('fin'); Son.air(null); await word('Égalité !', 1300); leave(); return { tie, sim, kind, ids, teams }; }
      const G = mort ? mort.game : G0, all = mort ? mort.ids : ids, quick = tie && ZPMort.auto({ ids: tie, seed: seed + 77, bots: botsFor() }), extra = net ? net.result.mort : quick ? quick.labels() : mort ? sim.labels() : null;
      const result = net ? net.result : mort ? mort.resolve(sim) : ZPMort.resolve(G0, kind, sim, quick), points = (id) => (net ? net.result.show[id] : mort ? mort.points(id) : sim.score(id)), coins = net ? net.result.gain : gain ? gain(result) : ZPEngine.gains({ kind, teams: mort ? mort.teams : teams }, result);
      const rank = (id) => 1 + all.filter((x) => coins[x] > coins[id]).length, draws = kind === 'team' && new Set(all.map((id) => coins[id])).size === 1, best = all.filter((id) => rank(id) === 1), title = draws ? 'Match nul !' : kind === 'solo' ? (best.length > 1 ? 'Égalité en tête !' : best[0] === me ? 'Tu as gagné !' : `${esc(info[best[0]].name)} gagne !`) : best.includes(me) ? (best.length > 1 ? 'Vous avez gagné !' : 'Tu as gagné !') : kind === 'giant' ? `${G0.camps[sideOf(best[0])]} !` : `L'équipe ${TEAM[sideOf(best[0])].name} gagne !`; setPhase('fin');
      Son.air(null); word('Terminé !', 1500); if (all.includes(me)) setTimeout(() => Son.play(draws ? 'bien' : best.includes(me) ? 'victoire' : 'defaite'), 650 / Math.max(1, S.speed)); const y = best.map((id) => st.pilots[id]), base = y.map((k) => k.root.position.y); y.forEach((k) => S.burst(k.root.position, 24, { coins: false, ms: 1500 })); await S.tween(1700, (k) => { y.forEach((p, i) => { p.root.position.y = base[i] + Math.abs(Math.sin(k * Math.PI * 4)) * .8; p.root.rotation.y *= .9; }); });
      const side = $('.side'); side.hidden = false; side.classList.add('mid'); side.innerHTML = `<div class="paper"><h3>${title}</h3><table>${all.slice().sort((a, b) => coins[b] - coins[a]).map((id) => `<tr data-id="${id}" class="${id === me ? 'me' : ''}"><td>${kind === 'solo' ? `${rank(id)}${rank(id) === 1 ? 'er' : 'e'}` : kind === 'team' ? `<i class="dot" style="background:${TEAM[sideOf(id)].color}"></i>` : ''}</td><td><img src="${faces[info[id].racer]}" alt=""></td><td>${esc(info[id].name)}</td><td>${(mort || !game.unit ? G : game).unit(points(id))}${extra && extra[id] ? `<small>mort subite : ${extra[id]}</small>` : ''}</td>${free ? '' : `<td class="gain">${coins[id] > 0 ? '+' : ''}${coins[id]} pièce${Math.abs(coins[id]) > 1 ? 's' : ''}</td>`}</tr>`).join('')}</table><div class="row">${free ? '<button class="big" data-v="1">Rejouer</button><button>Menu</button>' : '<button class="big">Continuer</button>'}</div></div>`; $('.side .big').focus({ preventScroll: true }); if (net) { let ok = false; const t = setTimeout(() => { ok = true; }, 6000); click(side).then(() => { ok = true; }); await until(() => ok || net.dead); clearTimeout(t); } else if (await click(side)) result.again = true;
      return leave(result);
    })();
    async function playNet() {
      build(botsFor(true), seed + 100); setPhase('demo');
      if (!net.at) {
        let read = !human; if (human && !skipRules) { rules(); click($('.side')).then(() => { read = true; }); } else if (mort) { $('.side').hidden = true; word(game.name, 1300); setTimeout(() => { read = true; }, 2600); } else { $('.side').hidden = false; word(game.name, 1300); read = true; }
        await until(() => read || net.at || ends()); $('.side').onclick = null; if (!mort) paper(human ? 'On attend les autres…' : `${players.map((p) => p.name).join(' et ')} se préparent…`); if (human) net.send({ t: 'rdy' }); await until(() => net.at || ends());
      }
      if (ends()) return; build({}, seed, human ? [me] : []); sim.net = 'ami'; setPhase('compte'); if (document.activeElement) document.activeElement.blur();
      for (let n = 4; net.now() < net.at && !ends(); await new Promise((r) => setTimeout(r, 15))) { const v = Math.ceil((net.at - net.now()) / 1000); if (v < n) { n = v; word(String(v), 720); } } // le même 3, 2, 1 pour tous
      if (ends()) return; if (net.log) replay(); setPhase('jeu'); word(net.log ? 'Te revoilà !' : 'Partez !', 700); await until(() => sim.over || ends()); if (human && !ends()) { flush(); net.send({ t: 'mfin' }); } if (!ends()) setPhase('fin'); await until(ends);
    }
    function camp() { const names = (l) => l.map((id) => esc(info[id].name)).join(' et '); return kind === 'solo' || !human ? '' : kind === 'team' ? `<p class="camp" style="--c:${TEAM[role].color}">Avec toi : ${names(teams[role].filter((id) => id !== me))}</p>` : `<p class="camp" style="--c:#ffd23f">${role ? `Avec toi : ${names(teams[1].filter((id) => id !== me))}` : 'Tu es seul contre trois !'}</p>`; }
    function rules() { $('.side').innerHTML = `<div class="paper"><h3>${game.name}</h3>${camp()}<ul>${game.rules.map((r) => `<li>${r.replace(/ ([!?:])/g, '\u00a0$1')}</li>`).join('')}</ul><p class="keys">${game.stick ? `Pouce gauche : ${game.move || 'courir'}. ` : ''}${game.pick ? 'Avec ton doigt' : game.tap ? 'Bouton, ou n\'importe où' : 'Bouton'} : ${game.verb || game.button.toLowerCase()}.${matchMedia('(pointer: fine)').matches ? ` Clavier : ${game.keys || (game.stick ? 'flèches et ' : '') + 'Espace'}.` : ''}</p>${game.credit ? `<p class="credit">${game.credit}</p>` : ''}<div class="row"><button class="big" data-v="jeu">Jouer</button>${net ? '' : '<button data-v="essai">Essayer</button>'}</div></div>`; $('.side .big').focus({ preventScroll: true }); }
    async function playHere() {
      build(botsFor(true), seed + 100); setPhase('demo');
      if (!skipRules) {
        rules();
        if (await click($('.side')) === 'essai') { build(botsFor(), seed + 1); setPhase('essai'); word('Essai libre', 1200); await click($('.go').parentNode.querySelector('.go')); }
      } else { await word(game.name, 1300); if (mort) await S.wait(1300); } // règles déjà lues : juste le nom
      build(botsFor(), seed); setPhase('compte'); if (document.activeElement) document.activeElement.blur(); for (const n of ['3', '2', '1']) await word(n, 720); setPhase('jeu'); word('Partez !', 700); await new Promise((ok) => { done = ok; });
    }
    function leave(r) { removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', blur); removeEventListener('pointermove', slide); removeEventListener('pointerup', lift); removeEventListener('pointercancel', lift); S.stage = null; st.clear(); ui.remove(); Son.gel(false); if (Son.voulu === tune || Son.voulu === null) Son.air(before); return r; }
  }
  return { run, rules: rulesOf, get current() { return S.stage && S.stage.sim(); }, get list() { return Object.values(window.ZPMinis || {}); } };
})();
