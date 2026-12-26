/* Sons et musique entièrement synthétisés (aucun fichier audio). */
'use strict';
const Sound = (() => {
  let ac, master, mus, eng, noiseBuf, on = true, seq = null, step = 0, next = 0, fast = 1, skid;
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const comp = ac.createDynamicsCompressor(); comp.connect(ac.destination);
    master = ac.createGain(); master.gain.value = on ? .8 : 0; master.connect(comp);
    mus = ac.createGain(); mus.gain.value = .32; mus.connect(master);
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const f = ac.createBiquadFilter(), g = ac.createGain(), a = ac.createOscillator(), b = ac.createOscillator(); f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0; a.type = 'sawtooth'; b.type = 'square'; a.connect(f); b.connect(f); f.connect(g); g.connect(master); a.start(); b.start(); eng = { a, b, f, g };
    const n = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain(); n.buffer = noiseBuf; n.loop = true; nf.type = 'bandpass'; nf.frequency.value = 1500; nf.Q.value = 3; ng.gain.value = 0; n.connect(nf); nf.connect(ng); ng.connect(master); n.start(); skid = ng;
    setInterval(tick, 60);
  }
  function note(f, t, d, type, v, out = master, f2) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(out); o.start(t); o.stop(t + d + .02); }
  function hiss(t, d, freq, v, out = master, type = 'bandpass') { const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = noiseBuf; f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); n.connect(f); f.connect(g); g.connect(out); n.start(t, Math.random() * .5, d + .02); }
  function tick() {
    if (!seq || !on || ac.state !== 'running') return; if (next < ac.currentTime) next = ac.currentTime + .05;
    while (next < ac.currentTime + .18) {
      const s = 60 / (seq.bpm * fast) / 4, i = step % 16, bar = Math.floor(step / 16) % 4, ch = seq.chords[bar], t = next;
      if (i % 4 === 0) note(150, t, .14, 'sine', .9, mus, 45);
      if (i % 8 === 4) hiss(t, .13, 1900, .55, mus);
      if (i % 2 === 0) hiss(t, .035, 8000, i % 4 === 2 ? .32 : .14, mus, 'highpass');
      if ([0, 3, 6, 8, 11, 14].includes(i)) note(hz(seq.root - 24 + ch[0] + (i === 14 ? 7 : 0)), t, s * 1.7, 'triangle', .75, mus);
      if (i % 4 === 2) for (const c of ch) note(hz(seq.root + c), t, s * 1.1, 'square', .07, mus);
      const m = seq.mel[step % seq.mel.length]; if (m !== '.') { note(hz(seq.root + 12 + parseInt(m, 16)), t, s * 1.9, 'square', .17, mus); note(hz(seq.root + 24 + parseInt(m, 16)), t, s * 1.2, 'triangle', .1, mus); }
      step++; next += s;
    }
  }
  const FX = {
    beep: t => note(440, t, .28, 'square', .22), go: t => note(880, t, .7, 'square', .24), coin: t => { note(988, t, .08, 'square', .12); note(1319, t + .07, .25, 'square', .12); },
    box: t => [523, 659, 784, 1047].forEach((f, i) => note(f, t + i * .05, .13, 'square', .11)), ready: t => note(1175, t, .16, 'triangle', .28), boost: t => { hiss(t, .7, 900, .5); note(160, t, .55, 'sawtooth', .2, master, 620); },
    hop: t => note(230, t, .12, 'sine', .3, master, 430), spark: t => note(1500, t, .1, 'triangle', .16, master, 2300), bump: t => { note(120, t, .16, 'sine', .55, master, 55); hiss(t, .1, 500, .4); },
    hit: t => { note(520, t, .6, 'sawtooth', .22, master, 90); hiss(t, .3, 700, .5); }, shoot: t => note(320, t, .22, 'triangle', .35, master, 900), drop: t => note(600, t, .25, 'sine', .3, master, 180), bubble: t => [400, 600, 900].forEach((f, i) => note(f, t + i * .06, .18, 'sine', .22, master, f * 1.5)),
    boum: t => { hiss(t, 1.1, 420, 1.3, master, 'lowpass'); hiss(t, .25, 2200, .5); note(170, t, .8, 'sine', .9, master, 32); }, alerte: t => [880, 660, 880, 660].forEach((f, i) => note(f, t + i * .14, .13, 'square', .13)),
    storm: t => { hiss(t, 1.2, 260, 1.1, master, 'lowpass'); note(1800, t, .3, 'sawtooth', .15, master, 60); }, lap: t => [784, 988, 1175].forEach((f, i) => note(f, t + i * .09, .2, 'square', .14)), last: t => [784, 784, 988, 1175, 1568].forEach((f, i) => note(f, t + i * .1, .2, 'square', .15)),
    win: t => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => note(f, t + i * .13, .32, 'square', .16)), lose: t => [392, 370, 349, 330].forEach((f, i) => note(f, t + i * .2, .3, 'triangle', .28)), ui: t => note(700, t, .06, 'triangle', .2)
  };
  return {
    init, get on() { return on; }, set(v) { on = v; if (ac) master.gain.setTargetAtTime(v ? .8 : 0, ac.currentTime, .03); },
    play(n) { if (ac && on && ac.state === 'running') FX[n](ac.currentTime + .005); }, music(m) { seq = m; step = 0; fast = 1; next = 0; }, hurry() { fast = 1.14; },
    engine(v, load, sk) { if (!ac) return; const t = ac.currentTime, f = 46 + v * 3.3; eng.a.frequency.setTargetAtTime(f, t, .05); eng.b.frequency.setTargetAtTime(f * .502, t, .05); eng.f.frequency.setTargetAtTime(260 + v * 26 + load * 350, t, .06); eng.g.gain.setTargetAtTime(v < 0 ? 0 : .06 + load * .025, t, .08); skid.gain.setTargetAtTime(sk ? .09 : 0, t, .05); },
    pause(p) { if (ac) p ? ac.suspend() : ac.resume(); }
  };
})();
