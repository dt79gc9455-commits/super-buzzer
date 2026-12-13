#!/usr/bin/env node
// Importe des questions depuis un CSV (séparateur « ; ») sans toucher au code du jeu.
//
// Formats reconnus automatiquement :
//  A) Ancien format de l'appli culture :
//     categorie;question;choix1;choix2;choix3;choix4;reponse;question_originale
//  B) Format complet du cahier des charges :
//     intitule;reponse;mauvaises;categorie;sous_categorie;difficulte;langue;explication;source_verification;reponses_acceptees
//     (mauvaises et reponses_acceptees séparées par « | », difficulte de 1 à 5)
//
// Usage : node scripts/import-csv.js fichier.csv [--statut=importee|a_verifier|valide] [--origine=import|ia]
const fs = require('fs');
const { open, normaliser, categorieId } = require('../server/db');

// Correspondance des catégories de l'ancien fichier → catégories du jeu
const MAP = {
  music: ['Musique', 'Musique internationale'],
  television: ['Télévision', 'Émissions et séries'],
  world: ['Géographie', 'Monde et cultures'],
  movies: ['Cinéma', 'Films'],
  general: ['Culture générale', 'Divers'],
  celebrities: ['Célébrités', 'Stars'],
  newest: ['Culture générale', 'Ajouts récents'],
  sports: ['Sport', 'Tous sports'],
  people: ['Histoire', 'Personnalités'],
  'science-technology': ['Sciences', 'Sciences et techniques'],
  rated: ['Culture générale', 'Les mieux notées'],
  history: ['Histoire', 'Histoire générale'],
  animals: ['Nature et animaux', 'Animaux'],
  literature: ['Littérature', 'Livres et auteurs'],
  hobbies: ['Culture populaire', 'Loisirs'],
  humanities: ['Arts', 'Arts et lettres'],
  geography: ['Géographie', 'Géographie physique et politique'],
  'for-kids': ['Culture générale', 'Pour les enfants'],
  'religion-faith': ['Religions', 'Croyances'],
  'video-games': ['Jeux vidéo', 'Jeux vidéo'],
  entertainment: ['Culture populaire', 'Divertissement'],
  'brain-teasers': ['Énigmes', 'Casse-têtes'],
};
// Format OpenQuizzDB / questions_quiz_fr.csv :
// id;categorie;theme;question;choix_1..4;reponse;anecdote;belge;a_verifier;source
const MAP_OQ = {
  GEOGRAPHIE: 'Géographie', CINEMA: 'Cinéma', BELGIQUE: 'Belgique', ORTHOQUIZZ: 'Orthographe', CULTURE: 'Culture générale',
  SPORTS: 'Sport', SCIENCES: 'Sciences', MOTSCROISES: 'Jeux de lettres', MUSIQUE: 'Musique', QUADRIQUIZZ: 'Jeux de lettres',
  LITTERATURE: 'Littérature', TELEVISION: 'Télévision', ALPHAQUIZZ: 'Jeux de lettres', CELEBRITES: 'Célébrités',
  QUOTIDIEN: 'Vie quotidienne', GASTRONOMIE: 'Gastronomie', ANIMAUX: 'Nature et animaux', DEFI: 'Culture générale',
  MONDE: 'Géographie', HISTOIRE: 'Histoire', NATURE: 'Nature et animaux', TOURISME: 'Tourisme', INFORMATIQUE: 'Informatique',
  ARTS: 'Arts', LOISIRS: 'Culture populaire', BD: 'Bande dessinée', INSOLITE: 'Insolite', JEUX: 'Jeux vidéo', WEB: 'Internet',
  ARCHEOLOGIE: 'Archéologie', INTERNET: 'Internet',
};
const BASE_OQ = {
  QUOTIDIEN: 0, ORTHOQUIZZ: 0.6, ANIMAUX: 1, ALPHAQUIZZ: 1, INSOLITE: 1, GASTRONOMIE: 1.2, NATURE: 1.2, DEFI: 1.3,
  BELGIQUE: 1.4, GEOGRAPHIE: 1.5, MONDE: 1.5, BD: 1.5, TOURISME: 1.6, LOISIRS: 1.6, JEUX: 1.6, WEB: 1.6, INTERNET: 1.6,
  CULTURE: 1.8, SPORTS: 1.8, TELEVISION: 1.8, CELEBRITES: 1.8, CINEMA: 1.9, MUSIQUE: 1.9, INFORMATIQUE: 2, ARTS: 2.1,
  SCIENCES: 2.1, HISTOIRE: 2.2, LITTERATURE: 2.3, ARCHEOLOGIE: 2.4, MOTSCROISES: 2.2, QUADRIQUIZZ: 2.3,
};

