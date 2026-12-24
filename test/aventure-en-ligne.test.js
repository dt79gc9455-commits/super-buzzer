'use strict';
/* Ce qui part sur Cloudflare : tout ce qu'il faut pour jouer, et rien de privé. */
const assert = require('assert'), fs = require('fs'), os = require('os'), path = require('path'), { construire, PERMIS } = require('../scripts/construire-aventure');
const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'aventure-')), 'dist'), { files, size } = construire(out), all = fs.readdirSync(out, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => path.relative(out, path.join(e.parentPath || e.path, e.name)).split(path.sep).join('/')).sort();
assert.deepStrictEqual(all, files); for (const f of all) assert(PERMIS.some((r) => r.test(f)), 'fichier refusé : ' + f);
for (const f of all) assert(!/server|question|salon|node_modules|\.env|\.json$|\.md$|test/i.test(f), 'privé : ' + f);
const page = fs.readFileSync(path.join(out, 'index.html'), 'utf8'), links = [...page.matchAll(/(?:src|href)="([^"]+)"/g)].map((m) => m[1]).filter((u) => !u.startsWith('https:')); assert(links.length > 8); for (const u of links) assert(fs.existsSync(path.join(out, u)), 'manque : ' + u);
const code = all.filter((f) => /\.(js|html)$/.test(f) && !/three|heads/.test(f)).map((f) => fs.readFileSync(path.join(out, f), 'utf8')).join('\n'); assert(!/require\('\.\.\/server|process\.env\.[A-Z]|api[_-]?key|BEGIN [A-Z ]*PRIVATE/i.test(code), 'rien de secret dans le code');
assert(size < 5e6, 'premier chargement trop lourd : ' + size); const conf = JSON.parse(fs.readFileSync(path.join(__dirname, '../wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, '')); assert.equal(conf.name, 'zinzin-aventure'); assert.equal(conf.assets.directory, './dist-aventure'); assert(!conf.main);
fs.rmSync(path.dirname(out), { recursive: true }); console.log(`✔ mise en ligne : ${files.length} fichiers, ${(size / 1e6).toFixed(2)} Mo, rien de privé`);
