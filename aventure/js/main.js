/* Déroulement : chargement, départ, partie, pause, fin de niveau. Relie les règles (shared/aventure*.js), l'image et les commandes.
   Adresse avec #essai : page d'essai (js/essai.js), pour lancer n'importe quel niveau avec sa grille. */
'use strict';
{
  const { Clock } = ZAventure, { Partie } = ZPartie, $ = (id) => document.getElementById(id), show = (id, on) => { $(id).hidden = !on; }, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ORDRE = ['1-1', '1-2', '1-3', '1-F'], NOMS = { piment: 'Piment', miel: 'Miel', bulle: 'Bulle', balle: 'Balle' }; // les niveaux de l'aventure, dans l'ordre ; les terrains d'essai s'ouvrent par la page d'essai
  let seen = '', level = NIVEAUX[ORDRE[0]], game, clock, prev, playing = false, kind = '', last = 0, steps = 0; const ROUKI = RACERS.find((r) => r.id === 'rouki'), heros = Object.fromEntries([['', makePerso(ROUKI)], ...Object.keys(TENUES).map((k) => [k, makePerso(ROUKI, k)])]); for (const h of Object.values(heros)) { h.root.visible = false; Vue.scene.add(h.root); } let hero = heros[''];
  const dress = () => { const h = heros[game.power] || heros['']; if (h === hero) return; hero.root.visible = false; hero = h; }; // la tenue du pouvoir porté

  const here = () => { prev = { x: game.p.x, y: game.p.y }; Ennemis.step(game); Baron.step(game); }, room = () => { Vue.build(game.rooms[game.room].def, game.world); Objets.build(game); Ennemis.build(game); Baron.build(game); here(); };
  function restart(l = level) { level = l; game = new Partie(level); clock = new Clock(); seen = ''; dress(); room(); titre = true; }
  const next = () => NIVEAUX[ORDRE[ORDRE.indexOf(level.id) + 1]], essai = () => /^#essai/.test(location.hash) || !level.monde;
  let titre = false; function debut() { titre = false; const [a, b] = level.name.split(' : '), d = $('debut'); d.children[0].textContent = b || a; d.children[1].textContent = b ? a + (level.monde ? ', ' + level.monde : '') : ''; d.hidden = true; void d.offsetWidth; d.hidden = false; clearTimeout(debut.t); debut.t = setTimeout(() => { d.hidden = true; }, 2300); } // le nom du niveau, au départ
  function play(on) { playing = on; show('jeu', on); show('info', on); show('carte', !on); Commandes.live = on; if (on && titre) debut(); if (!on) show('debut', false); }
  function card(k) {
    kind = k; const L = { depart: [level.name, 'Jouer'], pause: ['Pause', 'Continuer'], fin: [game && game.done && game.done.ami ? `${RACERS.find((r) => r.id === game.done.ami).name} est libre !` : 'Bravo, niveau fini !', next() ? 'Niveau suivant' : 'Rejouer'] }[k]; $('titre').textContent = L[0]; $('go').textContent = L[1]; show('encore', k === 'pause' || (k === 'fin' && !!next())); show('b-suite', !next() && !essai()); show('logo', k === 'depart'); show('aide', k !== 'fin'); show('bilan', k === 'fin');
    if (k === 'fin') { const s = Math.round(game.time); $('b-temps').textContent = `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`; $('b-pieces').textContent = game.coins; $('b-gong').textContent = game.done.ami ? `Cage ouverte : ${game.done.coins} pièces` : `Gong n° ${game.done.gong + 1} sur 5 : ${game.done.coins} pièces`; bells($('b-cloches')); } play(false);
  }

  /* ---------- Compteurs : cœurs, pièces, Clochettes, pouvoir ---------- */
  const bells = (box) => game.bells().forEach((b, i) => { box.children[i].className.baseVal = b ? (b === 'prise' ? 'eu prise' : 'eu') : ''; });
  function info() {
    const now = [game.hearts, game.coins, game.power, ...game.bells()].join(); if (now === seen) return; seen = now; [...$('coeurs').children].forEach((h, i) => { h.className.baseVal = i < game.hearts ? 'eu' : ''; }); $('coeurs').setAttribute('aria-label', `${game.hearts} cœurs sur 3`); $('pieces').textContent = game.coins; bells($('cloches')); $('cloches').setAttribute('aria-label', `${game.bells().filter(Boolean).length} Clochettes sur 3`);
    $('pouvoir').textContent = NOMS[game.power] || 'Pouvoir'; $('pouvoir').className = game.power ? 'plein ' + game.power : '';
  }
  const jolt = (id) => { if (!calm) $(id).animate([{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }], 260); };
  const veil = () => { Vue.cut(); const v = $('voile'); v.classList.remove('va'); void v.offsetWidth; v.classList.add('va'); };

  const FEU = { piment: '#ff5a1f', miel: '#ffb31f', bulle: '#8be4ff', balle: '#2f9bff' }, AIDE = { piment: 'Piment ! Appuie sur le bouton Piment pour foncer.', miel: 'Miel ! Tu colles aux murs et aux plafonds.', bulle: 'Bulle ! Appuie pour monter, appuie encore pour l’éclater.', balle: 'Balle ! Appuie pour lancer : elle rebondit 4 fois.' };
  const SHOW = { // ce que l'image montre pour chaque événement
    saut: (e, p) => Vue.puff(p.x, p.y - .2, 5), mur: (e, p) => Vue.puff(p.x - p.dir * .45, p.y + .6, 6, { side: p.dir * 1.5 }), vrille: (e, p) => Vue.puff(p.x, p.y + .5, 8, { color: '#ffffff', force: 3.4, up: .4, size: .12 }),
    sol: (e, p) => { hero.land(e.v); if (e.v > 7) Vue.puff(p.x, p.y, 6); }, plouf: (e, p) => { hero.land(24); Vue.puff(p.x, p.y, 16, { force: 5.5, up: 2.4, size: .22 }); }, tambour: () => hero.land(14),
    ruee: (e, p) => { hero.land(10); Vue.puff(p.x - e.dir * .9, p.y + .4, 7, { color: '#ff7a1a', force: 1.4, up: 1.4, size: .18, side: -e.dir * 5 }); }, brise: () => {}, colle: (e, p) => Vue.puff(p.x + (e.cling === 2 ? 0 : e.cling * .4), p.y + (e.cling === 2 ? 1.4 : .8), 6, { color: '#ffb31f', force: 1.6, up: .6, size: .13 }), lache: (e, p) => Vue.puff(p.x, p.y + 1.4, 4, { color: '#ffb31f', force: 1.4, up: .3, size: .12 }),
    plonge: (e, p) => { hero.land(8); Vue.puff(p.x, e.y, e.v > 5 ? 14 : 7, { color: '#d8fbff', force: 2.6, up: e.v > 5 ? 6 : 3, size: .17 }); }, brasse: (e, p) => { hero.land(9); Vue.puff(p.x, p.y + .2, 5, { color: '#e6fdff', force: 1, up: -.6, size: .1 }); }, corde: () => hero.land(8), mat: () => hero.land(6), quitte: (e, p) => Vue.puff(p.x, p.y + .8, 3, { force: 1.2, up: .4, size: .1 }), craque: (e) => Vue.puff(e.cx + .5, e.cy + .6, 3, { color: '#e8b878', force: 1.2, up: -.4, size: .09 }), crue: () => { if (!calm) Vue.shake(1.4); },
    bulle: (e, p) => { hero.land(12); Vue.puff(p.x, p.y + .5, 10, { color: '#d9f8ff', force: 3.2, up: 1.6, size: .14 }); }, eclate: (e, p) => Vue.puff(p.x, p.y + .8, 14, { color: '#bff4ff', force: 4.6, up: 2.2, size: .13 }), balle: (e) => { throwing = .22; Vue.puff(e.x + e.dir * .4, e.y, 4, { color: '#ffffff', force: 1.4, up: .6, size: .1 }); },
    bouton: (e) => { jolt('pouvoir'); tip('Clac ! Une porte s’ouvre.', 1800); }, piece: () => jolt('sac'), clochette: () => jolt('cloches'), coeur: (e) => { jolt('coeurs'); if (!e.x) tip('50 pièces : un cœur en plus !', 1800); }, lanterne: (e) => tip(e.saved.length ? 'Lanterne allumée : tes Clochettes sont gardées !' : 'Lanterne allumée : tu repartiras d’ici.', 2200),
    coffre: (e) => { if (e.power) { jolt('pouvoir'); dress(); hero.land(16); Vue.puff(e.x, e.y + .9, 16, { color: FEU[e.power] || '#ffffff', force: 4, up: 3.4, size: .2 }); tip(AIDE[e.power], 3200); } }, aie: () => jolt('coeurs'), touche: (e) => { ouch = .45; if (e.power) { dress(); Vue.puff(e.x, e.y + .8, 14, { color: FEU[e.power] || '#ffffff', force: 4.5, up: 3, size: .19 }); tip(`${NOMS[e.power]} perdu, mais ton cœur est sauvé !`, 2000); } }, battu: (e) => { if (e.n > 1) jolt('sac'); }, perdu: () => { dress(); room(); veil(); tip('Plus de cœur : retour au dernier départ.', 2400); }, trou: () => { here(); veil(); }, salle: () => { room(); Vue.cut(); }, sortie: here,
  };
  let since = 0, ouch = 0, pret = -1, throwing = 0; const bulle = new THREE.Group(); { const peau = new THREE.Mesh(new THREE.SphereGeometry(1.12, 32, 22), new THREE.MeshPhongMaterial({ color: '#8fe6ff', transparent: true, opacity: .17, shininess: 120, specular: '#ffffff', depthWrite: false })), bord = new THREE.Mesh(new THREE.RingGeometry(1.06, 1.15, 44), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .75, depthWrite: false })), eclat = new THREE.Mesh(bake([[G.sph(.2, 12, 8), '#fff', [-.5, .56, .78], [0, 0, .7], [1.5, .7, .3]], [G.sph(.08, 8, 6), '#fff', [-.72, .2, .82]]]), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .9, depthWrite: false })); bulle.add(peau, bord, eclat); bulle.visible = false; Vue.scene.add(bulle); }
  function step() {
    here(); for (const e of game.step(Commandes.read())) { if (SHOW[e.t]) SHOW[e.t](e, game.p); Objets.event(e, game); Ennemis.event(e); Baron.event(e, game); if (e.t === 'trou') here(); } const p = game.p;
    if (p.swim && steps % 26 === 0) Vue.puff(p.x + p.dir * .2, p.y + 1.3, 1, { color: '#e6fdff', force: .3, up: 2.2, size: .1 });
    if (!Objets.dry(game) && prev.y >= Vue.SEA && p.y < Vue.SEA && !p.ground) Vue.puff(p.x, Vue.SEA, 14, { color: '#d8fbff', force: 2.6, up: 7, size: .2 }); // dans l'eau
    if (++steps % 9 === 0 && !game.slide) { if (p.state === 'course' && Math.abs(p.vx) > 6) Vue.puff(p.x - p.dir * .3, p.y, 1, { size: .12, up: 1 }); if (p.wall) Vue.puff(p.x + p.wall * .4, p.y + 1, 1, { size: .12 }); if (p.low && Math.abs(p.vx) > 4) Vue.puff(p.x, p.y, 2, { size: .14 }); }
    if (p.rush > 0) Vue.puff(p.x - p.dir * (.8 + steps * 3 % 5 * .1), p.y + .1 + steps * 7 % 11 * .09, 1, { color: ['#ff3b1f', '#ff8f1c', '#ffd23f'][steps % 3], force: .5, up: .5 + steps * 5 % 7 * .3, size: .13 + steps * 3 % 4 * .04, side: -p.dir * (1 + steps % 4) });
    if (p.wet && steps % 14 === 0) Vue.puff(p.x - p.vx * .1, Vue.SEA + .05, 3, { color: '#e6fdff', force: 1.8, up: 1.2, size: .12 });
    since = game.done ? since + 1 : 0; if (since > 20 && since < 120 && since % 18 === 0) { const g = game.map.gong || game.map.cage; Vue.puff(g.x + (since % 5 - 2) * 1.4, g.y + 4 + since % 4, 12, { color: ['#ffd23f', '#ff3f58', '#2f7df0', '#ffffff'][since / 18 % 4 | 0], force: 4.5, up: 4.5, size: .2 }); } if (since === 150) card('fin');
  }
  const tip = (...a) => { if (!level.monde) say(...a); }; // dans l'aventure, l'image suffit : aucun texte
  let hush = 0; function say(text, ms = 3600) { show('debut', false); $('mot').textContent = text; show('mot', true); clearTimeout(hush); hush = setTimeout(() => show('mot', false), ms); }

  function frame(ms) {
    const dt = Math.min(.1, Math.max(0, (ms - last) / 1000)); last = ms; if (playing) { Commandes.climb = game.p.rope !== null || game.p.pole !== null; clock.run(dt, step); } const p = game.p, k = playing ? clock.k : 1, x = prev.x + (p.x - prev.x) * k, y = prev.y + (p.y - prev.y) * k, h = p.ground && p.on && p.on.h, d = game.dedans;
    const s = d > .6 ? (d - .6) / .4 : 0; $('voile').style.opacity = s ? s.toFixed(2) : ''; const tilt = p.rope !== null ? game.world.corde(game.world.cordes[p.rope]).a : 0; hero.root.position.set(x + Math.sin(tilt) * 1.45, y + 1.45 * (1 - Math.cos(tilt)), -d * 1.3); hero.root.scale.setScalar(1 - d * .12); // il recule dans le toboggan
    if (playing) { ouch = Math.max(0, ouch - dt); throwing = Math.max(0, throwing - dt); } bulle.visible = p.bubble > 0; if (bulle.visible) { const T = ms / 1000, end = p.bubble < .6 && !p.wet, w = Math.sin(T * (end ? 30 : 5)) * (end ? .06 : .03); bulle.position.set(x, y + .8, .1); bulle.scale.set(1 + w, 1 - w, 1); } hero.root.visible = !(game.shield > 0 && !game.done && Math.floor(game.shield * (calm ? 5 : 11)) % 2); // clignote tant qu'il ne risque rien
    hero.update(dt, { state: (game.done || (game.time < .7 && !p.vx)) && p.ground ? 'bravo' : ouch > 0 ? 'touche' : game.slide ? 'baisse' : throwing > 0 && !p.cling ? 'lance' : p.state, vx: p.vx, vy: p.vy, dir: p.dir, wall: p.wall || (Math.abs(p.cling) === 1 ? p.cling : 0), slope: h ? h[1] - h[0] : 0, angle: tilt }, x, y); info(); { const r = Math.round(game.recharge * 40) / 40; if (r !== pret) { pret = r; $('pouvoir').style.setProperty('--pret', r); } } Objets.frame(playing ? dt : 0, game); Ennemis.frame(playing ? dt : 0, game, k); Baron.frame(playing ? dt : 0, game, k); Vue.draw(dt, x, y, p, k, game.world.w); Grille.draw(game.world); requestAnimationFrame(frame);
  }

  $('go').addEventListener('click', () => { if (kind === 'fin') restart(next() || level); play(true); });
  let anyway = false; const upright = (on) => { if (on && playing && !anyway) card('pause'); show('tourne', on && !anyway); }; Vue.onturn = upright; $('quand').addEventListener('click', () => { anyway = true; show('tourne', false); });
  $('encore').addEventListener('click', () => { restart(); play(true); }); $('pause').addEventListener('click', () => card('pause'));
  Commandes.pause = () => { if (playing) card('pause'); else if (kind === 'pause' && !$('carte').hidden) play(true); }; Commandes.power = () => { if (playing && !game.power) say('Ouvre un coffre pour trouver un pouvoir.', 1800); };
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) card('pause'); });

  const wait = (q, ms) => Promise.race([q, new Promise((r) => setTimeout(r, ms))]), font = (f) => document.fonts ? document.fonts.load(f).catch(() => {}) : 0;
  Promise.all([wait(headsReady, 9000), wait(Promise.all([font('600 40px Fredoka'), font('400 40px "Titan One"')]), 3000)]).then(() => {
    restart(); card('depart'); show('attente', false); upright(Vue.turned); window.JEU = { get p() { return game.p; }, get world() { return game.world; }, get game() { return game; }, get level() { return level; }, launch(id) { restart(NIVEAUX[id]); play(true); }, stop() { play(false); show('carte', false); } };
    if (/^#essai/.test(location.hash) || document.documentElement.dataset.essai) Essai.open(); requestAnimationFrame((t) => { last = t; frame(t); });
  });
}