// Difficulté de base par catégorie d'origine (0 = facile … 3 = difficile), affinée ensuite
const BASE = {
  'for-kids': 0, animals: 1, general: 1, geography: 1.2, world: 1.5, 'science-technology': 1.5,
  'brain-teasers': 1.5, history: 2, literature: 2, humanities: 2, 'video-games': 2, hobbies: 2,
  newest: 2, rated: 2, 'religion-faith': 2, entertainment: 2, sports: 2.5, movies: 2.5,
  music: 2.5, television: 2.5, celebrities: 2.5, people: 2.5,
};

function parseCSV(text) {
  text = text.replace(/^﻿/, '');
  const rows = []; let row = []; let cell = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"' && cell === '') q = true;
    else if (c === ';') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift().map((h) => h.trim());
  return rows.map((r) => Object.fromEntries(head.map((h, i) => [h, (r[i] || '').trim()])));
}

function nettoyer(s) {
  return String(s || '')
    .replace(/\s+'\s+/g, "'").replace(/\s{2,}/g, ' ')
    .replace(/\s+([?!:;])/g, ' $1') // espace insécable française
    .trim();
}

function corrigerChoix(choix) {
  const hasOui = choix.some((c) => /^oui$/i.test(c));
  return choix.map((c) => {
    if (hasOui && /^num[ée]ro$/i.test(c)) return 'Non'; // « No » mal traduit
    if (/^aucune de ces$/i.test(c)) return 'Aucune de ces réponses';
    if (/^tous ces$/i.test(c)) return 'Toutes ces réponses';
    return c;
  });
}

function signalements(q, choix) {
  const m = [];
  if (q.length > 200) m.push('intitulé trop long pour le buzzer');
  if (choix.some((c) => c.length > 70)) m.push('proposition trop longue');
  if (new Set(choix.map(normaliser)).size < choix.length) m.push('propositions en double');
  if (choix.some((c) => /- -|^\W*$/.test(c))) m.push('proposition illisible');
  if (choix.some((c) => /^num[ée]ro$/i.test(c))) m.push('traduction suspecte (Numéro)');
  if (/\b(Vrai|Faux)\b/.test(choix.join()) && choix.length !== 2) m.push('vrai/faux mal formé');
  return m;
}

function estimerDifficulte(catOrig, q, rep, nbChoix) {
  let s = BASE[catOrig] ?? 2;
  if (nbChoix === 2) s -= 1.5;
  s += Math.min(q.length, 250) / 120;
  if (/^\$?[\d\s.,%]+$/.test(rep) || /^\d{3,4}$/.test(rep)) s += 0.7; // dates et nombres précis
  return s;
}

function importer(db, texte, opt = {}) {
  const rows = parseCSV(texte);
  if (!rows.length) return { lues: 0, inserees: 0, doublons: 0, a_verifier: 0, ignorees: 0 };
  const ancien = 'choix1' in rows[0];
  const oq = 'choix_1' in rows[0];
  const existe = db.prepare('SELECT id FROM questions WHERE langue = ? AND hash_norm = ?');
  const ins = db.prepare(`INSERT INTO questions
    (langue, intitule, reponse, mauvaises, reponses_acceptees, categorie_id, sous_categorie_id, difficulte,
     difficulte_source, explication, source_verification, statut, motif_signalement, origine, texte_original, hash_norm, belge, theme)
    VALUES (@langue, @intitule, @reponse, @mauvaises, @acceptees, @cat, @scat, @diff, @dsrc, @explication,
     @source, @statut, @motif, @origine, @original, @hash, @belge, @theme)`);

  const stats = { lues: rows.length, inserees: 0, doublons: 0, a_verifier: 0, ignorees: 0 };
  const scores = []; // pour répartir la difficulté estimée par quantiles

  const tx = db.transaction(() => {
    for (const r of rows) {
      let item;
      if (oq) {
        const choix = [r.choix_1, r.choix_2, r.choix_3, r.choix_4].map(nettoyer).filter(Boolean);
        const repIdx = choix.indexOf(nettoyer(r.reponse));
        if (repIdx < 0 || choix.length < 2) { stats.ignorees++; continue; }
        const intitule = nettoyer(r.question);
        const anecdote = (r.anecdote || '').trim();
        const motifs = signalements(intitule, choix);
        if (r.a_verifier === '1') motifs.push('signalée « à vérifier » dans le fichier source');
        // un repère de position dans le thème (les quiz OpenQuizzDB vont du plus facile au plus dur)
        item = {
          langue: 'fr', intitule, reponse: choix[repIdx], mauvaises: choix.filter((_, i) => i !== repIdx), acceptees: [],
          cat: MAP_OQ[r.categorie] || 'Culture générale', scat: r.theme || null, diff: null,
          score: (BASE_OQ[r.categorie] ?? 1.8) + Math.min(intitule.length, 90) / 90 + (/^[\d\s.,%]+$/.test(choix[repIdx]) ? 0.5 : 0),
          explication: anecdote && anecdote !== '-' ? anecdote : null, source: r.source || null, original: null, motifs,
          belge: r.belge === '1' || r.categorie === 'BELGIQUE' ? 1 : 0, theme: r.theme || null,
        };
      } else if (ancien) {
        let choix = [r.choix1, r.choix2, r.choix3, r.choix4].map(nettoyer).filter(Boolean);
        const repIdx = [r.choix1, r.choix2, r.choix3, r.choix4].map(nettoyer).filter(Boolean).indexOf(nettoyer(r.reponse));
        if (repIdx < 0 || choix.length < 2) { stats.ignorees++; continue; }
        choix = corrigerChoix(choix);
        const reponse = choix[repIdx];
        const [cat, scat] = MAP[r.categorie] || ['Culture générale', r.categorie || 'Divers'];
        const intitule = nettoyer(r.question);
        item = {
          langue: 'fr', intitule, reponse, mauvaises: choix.filter((_, i) => i !== repIdx), acceptees: [],
          cat, scat, diff: null, score: estimerDifficulte(r.categorie, intitule, reponse, choix.length),
          explication: null, source: null, original: r.question_originale || null, motifs: signalements(intitule, choix),
        };
      } else {
        const mauvaises = (r.mauvaises || '').split('|').map(nettoyer).filter(Boolean);
        const intitule = nettoyer(r.intitule); const reponse = nettoyer(r.reponse);
        if (!intitule || !reponse || mauvaises.length < 1) { stats.ignorees++; continue; }
        item = {
          langue: r.langue || 'fr', intitule, reponse, mauvaises,
          acceptees: (r.reponses_acceptees || '').split('|').map(nettoyer).filter(Boolean),
          cat: r.categorie || 'Culture générale', scat: r.sous_categorie || null,
          diff: Math.min(5, Math.max(1, parseInt(r.difficulte, 10) || 2)), score: 0,
          explication: r.explication || null, source: r.source_verification || null, original: null,
          motifs: signalements(intitule, [reponse, ...mauvaises]),
        };
        if (!item.source) item.motifs.push('source de vérification manquante');
      }
      const hash = normaliser(item.intitule) + '#' + normaliser(item.reponse);
      if (existe.get(item.langue, hash)) { stats.doublons++; continue; }
      if (!db.prepare('SELECT 1 FROM langues WHERE code = ?').get(item.langue)) {
        db.prepare('INSERT INTO langues(code, nom) VALUES (?, ?)').run(item.langue, item.langue);
      }
      const catId = categorieId(db, item.cat);
      const scatId = item.scat ? categorieId(db, item.scat, catId) : null;
      const statut = item.motifs.length ? 'a_verifier' : (opt.statut || 'importee');
      if (statut === 'a_verifier') stats.a_verifier++;
      const info = ins.run({
        langue: item.langue, intitule: item.intitule, reponse: item.reponse,
        mauvaises: JSON.stringify(item.mauvaises), acceptees: JSON.stringify(item.acceptees),
        cat: catId, scat: scatId, diff: item.diff || 2, dsrc: item.diff ? 'manuelle' : 'estimee',
        explication: item.explication, source: item.source, statut,
        motif: item.motifs.join(' ; ') || null, origine: opt.origine || 'import',
        original: item.original, hash, belge: item.belge || 0, theme: item.theme || null,
      });
      if (!item.diff) scores.push([info.lastInsertRowid, item.score]);
      stats.inserees++;
    }
    // Répartition provisoire en 5 niveaux par quantiles (recalibrée ensuite par les vraies parties)
    scores.sort((a, b) => a[1] - b[1]);
    const seuils = [0.18, 0.48, 0.73, 0.91]; // 18 % Débutant, 30 % Classique, 25 % Confirmé, 18 % Expert, 9 % All Stars
    const up = db.prepare('UPDATE questions SET difficulte = ? WHERE id = ?');
    scores.forEach(([id], i) => {
      const p = i / scores.length; let d = 1;
      while (d <= 4 && p >= seuils[d - 1]) d++;
      up.run(d, id);
    });
  });
  tx();
  return stats;
}

function main() {
  const file = process.argv[2];
  if (!file) { console.error('Usage : node scripts/import-csv.js fichier.csv'); process.exit(1); }
  const opt = Object.fromEntries(process.argv.slice(3).map((a) => a.replace(/^--/, '').split('=')));
  const db = open();
  const stats = importer(db, fs.readFileSync(file, 'utf8'), opt);
  console.log(JSON.stringify(stats, null, 2));
  const parNiveau = db.prepare(`SELECT difficulte, statut, COUNT(*) n FROM questions GROUP BY 1,2 ORDER BY 1,2`).all();
  console.table(parNiveau);
}

if (require.main === module) main();
module.exports = { importer, parseCSV };
