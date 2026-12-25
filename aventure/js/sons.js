/* Les sons des combats, fabriqués par calcul : chaque attaque du baron a le sien. Le reste du son viendra avec les musiques.
   Le son ne démarre qu'après un premier toucher (règle des téléphones) et se tait quand on quitte la page. */
'use strict';
const Sons = (() => {
  let ctx = null, out = null, noise = null, on = true;
  function wake() { if (!on) return; try { if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ctx = new A(); out = ctx.createGain(); out.gain.value = .5; out.connect(ctx.destination); noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); let r = 7; for (let i = 0; i < d.length; i++) { r = (r * 16807) % 2147483647; d[i] = r / 1073741823 - 1; } } if (ctx.state === 'suspended' && !document.hidden) ctx.resume(); } catch (e) { ctx = null; } }
  for (const n of ['pointerup', 'touchend', 'keydown']) addEventListener(n, wake, true);
  document.addEventListener('visibilitychange', () => { if (!ctx) return; if (document.hidden) ctx.suspend(); else if (on) ctx.resume(); });
  const env = (t, dur, vol) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.02, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + dur); g.connect(out); return g; };
  function note(at, a, b, dur, vol = .3, type = 'triangle') { const t = ctx.currentTime + at, o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + dur); o.connect(env(t, dur, vol)); o.start(t); o.stop(t + dur + .02); }
  function souffle(at, a, b, dur, vol = .3, q = 1) { const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = noise; s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(a, t); f.frequency.exponentialRampToValueAtTime(b, t + dur); s.connect(f); f.connect(env(t, dur, vol)); s.start(t); s.stop(t + dur + .02); }
  const clac = (at, v = .25) => { note(at, 1900, 700, .05, v, 'square'); souffle(at, 3000, 1800, .05, v); }, grogne = (at) => { for (let i = 0; i < 4; i++) note(at + i * .13, 150 - i * 12 + (i % 2) * 45, 95, .12, .3, 'sawtooth'); };
  const LISTE = {
    baron: () => { grogne(.1); for (let i = 0; i < 5; i++) clac(.8 + i * .1, .12); note(.7, 60, 130, .8, .25, 'sawtooth'); },
    leve: () => { for (let i = 0; i < 5; i++) note(i * .17, 330 * Math.pow(1.12, i), 340 * Math.pow(1.12, i), .1, .2, 'square'); souffle(0, 300, 900, .8, .12); },
    tape: () => souffle(0, 2200, 300, .2, .4), boum: () => { note(0, 130, 38, .4, .7, 'sine'); souffle(0, 500, 90, .35, .6, .6); },
    coince: () => { for (let i = 0; i < 6; i++) note(.25 + i * .3, 420 + (i % 2) * 90, 300, .09, .12, 'square'); }, arme: () => { for (let i = 0; i < 4; i++) clac(i * .24, .32); }, balaie: () => { for (let i = 0; i < 16; i++) clac(i * .1, .1); souffle(0, 260, 700, 1.6, .25); },
    charge: () => { for (let i = 0; i < 6; i++) { souffle(i * .16, 500 + i * 160, 900 + i * 200, .12, .22); note(i * .16, 160 * Math.pow(1.13, i), 170 * Math.pow(1.13, i), .1, .16, 'square'); } }, lance: () => { note(0, 210, 60, .22, .55, 'sine'); souffle(0, 1400, 260, .25, .45, .7); }, renvoi: () => { note(0, 300, 1100, .22, .35); souffle(0, 1800, 3200, .14, .2); }, eclat: () => souffle(0, 2600, 700, .22, .3, .7),
    recule: () => { for (let i = 0; i < 7; i++) note(i * .15, 62 + i * 9, 50 + i * 9, .14, .32, 'sawtooth'); for (let i = 0; i < 3; i++) note(i * .36, 880, 880, .14, .1, 'square'); }, fonce: () => { souffle(0, 240, 900, 1.9, .45, .5); note(0, 110, 160, 1.6, .22, 'sawtooth'); },
    siffle: () => { note(0, 900, 1500, .7, .09, 'sine'); note(.5, 1300, 1700, .8, .09, 'sine'); }, souffle: () => { souffle(0, 380, 900, 1.2, .3, .8); souffle(1, 900, 360, 1.3, .28, .8); }, // le vent prévient, puis pousse
    coup: () => { note(0, 700, 180, .25, .5); clac(0, .4); note(.08, 260, 900, .22, .3); grogne(.35); }, change: () => { for (let i = 0; i < 8; i++) note(i * .14, 90 + (i % 2) * 40, 60, .09, .3, 'square'); },
    fuite: () => { grogne(.1); souffle(.7, 500, 2400, .9, .2); note(.8, 180, 620, 1, .16, 'sine'); grogne(1.9); }, libre: () => [523, 659, 784, 1047].forEach((f, i) => note(i * .11, f, f, .3, .25)), cage: () => { clac(0, .3); [659, 784, 988, 1319].forEach((f, i) => note(.12 + i * .12, f, f, .4, .28)); },
  };
  return { joue(nom) { if (!on || !LISTE[nom]) return; wake(); if (ctx && ctx.state === 'running') LISTE[nom](); }, get noms() { return Object.keys(LISTE); }, get on() { return on; }, set on(v) { on = v; if (ctx) { if (v) ctx.resume(); else ctx.suspend(); } } };
})();
