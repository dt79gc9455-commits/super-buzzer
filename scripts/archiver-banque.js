#!/usr/bin/env node
// Retire du jeu (ou y remet) toutes les questions venant d'un fichier importé, sans les supprimer.
//   node scripts/archiver-banque.js --origine-texte      → retire l'ancienne banque traduite (celle qui a un texte d'origine anglais)
//   node scripts/archiver-banque.js --origine-texte --restaurer
const { open } = require('../server/db');
const db = open();
const restaurer = process.argv.includes('--restaurer');
const MOTIF = 'archivée : ancienne banque traduite automatiquement';
if (restaurer) {
  const r = db.prepare(`UPDATE questions SET statut = 'importee', motif_signalement = NULL WHERE motif_signalement = ?`).run(MOTIF);
  console.log(r.changes + ' questions remises en jeu');
} else {
  const r = db.prepare(`UPDATE questions SET statut = 'a_verifier', motif_signalement = ? WHERE texte_original IS NOT NULL AND statut = 'importee'`).run(MOTIF);
  console.log(r.changes + ' questions retirées du jeu (toujours consultables dans /admin)');
}
