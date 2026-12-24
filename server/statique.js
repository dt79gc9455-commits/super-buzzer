'use strict';
/* Sert les fichiers d'un jeu sous une adresse, par exemple /kart/ : cache, compression, rien hors du dossier.
   Renvoie une fonction (req, res, chemin) → vrai si l'adresse était pour ce jeu. */
const fs = require('fs'), path = require('path'), zlib = require('zlib');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };

module.exports = (base, ROOT) => {
  const cache = new Map();
  return function http(req, res, pathname) {
    if (pathname !== base && !pathname.startsWith(base + '/')) return false;
    if (pathname === base) { res.writeHead(302, { Location: base + '/' + (new URL(req.url, 'http://x').search || '') }); res.end(); return true; }
    if (pathname === base + '/ping') { res.writeHead(200, { 'Content-Type': 'text/plain' }); res.end('ok'); return true; }
    let rel; try { rel = decodeURIComponent(pathname.slice(base.length + 1)) || 'index.html'; } catch { rel = '?'; }
    const full = path.join(ROOT, rel), type = TYPES[path.extname(full)];
    if (!full.startsWith(ROOT + path.sep) || !type) { res.writeHead(404); res.end('Introuvable'); return true; }
    fs.stat(full, (err, st) => {
      if (err || !st.isFile()) { res.writeHead(404); return res.end('Introuvable'); }
      const tag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`, head = { 'Content-Type': type, 'Cache-Control': 'no-cache', ETag: tag };
      if (req.headers['if-none-match'] === tag) { res.writeHead(304, head); return res.end(); }
      let f = cache.get(full);
      if (!f || f.tag !== tag) { const raw = fs.readFileSync(full); f = { tag, raw, gz: type.startsWith('image/') ? null : zlib.gzipSync(raw) }; cache.set(full, f); }
      const gz = f.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '');
      if (gz) head['Content-Encoding'] = 'gzip'; if (f.gz) head.Vary = 'Accept-Encoding';
      res.writeHead(200, head); res.end(gz ? f.gz : f.raw);
    });
    return true;
  };
};
