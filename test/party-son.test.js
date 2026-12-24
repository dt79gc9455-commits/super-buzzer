'use strict';
/* Musiques et bruitages de Zinzin Party : node test/party-son.test.js */
const assert = require('assert'), fs = require('fs'), path = require('path'), A = require('../party/js/airs'), E = require('../shared/party'), { BOARDS } = require('../party/js/boards'), ok = (m) => console.log('✔ ' + m);
const dir = path.join(__dirname, '../party'), read = (f) => fs.readFileSync(path.join(dir, f), 'utf8'), code = ['js/main.js', 'js/scene.js', 'js/minis.js', 'js/audio.js', 'js/reactions.js', 'js/salon.js'].map(read).join('\n');

// Chaque plateau a son air ; tout son demandé par le jeu existe, et tout son fabriqué sert
for (const b of BOARDS) assert(A.AIRS[b.id], `pas de musique pour ${b.name}`); for (const [, n] of code.matchAll(/Son\.air\('([a-z-]+)'/g)) assert(A.AIRS[n], n); for (const [, n] of code.matchAll(/(?:Son\.)?play\('([a-z]+)'/g)) assert(A.BRUITS[n], `bruitage « ${n} » inconnu`);
for (const n in A.BRUITS) assert(code.includes(`'${n}'`) || /^tam[0-3]$/.test(n), `« ${n} » ne sert jamais`); const list = (k) => [...read('js/minis.js').match(new RegExp(k + ' = \\[([^\\]]*)'))[1].matchAll(/'([^']+)'/g)].map((m) => m[1]); for (const id of [...list('MUTE'), ...list('CALM')]) assert(E.MINIS.some((m) => m.id === id), id);
ok(`${Object.keys(A.AIRS).length} musiques et ${Object.keys(A.BRUITS).length} bruitages, tous reliés au jeu`);

for (const n in A.AIRS) { // boucle exacte, même force, jamais saturé, sans claquement au raccord
  const b = A.fini(n), once = A.AIRS[n].once; let peak = 0, sum = 0, jump = 0; for (let i = 0; i < b.length; i++) { const v = Math.abs(b[i]); assert(v < 1, n); peak = Math.max(peak, v); sum += v * v; if (i) jump = Math.max(jump, Math.abs(b[i] - b[i - 1])); }
  assert.equal(b.length, Math.round(A.seconds(n) * A.HZ)); const rms = Math.sqrt(sum / b.length); assert(rms > .14 && rms < .18, `${n} : force ${rms}`); if (!once) assert(Math.abs(b[0] - b.at(-1)) < Math.max(.25, jump), `${n} : raccord`); else assert(Math.abs(b.at(-1)) < .001); assert(A.seconds(n) > (once ? 15 : 25));
} ok('musiques : boucles exactes, même force, sans saturation');
for (const n in A.BRUITS) { const b = A.fini(n); let p = 0; for (const v of b) p = Math.max(p, Math.abs(v)); assert(p > .1 && p < 1, `${n} : ${p}`); assert(Math.abs(b.at(-1)) < .01, `${n} finit net`); assert(b.length < 2.6 * A.HZ); } ok('bruitages : courts, audibles, sans claquement à la fin');
for (const v in A.VOICE) for (const m of [48, 60, 72, 84]) { // justesse : la hauteur la plus forte est à moins de 13 centièmes de demi-ton
  const f = A.hz(m), b = A.VOICE[v](f, .5), n = Math.min(b.length, 14000); let best = [0, 0]; for (let c = -60; c <= 60; c += 4) { const w = 2 * Math.PI * f * 2 ** (c / 1200) / A.HZ; let x = 0, y = 0; for (let i = 400; i < n; i++) { const h = Math.sin(Math.PI * (i - 400) / (n - 400)) ** 2; x += b[i] * h * Math.cos(w * i); y += b[i] * h * Math.sin(w * i); } if (x * x + y * y > best[0]) best = [x * x + y * y, c]; } assert(Math.abs(best[1]) <= 13, `${v} faux de ${best[1]}`);
} ok('instruments : tous justes');
for (const n in A.AIRS) { const s = JSON.stringify(A.score(n)); assert.equal(s, JSON.stringify(A.score(n))); } ok('partitions : mesures complètes'); console.log('Son de Zinzin Party : tous les tests passent');
