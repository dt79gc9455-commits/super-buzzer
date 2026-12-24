/* La base commune des mini-jeux : règles avec démonstration en direct, essai libre, compte à rebours, chrono, commandes, résultat.
   Un mini-jeu (party/minis/*.js) fournit : id, name, rules, button, stick, unit, cool, Sim (règles) et view (image).
   Minis.run() renvoie le résultat attendu par ZPEngine.gains(). */
'use strict';
const Minis = (() => {
  const S = Scene, app = document.getElementById('app'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches, STEP = 1 / 60, el = (tag, cls, html = '') => { const e = document.createElement(tag); e.className = cls; e.innerHTML = html; return e; };
  const DEMO = ['sport', 'sport', 'zinzin', 'tranquille'];

  function run({ game, players, me, seed, faces, gain, onPause, skipRules, free }) {
    const ids = players.map((p) => p.id), info = Object.fromEntries(players.map((p) => [p.id, p])), human = ids.includes(me);
    const ui = el('section', 'mini', `<div class="chips">${players.map((p) => `<div data-id="${p.id}" class="${p.id === me ? 'me' : ''}"><img src="${faces[p.racer]}" alt="${p.name}"><b>0</b></div>`).join('')}</div><div class="clock" role="timer"></div><button class="pause" aria-label="Pause"><i></i><i></i></button><div class="floats" aria-hidden="true"></div><div class="hint" role="status" hidden></div><div class="big-word" role="status"></div>
      <div class="pad" hidden><div class="stick"><i></i></div></div><button class="act" hidden><span>${game.button}</span></button><button class="go big" hidden>Commencer</button><div class="side"></div>`), $ = (q) => ui.querySelector(q);
    ui.setAttribute('aria-label', game.name); app.insertBefore(ui, document.getElementById('card') || document.getElementById('load')); $('.pause').onclick = () => onPause && onPause();

    /* ---------- Commandes : joystick sous le pouce gauche, bouton à droite, ou flèches et Espace ---------- */
    const input = { x: 0, z: 0, press: false }, keys = new Set(), CODES = { ArrowUp: [0, -1], KeyW: [0, -1], ArrowDown: [0, 1], KeyS: [0, 1], ArrowLeft: [-1, 0], KeyA: [-1, 0], ArrowRight: [1, 0], KeyD: [1, 0] }, pad = $('.pad'), stick = $('.stick'); let finger = null, origin = null;
    const axis = () => { if (finger !== null) return; input.x = input.z = 0; for (const k of keys) { input.x += CODES[k][0]; input.z += CODES[k][1]; } };
    const down = (e) => { if (!playing() && phase !== 'compte') return; if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) input.press = true; } else if (CODES[e.code]) { e.preventDefault(); keys.add(e.code); axis(); } }, up = (e) => { if (keys.delete(e.code)) axis(); }, blur = () => { keys.clear(); drop(); };
    addEventListener('keydown', down); addEventListener('keyup', up); addEventListener('blur', blur);
    // Le centre suit le doigt s'il va loin : changer de direction répond tout de suite. Un petit geste suffit pour courir à fond.
    const FULL = 24, EDGE = 28, drop = () => { finger = null; stick.style.cssText = ''; stick.classList.remove('on'); stick.firstChild.style.transform = ''; axis(); };
    const drag = (e) => {
      const q = S.point(e); let dx = q[0] - origin[0], dy = q[1] - origin[1], l = Math.hypot(dx, dy); if (l > EDGE) { origin[0] += dx * (1 - EDGE / l); origin[1] += dy * (1 - EDGE / l); dx *= EDGE / l; dy *= EDGE / l; l = EDGE; }
      stick.style.cssText = `left:${origin[0]}px;top:${origin[1]}px;bottom:auto`; stick.firstChild.style.transform = `translate(${dx}px,${dy}px)`; const k = l < 5 ? 0 : Math.min(1, l / FULL) / l; input.x = dx * k; input.z = dy * k;
    };
    // Un nouveau doigt prend toujours la main, et on écoute toute la page : le joystick ne reste jamais bloqué sur un doigt perdu.
    pad.onpointerdown = (e) => { finger = e.pointerId; origin = S.point(e); stick.classList.add('on'); drag(e); }; const slide = (e) => { if (e.pointerId === finger) drag(e); }, lift = (e) => { if (e.pointerId === finger) drop(); };
    addEventListener('pointermove', slide); addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
    $('.act').onpointerdown = (e) => { e.preventDefault(); input.press = true; };
    for (const e of [pad, $('.act')]) for (const n of ['touchstart', 'touchmove']) e.addEventListener(n, (t) => { if (t.cancelable) t.preventDefault(); }, { passive: false }); // ni défilement, ni loupe, ni geste de l'application autour

    /* ---------- Scène commune : lumière, mer, pilotes ---------- */
    let sim, view, st, phase = 'demo', T = 0, late = 0, shake = 0, W = 0, H = 0; const playing = () => phase === 'essai' || phase === 'jeu';
    const float = (id, text, bad) => { if (phase === 'demo') return; const b = el('b', bad ? 'bad' : ''), v = st.pilots[id].root.position.clone(); b.textContent = text; $('.floats').append(b); S.tween(900, (k) => { const [x, y] = S.project(v, 2.9 + k * 1.2); b.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${(id === me ? 1.15 : .8) * Math.min(1, .5 + k * 5)})`; b.style.opacity = String(Math.min(1, (1 - k) * 3)); }).then(() => b.remove()); };
    const tags = {}, tag = (id, text, cls = '', small = '') => { if (!text) { if (tags[id]) tags[id].remove(); delete tags[id]; return; } if (!tags[id]) $('.floats').append(tags[id] = el('em', '')); tags[id].textContent = text; tags[id].className = cls; if (small) { const i = document.createElement('small'); i.textContent = small; tags[id].append(i); } }; // étiquette qui reste au-dessus d'un pilote
    function build(bots, s) {
      if (st) st.clear(); for (const id of ids) tag(id, ''); const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 1, .5, 200), sun = new THREE.DirectionalLight('#fff2cf', 2.4); scene.background = new THREE.Color('#19b4ca'); scene.add(new THREE.HemisphereLight('#eefaff', '#e8cf9c', 1.6), sun); sun.position.set(7, 22, 9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 4, far: 45 }); sun.shadow.bias = -.0008; sun.shadow.normalBias = .04;
      const pilots = {}, mark = new THREE.RingGeometry(.6, .78, 36), stars = bake([0, 1, 2].map((i) => [G.ico(.14), '#ffd94a', [Math.cos(i * 2.094) * .62, 0, Math.sin(i * 2.094) * .62]])); mark.rotateX(-Math.PI / 2);
      for (const p of players) { const k = makePilot(RACERS[p.racer]), ring = new THREE.Mesh(mark, new THREE.MeshBasicMaterial({ color: RACERS[p.racer].kart, transparent: true, opacity: .6, depthWrite: false })); ring.position.y = .07; k.dizzy = new THREE.Mesh(stars, new THREE.MeshBasicMaterial({ vertexColors: true })); k.dizzy.position.y = 2.75; k.dizzy.visible = false; k.root.add(k.dizzy); if (p.id !== me) k.root.add(ring); else { S.glow(k); k.arrow = new THREE.Mesh(bake([[G.cone(.4, .62, 4), '#fff', [0, 0, 0], [Math.PI, 0, 0]]]), new THREE.MeshBasicMaterial({ color: S.FLUO })); k.root.add(k.arrow); } scene.add(k.root); pilots[p.id] = k; }
      st = { scene, cam, me, pilots, float, tag, hint: (t) => { const h = $('.hint'); if (h.textContent !== t) h.textContent = t; h.hidden = !t || phase === 'compte' || phase === 'fin'; }, burst: (pos, n, colors) => S.burst(pos, n, { coins: false, colors, up: .7, ms: 650 }), shake: (v) => { if (!calm && phase !== 'demo') shake = Math.max(shake, v); },
        // Pose un pilote : direction, course (0 à 1), étourdi.
        place(id, x, y, z, dir, pace, dizzy) { const k = pilots[id], r = k.root, d = Math.atan2(Math.sin(dir - r.rotation.y), Math.cos(dir - r.rotation.y)); r.position.set(x, y, z); r.rotation.y += d * .3; k.body.position.y = calm ? 0 : Math.abs(Math.sin(T * 13 + x)) * .16 * Math.min(1, pace); k.body.rotation.set(Math.min(1, pace) * .16, 0, calm ? 0 : dizzy ? Math.sin(T * 16) * .14 : Math.sin(T * 13 + x) * .06 * Math.min(1, pace)); k.dizzy.visible = dizzy; k.dizzy.rotation.y = T * 7; if (k.arrow && !st.still) { S.pulse(k); k.arrow.position.y = 3.3 + (calm ? 0 : Math.sin(T * 5) * .1); k.arrow.rotation.y = T * 2; } },
        clear() { const seen = new Set(); scene.traverse((o) => { if (o.geometry) seen.add(o.geometry); }); seen.forEach((g) => g.dispose()); sun.shadow.map && sun.shadow.map.dispose(); }, frame, sim: () => sim };
      sim = new game.Sim({ ids, seed: s, bots }); view = game.view(sim, st); S.stage = st; W = 0; late = 0; score();
    }
    function camera() {
      const [w, h] = S.size, cam = st.cam, c = view.camera; if (w !== W || h !== H) { W = w; H = h; cam.aspect = w / h; cam.updateProjectionMatrix(); }
      const t = Math.tan(cam.fov * Math.PI / 360), side = phase === 'demo', d = Math.max(c.halfW / (t * cam.aspect) * (side ? 1.75 : 1), c.halfH / t) + 2, j = shake * Math.sin(T * 60); shake = Math.max(0, shake - .02);
      cam.position.set(c.look[0] + j, c.look[1] + Math.sin(c.tilt) * d, c.look[2] + Math.cos(c.tilt) * d); cam.lookAt(c.look[0] + j, c.look[1], c.look[2]); if (side) cam.setViewOffset(w, h, -w * .23, 0, w, h); else if (cam.view && cam.view.enabled) cam.clearViewOffset();
    }
    let done = null;
    function frame(dt) { // appelé par la scène à chaque image ; en pause, la vitesse vaut 0
      const real = dt * S.speed * (phase === 'jeu' && human && game.out && game.out(sim, me) ? 2 : 1); /* éliminé : la fin passe deux fois plus vite */ T += real; if (phase !== 'compte' && phase !== 'fin') { late += real; while (late >= STEP && !sim.over) { late -= STEP; for (const e of sim.step(STEP, { [me]: input })) view.event(e); input.press = false; } }
      if (real) view.update(real, T); camera(); score(); for (const id in tags) { const [x, y] = S.project(st.pilots[id].root.position, 3.45); tags[id].style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; }
      if (sim.over) { if (phase === 'demo') build(botsFor(true), seed + 101 + Math.floor(T)); else if (phase === 'essai') build(botsFor(), seed + 7 + Math.floor(T)); else if (phase === 'jeu' && done) { const f = done; done = null; f(); } }
    }
    const botsFor = (all) => Object.fromEntries(players.filter((p) => all || p.bot).map((p, i) => [p.id, p.bot || DEMO[i % 4]]));
    function score() { const left = Math.ceil(sim.time - sim.t); $('.clock').hidden = game.clock === false; $('.chips').hidden = game.chip === false; $('.clock').textContent = left; $('.clock').classList.toggle('hot', phase === 'jeu' && left <= 10); for (const c of $('.chips').children) { const id = c.dataset.id, n = game.chip === false ? '' : game.chip ? game.chip(sim, id) : String(sim.score(id)), b = c.lastChild; if (b.textContent !== n) b.textContent = n; b.hidden = !n; c.classList.toggle('out', !!game.out && game.out(sim, id)); } ui.classList.toggle('lost', human && !!game.out && game.out(sim, me)); if (game.cool && human) $('.act').style.setProperty('--k', String(1 - game.cool(sim, me))); }
    function setPhase(p) { phase = p; ui.dataset.phase = p; $('.hint').hidden = true; const on = human && playing(), ready = human && (on || p === 'compte'); /* on peut poser le pouce pendant le compte à rebours */ pad.hidden = !ready || !game.stick; $('.act').hidden = !on; $('.go').hidden = p !== 'essai'; $('.side').hidden = p !== 'demo'; input.press = false; W = 0; if (!ready) { keys.clear(); drop(); } }
    const word = async (t, ms) => { const w = $('.big-word'); w.textContent = t; w.classList.add('on'); await S.wait(ms); w.classList.remove('on'); }, click = (host) => new Promise((ok) => { host.onclick = (e) => { const b = e.target.closest('button'); if (b) { host.onclick = null; ok(b.dataset.v); } }; });

    return (async () => {
      build(botsFor(true), seed + 100); setPhase('demo');
      if (!skipRules) {
        $('.side').innerHTML = `<div class="paper"><h3>${game.name}</h3><ul>${game.rules.map((r) => `<li>${r}</li>`).join('')}</ul><p class="keys">${game.stick ? 'Pouce gauche : courir. ' : ''}Bouton : ${game.verb || game.button.toLowerCase()}.${matchMedia('(pointer: fine)').matches ? ` Clavier : ${game.stick ? 'flèches et ' : ''}Espace.` : ''}</p><div class="row"><button class="big" data-v="jeu">Jouer</button><button data-v="essai">Essayer</button></div></div>`; $('.side .big').focus({ preventScroll: true });
        if (await click($('.side')) === 'essai') { build(botsFor(), seed + 1); setPhase('essai'); word('Essai libre', 1200); await click($('.go').parentNode.querySelector('.go')); }
      } else await word(game.name, 1300); // règles déjà lues : juste le nom
      build(botsFor(), seed); setPhase('compte'); if (document.activeElement) document.activeElement.blur(); for (const n of ['3', '2', '1']) await word(n, 720); setPhase('jeu'); word('Partez !', 700); await new Promise((ok) => { done = ok; });
      const result = sim.result(), coins = gain ? gain(result) : ZPEngine.gains({ kind: 'solo', teams: ids.map((id) => [id]) }, result), rank = (id) => 1 + ids.filter((x) => coins[x] > coins[id]).length, best = ids.filter((id) => rank(id) === 1); setPhase('fin');
      word('Terminé !', 1500); const y = best.map((id) => st.pilots[id]), base = y.map((k) => k.root.position.y); y.forEach((k) => S.burst(k.root.position, 24, { coins: false, ms: 1500 })); await S.tween(1700, (k) => { y.forEach((p, i) => { p.root.position.y = base[i] + Math.abs(Math.sin(k * Math.PI * 4)) * .8; p.root.rotation.y *= .9; }); });
      const side = $('.side'); side.hidden = false; side.classList.add('mid'); side.innerHTML = `<div class="paper"><h3>${best.length > 1 ? 'Égalité en tête !' : best[0] === me ? 'Tu as gagné !' : `${info[best[0]].name} gagne !`}</h3><table>${ids.slice().sort((a, b) => coins[b] - coins[a]).map((id) => `<tr class="${id === me ? 'me' : ''}"><td>${rank(id)}${rank(id) === 1 ? 'er' : 'e'}</td><td><img src="${faces[info[id].racer]}" alt=""></td><td>${info[id].name}</td><td>${game.unit(sim.score(id))}</td>${free ? '' : `<td class="gain">${coins[id] > 0 ? '+' : ''}${coins[id]} pièce${Math.abs(coins[id]) > 1 ? 's' : ''}</td>`}</tr>`).join('')}</table><div class="row">${free ? '<button class="big" data-v="1">Rejouer</button><button>Menu</button>' : '<button class="big">Continuer</button>'}</div></div>`; $('.side .big').focus({ preventScroll: true }); if (await click(side)) result.again = true;
      removeEventListener('keydown', down); removeEventListener('keyup', up); removeEventListener('blur', blur); removeEventListener('pointermove', slide); removeEventListener('pointerup', lift); removeEventListener('pointercancel', lift); S.stage = null; st.clear(); ui.remove(); return result;
    })();
  }
  return { run, get current() { return S.stage && S.stage.sim(); }, get list() { return Object.values(window.ZPMinis || {}); } };
})();
