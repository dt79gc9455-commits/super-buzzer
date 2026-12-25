'use strict';
/* Musiques et bruitages de Zinzin Aventure : node test/aventure-son.test.js */
const assert = require('assert'), fs = require('fs'), path = require('path'), A = require('../aventure/js/airs'), ok = (m) => console.log('✔ ' + m);
const dir = path.join(__dirname, '../aventure'), read = (f) => fs.readFileSync(path.join(dir, f), 'utf8'), sons = read('js/sons.js'), ambiance = read('js/ambiance.js'), autres = fs.readdirSync(path.join(dir, 'js')).filter((f) => !['sons.js', 'airs.js'].includes(f)).map((f) => read('js/' + f)).join('\n'), page = read('ecoute.html');
const LIVE = [...sons.slice(sons.indexOf('const LISTE'), sons.indexOf('function jouer')).matchAll(/([a-zA-Z0-9]+): \(\) =>/g)].map((m) => m[1]);

// Chaque moment a son air, tout bruitage demandé existe, aucun nom n'est donné deux fois, et la page d'écoute les montre tous
for (const n of ['accueil', 'carte', 'plage', 'glacier', 'foire', 'volcan', 'jungle', 'bonbon', 'grotte', 'forteresse', 'combat', 'final', 'reussi', 'fin']) { assert(A.AIRS[n], n); assert(ambiance.includes(`'${n}'`) || autres.includes(`'${n}'`), `« ${n} » ne sert jamais`); assert(page.includes(`['${n}', `), `« ${n} » manque dans la page d'écoute`); } assert.equal(Object.keys(A.AIRS).length, 14);
const tous = [...Object.keys(A.BRUITS), ...LIVE]; assert.equal(new Set(tous).size, tous.length, 'un nom donné deux fois'); for (const [, n] of autres.matchAll(/Sons\.joue\('([a-zA-Z0-9]+)'/g)) assert(tous.includes(n), `bruitage « ${n} » inconnu`);
for (const [, n] of ambiance.slice(ambiance.indexOf('const SIMPLES'), ambiance.indexOf('function evenement')).matchAll(/\w+: '(\w+)'/g)) assert(tous.includes(n), n); for (const n in A.BRUITS) assert(new RegExp(`'${n}'`).test(ambiance), `« ${n} » ne sert jamais`); for (const n of tous) assert(new RegExp(`\\b${n}: ['"]`).test(page), `« ${n} » manque dans la page d'écoute`);
for (const n of ['saut', 'sol', 'vrille', 'plongeon', 'plouf', 'piece', 'clochette', 'caisse', 'tambour', 'battu', 'aie', 'ruee', 'miel', 'bulle', 'balle', 'lanterne', 'gong']) assert(A.BRUITS[n], n); ok(`14 musiques et ${tous.length} bruitages, tous reliés au jeu et à la page d'écoute`);

for (const n of [...Object.keys(A.AIRS), 'jungle@120', 'forteresse@80']) { // boucle exacte, même force, jamais saturé, sans claquement au raccord
  const a = A.air(n), b = A.fini(n); let peak = 0, sum = 0, jump = 0; for (let i = 0; i < b.length; i++) { const v = Math.abs(b[i]); assert(v < 1, n); peak = Math.max(peak, v); sum += v * v; if (i) jump = Math.max(jump, Math.abs(b[i] - b[i - 1])); }
  assert.equal(b.length, Math.round(A.seconds(n) * A.HZ)); const rms = Math.sqrt(sum / b.length); assert(rms > (a.once ? .1 : .14) && rms < .18, `${n} : force ${rms}`); if (a.once) assert(Math.abs(b.at(-1)) < .001); else { assert(Math.abs(b[0] - b.at(-1)) < .25, `${n} : raccord`); assert(A.seconds(n) > 25, n); }
} ok('musiques : boucles exactes, même force, sans saturation');
for (const n in A.BRUITS) { const b = A.fini(n); let p = 0; for (const v of b) p = Math.max(p, Math.abs(v)); assert(p > .1 && p < 1, `${n} : ${p}`); assert(Math.abs(b.at(-1)) < .01, `${n} finit net`); assert(b.length < 2.6 * A.HZ, n); } ok('bruitages : courts, audibles, sans claquement à la fin');
for (const v in A.VOICE) for (const m of [48, 60, 72, 84]) { // justesse
  const f = A.hz(m), b = A.VOICE[v](f, .5), n = Math.min(b.length, 14000); let best = [0, 0]; for (let c = -60; c <= 60; c += 4) { const w = 2 * Math.PI * f * 2 ** (c / 1200) / A.HZ; let x = 0, y = 0; for (let i = 400; i < n; i++) { const h = Math.sin(Math.PI * (i - 400) / (n - 400)) ** 2; x += b[i] * h * Math.cos(w * i); y += b[i] * h * Math.sin(w * i); } if (x * x + y * y > best[0]) best = [x * x + y * y, c]; } assert(Math.abs(best[1]) <= 13, `${v} faux de ${best[1]}`);
} ok('instruments : tous justes');
for (const n in A.AIRS) { const s = A.score(n).filter((x) => x[2] !== null); for (let i = 0; i < s.length; i++) for (let j = i + 1; j < s.length && s[j][0] < s[i][0] + 64; j++) if (Math.min(s[i][0] + s[i][3], s[j][0] + s[j][3]) - Math.max(s[i][0], s[j][0]) >= 3) assert(![1, 13].includes(Math.abs(s[i][2] - s[j][2])), `${n} : fausse note, pas ${s[j][0]}`); } ok('partitions : mesures complètes, aucune fausse note tenue');

// Le monde 5 bat à 100 : ses airs aussi, et la boucle compte un nombre entier de mesures
for (const n of ['jungle', 'forteresse', 'combat']) { assert.equal(A.AIRS[n].bpm, 100, n); assert(Math.abs(A.seconds(n) / 2.4 - Math.round(A.seconds(n) / 2.4)) < 1e-9); } assert(A.AIRS.final.bpm > A.AIRS.combat.bpm); ok('rythme : la jungle bat à 100, le dernier combat est plus rapide');
assert(!/party\/js/.test(read('index.html')), 'le jeu ne touche pas à Zinzin Party'); console.log('Son de Zinzin Aventure : tous les tests passent');
