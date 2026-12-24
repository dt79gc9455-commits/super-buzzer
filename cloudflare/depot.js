'use strict';
/* Quand on n'a pas de jeton pour « wrangler deploy » : range le code et les fichiers du site dans un fichier SQL,
   qu'on importe dans une base D1 provisoire ; l'API de Cloudflare les y relit pour créer la version. Voir README.md.
   Usage : node cloudflare/depot.js <worker.js assemblé> <sortie.sql> */
const fs = require('fs'), path = require('path'), crypto = require('crypto'), dist = path.join(__dirname, 'dist');
const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', webmanifest: 'application/manifest+json' };
const [code, out] = process.argv.slice(2), sql = ['DROP TABLE IF EXISTS f;', 'DROP TABLE IF EXISTS c;', 'CREATE TABLE f (chemin TEXT PRIMARY KEY, hash TEXT, taille INTEGER, type TEXT);', 'CREATE TABLE c (hash TEXT, i INTEGER, b64 TEXT, PRIMARY KEY (hash, i));'], vus = new Set();
function add(chemin, file) {
  const data = fs.readFileSync(file), b64 = data.toString('base64'), ext = path.extname(file).slice(1), hash = crypto.createHash('sha256').update(b64 + ext).digest('hex').slice(0, 32);
  if (chemin !== 'worker.js' && !TYPES[ext]) throw new Error('type inconnu : ' + file);
  sql.push(`INSERT INTO f VALUES ('${chemin.replace(/'/g, "''")}','${hash}',${data.length},'${TYPES[ext]}');`); if (vus.has(hash)) return; vus.add(hash);
  for (let i = 0; i * 80000 < b64.length; i++) sql.push(`INSERT INTO c VALUES ('${hash}',${i},'${b64.slice(i * 80000, (i + 1) * 80000)}');`);
}
add('worker.js', code); for (const f of fs.readdirSync(dist, { recursive: true }).sort()) { const p = path.join(dist, f); if (fs.statSync(p).isFile()) add('/' + f.split(path.sep).join('/'), p); }
const txt = sql.join('\n') + '\n'; fs.writeFileSync(out, txt); console.log('md5', crypto.createHash('md5').update(txt).digest('hex'), 'octets', txt.length, 'lignes', sql.length);
