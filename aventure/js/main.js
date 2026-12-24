/* Déroulement : chargement, départ, partie, pause. Relie les règles (shared/aventure.js), l'image et les commandes. */
'use strict';
{
  const { World, Player, Clock } = ZAventure, $ = (id) => document.getElementById(id), show = (id, on) => { $(id).hidden = !on; };
  const level = NIVEAUX.essai; let world, p, clock, prev, playing = false, done = false, last = 0, steps = 0; const hero = makePerso(RACERS.find((r) => r.id === 'rouki')); Vue.scene.add(hero.root);

  function restart() { world = new World(level); p = new Player(level.start); clock = new Clock(); prev = { x: p.x, y: p.y }; done = false; Vue.build(level, world); }
  function play(on) { playing = on; show('jeu', on); show('carte', !on); Commandes.live = on; }
  function card(kind) { const L = { depart: ["Terrain d'essai", 'Jouer'], pause: ['Pause', 'Continuer'] }[kind]; $('titre').textContent = L[0]; $('go').textContent = L[1]; show('encore', kind === 'pause'); show('logo', kind === 'depart'); play(false); }

  const SHOW = { // ce que l'image montre pour chaque événement du mouvement
    saut: () => Vue.puff(p.x, p.y - .2, 5), mur: () => Vue.puff(p.x - p.dir * .45, p.y + .6, 6, { side: p.dir * 1.5 }), vrille: () => Vue.puff(p.x, p.y + .5, 8, { color: '#ffffff', force: 3.4, up: .4, size: .12 }), plongeon: () => {}, tete: () => {},
    sol: (e) => { hero.land(e.v); if (e.v > 7) Vue.puff(p.x, p.y, 6); }, plouf: () => { hero.land(24); Vue.puff(p.x, p.y, 16, { force: 5.5, up: 2.4, size: .22 }); },
    trou: () => { Vue.cut(); const v = $('voile'); v.classList.remove('va'); void v.offsetWidth; v.classList.add('va'); },
  };
  function step() {
    prev = { x: p.x, y: p.y }; world.step(); for (const e of p.step(world, Commandes.read())) { SHOW[e.t](e); if (e.t === 'trou') prev = { x: p.x, y: p.y }; }
    if (prev.y >= Vue.SEA && p.y < Vue.SEA && !p.ground) Vue.puff(p.x, Vue.SEA, 14, { color: '#d8fbff', force: 2.6, up: 7, size: .2 }); // dans l'eau
    if (++steps % 9 === 0) { if (p.state === 'course' && Math.abs(p.vx) > 6) Vue.puff(p.x - p.dir * .3, p.y, 1, { size: .12, up: 1 }); if (p.wall) Vue.puff(p.x + p.wall * .4, p.y + 1, 1, { size: .12 }); if (p.low && Math.abs(p.vx) > 4) Vue.puff(p.x, p.y, 2, { size: .14 }); }
    if (!done && p.x > level.end && p.ground) { done = true; say("Bravo, tu es au bout ! Reviens en arrière ou recommence depuis la pause."); }
  }
  let hush = 0; function say(text, ms = 3600) { $('mot').textContent = text; show('mot', true); clearTimeout(hush); hush = setTimeout(() => show('mot', false), ms); }

  function frame(ms) {
    const dt = Math.min(.1, Math.max(0, (ms - last) / 1000)); last = ms; if (playing) clock.run(dt, step); const k = playing ? clock.k : 1, x = prev.x + (p.x - prev.x) * k, y = prev.y + (p.y - prev.y) * k, h = p.ground && p.on && p.on.h;
    hero.root.position.set(x, y, 0); hero.update(dt, { state: p.state, vx: p.vx, vy: p.vy, dir: p.dir, wall: p.wall, slope: h ? h[1] - h[0] : 0 }, x); Vue.draw(dt, x, y, p, k, world.w); requestAnimationFrame(frame);
  }

  $('go').addEventListener('click', () => play(true));
  let anyway = false; const upright = (on) => { if (on && playing && !anyway) card('pause'); show('tourne', on && !anyway); }; Vue.onturn = upright; $('quand').addEventListener('click', () => { anyway = true; show('tourne', false); });
  $('encore').addEventListener('click', () => { restart(); play(true); }); $('pause').addEventListener('click', () => card('pause'));
  Commandes.pause = () => { if (playing) card('pause'); else if (!$('encore').hidden) play(true); }; Commandes.power = () => say('Les pouvoirs arrivent à l’étape 7.', 1800);
  document.addEventListener('visibilitychange', () => { if (document.hidden && playing) card('pause'); });

  const wait = (q, ms) => Promise.race([q, new Promise((r) => setTimeout(r, ms))]);
  Promise.all([wait(headsReady, 9000), wait(document.fonts ? document.fonts.load('600 40px Fredoka').catch(() => {}) : 0, 3000)]).then(() => { restart(); card('depart'); show('attente', false); upright(Vue.turned); window.JEU = { get p() { return p; }, get world() { return world; }, level }; requestAnimationFrame((t) => { last = t; frame(t); }); });
}
