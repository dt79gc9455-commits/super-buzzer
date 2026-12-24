'use strict';
/* Fabrique party/js/questions.js (Quiz Éclair) depuis la banque de Super Buzzer : node scripts/questions-party.js [base.db]
   Garde les questions courtes, faciles à moyennes, sans sujet pour adultes, et pas trop du même thème. */
const fs = require('fs'), path = require('path'), db = require('better-sqlite3')(process.argv[2] || path.join(__dirname, '../data/superbuzzer.db'), { readonly: true });
const cats = Object.fromEntries(db.prepare('SELECT id, nom FROM categories').all().map((c) => [c.id, c.nom])), n = {}, MAX = { 'Géographie': 70, Orthographe: 60, 'Jeux de lettres': 50 };
const NON = /\b(vins?|bi[èe]res?|alcool\w*|whisky|vodka|rhum|champagne|cocktails?|ivre|sex\w*|mort\w*|meurt|tu[ée]r?|meurtr\w*|assassin\w*|drogue\w*|cigarettes?|tabac|guerres?|nazi\w*|hitler|poignard\w*|pendu|sang|arme\w*|jeunes hommes|actuel\w*|aujourd'hui|en 20[12]\d)\b|Game of Thrones|commune de|grappa|gin\b|pastis|spumante|marc de raisin|muscat|v[ée]nale|diarrh[ée]e|selles/i;
const THEMES = /Final Fantasy|Bi[èe]res|Vins|Cocktails|Irish coffee|au bar|se boit|hors des fronti|Boissons de stars|Pamela|Julie c|Johnny Depp|Stars|Gary Oldman|Grèce en télé|Mouscron|NBA|Belles de|Barack|Intrusion|FC Bar|Tranchées/i; // trop pointus, ou pas pour les enfants
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; }; // ordre mélangé, mais toujours le même
const list = db.prepare("SELECT intitule q, reponse a, mauvaises m, theme t, categorie_id c FROM questions WHERE langue = 'fr' AND statut IN ('valide', 'importee') AND difficulte <= 2").all().map((r) => ({ ...r, c: cats[r.c], m: JSON.parse(r.m).slice(0, 3) }))
  .filter((r) => r.c !== 'Belgique' && r.m.length === 3 && new Set([r.a, ...r.m]).size === 4 && r.q.length >= 15 && r.q.length <= 78 && [r.a, ...r.m].every((x) => x.length <= 22) && !r.q.toLowerCase().includes(r.a.toLowerCase()) && !THEMES.test(r.t || '') && !NON.test([r.q, r.a, ...r.m].join(' ')))
  .sort((x, y) => hash(x.q) - hash(y.q)).filter((r) => (n[r.c] = (n[r.c] || 0) + 1) <= (MAX[r.c] || 60));
// Le thème précis aide à comprendre la question ; on l'enlève s'il ne dit rien ou s'il donne la réponse.
const hint = (r) => { const t = String(r.t || '').replace(/ #.*$/, ''), low = t.toLowerCase(); return !t || /quizz|^d[ée]fi|^abraca/i.test(t) || t.length > 34 || r.a.toLowerCase().split(/[^\p{L}]+/u).some((w) => w.length > 3 && low.includes(w)) ? [] : [t]; };
const names = [...new Set(list.map((r) => r.c))].sort();
fs.writeFileSync(path.join(__dirname, '../party/js/questions.js'), `/* Questions du Quiz Éclair, extraites de la banque de Super Buzzer par scripts/questions-party.js. Ne pas modifier à la main.
   Source : OpenQuizzDB (CC BY-SA 4.0) et Wikidata (CC0). Ce fichier est donc partagé sous la même licence CC BY-SA 4.0.
   Chaque ligne : [catégorie, question, bonne réponse, 3 mauvaises réponses, thème précis s'il est utile]. */
(function (root, data) { if (typeof module === 'object' && module.exports) module.exports = data; else root.ZPQuestions = data; })(typeof self !== 'undefined' ? self : this, { themes: ${JSON.stringify(names)}, list: [
${list.map((r) => JSON.stringify([names.indexOf(r.c), r.q, r.a, ...r.m, ...hint(r)])).join(',\n')}
] });
`); console.log(list.length, 'questions', n);
