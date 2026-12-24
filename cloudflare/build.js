'use strict';
/* Prépare cloudflare/dist : seulement les fichiers dont Zinzin Party a besoin. Usage : node cloudflare/build.js */
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..'), dist = path.join(__dirname, 'dist'), ADRESSE = 'https://zinzin-party.zinzins.workers.dev', ANCIENNE = 'https://super-buzzer-2mx9.onrender.com';
const copy = (from, skip = []) => fs.cpSync(path.join(root, from), path.join(dist, from), { recursive: true, filter: (f) => !skip.includes(path.relative(root, f)) });
fs.rmSync(dist, { recursive: true, force: true });
copy('party', ['party/PLAN.md', 'party/essai.html', 'party/js/essai.js']); copy('shared/party.js'); copy('kart/img'); for (const f of ['three.min', 'heads', 'models', 'fete', 'net']) copy(`kart/js/${f}.js`);
const page = path.join(dist, 'party/index.html'), html = fs.readFileSync(page, 'utf8'); fs.writeFileSync(page, html.replaceAll(ANCIENNE, ADRESSE));
for (const [, src] of html.matchAll(/<script src="([^"]+)"/g)) if (!fs.existsSync(path.join(dist, 'party', src))) throw new Error('fichier manquant : ' + src);
console.log('cloudflare/dist prêt');
