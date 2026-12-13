// Tirage intelligent des questions :
//  - jamais deux fois la même question dans une partie (ensemble `used` du moteur)
//  - on évite les questions déjà vues par l'un des 6 joueurs (table `vues`)
//  - on privilégie les questions les moins utilisées
//  - on alterne les catégories (pas la même que les 3 précédentes)
//  - tous les joueurs reçoivent le même niveau de difficulté pendant toute la partie
const STATUTS_JOUABLES = (process.env.SB_STATUTS || 'valide,importee').split(',');

class QuestionPicker {
  constructor(db) {
    this.db = db;
    const ph = STATUTS_JOUABLES.map(() => '?').join(',');
    this.statutSql = `statut IN (${ph})`;
    this.refreshCounts();
    setInterval(() => this.refreshCounts(), 10 * 60 * 1000).unref();
    this.stmtUpdate = db.prepare(`UPDATE questions SET nb_utilisations = nb_utilisations + 1,
      nb_reponses = nb_reponses + ?, nb_correctes = nb_correctes + ?, temps_total_ms = temps_total_ms + ?,
      derniere_utilisation = datetime('now') WHERE id = ?`);
    this.stmtVue = db.prepare('INSERT OR REPLACE INTO vues(joueur_id, question_id, vue_le) VALUES (?, ?, ?)');
    this.stmtCalib = db.prepare(`UPDATE questions SET difficulte = ?, difficulte_source = 'calibree'
      WHERE id = ? AND difficulte_source != 'manuelle' AND nb_reponses >= 30`);
    this.stmtGet = db.prepare('SELECT nb_reponses, nb_correctes FROM questions WHERE id = ?');
  }

  refreshCounts() {
    // nombre de questions jouables par (langue, difficulté, catégorie) → sert à pondérer le tirage
    this.counts = this.db.prepare(`SELECT langue, difficulte d, categorie_id c, COUNT(*) n FROM questions
      WHERE ${this.statutSql} GROUP BY 1, 2, 3`).all(...STATUTS_JOUABLES);
    this.catNames = Object.fromEntries(this.db.prepare('SELECT id, nom FROM categories').all().map((r) => [r.id, r.nom]));
  }

  // Renvoie une fonction pickQuestion pour le moteur de jeu
  forGame({ difficulty = 2, langue = 'fr', playerIds = [] }) {
    const humans = playerIds.filter((x) => Number.isInteger(x));
    const exclVues = humans.length
      ? `AND id NOT IN (SELECT question_id FROM vues WHERE joueur_id IN (${humans.join(',')}))` : '';
    const sel = (extra) => this.db.prepare(`SELECT id, intitule, reponse, mauvaises, categorie_id, difficulte, explication FROM questions
      WHERE langue = ? AND ${this.statutSql} AND difficulte = ? AND categorie_id = ? ${extra}
      AND id NOT IN (SELECT value FROM json_each(?))
      ORDER BY nb_utilisations ASC, random() LIMIT 1`);
    const fresh = sel(exclVues);
    const any = sel('');
    return ({ used, recentCats }) => {
      const usedJson = JSON.stringify([...used]);
      // élargit au niveau voisin seulement si le niveau demandé est épuisé
      for (const d of [difficulty, difficulty - 1, difficulty + 1].filter((x) => x >= 1 && x <= 5)) {
        let cats = this.counts.filter((r) => r.langue === langue && r.d === d && r.n > 0);
        const avoid = cats.filter((r) => !recentCats.includes(this.catNames[r.c]));
        if (avoid.length) cats = avoid;
        // tirage pondéré par la racine du volume : les grosses catégories sortent plus, sans écraser les petites
        const tries = cats.slice();
        while (tries.length) {
          const tot = tries.reduce((s, r) => s + Math.sqrt(r.n), 0);
          let x = Math.random() * tot; let k = 0;
          while (k < tries.length - 1 && (x -= Math.sqrt(tries[k].n)) > 0) k++;
          const cat = tries.splice(k, 1)[0];
          const row = fresh.get(langue, ...STATUTS_JOUABLES, d, cat.c, usedJson) || any.get(langue, ...STATUTS_JOUABLES, d, cat.c, usedJson);
          if (row) {
            return {
              id: row.id, text: row.intitule, answer: row.reponse, wrong: JSON.parse(row.mauvaises),
              category: this.catNames[row.categorie_id], difficulty: row.difficulte, explanation: row.explication,
            };
          }
        }
      }
      return null;
    };
  }

  // Appelé après chaque question : statistiques, questions vues, calibrage de la difficulté
  record({ qid, results }, idMap) {
    // seules les réponses de vrais joueurs comptent (les bots fausseraient le calibrage)
    const answered = results.filter((r) => r.choice != null && Number.isInteger(idMap[r.id]));
    const ok = answered.filter((r) => r.correct);
    this.stmtUpdate.run(answered.length, ok.length, ok.reduce((s, r) => s + r.reaction, 0), qid);
    const now = Date.now();
    for (const r of results) { const dbId = idMap[r.id]; if (Number.isInteger(dbId)) this.stmtVue.run(dbId, qid, now); }
    const s = this.stmtGet.get(qid);
    if (s && s.nb_reponses >= 30) {
      const t = s.nb_correctes / s.nb_reponses;
      const d = t > 0.75 ? 1 : t > 0.58 ? 2 : t > 0.42 ? 3 : t > 0.28 ? 4 : 5;
      this.stmtCalib.run(d, qid);
    }
  }
}

module.exports = { QuestionPicker, STATUTS_JOUABLES };
