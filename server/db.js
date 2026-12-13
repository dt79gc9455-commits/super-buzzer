// Base de données Super Buzzer — SQLite (better-sqlite3).
// Le schéma suit le cahier des charges §6 et §11. Pour la production à très
// grande échelle, le même schéma se porte tel quel sur PostgreSQL.
const path = require('path');
const Database = require('better-sqlite3');

const DIFFICULTES = ['Débutant', 'Classique', 'Confirmé', 'Expert', 'All Stars'];

const CATEGORIES = [
  'Histoire', 'Géographie', 'Sciences', 'Nature et animaux', 'Sport', 'Football',
  'Cinéma', 'Séries télévisées', 'Musique', 'Célébrités', 'Littérature', 'Arts',
  'Jeux vidéo', 'Informatique', 'Technologie', 'Cuisine', 'Gastronomie',
  'Politique et institutions', 'Culture générale', 'Mathématiques', 'Astronomie',
  'Automobiles', 'Marques et entreprises', 'Inventions', 'Corps humain',
  'Mythologie', 'Religions', 'Langues et expressions', 'Culture populaire',
  'Télévision', 'Actualités', 'Énigmes', 'Belgique', 'Bande dessinée', 'Orthographe',
  'Jeux de lettres', 'Vie quotidienne', 'Insolite', 'Tourisme', 'Archéologie', 'Internet',
];

function normaliser(txt) {
  return String(txt || '')
    .toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function open(file) {
  const dbFile = file || process.env.SB_DB || path.join(__dirname, '..', 'data', 'superbuzzer.db');
  require('fs').mkdirSync(path.dirname(dbFile), { recursive: true });
  const db = new Database(dbFile);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
  CREATE TABLE IF NOT EXISTS langues (
    code TEXT PRIMARY KEY, nom TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY, nom TEXT NOT NULL, parent_id INTEGER REFERENCES categories(id),
    UNIQUE(nom, parent_id)
  );
  CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY,
    langue TEXT NOT NULL DEFAULT 'fr' REFERENCES langues(code),
    intitule TEXT NOT NULL,
    reponse TEXT NOT NULL,                 -- bonne réponse
    mauvaises TEXT NOT NULL DEFAULT '[]',  -- JSON : propositions fausses (QCM)
    reponses_acceptees TEXT NOT NULL DEFAULT '[]', -- JSON : variantes acceptées (mode saisie libre)
    categorie_id INTEGER NOT NULL REFERENCES categories(id),
    sous_categorie_id INTEGER REFERENCES categories(id),
    difficulte INTEGER NOT NULL DEFAULT 2 CHECK (difficulte BETWEEN 1 AND 5),
    difficulte_source TEXT NOT NULL DEFAULT 'estimee', -- estimee | manuelle | calibree
    explication TEXT,
    source_verification TEXT,
    date_verification TEXT,
    statut TEXT NOT NULL DEFAULT 'a_verifier', -- valide | importee | a_verifier | rejetee
    motif_signalement TEXT,
    origine TEXT NOT NULL DEFAULT 'admin',     -- import | admin | ia
    texte_original TEXT,
    hash_norm TEXT NOT NULL,
    nb_utilisations INTEGER NOT NULL DEFAULT 0,
    nb_reponses INTEGER NOT NULL DEFAULT 0,
    nb_correctes INTEGER NOT NULL DEFAULT 0,
    temps_total_ms INTEGER NOT NULL DEFAULT 0,
    derniere_utilisation TEXT,
    cree_le TEXT NOT NULL DEFAULT (datetime('now')),
    modifie_le TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_q_jeu ON questions(langue, statut, difficulte, categorie_id);
  CREATE INDEX IF NOT EXISTS idx_q_hash ON questions(langue, hash_norm);
  CREATE INDEX IF NOT EXISTS idx_q_usage ON questions(nb_utilisations);

  CREATE TABLE IF NOT EXISTS joueurs (
    id INTEGER PRIMARY KEY, jeton TEXT UNIQUE NOT NULL, pseudo TEXT NOT NULL,
    avatar TEXT NOT NULL DEFAULT '{}', classement INTEGER NOT NULL DEFAULT 1000,
    parties INTEGER NOT NULL DEFAULT 0, victoires INTEGER NOT NULL DEFAULT 0,
    finales INTEGER NOT NULL DEFAULT 0, bonnes_reponses INTEGER NOT NULL DEFAULT 0,
    reponses INTEGER NOT NULL DEFAULT 0, cree_le TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS parties (
    id INTEGER PRIMARY KEY, mode TEXT, difficulte INTEGER, debut TEXT, fin TEXT,
    vainqueur_id INTEGER REFERENCES joueurs(id), resume TEXT
  );
  CREATE TABLE IF NOT EXISTS partie_joueurs (
    partie_id INTEGER REFERENCES parties(id), joueur_id INTEGER REFERENCES joueurs(id),
    rang INTEGER, manche_atteinte INTEGER, PRIMARY KEY (partie_id, joueur_id)
  );
  -- Questions déjà vues par chaque joueur : évite les répétitions d'une partie à l'autre
  CREATE TABLE IF NOT EXISTS vues (
    joueur_id INTEGER NOT NULL, question_id INTEGER NOT NULL, vue_le INTEGER NOT NULL,
    PRIMARY KEY (joueur_id, question_id)
  ) WITHOUT ROWID;
  `);
  // migrations douces
  const cols = db.prepare('PRAGMA table_info(questions)').all().map((c) => c.name);
  if (!cols.includes('belge')) db.exec('ALTER TABLE questions ADD COLUMN belge INTEGER NOT NULL DEFAULT 0');
  if (!cols.includes('theme')) db.exec('ALTER TABLE questions ADD COLUMN theme TEXT');
  db.prepare(`INSERT OR IGNORE INTO langues(code, nom) VALUES ('fr', 'Français')`).run();
  const insCat = db.prepare('INSERT OR IGNORE INTO categories(nom, parent_id) VALUES (?, NULL)');
  for (const c of CATEGORIES) insCat.run(c);
  return db;
}

function categorieId(db, nom, parentId = null) {
  const sel = parentId == null
    ? db.prepare('SELECT id FROM categories WHERE nom = ? AND parent_id IS NULL').get(nom)
    : db.prepare('SELECT id FROM categories WHERE nom = ? AND parent_id = ?').get(nom, parentId);
  if (sel) return sel.id;
  return db.prepare('INSERT INTO categories(nom, parent_id) VALUES (?, ?)').run(nom, parentId).lastInsertRowid;
}

module.exports = { open, normaliser, categorieId, DIFFICULTES, CATEGORIES };
