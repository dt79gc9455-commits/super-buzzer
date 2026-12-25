/* Zinzin Aventure : les musiques et les bruitages, composés pour le jeu et fabriqués par calcul. Aucun fichier audio, aucune mélodie empruntée.
   Même système que Zinzin Party (party/js/airs.js), dans un fichier à part : changer l'un ne change jamais l'autre.
   ZAirs.fabrique(nom) est un générateur : il s'arrête souvent pour laisser le jeu respirer, puis rend les échantillons (Float32Array, mono).
   Une partition : notes « hauteur:durée » en doubles croches, « - » pour un silence. Marche aussi dans Node (test/aventure-son.test.js) et à côté du jeu, dans un « worker », pour que l'image ne ralentisse jamais. */
'use strict';
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.ZAirs = make(); })(typeof self !== 'undefined' ? self : this, () => {
  const HZ = 32000, TAU = Math.PI * 2, hz = (m) => 440 * 2 ** ((m - 69) / 12), STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const midi = (t) => { const m = /^([A-G])([#b]?)(-?\d)$/.exec(t); if (!m) throw new Error('note illisible : ' + t); return 12 * (+m[3] + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
  const KINDS = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10] }, chord = (t) => { const m = /^([A-G][#b]?)(m7|m|7)?$/.exec(t), r = midi(m[1] + '2'); return { root: r % 12, notes: KINDS[m[2] || ''].map((n) => (r + n) % 12) }; };
  const dice = (s) => () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };

  /* ---------- Instruments : (hauteur, secondes) → échantillons ---------- */
  const SIZE = 2048, table = (f, amp) => { const t = new Float32Array(SIZE + 1), n = Math.min(48, Math.floor(HZ * .45 / f)); for (let k = 1; k <= n; k++) { const a = amp(k, k * f); if (Math.abs(a) > .0015) for (let i = 0; i <= SIZE; i++) t[i] += a * Math.sin(TAU * k * i / SIZE); } return t; };
  const fade = (b, s = .006) => { const n = Math.min(b.length, Math.floor(s * HZ)); for (let i = 0; i < n; i++) b[b.length - 1 - i] *= i / n; return b; };
  // Son tenu : passe d'un timbre sombre à un timbre clair (cuivres), avec vibrato
  function held(f, d, { dark, bright, open = () => 0, att = .02, rel = .06, voices = [1], vib = 0, rate = 5.5, trem = 0, dec = 0 }) {
    const n = Math.floor((d + rel) * HZ), b = new Float32Array(n), A = table(f, dark), B = bright ? table(f, bright) : A;
    for (const v of voices) { let p = (v * 977) % 1 * SIZE; const inc = f * v * SIZE / HZ; for (let i = 0; i < n; i++) { const t = i / HZ, k = open(t, d), e = Math.min(1, t / att) * (t > d ? Math.max(0, 1 - (t - d) / rel) : 1) * (dec ? Math.exp(-t * dec) : 1) * (1 + trem * Math.sin(TAU * rate * t)); p += inc * (1 + vib * Math.min(1, t * 4) * Math.sin(TAU * rate * t)); if (p >= SIZE) p -= SIZE; const j = p | 0, x = p - j, a = A[j] + (A[j + 1] - A[j]) * x, c = B[j] + (B[j + 1] - B[j]) * x; b[i] += (a + (c - a) * k) * e / voices.length; } } return b;
  }
  // Corde pincée : un bruit bref tourne dans une boucle qui l'adoucit
  function string(f, d, { soft = .5, keep = .996, rel = .05, seed = 7 }) {
    const n = Math.floor((d + rel) * HZ), b = new Float32Array(n), r = dice(seed + Math.round(f)), L = HZ / f - .5, N = Math.floor(L), x = L - N, ex = Math.ceil(HZ / f); let y = 0, peak = 0; for (let i = 0; i < n; i++) { let e = 0; if (i < ex) { y += (r() * 2 - 1 - y) * soft; e = y; } const g = (k) => (i - k >= 0 ? b[i - k] : 0), a = g(N) * (1 - x) + g(N + 1) * x, c = g(N + 1) * (1 - x) + g(N + 2) * x; b[i] = e + keep * .5 * (a + c); peak = Math.max(peak, Math.abs(b[i])); }
    for (let i = 0; i < n; i++) { const t = i / HZ; b[i] *= Math.min(1, i / 32) * (t > d ? Math.max(0, 1 - (t - d) / rel) : 1) * .9 / peak; } return b;
  }
  // Son frappé : quelques partiels qui s'éteignent chacun à leur vitesse
  const struck = (f, d, parts, tick = 0) => { const n = Math.floor(d * HZ), b = new Float32Array(n), r = dice(3); for (const [k, a, s] of parts) { const w = TAU * f * k / HZ; if (f * k < HZ * .45) for (let i = 0; i < n; i++) b[i] += a * Math.sin(w * i) * Math.exp(-i / HZ * s) * Math.min(1, i / 40); } if (tick) for (let i = 0; i < 240; i++) b[i] += (r() * 2 - 1) * tick * (1 - i / 240); return fade(b, .03); };
  const near = (h, c, w) => Math.exp(-(((h - c) / w) ** 2)), aah = (k, h) => (near(h, 760, 190) + near(h, 1150, 230) * .75 + near(h, 2600, 420) * .22 + .05) / Math.sqrt(k);
  const VOICE = {
    uke: (f) => string(f, .55, { soft: .55, keep: .992 }), pizz: (f) => string(f, .3, { soft: .2, keep: .975, rel: .12 }), basse: (f, d) => string(f, Math.min(d, .7), { soft: .16, keep: .995, rel: .06 }),
    guitare: (f, d) => { const b = string(f, d, { soft: .6, keep: .997 }); for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * 2.6) * .7; return b; },
    acier: (f) => struck(f, .9, [[1, .62, 5], [2, .42, 6.5], [2.99, .16, 9], [4.02, .1, 13]], .05), xylo: (f) => struck(f, .4, [[1, .8, 13], [3, .28, 26], [6.1, .1, 45]], .12), marimba: (f) => struck(f, .5, [[1, .85, 10], [3.95, .2, 24], [9.2, .05, 50]], .07), cloche: (f) => struck(f, 1.3, [[1, .5, 3.4], [2.76, .24, 6], [5.4, .12, 11]], .02),
    cuivre: (f, d) => held(f, d, { dark: (k) => .9 / k ** 1.9, bright: (k) => .62 / k ** .95, open: (t, D) => Math.min(1, t / .05) * (.55 + .45 * Math.exp(-t * 7)) * (t > D ? .4 : 1), att: .022, rel: .07, voices: [1, 1.004, .9965], vib: .0035 }),
    tuba: (f, d) => held(f, d, { dark: (k) => .7 / k ** 1.05, bright: (k) => .55 / k ** .8, open: (t) => .55 * Math.exp(-t * 11), att: .025, rel: .05, dec: 1.6 }),
    orgue: (f, d) => held(f, d, { dark: (k) => ({ 1: .5, 2: .34, 3: .2, 4: .2, 6: .08, 8: .09 }[k] || 0), att: .012, rel: .05, trem: .13, vib: .003, rate: 6.6 }),
    choeur: (f, d) => held(f, d, { dark: aah, att: .13, rel: .2, voices: [1, 1.006, .9945, 1.002], vib: .006, rate: 5.1 }),
    flute: (f, d) => held(f, d, { dark: (k) => ({ 1: .74, 2: .17, 3: .06, 4: .02 }[k] || 0), att: .045, rel: .09, vib: .007, rate: 5.2 }),
    accordeon: (f, d) => held(f, d, { dark: (k) => (k < 15 ? .5 / k ** 1.05 : 0), att: .03, rel: .05, voices: [1, 1.007, .9935], vib: .002, trem: .06, rate: 6 }),
    synthe: (f, d) => held(f, d, { dark: (k) => (k % 2 ? .6 / k ** 1.25 : 0), bright: (k) => .5 / k, open: (t) => Math.exp(-t * 14), att: .004, rel: .05, dec: 3.2, voices: [1, 1.003] }),
  };
  // Batterie : (graine) → échantillons
  const noise = (d, env, { lo = 0, hi = 1, seed = 5 } = {}) => { const n = Math.floor(d * HZ), b = new Float32Array(n), r = dice(seed); let a = 0, c = 0; for (let i = 0; i < n; i++) { const w = r() * 2 - 1; a += (w - a) * hi; c += (a - c) * lo; b[i] = (a - c) * env(i / HZ); } return fade(b); }, tone = (d, f0, f1, s, v = 1, drop = 30) => { const n = Math.floor(d * HZ), b = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { const t = i / HZ; p += TAU * (f1 + (f0 - f1) * Math.exp(-t * drop)) / HZ; b[i] = Math.sin(p) * Math.exp(-t * s) * v * Math.min(1, i / 30); } return fade(b); }, plus = (...l) => { const b = new Float32Array(Math.max(...l.map((x) => x.length))); for (const x of l) for (let i = 0; i < x.length; i++) b[i] += x[i]; return b; };
  const DRUM = {
    K: () => tone(.26, 165, 48, 13, 1), S: () => plus(noise(.2, (t) => Math.exp(-t * 24) * .75, { lo: .16 }), tone(.12, 260, 180, 26, .5)), H: () => noise(.05, (t) => Math.exp(-t * 85) * .5, { lo: .75 }), O: () => noise(.22, (t) => Math.exp(-t * 16) * .4, { lo: .7 }),
    C: () => noise(.2, (t) => ((t < .03 ? Math.exp(-((t % .011) * 260)) : Math.exp(-(t - .03) * 30))) * .8, { lo: .2, hi: .55 }), W: () => struck(1150, .11, [[1, .6, 48], [1.52, .3, 60]], .1), w: () => struck(780, .13, [[1, .6, 42], [1.5, .3, 55]], .1),
    s: () => noise(.08, (t) => Math.min(1, t / .02) * Math.exp(-t * 42) * .45, { lo: .6 }), T: () => plus(noise(.16, (t) => Math.exp(-t * 26) * .22, { lo: .8 }), struck(5200, .16, [[1, .1, 24], [1.34, .1, 28], [1.71, .07, 30]])), c: () => tone(.22, 420, 330, 20, .7), g: () => tone(.3, 270, 205, 14, .8), M: () => tone(.5, 150, 98, 7, .9), X: () => noise(1.5, (t) => Math.exp(-t * 3) * .5, { lo: .5 }),
  };

  /* ---------- Partitions ---------- */
  // Accompagnements : à partir de l'accord, renvoient [pas, hauteur, durée] pour un temps fort, une pompe, un arpège…
  const up = (pc, low) => low + ((pc - low) % 12 + 12) % 12, voicing = (c, low) => c.notes.map((n) => up(n, low)).sort((a, b) => a - b);
  const bass = (pat, low = 36) => (c) => pat.map(([at, k, d]) => [at, (k === 1 ? up(c.root, low) : k === 5 ? up(c.root + 7, low - 5) : k === 8 ? up(c.root, low) + 12 : up(c.notes[1], low)), d]);
  const comp = (ats, d, low = 55) => (c) => ats.flatMap((a) => voicing(c, low).map((n) => [a, n, d])), strum = (ats, low = 60) => (c) => ats.flatMap((a, i) => { const v = voicing(c, low); return (i % 2 ? v.reverse() : v).map((n, k) => [a + k * .09, n, 2]); }), arp = (every, len, low = 72) => (c) => { const v = voicing(c, low), l = []; for (let i = 0, a = 0; a < len; i++, a += every) l.push([a, v[[0, 1, 2, 1][i % 4]] + (i % 8 > 3 ? 12 : 0), every]); return l; };
  const L = (...bars) => bars.join('|'), VIDE = (n, b = 16) => Array(n).fill(`-:${b}`).join('|');
  const AIRS = {
    // L'accueil : un départ en voyage
    accueil: { bpm: 122, bar: 16, chords: 'D|A|Bm|G|D|A|G A|D|G|D|Em|A7|G|F#m|Em A7|D',
      airs: [['cuivre', .5, 0, L('A4:3 D5:1 F#5:4 E5:2 D5:2 F#5:4', 'E5:6 C#5:2 A4:4 C#5:4', 'D5:3 F#5:1 B5:4 A5:2 F#5:2 D5:4', 'B4:3 D5:1 G5:4 F#5:2 E5:2 D5:4', 'A4:3 D5:1 F#5:4 A5:4 F#5:4', 'E5:3 F#5:1 E5:4 C#5:4 A4:4', 'B4:2 D5:2 G5:4 C#5:2 E5:2 A5:4', 'D5:8 -:4 A5:2 A5:2', 'B5:6 A5:2 G5:4 D5:4', 'A5:6 G5:2 F#5:4 D5:4', 'G5:4 F#5:2 E5:2 B4:4 E5:4', 'C#5:4 E5:4 A5:6 G5:2', 'B5:3 B5:1 A5:2 G5:2 D5:4 G5:4', 'A5:3 A5:1 F#5:2 C#5:2 A4:4 C#5:4', 'E5:2 G5:2 B5:4 A5:2 G5:2 E5:4', 'D5:8 -:2 A4:2 B4:2 C#5:2')],
        ['xylo', .3, 12, L(VIDE(8), 'G4:2 B4:2 D5:2 B4:2 G4:2 B4:2 D5:4', 'F#4:2 A4:2 D5:2 A4:2 F#4:2 A4:2 D5:4', 'E4:2 G4:2 B4:2 G4:2 E4:2 G4:2 B4:4', 'E4:2 A4:2 C#5:2 A4:2 E5:2 C#5:2 A4:4', 'G4:2 B4:2 D5:2 B4:2 G4:2 B4:2 D5:4', 'F#4:2 A4:2 C#5:2 A4:2 F#4:2 A4:2 C#5:4', 'G4:2 B4:2 E5:4 A4:2 C#5:2 E5:4', 'D5:4 A4:4 F#4:4 -:4')]],
      fond: [['basse', .95, bass([[0, 1, 3], [4, 5, 2], [6, 5, 2], [8, 1, 3], [12, 5, 2], [14, 3, 2]], 38)], ['uke', .24, strum([2, 6, 10, 14], 60)], ['choeur', .07, comp([0], 15, 55)]], bat: { K: 'x.......x..x....', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.', s: '..x...x...x...x.' } },
    // La carte : une promenade tranquille, au pas
    carte: { bpm: 98, bar: 16, swing: .14, chords: 'F|Dm|Bb|C7|F|Dm|Gm C7|F|Bb|Am|Gm|C7|Bb|F|Gm C7|F',
      airs: [['marimba', .72, 12, L('F4:2 A4:2 C5:4 A4:2 G4:2 F4:4', 'D4:2 F4:2 A4:4 F4:2 E4:2 D4:4', 'D4:2 F4:2 Bb4:4 A4:2 G4:2 F4:4', 'E4:4 G4:4 C5:4 Bb4:4', 'A4:2 C5:2 F5:4 C5:2 A4:2 F4:4', 'D4:2 F4:2 A4:2 D5:2 C5:4 A4:4', 'Bb4:4 G4:4 E4:4 G4:4', 'F4:8 -:4 C5:2 D5:2', 'F5:4 D5:4 Bb4:4 D5:4', 'E5:4 C5:4 A4:4 C5:4', 'D5:2 C5:2 Bb4:4 G4:4 Bb4:4', 'C5:4 G4:4 E4:4 -:4', 'F5:3 D5:3 Bb4:2 D5:4 F5:4', 'C5:3 A4:3 F4:2 A4:4 C5:4', 'Bb4:2 A4:2 G4:4 E4:2 G4:2 Bb4:4', 'A4:4 F4:4 -:8')],
        ['flute', .3, 0, L(VIDE(4), 'C5:8 A4:8', 'D5:8 F5:8', 'D5:8 E5:8', 'F5:12 -:4', 'D5:8 F5:8', 'E5:8 C5:8', 'D5:8 Bb4:8', 'C5:12 -:4', 'D5:8 Bb4:8', 'C5:8 F5:8', 'G5:8 E5:8', 'F5:12 -:4')]],
      fond: [['basse', .95, bass([[0, 1, 4], [6, 5, 2], [8, 1, 4], [12, 5, 3]], 41)], ['uke', .26, strum([4, 12, 14], 60)]], bat: { K: 'x.......x.......', W: '....x.......x...', s: 'x.x.x.x.x.x.x.x.', w: '..............x.' } },
    // Monde 1, Plage Mangue : tambours d'acier et ukulélé
    plage: { bpm: 116, bar: 16, swing: .05, chords: 'C|F|G|C|Am|Dm|G7|C|F|G|Em|Am|F|G|C|C7|F|C|Dm|G7|F|Em|Dm G7|C',
      airs: [['acier', .74, 0, L('G4:2 C5:3 E5:3 D5:2 C5:2 E5:4', 'F5:3 C5:3 A4:2 C5:6 -:2', 'D5:3 B4:3 G4:2 B4:2 D5:2 G5:4', 'E5:6 C5:2 G4:4 -:4', 'A4:2 C5:3 E5:3 D5:2 C5:2 E5:4', 'D5:3 F5:3 A5:2 F5:4 D5:4', 'B4:3 D5:3 F5:2 D5:2 B4:2 G4:4', 'C5:8 -:4 E5:2 G5:2', 'A5:3 A5:3 F5:2 C5:4 F5:4', 'G5:3 G5:3 D5:2 B4:4 D5:4', 'G5:3 E5:3 B4:2 E5:4 G5:4', 'E5:6 C5:2 A4:4 -:4', 'F5:2 F5:2 A5:4 F5:2 C5:2 A4:4', 'D5:2 D5:2 G5:4 D5:2 B4:2 G4:4', 'E5:3 G5:3 E5:2 C5:4 E5:4', 'C5:6 -:2 E5:2 G5:2 Bb5:4', VIDE(4), 'A5:3 F5:3 C5:2 A4:2 C5:2 F5:4', 'G5:3 E5:3 B4:2 G4:2 B4:2 E5:4', 'F5:2 D5:2 A4:4 B4:2 D5:2 F5:4', 'E5:4 C5:4 -:4 E4:2 F4:2')],
        ['marimba', .5, 12, L(VIDE(16), 'A4:3 C5:3 F5:2 E5:2 F5:2 C5:4', 'G4:3 C5:3 E5:2 D5:2 E5:2 C5:4', 'F4:3 A4:3 D5:2 C5:2 D5:2 A4:4', 'G4:3 B4:3 D5:2 F5:2 D5:2 B4:4', VIDE(4))]],
      fond: [['basse', .95, bass([[0, 1, 3], [3, 5, 3], [6, 8, 2], [8, 1, 3], [11, 5, 3], [14, 3, 2]], 36)], ['uke', .3, strum([2, 5, 8, 11, 14], 60)]], bat: { K: 'x.......x.......', s: 'xxx.xxx.xxx.xxx.', c: '...x..x....x..x.', W: 'x..x..x...x.x...', C: '............x...' } },
    // Monde 2, Glacier Menthe : des clochettes qui scintillent, une valse qui glisse
    glacier: { bpm: 168, bar: 12, chords: 'G|G|D|D|Em|Em|C|D|G|G|Bm|Bm|C|Am|D7|G|C|C|G|G|Am|Am|D|D7|C|C|Bm|Em|Am|D7|G|G',
      airs: [['cloche', .5, 0, L('D5:4 G5:4 B5:4', 'A5:6 G5:2 D5:4', 'F#5:4 A5:4 D5:4', 'F#5:8 -:4', 'E5:4 G5:4 B5:4', 'A5:6 G5:2 E5:4', 'C5:4 E5:4 G5:4', 'F#5:8 A5:4', 'B5:4 G5:4 D5:4', 'G5:6 A5:2 B5:4', 'D5:4 F#5:4 B5:4', 'A5:8 F#5:4', 'G5:4 E5:4 C5:4', 'E5:4 C5:4 A4:4', 'D5:4 F#5:4 C5:4', 'B4:8 -:4', VIDE(8, 12), 'E5:4 G5:4 C6:4', 'B5:6 A5:2 G5:4', 'F#5:4 D5:4 B4:4', 'E5:8 G5:4', 'C5:4 E5:4 A5:4', 'F#5:4 D5:4 C5:4', 'B4:4 D5:4 G5:4', 'G5:8 -:4')],
        ['flute', .5, 0, L(VIDE(16, 12), 'E5:8 G5:4', 'C5:8 E5:4', 'D5:8 B4:4', 'G4:12', 'C5:8 E5:4', 'A4:8 C5:4', 'D5:8 F#5:4', 'A5:12', 'G5:8 E5:4', 'C5:12', 'D5:8 F#5:4', 'G5:8 E5:4', 'E5:8 C5:4', 'D5:8 A4:4', 'B4:12', 'G4:8 -:4')]],
      fond: [['basse', .8, (c) => [[0, up(c.root, 40), 6]]], ['pizz', .4, comp([4, 8], 2, 60)], ['choeur', .12, comp([0], 12, 55)]], bat: { K: 'x...........', T: 'x.x.x.x.x.x.', s: '....x...x...' } },
    // Monde 3, Nuit Foraine : un accordéon qui tourne et fait des grimaces
    foire: { bpm: 138, bar: 16, swing: .08, chords: 'Gm|Gm|D7|D7|Cm|Gm|A7|D7|Gm|Gm|D7|D7|Cm|Gm|D7|Gm|Bb|F|Cm|Gm|Eb|Bb|A7|D7',
      airs: [['accordeon', .5, 0, L('G4:2 Bb4:2 D5:2 Bb4:2 G5:4 D5:4', 'F5:2 Eb5:2 D5:2 C#5:2 D5:4 Bb4:4', 'A4:2 C5:2 F#5:2 C5:2 A5:4 F#5:4', 'G5:2 F#5:2 Eb5:2 C5:2 A4:4 D4:4', 'C5:2 Eb5:2 G5:2 Eb5:2 C5:4 Eb5:4', 'D5:2 Bb4:2 G4:2 Bb4:2 D5:4 G5:4', 'C#5:2 E5:2 G5:2 E5:2 A5:4 G5:4', 'F#5:4 D5:4 A4:4 -:4', 'G4:2 Bb4:2 D5:2 Bb4:2 G5:4 D5:4', 'F5:2 Eb5:2 D5:2 C#5:2 D5:4 G5:4', 'A5:2 F#5:2 C5:2 F#5:2 A5:4 C6:4', 'Bb5:2 A5:2 F#5:2 Eb5:2 D5:4 C5:4', 'Eb5:4 G5:2 Eb5:2 C5:4 G4:4', 'D5:4 G5:2 D5:2 Bb4:4 G4:4', 'F#4:2 A4:2 C5:2 Eb5:2 D5:2 C5:2 A4:2 F#4:2', 'G4:4 D4:4 G4:4 -:4', VIDE(8))],
        ['orgue', .5, 0, L(VIDE(16), 'F5:6 D5:2 Bb4:4 D5:4', 'C5:6 A4:2 F4:4 A4:4', 'Eb5:6 C5:2 G4:4 C5:4', 'D5:6 Bb4:2 G4:4 Bb4:4', 'G5:4 Eb5:4 Bb4:4 Eb5:4', 'F5:4 D5:4 Bb4:4 D5:4', 'E5:2 G5:2 C#5:4 A4:4 C#5:4', 'D5:2 Eb5:2 F#5:2 A5:2 D6:4 -:4')]],
      fond: [['tuba', .5, bass([[0, 1, 3], [4, 5, 3], [8, 1, 3], [12, 5, 3]], 41)], ['accordeon', .09, comp([2, 6, 10, 14], 1.4, 57)]], bat: { K: 'x...x...x...x...', H: '..x...x...x...x.', S: '....x.......x...', W: '..........x..x..', T: 'x.......x.......' } },
    // Monde 4, Volcan Grenadine : guitare qui gronde, enclumes
    volcan: { bpm: 126, bar: 16, chords: 'Dm|Dm|Eb|Dm|Gm|Dm|Eb|A7|Dm|Dm|Eb|Dm|Bb|C|Dm|Dm|F|C|Gm|Dm|Bb|Gm|Eb|A7',
      airs: [['guitare', .42, 0, L('D4:2 D4:2 F4:2 D4:2 A4:4 G4:2 F4:2', 'D4:2 D4:2 F4:2 D4:2 C5:4 A4:4', 'Eb4:2 Eb4:2 G4:2 Bb4:2 Eb5:4 Bb4:4', 'A4:2 G4:2 F4:2 E4:2 D4:4 -:4', 'G4:2 G4:2 Bb4:2 G4:2 D5:4 Bb4:4', 'A4:2 A4:2 F4:2 A4:2 D5:4 A4:4', 'G4:2 Bb4:2 Eb5:2 Bb4:2 G4:4 Eb4:4', 'E4:4 G4:4 C#5:4 A4:4', 'D5:3 D5:3 A4:2 F4:4 A4:4', 'D5:3 F5:3 D5:2 A4:4 F4:4', 'Eb5:3 Eb5:3 Bb4:2 G4:4 Bb4:4', 'A4:3 F4:3 E4:2 D4:4 -:4', 'Bb4:4 D5:4 F5:4 D5:4', 'C5:4 E5:4 G5:4 E5:4', 'F5:2 E5:2 D5:2 A4:2 F4:2 A4:2 D5:4', 'D5:8 -:8', VIDE(8))],
        ['cuivre', .5, 0, L(VIDE(16), 'F5:6 C5:2 A4:4 C5:4', 'E5:6 C5:2 G4:4 C5:4', 'D5:6 Bb4:2 G4:4 Bb4:4', 'A4:8 D5:4 F5:4', 'F5:3 F5:3 D5:2 Bb4:4 D5:4', 'D5:3 D5:3 Bb4:2 G4:4 Bb4:4', 'G5:4 Eb5:4 Bb4:4 Eb5:4', 'E5:4 C#5:4 A4:4 -:4')]],
      fond: [['tuba', .5, bass([[0, 1, 2], [3, 1, 1], [6, 1, 2], [8, 5, 2], [11, 1, 1], [14, 5, 2]], 38)], ['guitare', .11, comp([0, 6, 12], 1.6, 50)]], bat: { K: 'x..x....x..x....', S: '....x.......x...', W: 'x.....x.....x...', H: '..x...x...x...x.', g: '..............xx' } },
    // Monde 5, Jungle Tambour : à 100 temps par minute, comme les plateformes ; le quatrième temps est plus fort (il prévient)
    jungle: { bpm: 100, bar: 16, chords: 'Am|Am|C|G|Am|Am|F|Em|Am|C|D|Am|F|G|Am|Am|C|G|Dm|Am|C|G|F G|Am',
      airs: [['marimba', .8, 12, L('A4:2 C5:1 C5:1 E5:2 D5:2 C5:2 A4:2 G4:4', 'A4:2 C5:1 C5:1 E5:2 G5:2 E5:4 -:4', 'G4:2 C5:1 C5:1 E5:2 D5:2 C5:2 G4:2 E4:4', 'D5:2 B4:2 G4:4 B4:2 D5:2 -:4', 'A4:2 C5:1 C5:1 E5:2 D5:2 C5:2 A4:2 G4:4', 'A4:2 E5:2 A5:2 G5:2 E5:4 -:4', 'F5:2 C5:2 A4:2 C5:2 F5:4 A5:4', 'G5:2 E5:2 B4:4 E4:4 -:4', 'E5:3 E5:1 C5:2 A4:2 C5:2 E5:2 A5:4', 'G5:3 G5:1 E5:2 C5:2 G4:4 C5:4', 'F#5:3 F#5:1 D5:2 A4:2 D5:4 F#5:4', 'E5:2 D5:2 C5:2 B4:2 A4:4 -:4', 'A4:2 C5:2 F5:4 C5:2 A4:2 F4:4', 'B4:2 D5:2 G5:4 D5:2 B4:2 G4:4', 'E5:2 D5:2 C5:2 A4:2 C5:2 D5:2 E5:4', 'A4:8 -:8', VIDE(8))],
        ['flute', .62, 0, L(VIDE(16), 'E5:6 D5:2 C5:4 G4:4', 'D5:6 B4:2 G4:8', 'F5:6 E5:2 D5:4 A4:4', 'C5:6 B4:2 A4:8', 'E5:4 G5:4 C6:4 G5:4', 'B5:6 A5:2 G5:4 D5:4', 'A5:4 F5:4 B4:4 D5:4', 'C5:4 B4:4 A4:8')]],
      fond: [['basse', 1, bass([[0, 1, 3], [4, 1, 2], [7, 5, 1], [8, 1, 3], [12, 5, 3]], 40)], ['pizz', .2, comp([2, 6, 10], 1.5, 60)]], bat: { M: 'x...x...x...x...', c: '..x...x..xx.....', g: '......x....x..x.', K: '............x...', s: 'x.x.x.x.x.x.x.x.', C: '............x...', W: '..x..x....x.....' } },
    // Monde 6, Planète Bonbon : des bulles de synthé, légères
    bonbon: { bpm: 132, bar: 16, swing: .1, chords: 'E|C#m|A|B7|E|C#m|F#m B7|E|A|E|F#m|B7|A|G#m|F#m B7|E|C#m|G#m|A|E|C#m|G#m|F#7|B7',
      airs: [['synthe', .55, 0, L('E5:2 G#5:2 B5:4 G#5:2 F#5:2 E5:4', 'C#5:2 E5:2 G#5:4 E5:2 D#5:2 C#5:4', 'A4:2 C#5:2 E5:4 A5:4 E5:4', 'F#5:2 D#5:2 B4:4 D#5:4 -:4', 'E5:2 G#5:2 B5:4 C#6:2 B5:2 G#5:4', 'G#5:2 E5:2 C#5:4 E5:2 G#5:2 C#6:4', 'A5:2 F#5:2 C#5:4 D#5:2 F#5:2 A5:4', 'G#5:4 E5:4 -:8', 'C#6:3 A5:3 E5:2 A5:4 C#6:4', 'B5:3 G#5:3 E5:2 G#5:4 B5:4', 'A5:3 F#5:3 C#5:2 F#5:4 A5:4', 'F#5:4 D#5:4 B4:4 -:4', 'E5:2 A5:2 C#6:2 A5:2 E5:4 A5:4', 'D#5:2 G#5:2 B5:2 G#5:2 D#5:4 G#5:4', 'C#5:2 F#5:2 A5:4 B5:2 A5:2 F#5:4', 'E5:8 -:8', VIDE(8))],
        ['cloche', .4, 12, L(VIDE(16), 'G#4:6 E4:2 C#5:4 G#4:4', 'B4:6 G#4:2 D#4:8', 'A4:6 C#5:2 E5:4 C#5:4', 'B4:12 -:4', 'E5:6 C#5:2 G#4:4 C#5:4', 'D#5:6 B4:2 G#4:8', 'C#5:4 E5:4 A#4:4 C#5:4', 'B4:4 D#5:4 F#5:4 A5:4')]],
      fond: [['basse', .85, bass([[0, 1, 2], [3, 8, 1], [4, 1, 2], [8, 5, 2], [11, 8, 1], [12, 1, 2], [14, 3, 2]], 38)], ['synthe', .1, arp(1, 16, 64)], ['pizz', .22, comp([4, 12], 1.5, 60)]], bat: { K: 'x...x...x...x...', C: '....x.......x...', T: '..x...x...x...x.', H: 'x.x.x.x.x.x.x.xx' } },
    // La salle secrète : à pas de loup
    grotte: { bpm: 92, bar: 16, swing: .16, chords: 'Em|Em|C|B7|Em|Em|Am B7|Em|Am|Em|F#7|B7|C|G|Am B7|Em',
      airs: [['pizz', .85, 12, L('E4:2 G4:2 B4:4 A#4:2 B4:2 G4:4', 'E4:2 G4:2 B4:2 D5:2 C5:4 B4:4', 'G4:2 E4:2 C4:4 E4:2 G4:2 C5:4', 'B4:4 A4:2 F#4:2 D#4:4 -:4', 'E4:2 G4:2 B4:4 A#4:2 B4:2 E5:4', 'D5:2 B4:2 G4:4 E4:4 G4:4', 'C5:2 A4:2 E4:4 F#4:2 A4:2 D#5:4', 'E5:4 B4:4 -:8', 'C5:3 C5:1 A4:4 E4:4 A4:4', 'B4:3 B4:1 G4:4 E4:8', 'A#4:3 A#4:1 C#5:4 E5:4 C#5:4', 'D#5:4 B4:4 F#4:8', 'E5:2 C5:2 G4:4 C5:4 E5:4', 'D5:2 B4:2 G4:4 B4:4 D5:4', 'C5:2 A4:2 E4:4 D#4:2 F#4:2 A4:4', 'G4:4 E4:4 -:8')],
        ['cloche', .24, 24, L('-:16', '-:12 E4:4', '-:16', '-:8 D#4:4 F#4:4', '-:16', '-:12 G4:4', '-:16', '-:8 B4:4 E4:4', '-:16', '-:8 G4:4 B4:4', '-:16', '-:8 F#4:4 D#4:4', '-:16', '-:8 D4:4 G4:4', '-:16', '-:8 B4:4 E4:4')]],
      fond: [['basse', 1, bass([[0, 1, 3], [6, 5, 2], [8, 1, 3]], 40)], ['choeur', .1, comp([0], 15, 52)]], bat: { w: '....x.......x...', W: '......x.......x.', s: 'x...x...x...x...', T: '..........x.....' } },
    // Les forteresses : marche lourde, à 100 temps par minute
    forteresse: { bpm: 100, bar: 16, chords: 'Cm|Cm|Db|Cm|Fm|Cm|Db|G7|Ab|Bb|Cm|Cm|Ab|Fm|G|G7',
      airs: [['tuba', .8, 12, L('C3:3 C3:1 Eb3:4 G3:4 F#3:2 G3:2', 'Eb3:4 C3:4 G2:4 C3:4', 'Db3:3 Db3:1 F3:4 Ab3:4 F3:4', 'G3:4 Eb3:4 C3:8', 'F3:3 F3:1 Ab3:4 C4:4 Ab3:4', 'G3:4 Eb3:4 C3:4 Eb3:4', 'F3:2 Ab3:2 Db4:4 C4:2 Ab3:2 F3:4', 'D3:4 F3:4 B3:4 G3:4', VIDE(8))],
        ['cuivre', .5, 0, L(VIDE(8), 'C5:6 Bb4:2 Ab4:4 C5:4', 'D5:6 C5:2 Bb4:4 D5:4', 'Eb5:4 D5:2 C5:2 G4:4 C5:4', 'Eb5:8 G5:8', 'Ab5:6 G5:2 Eb5:4 C5:4', 'F5:6 Eb5:2 C5:4 Ab4:4', 'B4:4 D5:4 G5:4 F5:4', 'D5:4 B4:4 G4:4 -:4')]],
      fond: [['basse', .9, bass([[0, 1, 2], [4, 1, 2], [8, 1, 2], [12, 5, 2], [14, 1, 2]], 36)], ['choeur', .2, comp([0], 15, 52)]], bat: { M: 'x.......x.......', S: '....x.......x.xx', K: 'x...x...x...x...', W: '..............x.', H: '..x...x...x...x.' } },
    // Les combats : 100 temps par minute, mais tout court en doubles croches
    combat: { bpm: 100, bar: 16, chords: 'Em|Em|C|D|Em|Em|Am|B7|G|D|Am|Em|C|D|B|B7',
      airs: [['cuivre', .6, 0, L('E5:1 E5:1 -:1 E5:1 G5:2 F#5:1 E5:1 B4:2 D5:2 E5:4', 'E5:1 E5:1 -:1 E5:1 G5:2 A5:1 G5:1 B5:4 G5:4', 'C5:1 C5:1 -:1 C5:1 E5:2 D5:1 C5:1 G4:2 C5:2 E5:4', 'D5:1 D5:1 -:1 D5:1 F#5:2 A5:2 F#5:4 D5:4', 'E5:1 E5:1 -:1 E5:1 G5:2 F#5:1 E5:1 B4:2 D5:2 E5:4', 'G5:2 F#5:2 E5:2 D5:2 E5:4 B4:4', 'A4:2 C5:2 E5:2 C5:2 A5:4 E5:4', 'F#5:2 D#5:2 B4:2 D#5:2 F#5:4 -:4', 'G5:3 G5:3 D5:2 B4:4 D5:4', 'F#5:3 F#5:3 D5:2 A4:4 D5:4', 'E5:3 E5:3 C5:2 A4:4 C5:4', 'B4:2 E5:2 G5:4 E5:8', 'E5:2 G5:2 C6:4 G5:4 E5:4', 'D5:2 F#5:2 A5:4 F#5:4 D5:4', 'D#5:2 F#5:2 B5:4 F#5:2 D#5:2 B4:4', 'A5:2 F#5:2 D#5:2 F#5:2 B4:4 -:4')],
        ['guitare', .24, 0, L('E4:1 E4:1 E4:1 E4:1 G4:2 E4:2 E4:1 E4:1 E4:1 E4:1 D4:2 B3:2', 'E4:1 E4:1 E4:1 E4:1 G4:2 E4:2 E4:1 E4:1 E4:1 E4:1 D4:2 B3:2', 'C4:1 C4:1 C4:1 C4:1 E4:2 C4:2 C4:1 C4:1 C4:1 C4:1 G4:2 E4:2', 'D4:1 D4:1 D4:1 D4:1 F#4:2 D4:2 D4:1 D4:1 D4:1 D4:1 A4:2 F#4:2', 'E4:1 E4:1 E4:1 E4:1 G4:2 E4:2 E4:1 E4:1 E4:1 E4:1 D4:2 B3:2', 'E4:1 E4:1 E4:1 E4:1 G4:2 E4:2 E4:1 E4:1 E4:1 E4:1 D4:2 B3:2', 'A3:1 A3:1 A3:1 A3:1 C4:2 A3:2 A3:1 A3:1 A3:1 A3:1 E4:2 C4:2', 'B3:1 B3:1 B3:1 B3:1 D#4:2 B3:2 B3:1 B3:1 B3:1 B3:1 F#4:2 D#4:2', 'G4:4 D4:4 G4:4 B4:4', 'F#4:4 D4:4 A4:4 F#4:4', 'E4:4 C4:4 A4:4 E4:4', 'G4:4 E4:4 B4:4 G4:4', 'E4:4 C4:4 G4:4 E4:4', 'F#4:4 D4:4 A4:4 F#4:4', 'D#4:4 B3:4 F#4:4 D#4:4', 'B3:2 D#4:2 F#4:2 A4:2 B4:4 -:4')]],
      fond: [['basse', .9, bass([[0, 1, 1], [1, 1, 1], [2, 8, 1], [3, 1, 1], [4, 1, 1], [5, 1, 1], [6, 8, 1], [7, 1, 1], [8, 1, 1], [9, 1, 1], [10, 8, 1], [11, 1, 1], [12, 5, 1], [13, 5, 1], [14, 3, 1], [15, 3, 1]], 40)]], bat: { K: 'x.x.x.x.x.x.x.x.', S: '..x...x...x...x.', H: 'xxxxxxxxxxxxxxxx', M: 'x.......x.......' } },
    // Le dernier combat, contre la Cuillère-Fusée ; il accélère à chaque coup
    final: { bpm: 144, bar: 16, chords: 'Dm|Bb|C|A7|Dm|Bb|Gm|A7|F|C|Dm|Am|Bb|F|Gm|A7|Dm|Dm|Gm|Dm|Bb|C|A|A7',
      airs: [['cuivre', .72, 0, L('D5:3 A4:3 D5:2 F5:4 E5:2 D5:2', 'F5:3 D5:3 F5:2 Bb5:4 A5:2 F5:2', 'G5:3 E5:3 G5:2 C6:4 Bb5:2 G5:2', 'A5:6 G5:2 E5:4 C#5:4', 'D5:3 A4:3 D5:2 F5:4 A5:4', 'Bb5:3 F5:3 D5:2 F5:4 Bb5:4', 'G5:3 D5:3 Bb4:2 D5:4 G5:4', 'E5:4 C#5:4 A4:4 -:4', 'A5:8 F5:4 C5:4', 'G5:8 E5:4 C5:4', 'F5:8 D5:4 A4:4', 'E5:8 C5:4 A4:4', 'D5:4 F5:4 Bb5:4 F5:4', 'C5:4 F5:4 A5:4 F5:4', 'Bb4:4 D5:4 G5:4 Bb5:4', 'A5:4 G5:4 E5:4 C#5:4', VIDE(4), 'D5:3 F5:3 Bb5:2 F5:4 D5:4', 'E5:3 G5:3 C6:2 G5:4 E5:4', 'C#5:3 E5:3 A5:2 E5:4 C#5:4', 'E5:2 G5:2 A5:2 C#6:2 E6:4 -:4')],
        ['synthe', .42, 0, L(VIDE(16), 'D5:2 F5:2 A5:2 F5:2 D6:2 A5:2 F5:2 A5:2', 'D5:2 F5:2 A5:2 F5:2 E6:2 D6:2 A5:2 F5:2', 'G5:2 Bb5:2 D6:2 Bb5:2 G5:2 D5:2 G5:2 Bb5:2', 'A5:2 F5:2 D5:2 F5:2 A5:4 -:4', VIDE(4))]],
      fond: [['tuba', .42, bass([[0, 1, 2], [2, 1, 1], [4, 8, 2], [6, 1, 2], [8, 1, 2], [10, 1, 1], [12, 5, 2], [14, 8, 2]], 38)], ['choeur', .2, comp([0], 15, 55)], ['guitare', .09, comp([0, 3, 6, 10, 12], 1.4, 50)]], bat: { K: 'x..x..x.x..x..x.', S: '....x.......x.xx', H: 'x.x.x.x.x.x.x.x.', M: 'x.......x.......' } },
    // Niveau réussi : jouée une fois
    reussi: { bpm: 138, bar: 16, once: true, chords: 'F|G|C|C|C',
      airs: [['cuivre', .7, 0, 'C5:2 F5:2 A5:4 F5:2 A5:2 C6:4|B5:2 G5:2 D5:4 G5:2 B5:2 D6:4|E6:3 C6:3 G5:2 C6:8|-:16|-:16'], ['cloche', .4, 12, '-:16|-:16|C5:2 E5:2 G5:2 C6:2 E6:8|-:16|-:16'], ['cuivre', .4, 0, 'A4:4 C5:4 A4:4 F5:4|G4:4 B4:4 B4:4 G5:4|G5:3 E5:3 E5:2 E5:8|-:16|-:16']],
      fond: [['tuba', .45, bass([[0, 1, 4], [4, 5, 4], [8, 1, 4], [12, 5, 4]], 36)]], bat: { S: 'x..x..xxx..x..xx', K: 'x.......x.......' } },
    // La fin de l'aventure : tous les amis sont libres
    fin: { bpm: 108, bar: 16, chords: 'C|G|Am|Em|F|C|Dm|G7|C|G|Am|Em|F|G|C|C|F|G|Em|Am|Dm|G7|C|C7',
      airs: [['cuivre', .5, 0, L('E5:6 D5:2 C5:4 G4:4', 'D5:6 B4:2 G4:4 B4:4', 'C5:6 E5:2 A5:4 E5:4', 'G5:8 E5:4 B4:4', 'A4:4 C5:4 F5:4 A5:4', 'G5:6 E5:2 C5:8', 'F5:4 D5:4 A4:4 D5:4', 'B4:4 D5:4 F5:4 -:4', 'E5:6 D5:2 C5:4 E5:4', 'G5:6 D5:2 B4:4 D5:4', 'E5:6 C5:2 A4:4 C5:4', 'B4:4 E5:4 G5:8', 'A5:4 F5:4 C6:4 A5:4', 'B5:4 G5:4 D6:4 B5:4', 'C6:12 G5:4', 'E5:8 -:8', VIDE(8))],
        ['flute', .6, 12, L(VIDE(16), 'A4:4 C5:4 F5:6 E5:2', 'D5:4 B4:4 G4:8', 'G4:4 B4:4 E5:6 D5:2', 'C5:4 E5:4 A4:8', 'F4:4 A4:4 D5:6 C5:2', 'B4:4 D5:4 F5:4 D5:4', 'E5:8 C5:8', 'G4:4 Bb4:4 C5:8')],
        ['cloche', .22, 12, L(VIDE(8), 'C5:4 E5:4 G5:4 E5:4', 'B4:4 D5:4 G5:4 D5:4', 'A4:4 C5:4 E5:4 C5:4', 'G4:4 B4:4 E5:4 B4:4', 'F4:4 A4:4 C5:4 A4:4', 'G4:4 B4:4 D5:4 B4:4', 'C5:4 E5:4 G5:4 C6:4', 'G5:4 E5:4 C5:4 -:4', VIDE(8))]],
      fond: [['basse', .9, bass([[0, 1, 4], [6, 5, 2], [8, 1, 4], [12, 5, 3]], 36)], ['uke', .22, strum([0, 4, 8, 12, 14], 60)], ['choeur', .16, comp([0], 15, 55)]], bat: { K: 'x.......x.x.....', S: '....x.......x...', T: 'x.x.x.x.x.x.x.x.' } },
  };

  /* ---------- Bruitages : une liste de [départ en secondes, instrument, hauteur, durée, force] ---------- */
  const line = (inst, gap, notes, d = .2, v = .5, de = 0) => notes.split(' ').map((n, i) => [de + i * gap, inst, n, d, v]), hit = (k, at = 0, v = .7) => [at, k, null, 0, v];
  const sweep = (d, a, b, v, s = 3, drop = 9) => tone(d, a, b, s, v, drop), vent = (d, v, lo, hi, forme) => noise(d, (t) => v * forme(t / d), { lo, hi }), cloche = (t) => Math.sin(Math.PI * Math.min(1, t)), raw = (f) => ({ raw: f });
  const plop = (f0, f1, d, v, s = 9) => tone(d, f0, f1, s, v, 18);
  const BRUITS = {
    // le Zinzin
    saut: raw(() => plus(sweep(.2, 290, 640, .42, 11, 14), vent(.12, .1, .3, .6, (t) => 1 - t))), double: raw(() => plus(sweep(.26, 420, 1050, .4, 8, 12), vent(.24, .2, .3, .7, (t) => 1 - t))), mur: raw(() => plus(sweep(.18, 380, 820, .38, 11, 16), DRUM.w().map((x) => x * .3))), vrille: raw(() => vent(.34, .5, .25, .45, (t) => cloche(t) * (.6 + .4 * Math.sin(t * 26)))), plongeon: raw(() => plus(sweep(.3, 900, 230, .3, 4, 6), vent(.3, .22, .2, .5, (t) => t))),
    plouf: raw(() => plus(sweep(.3, 170, 46, .85, 11, 22), vent(.2, .4, .05, .35, (t) => (1 - t) ** 3))), onde: raw(() => plus(sweep(.5, 130, 38, .9, 6, 14), vent(.4, .45, .04, .25, (t) => (1 - t) ** 2))), sol: raw(() => plus(sweep(.1, 170, 85, .3, 26), vent(.07, .16, .1, .4, (t) => 1 - t))), pas: raw(() => vent(.05, .2, .2, .5, (t) => (1 - t) ** 2)),
    // ce qu'on ramasse
    piece: line('cloche', .06, 'E6 A6', .3, .34), clochette: [...line('cloche', .085, 'G5 B5 D6 G6', .6, .42), hit('T', .3, .5)], coeur: line('marimba', .08, 'C5 F5 A5 C6', .3, .55), coffre: [hit('w', 0, .5), hit('W', .07, .4), ...line('xylo', .06, 'C5 E5 G5 C6', .25, .42, .14)], pouvoir: [...line('synthe', .055, 'C5 G5 E5 C6 G5 E6', .14, .32), ...line('cloche', .07, 'C6 E6 G6', .5, .28, .34)], lanterne: [hit('X', 0, .16), ...line('cloche', .11, 'A5 C#6 E6', .6, .36, .05)],
    // ce qu'on casse, ce qu'on touche
    caisse: [hit('w', 0, .8), hit('W', .03, .6), hit('C', .02, .5), hit('w', .09, .4)], fer: raw(() => plus(struck(410, .7, [[1, .4, 7], [2.41, .3, 9], [3.93, .22, 12], [6.2, .12, 18]], .3), sweep(.3, 150, 50, .6, 11, 20))), refuse: raw(() => struck(620, .22, [[1, .3, 22], [2.41, .22, 26], [3.93, .12, 34]], .15)), tete: raw(() => plus(sweep(.09, 230, 120, .4, 26), DRUM.w().map((x) => x * .25))), tambour: raw(() => plus(sweep(.34, 150, 420, .6, 7, 8), DRUM.g().map((x) => x * .5))), tambourfort: raw(() => plus(sweep(.44, 150, 640, .62, 5.5, 7), DRUM.M().slice(0, Math.floor(.4 * HZ)).map((x) => x * .55))), bouton: [hit('W', 0, .7), hit('K', .02, .5), ...line('marimba', .1, 'G4 C5', .2, .45, .12)], craque: raw(() => vent(.12, .5, .25, .5, (t) => (1 - t) * (.5 + .5 * Math.sin(t * 90) ** 2))),
    battu: raw(() => plus(sweep(.2, 620, 150, .5, 9, 15), vent(.12, .3, .1, .5, (t) => (1 - t) ** 2))), aie: raw(() => plus(sweep(.3, 520, 200, .42, 6, 8), sweep(.3, 392, 150, .3, 6, 8))), pouvoirperdu: line('synthe', .08, 'G5 E5 C5 A4', .13, .4), trou: raw(() => sweep(.7, 780, 110, .42, 2.2, 3.2)), perdu: line('tuba', .17, 'E3 Eb3 D3 C3', .2, .6), toboggan: raw(() => plus(sweep(.5, 640, 180, .32, 2.6, 4), vent(.5, .24, .12, .35, cloche))),
    // les pouvoirs
    ruee: raw(() => vent(.42, .75, .06, .45, (t) => Math.min(1, t * 9) * (1 - t))), goutte: raw(() => plop(300, 620, .14, .4)), colle: raw(() => plus(plop(210, 130, .12, .4), vent(.1, .16, .1, .3, (t) => 1 - t))), bulle: raw(() => plus(sweep(.34, 240, 820, .4, 5, 7), sweep(.34, 243, 1240, .12, 6, 7))), eclate: raw(() => plus(plop(1300, 300, .09, .5, 24), vent(.06, .35, .3, .8, (t) => (1 - t) ** 2))), balle: raw(() => sweep(.13, 330, 560, .42, 14, 20)), rebond: raw(() => plus(sweep(.12, 240, 400, .4, 20, 24), DRUM.c().slice(0, 3000).map((x) => x * .2))),
    // l'eau, les cordes
    plonge: raw(() => plus(vent(.45, .55, .06, .4, (t) => Math.min(1, t * 12) * (1 - t) ** 1.6), plop(420, 160, .16, .3))), brasse: raw(() => plus(vent(.2, .2, .05, .28, cloche), plop(220, 380, .1, .2))), corde: [hit('w', 0, .4), hit('s', .02, .5)], crue: raw(() => vent(1.6, .6, .02, .2, (t) => cloche(t))),
    // le gong de fin, et les menus
    gong: raw(() => struck(116, 2.4, [[1, .5, 1.5], [1.52, .3, 1.9], [2.03, .26, 2.3], [2.71, .2, 3], [3.6, .14, 4], [5.1, .08, 6]], .2)), clic: line('marimba', .05, 'G5 C6', .1, .32), choix: line('xylo', .06, 'E5 G5 C6', .2, .42), marche: [hit('w', 0, .22)], niveau: [...line('cloche', .07, 'C6 G6', .3, .3), hit('K', 0, .4)],
  };

  /* ---------- Mélange ---------- */
  const seconds = (n) => { const a = AIRS[n]; return a.chords.split('|').length * a.bar * 15 / a.bpm; };
  function score(name) { // toutes les notes d'un air : [pas, instrument, hauteur, pas de durée, force]
    const A = AIRS[name], chords = A.chords.split('|'), out = [];
    for (const [inst, v, oct, text] of A.airs) { const bars = text.split('|'); if (bars.length !== chords.length) throw new Error(`${name}, ${inst} : ${bars.length} mesures au lieu de ${chords.length}`); bars.forEach((bar, m) => { let at = 0; for (const t of bar.trim().split(/\s+/)) { const [n, d] = t.split(':'); if (n !== '-') out.push([m * A.bar + at, inst, midi(n) + oct, +d, v * (at % 4 ? .88 : 1)]); at += +d; } if (at !== A.bar) throw new Error(`${name}, ${inst}, mesure ${m + 1} : ${at} pas au lieu de ${A.bar}`); }); }
    chords.forEach((bar, m) => { const l = bar.split(' ').map(chord), half = A.bar / l.length, end = A.once && m === chords.length - 1; if (end) return;
      for (const [inst, v, f] of A.fond) l.forEach((c, k) => { for (const [at, n, d] of f(c)) if (at >= k * half && at < (k + 1) * half) out.push([m * A.bar + at, inst, n, Math.min(d, (k + 1) * half - at + (l.length > 1 ? 0 : 1)), v]); else if (at < k * half && at + d > k * half && d > half) out.push([m * A.bar + k * half, inst, n, half - 1, v]); });
      for (const k in A.bat) [...A.bat[k]].forEach((x, i) => { if (x === 'x') out.push([m * A.bar + i, k, null, 0, { K: .8, S: .5, C: .42, H: .22, O: .2, M: .6, X: .3 }[k] || .34]); }); if (!A.once && (m + 1) % 8 === 0 && A.bar === 16) for (const [i, k] of [[12, 'g'], [13, 'c'], [14, 'c'], [15, 'g']]) out.push([m * A.bar + i, k, null, 0, .4]); });
    return out;
  }
  const WET = { basse: .05, tuba: .12, K: 0, H: .1, s: .1, choeur: .5, cloche: .45, cuivre: .3, orgue: .3 };
  function* fabrique(name) {
    const A = AIRS[name], X = BRUITS[name]; if (X) { let b; if (X.raw) b = X.raw(); else { const l = []; let end = 0; for (const [at, inst, n, d, v] of X) { const s = DRUM[inst] ? DRUM[inst]() : VOICE[inst](hz(midi(n)), d); l.push([Math.floor(at * HZ), s, v]); end = Math.max(end, Math.floor(at * HZ) + s.length); } b = new Float32Array(end); for (const [o, s, v] of l) for (let i = 0; i < s.length; i++) b[o + i] += s[i] * v; } for (let i = 0; i < b.length; i++) b[i] = Math.tanh(b[i] * 1.1); return fade(b); }
    const s = 15 / A.bpm, total = Math.round(seconds(name) * HZ), dry = new Float32Array(total), wet = new Float32Array(total), made = new Map();
    let k = 0; for (const [at, inst, n, d, v] of score(name)) {
      if (++k % 12 === 0) yield;
      const len = Math.round(d * s * 100) / 100, key = inst + n + (DRUM[inst] ? '' : '/' + len); let b = made.get(key); if (!b) { b = DRUM[inst] ? DRUM[inst]() : VOICE[inst](hz(n), len * .92); made.set(key, b); yield; }
      const o = Math.round((at + (at % 2 === 1 ? (A.swing || 0) * 2 : at % 4 === 2 ? A.swing || 0 : 0)) * s * HZ), w = v * (WET[inst] === undefined ? .22 : WET[inst]); let p = o % total; for (let i = 0; i < b.length; i++) { if (A.once && o + i >= total) break; dry[p] += b[i] * v; wet[p] += b[i] * w; if (++p === total) p = 0; } // ce qui dépasse la fin revient au début : la boucle ne s'entend pas
    }
    yield; // petite salle : trois échos croisés ; deux tours pour que la fin résonne dans le début
    const lines = [1213, 1657, 2081].map((n) => ({ b: new Float32Array(n), i: 0, y: 0 })); for (let turn = A.once ? 1 : 0; turn < 2; turn++) for (let i = 0; i < total; i++) { let r = 0; for (const l of lines) { const x = l.b[l.i]; l.y += (x - l.y) * .55; l.b[l.i] = wet[i] + l.y * .74; if (++l.i === l.b.length) l.i = 0; r += x; } if (turn) dry[i] += r * .3; if (i % 60000 === 0) yield; }
    let low = 0, sum = 0; for (let i = 0; i < total; i++) { low += (dry[i] - low) * .006; dry[i] -= low; sum += dry[i] * dry[i]; if (i % 60000 === 0) yield; } yield; const g = .17 / Math.sqrt(sum / total); for (let i = 0; i < total; i++) { dry[i] = Math.tanh(dry[i] * g * 1.05) * .93; if (i % 60000 === 0) yield; } if (A.once) fade(dry, 1.2); return dry; // même force pour tous les airs, sans saturer
  }
  const fini = (name) => { const g = fabrique(name); let r; do r = g.next(); while (!r.done); return r.value; };
  /* Dans un worker : on lui envoie un nom, il renvoie les échantillons. */
  if (typeof importScripts === 'function' && typeof document === 'undefined') self.onmessage = (e) => { const b = fini(e.data); self.postMessage({ nom: e.data, b }, [b.buffer]); };
  return { HZ, AIRS, BRUITS, VOICE, hz, fabrique, fini, score, seconds };
});
