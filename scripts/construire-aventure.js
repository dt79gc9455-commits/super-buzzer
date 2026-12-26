'use strict';
/* Réunit dans dist-aventure/ ce qu'il faut pour mettre Zinzin Aventure en ligne sur Cloudflare, et rien d'autre.
   node scripts/construire-aventure.js [dossier]
   Les fichiers viennent de aventure/index.html : ajouter un <script> suffit. Une nouvelle image s'ajoute dans IMAGES.
   Dans dist-aventure/, index.html est à la racine : l'adresse ouvre directement le jeu. */
const fs = require('fs'), path = require('path'), ROOT = path.join(__dirname, '..');
const IMAGES = [/^kart\/img\/tete-[a-z]+(-pelage)?\.jpg$/];
const PERMIS = [/^(index|essai)\.html$/, /^aventure\/(style\.css|aventure\.webmanifest|(js|niveaux)\/[\w-]+\.js|img\/[\w-]+\.(jpg|png|webp))$/, /^shared\/[\w-]*aventure[\w-]*\.js$/, /^kart\/js\/(three\.min|heads|models|fete)\.js$/, ...IMAGES]; // tout le reste est refusé

function construire(out) {
  const html = fs.readFileSync(path.join(ROOT, 'aventure/index.html'), 'utf8'), files = new Set(), here = (u) => path.posix.join('aventure', u);
  const page = html.replace(/(<script src="|<link rel="(?:stylesheet|icon|manifest|apple-touch-icon)" href=")(?!https:)([^"]+)"/g, (_, a, u) => { files.add(here(u)); return `${a}${here(u)}"`; });
  for (const d of ['kart/img', 'aventure/img']) if (fs.existsSync(path.join(ROOT, d))) for (const f of fs.readdirSync(path.join(ROOT, d))) { const p = `${d}/${f}`; if (d === 'aventure/img' || IMAGES.some((r) => r.test(p))) files.add(p); }
  const bad = [...files].filter((f) => !PERMIS.some((r) => r.test(f))); if (bad.length) throw new Error('Fichier non prévu en ligne : ' + bad.join(', '));
  fs.rmSync(out, { recursive: true, force: true }); let size = Buffer.byteLength(page);
  for (const f of files) { const to = path.join(out, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(ROOT, f), to); size += fs.statSync(to).size; }
  const app = path.join(out, 'aventure/aventure.webmanifest'); fs.writeFileSync(app, fs.readFileSync(app, 'utf8').replace(/"\.\/"/g, '"../"')); // le jeu est à la racine, l'application installée doit l'ouvrir là
  fs.writeFileSync(path.join(out, 'index.html'), page); fs.copyFileSync(path.join(ROOT, 'aventure/essai.html'), path.join(out, 'essai.html')); // essai.html ne fait qu'ouvrir index.html#essai
  return { files: ['index.html', 'essai.html', ...files].sort(), size };
}
module.exports = { construire, PERMIS };
if (require.main === module) { const out = path.resolve(process.argv[2] || path.join(ROOT, 'dist-aventure')), r = construire(out); console.log(`${r.files.length} fichiers, ${(r.size / 1e6).toFixed(2)} Mo, dans ${out}`); }
