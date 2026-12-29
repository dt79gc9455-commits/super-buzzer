/* Zinzin Party : lecture des musiques et des bruitages (fabriqués dans airs.js). Deux réglages séparés, gardés sur l'appareil.
   Un téléphone n'autorise le son qu'après un vrai toucher : tout attend ce moment, puis démarre. */
'use strict';
const Son = (() => {
  const KEY = 'zinzin-party-son', LEVEL = { musique: [0, .3, .62], bruits: [0, .45, 1] }, keep = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } })(), set = { musique: [0, 1, 2].includes(keep.musique) ? keep.musique : 2, bruits: [0, 1, 2].includes(keep.bruits) ? keep.bruits : 2 };
  let ac = null, out, music, still, fx, want = null, next = null, now = null, frozen = false, low = false, run = 0; // still : coupe net la musique (Coussins Musicaux)
  const raw = new Map(), ready = new Map(), jobs = [], at = {}, last = {}, IS_AIR = (n) => !!ZPAirs.AIRS[n];

  /* ---------- Contexte : créé et réveillé par un toucher ---------- */
  function wake() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createDynamicsCompressor(); out.threshold.value = -10; out.ratio.value = 6; out.attack.value = .004; out.release.value = .16; out.connect(ac.destination);
        music = ac.createGain(); still = ac.createGain(); fx = ac.createGain(); still.connect(music); music.connect(out); fx.connect(out); music.gain.value = volume(); fx.gain.value = LEVEL.bruits[set.bruits]; still.gain.value = frozen ? 0 : 1; ac.onstatechange = () => { if (ac.state === 'running') start(); };
      }
      if (ac.state !== 'running' && !document.hidden) { const s = ac.createBufferSource(); s.buffer = ac.createBuffer(1, 1, 22050); s.connect(ac.destination); s.start(0); const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } else start(); // iPhone : un son vide, joué pendant le toucher, ouvre le haut-parleur
    } catch (e) { /* pas de son ici : le jeu marche sans */ }
  }
  for (const n of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(n, () => { if (!ac || ac.state !== 'running') wake(); }, { capture: true, passive: true });
  document.addEventListener('visibilitychange', () => { if (!ac) return; const p = document.hidden ? ac.suspend() : ac.resume(); if (p && p.catch) p.catch(() => {}); }); // rien ne joue quand on change d'application
  const live = () => ac && ac.state === 'running', volume = () => LEVEL.musique[set.musique] * (low ? .4 : 1), glide = (g, v, s) => { if (!ac) return; const t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(v, t, s); };

  /* ---------- Fabrication par petits bouts, pour ne jamais bloquer l'image ---------- */
  let busy = false, before = 0; function ask(name, first) { if (!name || raw.has(name) || ready.has(name)) return; const i = jobs.findIndex((j) => j.name === name); if (i < 0) jobs[first ? 'unshift' : 'push']({ name, g: ZPAirs.fabrique(name) }); else if (first && i) jobs.unshift(jobs.splice(i, 1)[0]); if (!busy) { busy = true; before = performance.now(); setTimeout(work, 0); } }
  function work() {
    const t0 = performance.now(), end = t0 + Math.min(40, Math.max(6, (t0 - before) * .2)); before = t0; /* image lente : on avance quand même, un cinquième du temps au plus */ while (jobs.length && performance.now() < end) { const j = jobs[0], r = j.g.next(); if (r.done) { jobs.splice(jobs.indexOf(j), 1); raw.set(j.name, r.value); if (j.name === want) start(); } }
    if (jobs.length) setTimeout(work, 10); else busy = false;
  }
  function buffer(name) { let b = ready.get(name); if (b || !ac || !raw.has(name)) return b; const d = raw.get(name); b = ac.createBuffer(1, d.length, ZPAirs.HZ); b.getChannelData(0).set(d); ready.set(name, b); raw.delete(name); return b; }
  function prepare(...airs) { // les bruitages d'abord, puis les airs dont on aura besoin
    if (set.bruits) Object.keys(ZPAirs.BRUITS).forEach((n) => ask(n)); if (set.musique) [...airs, 'folie', 'suspense', 'finale'].forEach((n) => ask(n));
  }

  /* ---------- Musique ---------- */
  function stop(s) { if (!now) return; const n = now, t = ac.currentTime; now = null; at[n.name] = (n.from + t - n.t) % n.dur; n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(0, t, s / 3); n.s.onended = null; n.s.stop(t + s * 1.6); setTimeout(() => n.g.disconnect(), s * 1600 + 200); }
  function start() { // met en route l'air voulu dès que tout est prêt
    if (!live()) return; if (!want || !set.musique) return stop(.6); if (now && now.name === want) return; const b = buffer(want); if (!b) { ask(want, true); return stop(.6); }
    const once = !!ZPAirs.AIRS[want].once, quick = !now; stop(.7); const s = ac.createBufferSource(), g = ac.createGain(), t = ac.currentTime, from = once ? 0 : (at[want] || 0); s.buffer = b; s.loop = !once; s.connect(g); g.connect(still); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (once ? .02 : quick ? .35 : .8)); s.start(t, from); now = { name: want, s, g, t, from, dur: b.duration }; run++;
    if (once) s.onended = () => { if (now && now.s === s) { now = null; at[want] = 0; if (next) air(next); } };
  }
  // Change d'air en fondu. then : l'air qui suit une fanfare. Un air de plateau reprend où il s'était arrêté.
  function air(name, then = null) {
    next = then; if (name === want) return; want = name; if (name && !IS_AIR(name)) throw new Error('air inconnu : ' + name); if (name && set.musique) ask(name, true);
    for (const n of [...raw.keys(), ...ready.keys()]) if (IS_AIR(n) && ZPBoardsIds().includes(n) && name !== n && ZPBoardsIds().includes(name)) { raw.delete(n); ready.delete(n); at[n] = 0; } // un seul plateau en mémoire
    if (ac) start();
  }
  const ZPBoardsIds = () => (window.ZPBoards ? ZPBoards.BOARDS.flatMap((b) => [b.id, b.id + '-nuit']) : []);

  /* ---------- Bruitages ---------- */
  function play(name, v = 1, rate = 1, wait = 0) {
    if (!set.bruits) return; if (!live()) return; const b = buffer(name); if (!b) return ask(name, true); const t = ac.currentTime + wait; if (t - (last[name] || -1) < .045) return; last[name] = t; // pas de mitraille
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; s.connect(g); g.connect(fx); s.start(t); count[name] = (count[name] || 0) + 1;
  }
  const count = {}; // pour les essais
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b && !b.matches('#roll, .act')) play('clic', .8); });

  return {
    air, play, wake, prepare, get voulu() { return want; }, get joue() { return now && now.name; }, get etat() { return { son: ac ? ac.state : 'attend un toucher', pret: [...ready.keys(), ...raw.keys()], reste: jobs.length, count, run, gel: frozen }; }, get sortie() { return ac && { ac, out, music }; },
    gel(v) { if (v === frozen) return; frozen = v; if (ac) glide(still, v ? 0 : 1, .012); }, // arrêt net, sans perdre sa place
    bas(v) { low = v; if (ac) glide(music, volume(), .12); }, // plus doux pendant une pause
    get reglages() { return { ...set }; }, regle(k, v) { set[k] = v; try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) { /* stockage indisponible */ } if (ac) { if (k === 'musique') { glide(music, volume(), .05); start(); } else glide(fx, LEVEL.bruits[v], .03); } if (v) prepare(); if (k === 'bruits' && v) play('piece'); },
  };
})();
