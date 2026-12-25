/* Le son : musiques et bruitages. Tout est fabriqué par calcul (js/airs.js), à côté du jeu, pour ne jamais ralentir l'image.
   Un téléphone n'autorise le son qu'après un vrai toucher : tout se prépare avant, puis démarre à ce moment. Le son se tait dès qu'on quitte la page.
   Deux réglages : regle({ musique, bruits }). Ce qui se joue, et quand : js/ambiance.js. */
'use strict';
const Sons = (() => {
  const VOLUME = { musique: .5, bruits: .5, tampon: 1.7 }, GARDE = 4, reg = { musique: true, bruits: true }; // GARDE : airs gardés en mémoire
  let ctx = null, sortie = null, out = null, mus = null, filtre = null, noise = null;
  /* ---------- Réveil ---------- */
  function wake() {
    try {
      if (!ctx) {
        const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); sortie = ctx.createDynamicsCompressor(); sortie.threshold.value = -10; sortie.ratio.value = 6; sortie.attack.value = .004; sortie.release.value = .16; sortie.connect(ctx.destination);
        out = ctx.createGain(); out.gain.value = reg.bruits ? VOLUME.bruits : 0; out.connect(sortie); filtre = ctx.createBiquadFilter(); filtre.type = 'lowpass'; filtre.Q.value = .4; filtre.frequency.value = clair(); mus = ctx.createGain(); mus.gain.value = force(); filtre.connect(mus); mus.connect(sortie);
        noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); let r = 7; for (let i = 0; i < d.length; i++) { r = (r * 16807) % 2147483647; d[i] = r / 1073741823 - 1; } ctx.onstatechange = () => { if (vif()) lance(); };
      }
      if (ctx.state !== 'running' && !document.hidden) { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } else lance(); // iPhone : un son vide, joué pendant le toucher, ouvre le haut-parleur
    } catch (e) { ctx = null; } // pas de son ici : le jeu marche sans
  }
  for (const n of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(n, () => { if (!vif()) wake(); }, { capture: true, passive: true });
  const dort = (oui) => { if (!ctx) return; const p = oui ? ctx.suspend() : ctx.resume(); if (p && p.catch) p.catch(() => {}); };
  document.addEventListener('visibilitychange', () => dort(document.hidden)); addEventListener('pagehide', () => dort(true)); addEventListener('pageshow', () => { if (!document.hidden) dort(false); });
  const vif = () => !!ctx && ctx.state === 'running', glisse = (param, v, s) => { if (!ctx) return; const t = ctx.currentTime; param.cancelScheduledValues(t); param.setTargetAtTime(v, t, s); };

  /* ---------- Fabrication : dans un « worker » si possible, sinon par petits bouts entre deux images ---------- */
  const brut = new Map(), prets = new Map(), attente = new Set(), file = []; let ouvrier = null, coupe = false;
  const estAir = (n) => !!ZAirs.air(n);
  function recu(nom, b) { attente.delete(nom); brut.set(nom, b); if (nom === veut) lance(); }
  try { if (typeof Worker === 'function' && !document.documentElement.dataset.seul) { ouvrier = new Worker(new URL('airs.js', document.currentScript.src)); ouvrier.onmessage = (e) => recu(e.data.nom, e.data.b); ouvrier.onerror = () => { ouvrier = null; const l = [...attente]; attente.clear(); l.forEach((n) => demande(n)); }; } } catch (e) { ouvrier = null; }
  function demande(nom, vite) { if (!nom || brut.has(nom) || prets.has(nom)) return; if (attente.has(nom)) { const i = file.findIndex((o) => o.nom === nom); if (vite && i > 0) file.unshift(file.splice(i, 1)[0]); return; } attente.add(nom); if (ouvrier) { ouvrier.postMessage(nom); return; } file[vite ? 'unshift' : 'push']({ nom, g: ZAirs.fabrique(nom) }); if (!coupe) { coupe = true; setTimeout(travaille, 0); } }
  function travaille() { const fin = performance.now() + 7; while (file.length && performance.now() < fin) { const o = file[0], r = o.g.next(); if (r.done) { file.splice(file.indexOf(o), 1); recu(o.nom, r.value); } } if (file.length) setTimeout(travaille, 9); else coupe = false; }
  function tampon(nom) {
    let b = prets.get(nom); if (b) { prets.delete(nom); prets.set(nom, b); return b; } if (!ctx || !brut.has(nom)) return null; const d = brut.get(nom); b = ctx.createBuffer(1, d.length, ZAirs.HZ); b.getChannelData(0).set(d); brut.delete(nom); prets.set(nom, b);
    const vieux = [...prets.keys()].filter((n) => estAir(n) && n !== nom && !(joue && joue.nom === n)); while (vieux.length >= GARDE) prets.delete(vieux.shift()); return b;
  }
  function prepare(...airs) { if (reg.bruits) Object.keys(ZAirs.BRUITS).forEach((n) => demande(n)); if (reg.musique) airs.filter(Boolean).forEach((n) => demande(n)); }

  /* ---------- Musique ---------- */
  let veut = null, joue = null, allure = 1, eau = false, bas = false, retenue = 0, tu = null; const ou = {}; // ou : l'endroit où chaque air s'est arrêté, pour le reprendre là ; tu : l'air joué une seule fois, et fini
  const force = () => (reg.musique ? VOLUME.musique * (bas ? .4 : 1) * (retenue > 0 ? .22 : 1) : 0), clair = () => (eau ? 520 : bas ? 1500 : 19000);
  const place = () => (joue ? (joue.de + (ctx.currentTime - joue.t) * joue.v) % joue.dur : 0);
  function vitesse(v) { if (!joue || Math.abs(v - joue.v) < 1e-4) return; joue.de = place(); joue.t = ctx.currentTime; joue.v = v; joue.src.playbackRate.setValueAtTime(v, ctx.currentTime); }
  function arrete(s = .25) { if (!joue) return; const j = joue, t = ctx.currentTime; if (!j.once) ou[j.nom] = place(); joue = null; j.g.gain.cancelScheduledValues(t); j.g.gain.setTargetAtTime(0, t, s / 3); j.src.stop(t + s * 1.6); }
  function lance(de = null, fondu = .3) { // démarre l'air voulu, à l'endroit « de »
    if (!vif() || !reg.musique) return; if (!veut || veut === tu) { arrete(.5); return; } if (joue && joue.nom === veut && de === null) return; const b = tampon(veut); if (!b) { demande(veut, true); if (joue && joue.nom !== veut) arrete(.4); return; }
    const once = !!ZAirs.air(veut).once, d = de === null ? once ? 0 : ou[veut] || 0 : de; if (joue) arrete(fondu); const src = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime; src.buffer = b; src.loop = !once; src.playbackRate.value = allure; src.connect(g); g.connect(filtre); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + (once ? .01 : Math.max(.03, fondu * .5))); src.start(t, d % b.duration);
    joue = { nom: veut, src, g, t, de: d % b.duration, v: allure, dur: b.duration, once }; const moi = joue; src.onended = () => { if (joue === moi) { joue = null; tu = moi.nom; } };
  }
  function air(nom, { vite = 1, neuf = false, de = null } = {}) { if (nom !== tu || neuf) tu = null; if (neuf && nom) delete ou[nom]; if (nom === veut && !neuf) { if (vite !== allure) { allure = vite; if (vif()) vitesse(vite); } return; } veut = nom; allure = vite; if (nom) demande(nom, true); if (joue && joue.nom === nom && neuf) lance(0, .1); else lance(de); }
  /* Le monde 5 : c'est le calcul du jeu qui bat la mesure. La musique le suit : un tout petit peu plus vite ou plus lentement, ou un saut si elle est loin. */
  function cale(s) {
    if (!joue || !vif() || joue.nom !== veut || ctx.currentTime - joue.t < .05 && joue.de === 0) return 0; const but = s + Math.min(.2, ctx.outputLatency || ctx.baseLatency || 0), d = joue.dur; let e = ((but - place()) % d + d) % d; if (e > d / 2) e -= d;
    if (Math.abs(e) > .12) { lance(((but % d) + d) % d, .09); return 0; } vitesse(allure * (Math.abs(e) < .012 ? 1 : 1 + Math.max(-.03, Math.min(.03, e * .6)))); return e;
  }
  function mesure() { if (!joue || !vif() || joue.once) return; const A = ZAirs.air(joue.nom), m = A.bar * 15 / A.bpm, p = place(), n = Math.round(p / m) * m; if (Math.abs(n - p) > .03) lance(n % joue.dur, .08); } // au début d'une mesure
  function reglage() { if (!ctx) return; glisse(mus.gain, force(), .12); glisse(filtre.frequency, clair(), .13); }
  function regle(r) {
    Object.assign(reg, r); if (!ctx) return; glisse(out.gain, reg.bruits ? VOLUME.bruits : 0, .03); if (!reg.musique) arrete(.2); reglage(); prepare(veut); lance();
  }

  /* ---------- Bruitages ---------- */
  const der = {}; function bruit(nom, { v = 1, h = 0 } = {}) { const b = tampon(nom); if (!b) { demande(nom); return; } const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = b; s.playbackRate.value = 2 ** (h / 12); g.gain.value = v * VOLUME.tampon; s.connect(g); g.connect(out); s.start(); } // h : plus haut, en demi-tons
  const env = (t, dur, vol) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.02, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); g.connect(out); return g; };
  function note(at, a, b, dur, vol = .3, type = 'triangle') { const t = ctx.currentTime + at, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + dur); o.connect(env(t, dur, vol)); o.start(t); o.stop(t + dur + .02); }
  function souffle(at, a, b, dur, vol = .3, q = 1) { const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + dur); s.connect(f); f.connect(env(t, dur, vol)); s.start(t); s.stop(t + dur + .02); }
  const clac = (at, v = .25) => { note(at, 1900, 700, .05, v, 'square'); souffle(at, 3000, 1800, .05, v); }, grogne = (at) => { for (let i = 0; i < 4; i++) note(at + i * .13, 150 - i * 12 + (i % 2) * 45, 95, .12, .3, 'sawtooth'); };
  const LISTE = { // les combats et les mondes : fabriqués au moment même
    baron: () => { grogne(.1); for (let i = 0; i < 5; i++) clac(.8 + i * .1, .12); note(.7, 60, 130, .8, .25, 'sawtooth'); },
    leve: () => { for (let i = 0; i < 5; i++) note(i * .17, 330 * Math.pow(1.12, i), 340 * Math.pow(1.12, i), .1, .2, 'square'); souffle(0, 300, 900, .8, .12); },
    tape: () => souffle(0, 2200, 300, .2, .4), boum: () => { note(0, 130, 38, .4, .7, 'sine'); souffle(0, 500, 90, .35, .6, .6); },
    coince: () => { for (let i = 0; i < 6; i++) note(.25 + i * .3, 420 + (i % 2) * 90, 300, .09, .12, 'square'); }, arme: () => { for (let i = 0; i < 4; i++) clac(i * .24, .32); }, balaie: () => { for (let i = 0; i < 16; i++) clac(i * .1, .1); souffle(0, 260, 700, 1.6, .25); },
    charge: () => { for (let i = 0; i < 6; i++) { souffle(i * .16, 500 + i * 160, 900 + i * 200, .12, .22); note(i * .16, 160 * Math.pow(1.13, i), 170 * Math.pow(1.13, i), .1, .16, 'square'); } }, lance: () => { note(0, 210, 60, .22, .55, 'sine'); souffle(0, 1400, 260, .25, .45, .7); }, renvoi: () => { note(0, 300, 1100, .22, .35); souffle(0, 1800, 3200, .14, .2); }, eclat: () => souffle(0, 2600, 700, .22, .3, .7),
    recule: () => { for (let i = 0; i < 7; i++) note(i * .15, 62 + i * 9, 50 + i * 9, .14, .32, 'sawtooth'); for (let i = 0; i < 3; i++) note(i * .36, 880, 880, .14, .1, 'square'); }, fonce: () => { souffle(0, 240, 900, 1.9, .45, .5); note(0, 110, 160, 1.6, .22, 'sawtooth'); },
    clignote: () => { for (let i = 0; i < 5; i++) { note(i * .2, 1400, 900, .04, .1, 'square'); souffle(i * .2, 4200, 2600, .05, .16); } }, noir: () => { note(0, 420, 50, .5, .3, 'sawtooth'); clac(.02, .2); }, lumiere: () => { clac(0, .22); note(.04, 260, 780, .16, .2); note(.16, 780, 790, .2, .14); }, // le courant grésille, coupe, revient
    panneau: () => { note(0, 880, 880, .09, .24, 'square'); note(.13, 1180, 1180, .13, .24, 'square'); }, train: () => { for (let i = 0; i < 3; i++) clac(i * .14, .28); note(.4, 640, 600, .5, .2); note(.4, 810, 760, .5, .16); }, rail: () => { souffle(0, 900, 500, .05, .12); souffle(.09, 900, 500, .05, .1); }, capot: () => { note(0, 520, 480, .12, .4, 'square'); note(.02, 1230, 1180, .3, .14); },
    vise: () => { for (let i = 0; i < 5; i++) note(i * .2, 420 + i * 60, 440 + i * 60, .09, .18); }, lache: () => note(0, 1300, 240, .5, .18, 'sine'), quille: () => note(0, 1100, 160, .6, .24, 'sine'), chauffe: () => { for (let i = 0; i < 8; i++) souffle(i * .16, 700 + i * 90, 1300 + i * 120, .12, .2); [392, 494, 587].forEach((f, i) => note(.2 + i * .12, f, f, .2, .16)); }, eteint: () => { for (let i = 0; i < 5; i++) note(i * .22, 1400, 900, .04, .12, 'square'); note(1.1, 420, 50, .5, .32, 'sawtooth'); }, allume: () => { clac(0, .25); note(.05, 260, 780, .2, .2); },
    boite: () => { for (let i = 0; i < 6; i++) note(i * .1, 700 + (i * 3 % 4) * 120, 700 + (i * 3 % 4) * 120, .07, .14); }, ressort: () => { note(0, 180, 900, .18, .34); note(.18, 700, 300, .2, .2); }, gronde: () => { grogne(0); }, tampon: () => { souffle(0, 300, 1100, .5, .3, .6); note(0, 90, 210, .5, .22, 'sawtooth'); }, choc: () => { note(0, 160, 60, .2, .5, 'sine'); [1200, 1500, 1350].forEach((f, i) => note(.15 + i * .16, f, f * .96, .12, .1)); },
    siffle: () => { note(0, 900, 1500, .7, .09, 'sine'); note(.5, 1300, 1700, .8, .09, 'sine'); }, souffle: () => { souffle(0, 380, 900, 1.2, .3, .8); souffle(1, 900, 360, 1.3, .28, .8); }, // le vent prévient, puis pousse
    monte: () => { note(0, 60, 95, 1.6, .4, 'sawtooth'); for (let i = 0; i < 9; i++) note(.1 + i * .17, 170 + (i * 5 % 4) * 40, 330 + (i * 5 % 4) * 60, .1, .2, 'sine'); }, gargouille: () => { for (let i = 0; i < 6; i++) note(i * .14, 190 + i * 45, 360 + i * 60, .1, .28, 'sine'); }, bouchon: () => { note(0, 240, 980, .09, .6, 'sine'); souffle(.04, 2400, 700, .3, .35, .7); }, enfonce: () => { note(0, 190, 95, .35, .3, 'sine'); souffle(0, 500, 220, .3, .12); }, // le sirop, les bouchons, les pierres
    piston: () => { for (let i = 0; i < 4; i++) note(i * .13, 980, 960, .06, .13, 'square'); souffle(0, 1800, 3600, .5, .14, 2); }, brule: () => { souffle(0, 3200, 900, .5, .4, .8); note(0, 320, 900, .22, .35); }, theiere: () => { note(0, 1500, 2300, .6, .16, 'sine'); note(.05, 1520, 2330, .6, .1, 'triangle'); }, vapeur: () => souffle(0, 1500, 2600, 1.6, .32, .6),
    fend: () => { note(0, 120, 36, .4, .7, 'sine'); for (let i = 0; i < 5; i++) souffle(.05 + i * .1, 900 - i * 90, 400, .07, .4); }, cling: () => { note(0, 1250, 1180, .5, .4, 'square'); note(.01, 1870, 1800, .4, .16); }, dalle: () => { souffle(0, 420, 110, .7, .5, .6); souffle(.45, 2600, 600, .5, .3, .7); }, etend: () => { for (let i = 0; i < 8; i++) note(i * .13, 210 + i * 26, 214 + i * 26, .08, .18, 'square'); }, ratisse: () => { souffle(0, 1600, 2600, 1.8, .35, 2.5); note(0, 90, 120, 1.8, .22, 'sawtooth'); },
    temps0: () => { note(0, 150, 88, .16, .34, 'sine'); }, temps1: () => { note(0, 190, 120, .12, .26, 'sine'); }, temps3: () => { note(0, 250, 150, .14, .36, 'sine'); note(.02, 520, 420, .1, .16); }, // les tambours : le quatrième temps, plus haut, prévient que ça bouge
    fil: () => souffle(0, 500, 1500, .5, .22, 1.4), cascade: () => souffle(0, 900, 500, .7, .4, .5), tourne: () => { clac(0, .3); for (let i = 0; i < 9; i++) note(.12 + i * .14, 74 + (i % 2) * 14, 58, .12, .34, 'sawtooth'); souffle(.1, 260, 420, 1.2, .3, .7); }, clac: () => { note(0, 120, 46, .3, .6, 'sine'); clac(0, .25); },
    croque: () => { note(0, 330, 120, .16, .26, 'sawtooth'); clac(.1, .16); }, fouet: () => { souffle(0, 700, 3200, .16, .34); note(.1, 210, 90, .22, .34, 'square'); }, tombe: () => { note(0, 170, 58, .3, .55, 'sine'); souffle(0, 700, 200, .16, .3); }, tournis: () => { for (let i = 0; i < 10; i++) note(i * .13, 480 - i * 30 + (i % 2) * 60, 400 - i * 28, .1, .16, 'square'); }, pose: () => { note(0, 200, 90, .24, .5, 'sine'); }, gros: () => { note(0, 160, 420, .3, .5, 'sine'); note(.03, 320, 840, .3, .2); },
    gelee: () => { note(0, 170, 560, .2, .4, 'sine'); note(.16, 520, 380, .16, .2, 'sine'); }, gelee2: () => { note(0, 170, 880, .26, .45, 'sine'); note(.2, 820, 600, .2, .22, 'sine'); }, colle: () => { note(0, 240, 520, .12, .22, 'sawtooth'); souffle(.03, 700, 1500, .09, .16); }, // la gelée rebondit, le caramel s'étire
    bascule: () => { note(0, 260, 1040, .34, .3, 'sine'); note(.1, 390, 1560, .3, .14); }, rebascule: () => { note(0, 1040, 260, .34, .3, 'sine'); note(.1, 1560, 390, .3, .14); }, flechesHaut: () => [330, 440, 587, 784].forEach((f, i) => { note(i * .2, f, f * 1.12, .13, .26, 'square'); }), flechesBas: () => [784, 587, 440, 330].forEach((f, i) => { note(i * .2, f, f * .9, .13, .26, 'square'); }), // la pesanteur se renverse, puis revient ; les flèches préviennent
    flamme: () => { souffle(0, 260, 1300, .9, .55, .6); note(0, 70, 130, .8, .3, 'sawtooth'); }, toupie: () => { for (let i = 0; i < 6; i++) souffle(i * .13, 700 + (i % 2) * 500, 1300, .1, .12); }, coupe: () => { note(0, 700, 240, .1, .3, 'square'); note(.09, 300, 700, .12, .24, 'sine'); note(.17, 360, 820, .12, .2, 'sine'); },
    coup: () => { note(0, 700, 180, .25, .5); clac(0, .4); note(.08, 260, 900, .22, .3); grogne(.35); }, change: () => { for (let i = 0; i < 8; i++) note(i * .14, 90 + (i % 2) * 40, 60, .09, .3, 'square'); },
    fuite: () => { grogne(.1); souffle(.7, 500, 2400, .9, .2); note(.8, 180, 620, 1, .16, 'sine'); grogne(1.9); }, libre: () => [523, 659, 784, 1047].forEach((f, i) => note(i * .11, f, f, .3, .25)), cage: () => { clac(0, .3); [659, 784, 988, 1319].forEach((f, i) => note(.12 + i * .12, f, f, .4, .28)); },
  };
  function jouer(nom, o) { if (!reg.bruits || !(LISTE[nom] || ZAirs.BRUITS[nom]) || !vif()) return false; const t = ctx.currentTime; if (t - (der[nom] === undefined ? -9 : der[nom]) < .045) return false; der[nom] = t; if (LISTE[nom]) LISTE[nom](); else bruit(nom, o); return true; }
  return {
    joue: jouer, air, prepare, cale, mesure, regle, get noms() { return [...Object.keys(ZAirs.BRUITS), ...Object.keys(LISTE)]; }, get reglages() { return { ...reg }; }, reveille: wake,
    set eau(v) { if (v !== eau) { eau = v; reglage(); } }, get eau() { return eau; }, set bas(v) { if (v !== bas) { bas = v; reglage(); } }, get bas() { return bas; },
    retient(s) { retenue = s; reglage(); }, passe(dt) { if (retenue > 0 && (retenue -= dt) <= 0) reglage(); }, // la musique s'efface un instant
    get etat() { return { contexte: ctx ? ctx.state : 'aucun', veut, air: joue && joue.nom, place: joue ? place() : 0, vite: joue ? joue.v : allure, prets: [...prets.keys()], volume: ctx ? mus.gain.value : 0, filtre: ctx ? filtre.frequency.value : 0, ouvrier: !!ouvrier }; }, get sortie() { return sortie; }, get ctx() { return ctx; },
  };
})();
