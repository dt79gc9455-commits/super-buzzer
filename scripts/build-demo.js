#!/usr/bin/env node
// Construit une version démo autonome (un seul fichier HTML, sans serveur) : toi contre 5 bots.
// Usage : node scripts/build-demo.js [questionsParNiveau=900] → dist/super-buzzer-demo.html
const fs = require('fs');
const path = require('path');
const { open } = require('../server/db');
const per = Number(process.argv[2] || 900);
const db = open();
const rows = [];
for (let d = 1; d <= 5; d++) {
  rows.push(...db.prepare(`SELECT q.id, q.intitule, q.reponse, q.mauvaises, q.difficulte, q.explication, c.nom cat FROM questions q
    JOIN categories c ON c.id = q.categorie_id WHERE q.statut IN ('valide','importee') AND q.difficulte = ?
    AND length(q.intitule) <= 160 ORDER BY random() LIMIT ?`).all(d, per));
}
const data = rows
  .map((r) => [r.id, r.intitule, r.reponse, JSON.parse(r.mauvaises), r.difficulte, r.cat, r.explication || ''])
  .filter((q) => [q[2], ...q[3]].every((c) => c.length <= 48));
const root = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let html = read('public/index.html');
html = html.replace('<link rel="stylesheet" href="style.css">', `<style>${read('public/style.css')}</style>`);
html = html.replace('<script src="shared/engine.js"></script>', `<script>${read('shared/engine.js')}</script>`);
html = html.replace('<script src="questions-demo.js" onerror="void 0"></script>', `<script>window.SB_DEMO_QUESTIONS=${JSON.stringify(data)};</script>`);
html = html.replace('<script src="app.js"></script>', `<script>${read('public/app.js').replace(/<\/script/g, '<\\/script')}</script>`);
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
fs.writeFileSync(path.join(root, 'dist', 'super-buzzer-demo.html'), html);
console.log(`dist/super-buzzer-demo.html — ${data.length} questions, ${(html.length / 1024).toFixed(0)} Ko`);
