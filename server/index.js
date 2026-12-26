// Serveur Super Buzzer : HTTP (client + API admin) et WebSocket (temps réel).
// Toutes les décisions de jeu sont prises ici, jamais sur le téléphone.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const kart = require('./kart'); // fichiers du kart, utilisés aussi par Zinzin Party ; le jeu lui-même est sur Cloudflare
const KART = 'https://zinzin-kart.zinzins.workers.dev/kart/';
const party = require('./party'); // Zinzin Party, servi sous /party/
const enLigne = (jeu) => [...jeu.rooms.values()].reduce((n, r) => n + r.players.filter((p) => p.ws).length, 0); // joueurs en ligne : à regarder avant une mise à jour du site
const { open, normaliser, categorieId, DIFFICULTES } = require('./db');
const { QuestionPicker } = require('./questions');
const { Game } = require('../shared/engine');
const { importer } = require('../scripts/import-csv');

const PORT = Number(process.env.PORT || 8080);
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || ''; // vide = administration désactivée
const FILL_BOTS_AFTER_MS = Number(process.env.FILL_BOTS_AFTER_MS ?? 20000); // 0 = jamais de bots en public
const RECONNECT_MS = 10000;
// SB_TIME_SCALE=0.2 accélère tous les délais (tests automatiques uniquement)
const { DEFAULTS } = require('../shared/engine');
const SCALE = Number(process.env.SB_TIME_SCALE || 1);
const GAME_CONFIG = SCALE === 1 ? {} : Object.fromEntries(['introMs', 'readMinMs', 'readMaxMs', 'answerMs', 'revealMs', 'fightRevealMs', 'roundEndMs', 'choicesLeadMs'].map((k) => [k, Math.round(DEFAULTS[k] * SCALE)]));

const db = open();
// Première mise en route (base vide, par ex. hébergeur sans disque persistant) : on importe les CSV du dossier seed/
(function seed() {
  const n = db.prepare("SELECT COUNT(*) n FROM questions WHERE statut IN ('valide','importee')").get().n;
  const dir = path.join(__dirname, '..', 'seed');
  if (n > 0 || !fs.existsSync(dir)) return;
  for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.csv')).sort()) {
    const st = importer(db, fs.readFileSync(path.join(dir, f), 'utf8'), { statut: 'importee' });
    console.log('Import', f, JSON.stringify(st));
  }
})();
const picker = new QuestionPicker(db);
if (!ADMIN_PASSWORD) console.warn('Administration désactivée : définis ADMIN_PASSWORD pour l\'activer');

// ---------------------------------------------------------------- joueurs
const stmt = {
  byToken: db.prepare('SELECT * FROM joueurs WHERE jeton = ?'),
  insJoueur: db.prepare('INSERT INTO joueurs(jeton, pseudo, avatar) VALUES (?, ?, ?)'),
  updJoueur: db.prepare('UPDATE joueurs SET pseudo = ?, avatar = ? WHERE id = ?'),
  insPartie: db.prepare('INSERT INTO parties(mode, difficulte, debut, fin, vainqueur_id, resume) VALUES (?, ?, ?, ?, ?, ?)'),
  insPJ: db.prepare('INSERT INTO partie_joueurs(partie_id, joueur_id, rang, manche_atteinte) VALUES (?, ?, ?, ?)'),
  updStats: db.prepare(`UPDATE joueurs SET parties = parties + 1, victoires = victoires + ?, finales = finales + ?,
    classement = MAX(0, classement + ?), reponses = reponses + ?, bonnes_reponses = bonnes_reponses + ? WHERE id = ?`),
};
const POINTS_CLASSEMENT = { 6: [30, 18, 8, 2, -6, -10], 7: [32, 19, 9, 3, -4, -7, -10], 8: [34, 20, 10, 4, -2, -6, -8, -12] };

function cleanPseudo(s) { return String(s || '').replace(/[<>]/g, '').trim().slice(0, 16) || 'Joueur'; }
function cleanAvatar(a) {
  const ok = {}; const src = a && typeof a === 'object' ? a : {};
  for (const k of ['skin', 'hair', 'hairStyle', 'shirt', 'eyes', 'acc']) if (typeof src[k] === 'string' && src[k].length < 12) ok[k] = src[k];
  return ok;
}

// ---------------------------------------------------------------- connexions
const clients = new Map(); // ws → client
const players = new Map(); // dbId → client (dernière connexion)

function send(ws, type, payload = {}) {
  if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type, ...payload }));
}

// ---------------------------------------------------------------- salons
const rooms = new Map(); // code → Room
const BOT_NAMES = ['Lucie', 'Karim', 'Sofia', 'Maxime', 'Inès', 'Théo', 'Nadia', 'Hugo', 'Yasmine', 'Jules', 'Léa', 'Samir'];
const BOT_COLORS = ['#f5c08a', '#d99a6c', '#a0673f', '#6b4226', '#ffd9b3'];
const BOT_PROFILE = { 1: [0.72, 3800], 2: [0.66, 3400], 3: [0.6, 3100], 4: [0.56, 2900], 5: [0.52, 2700] };

function newCode() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let c; do { c = Array.from({ length: 4 }, () => A[crypto.randomInt(A.length)]).join(''); } while (rooms.has(c));
  return c;
}

class Room {
  constructor({ isPrivate, difficulty, host, size = 6 }) {
    this.code = newCode(); this.isPrivate = isPrivate; this.difficulty = difficulty;
    // 6 ou 8 places selon le choix du joueur (public comme privé)
    this.capacity = size === 8 ? 8 : 6;
    this.hostId = host ? host.dbId : null; this.members = []; // { dbId, client|null, name, avatar }
    this.state = 'lobby'; this.game = null; this.created = Date.now(); this.startTimer = null; this.fillTimer = null;
    rooms.set(this.code, this);
  }
  info() {
    return {
      code: this.code, private: this.isPrivate, difficulty: this.difficulty, capacity: this.capacity, difficultyName: DIFFICULTES[this.difficulty - 1],
      hostId: this.hostId, state: this.state, startsAt: this.startsAt || null,
      members: this.members.map((m) => ({ id: 'p' + m.dbId, name: m.name, avatar: m.avatar, connected: !!m.client })),
    };
  }
  broadcast(type, payload) { for (const m of this.members) if (m.client) send(m.client.ws, type, payload); }
  push() { this.broadcast('room', { room: this.info() }); }
  add(client) {
    if (this.members.find((m) => m.dbId === client.dbId)) return true;
    if (this.state !== 'lobby' || this.members.length >= this.capacity) return false;
    this.members.push({ dbId: client.dbId, client, name: client.pseudo, avatar: client.avatar });
    client.room = this; this.push();
    if (!this.isPrivate) this.checkPublicStart();
    return true;
  }
  remove(client) {
    const m = this.members.find((x) => x.dbId === client.dbId); if (!m) return;
    if (this.state === 'playing') { m.client = null; this.game.leave('p' + m.dbId); }
    else this.members = this.members.filter((x) => x !== m);
    client.room = null;
    if (this.hostId === client.dbId && this.members.length) this.hostId = this.members[0].dbId;
    if (!this.members.some((x) => x.client)) return this.destroy();
    if (this.state === 'lobby') { this.cancelStart(); this.push(); if (!this.isPrivate) this.checkPublicStart(); }
  }
  checkPublicStart() {
    if (this.members.length === this.capacity) return this.countdown(3000);
    clearTimeout(this.fillTimer);
    // parties publiques : si personne d'autre n'arrive, on complète avec des bots
    if (FILL_BOTS_AFTER_MS > 0) {
      this.fillAt = Date.now() + FILL_BOTS_AFTER_MS;
      this.fillTimer = setTimeout(() => this.state === 'lobby' && this.countdown(3000), FILL_BOTS_AFTER_MS);
      this.broadcast('fill_bots_at', { at: this.fillAt });
    }
  }
  countdown(ms) {
    if (this.startTimer) return;
    clearTimeout(this.fillTimer);
    this.startsAt = Date.now() + ms; this.push();
    this.startTimer = setTimeout(() => this.start(), ms);
  }
  cancelStart() { clearTimeout(this.startTimer); this.startTimer = null; this.startsAt = null; }
  destroy() { this.cancelStart(); clearTimeout(this.fillTimer); if (this.game && !this.game.finished) this.game.abort(); rooms.delete(this.code); }

  start() {
    if (this.state !== 'lobby') return;
    this.state = 'playing'; this.startTimer = null;
    const list = this.members.map((m) => ({ id: 'p' + m.dbId, name: m.name, avatar: m.avatar }));
    const used = new Set(list.map((x) => x.name));
    const names = BOT_NAMES.filter((n) => !used.has(n)).sort(() => Math.random() - 0.5);
    let i = 0;
    // moins de 6 joueurs → des bots complètent jusqu'à 6 ; à partir de 6 vrais joueurs, aucun bot
    const target = Math.max(6, list.length);
    while (list.length < target) {
      const [skill, speed] = BOT_PROFILE[this.difficulty];
      list.push({
        id: 'bot' + i, name: names[i] || 'Bot ' + i,
        avatar: { skin: BOT_COLORS[i % 5], shirt: ['#3b82f6', '#22c55e', '#ef4444', '#a855f7', '#f59e0b'][i % 5], hairStyle: ['court', 'long', 'chignon', 'rase'][i % 4], hair: ['#2b1a10', '#d4a017', '#7b3f00', '#111'][i % 4] },
        bot: { skill: skill + (Math.random() - 0.5) * 0.12, speed: speed * (0.85 + Math.random() * 0.3) },
      });
      i++;
    }
    this.idMap = Object.fromEntries(this.members.map((m) => ['p' + m.dbId, m.dbId]));
    this.startedAt = new Date().toISOString();
    this.game = new Game({
      players: list, config: GAME_CONFIG,
      pickQuestion: picker.forGame({ difficulty: this.difficulty, playerIds: this.members.map((m) => m.dbId) }),
      emit: (type, payload) => this.onEvent(type, payload),
      onQuestionResult: (r) => { try { picker.record(r, this.idMap); } catch (e) { console.error(e); } },
      onEnd: (res) => this.onEnd(res),
    });
    this.push();
    this.game.start();
  }
  onEvent(type, payload) {
    if (type === 'question') this.lastQuestionAt = Date.now();
    this.broadcast('ev', { ev: type, data: payload, st: Date.now() });
  }
  onEnd(res) {
    this.state = 'over';
    if (!res.aborted) {
      try { this.persist(res); } catch (e) { console.error('persist', e); }
    }
    this.prev = new Set(this.members.map((m) => m.dbId));
    // le salon reste ouvert pour la revanche (mêmes joueurs, même code)
    this.overTimer = setTimeout(() => this.state === 'over' && this.destroy(), 10 * 60000); this.overTimer.unref();
  }
  rematch(client) {
    if (!this.prev || !this.prev.has(client.dbId)) return false;
    if (this.state === 'over') {
      // premier à demander : on repasse le salon en attente, les autres sont invités à le rejoindre
      clearTimeout(this.overTimer);
      const others = this.members.filter((m) => m.dbId !== client.dbId && m.client);
      this.state = 'lobby'; this.game = null; this.startsAt = null; this.cancelStart(); clearTimeout(this.fillTimer);
      this.members = this.members.filter((m) => m.dbId === client.dbId);
      if (this.isPrivate) this.hostId = client.dbId;
      this.lastInvite = client.pseudo;
      for (const m of others) send(m.client.ws, 'rematch_open', { code: this.code, by: client.pseudo });
      this.push();
      if (!this.isPrivate) this.checkPublicStart();
      return true;
    }
    if (this.state === 'lobby') { client.room = this; return this.add(client); }
    return false;
  }
  persist(res) {
    const tx = db.transaction(() => {
      const winnerDb = this.idMap[res.winner] || null;
      const partie = stmt.insPartie.run(this.isPrivate ? 'prive' : 'public', this.difficulty, this.startedAt, new Date().toISOString(), winnerDb,
        JSON.stringify({ ranking: res.ranking, how: res.how, names: this.game.players.map((p) => [p.id, p.name]) })).lastInsertRowid;
      res.ranking.forEach((pid, rank) => {
        const dbId = this.idMap[pid]; if (!dbId) return;
        const pl = this.game.p(pid);
        const reached = pl.eliminatedIn ? pl.eliminatedIn : 3;
        let nb = 0, ok = 0;
        for (const h of res.history) { const r = h.results.find((x) => x.id === pid); if (r && r.choice != null) { nb++; if (r.correct) ok++; } }
        stmt.insPJ.run(partie, dbId, rank + 1, reached);
        stmt.updStats.run(rank === 0 ? 1 : 0, rank <= 1 ? 1 : 0, POINTS_CLASSEMENT[res.ranking.length][rank], nb, ok, dbId);
      });
    });
    tx();
  }
}

function findPublicRoom(difficulty, size) {
  for (const r of rooms.values()) if (!r.isPrivate && r.state === 'lobby' && r.difficulty === difficulty && r.capacity === size && r.members.length < size) return r;
  return null;
}

// ---------------------------------------------------------------- messages temps réel
function onMessage(client, msg) {
  const { ws } = client;
  switch (msg.type) {
    case 'sync': return send(ws, 'sync', { c0: msg.c0, s: Date.now() });
    case 'pong': {
      const rtt = Date.now() - Number(msg.ts);
      if (rtt >= 0 && rtt < 5000) { client.rtts.push(rtt); if (client.rtts.length > 12) client.rtts.shift(); }
      return;
    }
    case 'hello': {
      let row = msg.token ? stmt.byToken.get(String(msg.token)) : null;
      const pseudo = cleanPseudo(msg.pseudo); const avatar = cleanAvatar(msg.avatar);
      if (!row) {
        const token = crypto.randomBytes(18).toString('base64url');
        stmt.insJoueur.run(token, pseudo, JSON.stringify(avatar)); row = stmt.byToken.get(token);
      } else stmt.updJoueur.run(pseudo, JSON.stringify(avatar), row.id);
      client.dbId = row.id; client.pseudo = pseudo; client.avatar = avatar;
      // reconnexion : on retrouve la partie en cours
      const old = players.get(row.id);
      if (old && old !== client && old.room) {
        const room = old.room; const m = room.members.find((x) => x.dbId === row.id);
        if (m) { m.client = client; client.room = room; old.room = null; clearTimeout(old.leaveTimer); if (room.game) room.game.rejoin('p' + row.id); }
      }
      players.set(row.id, client);
      send(ws, 'welcome', { token: row.jeton, me: { id: 'p' + row.id, pseudo, avatar, classement: row.classement } });
      if (client.room) {
        send(ws, 'room', { room: client.room.info() });
        if (client.room.game) send(ws, 'snapshot', { state: client.room.game.snapshot(), st: Date.now() });
      }
      return;
    }
  }
  if (!client.dbId) return send(ws, 'error', { message: 'Présente-toi d’abord (hello)' });
  switch (msg.type) {
    case 'quick': {
      if (client.room) client.room.remove(client);
      const d = Math.min(5, Math.max(1, Number(msg.difficulty) || 2));
      const size = Number(msg.size) === 8 ? 8 : 6;
      const room = findPublicRoom(d, size) || new Room({ isPrivate: false, difficulty: d, size });
      room.add(client); return;
    }
    case 'create': {
      if (client.room) client.room.remove(client);
      const d = Math.min(5, Math.max(1, Number(msg.difficulty) || 2));
      new Room({ isPrivate: true, difficulty: d, host: client, size: Number(msg.size) === 8 ? 8 : 6 }).add(client); return;
    }
    case 'join': {
      const room = rooms.get(String(msg.code || '').toUpperCase().trim());
      if (!room) return send(ws, 'error', { message: 'Salon introuvable' });
      if (client.room && client.room !== room) client.room.remove(client);
      if (!room.add(client)) return send(ws, 'error', { message: room.state !== 'lobby' ? 'La partie a déjà commencé' : 'Salon complet' });
      return;
    }
    case 'set_difficulty': {
      const r = client.room; if (!r || r.hostId !== client.dbId || r.state !== 'lobby') return;
      r.difficulty = Math.min(5, Math.max(1, Number(msg.difficulty) || 2)); return r.push();
    }
    case 'start': {
      const r = client.room; if (!r || r.state !== 'lobby') return;
      if (r.isPrivate && r.hostId !== client.dbId) return send(ws, 'error', { message: 'Seul l’hôte peut lancer' });
      return r.countdown(3000);
    }
    case 'rematch': {
      const room = rooms.get(String(msg.code || '').toUpperCase().trim());
      if (!room || !room.rematch(client)) return send(ws, 'rematch_failed', {});
      return;
    }
    case 'leave': if (client.room) client.room.remove(client); return send(ws, 'left');
    case 'answer': {
      const r = client.room; if (!r || !r.game) return;
      const g = r.game; const now = Date.now();
      if (!g.q || g.q.id !== msg.qid) return send(ws, 'answer_ack', { ok: false, reason: 'stale' });
      // Compensation de latence : le téléphone mesure le temps de réaction depuis l'affichage
      // des propositions. Le serveur l'accepte mais ne le laisse jamais descendre sous
      // (temps écoulé côté serveur − marge réseau mesurée), plafonnée à 600 ms → impossible
      // de « gagner » plus que sa propre latence en trichant.
      const elapsed = now - g.q.unlockAt;
      const sorted = client.rtts.slice().sort((a, b) => a - b);
      const rtt90 = sorted.length ? sorted[Math.floor(sorted.length * 0.9)] : 150;
      const margin = Math.min(600, rtt90 + 50);
      let reaction = Number(msg.reaction);
      if (!Number.isFinite(reaction)) reaction = elapsed;
      reaction = Math.min(Math.max(reaction, elapsed - margin), Math.max(elapsed, 0));
      const res = g.answer('p' + client.dbId, msg.qid, Number(msg.choice), Math.round(reaction));
      return send(ws, 'answer_ack', { qid: msg.qid, ...res });
    }
    case 'profile': return send(ws, 'profile', { profile: profil(client.dbId) });
    case 'leaderboard': return send(ws, 'leaderboard', { list: classement() });
  }
}

function profil(dbId) {
  const j = db.prepare('SELECT id, pseudo, avatar, classement, parties, victoires, finales, reponses, bonnes_reponses, cree_le FROM joueurs WHERE id = ?').get(dbId);
  if (!j) return null;
  const rang = db.prepare('SELECT COUNT(*) + 1 r FROM joueurs WHERE classement > ?').get(j.classement).r;
  const historique = db.prepare(`SELECT p.id, p.fin, p.mode, p.difficulte, pj.rang, pj.manche_atteinte FROM partie_joueurs pj
    JOIN parties p ON p.id = pj.partie_id WHERE pj.joueur_id = ? ORDER BY p.id DESC LIMIT 20`).all(dbId);
  return { ...j, avatar: JSON.parse(j.avatar), rang, historique };
}
function classement() {
  return db.prepare('SELECT pseudo, avatar, classement, parties, victoires FROM joueurs WHERE parties > 0 ORDER BY classement DESC LIMIT 50').all()
    .map((r) => ({ ...r, avatar: JSON.parse(r.avatar) }));
}

// ---------------------------------------------------------------- HTTP : fichiers + API admin
const PUBLIC = path.join(__dirname, '..', 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

function json(res, code, data) { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(data)); }
function body(req, limit = 50e6) {
  return new Promise((ok, ko) => {
    let n = 0; const chunks = [];
    req.on('data', (c) => { n += c.length; if (n > limit) { ko(new Error('trop gros')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => ok(Buffer.concat(chunks).toString('utf8')));
  });
}
function isAdmin(req) {
  if (!ADMIN_PASSWORD) return false;
  const h = req.headers.authorization || '';
  const given = Buffer.from(h.replace(/^Bearer /, '')); const exp = Buffer.from(ADMIN_PASSWORD);
  return given.length === exp.length && crypto.timingSafeEqual(given, exp);
}

const QCOLS = `q.id, q.langue, q.intitule, q.reponse, q.mauvaises, q.reponses_acceptees, q.categorie_id, c.nom AS categorie,
  q.sous_categorie_id, sc.nom AS sous_categorie, q.difficulte, q.difficulte_source, q.explication, q.source_verification,
  q.date_verification, q.statut, q.motif_signalement, q.origine, q.texte_original, q.nb_utilisations, q.nb_reponses,
  q.nb_correctes, q.cree_le, q.modifie_le`;
const QFROM = 'FROM questions q JOIN categories c ON c.id = q.categorie_id LEFT JOIN categories sc ON sc.id = q.sous_categorie_id';

function saveQuestion(d, id) {
  const intitule = String(d.intitule || '').trim(); const reponse = String(d.reponse || '').trim();
  const mauvaises = (Array.isArray(d.mauvaises) ? d.mauvaises : []).map((x) => String(x).trim()).filter(Boolean);
  if (!intitule || !reponse || mauvaises.length < 1) throw new Error('Intitulé, bonne réponse et au moins une mauvaise réponse sont obligatoires');
  const langue = d.langue || 'fr';
  const catId = Number(d.categorie_id) || categorieId(db, d.categorie || 'Culture générale');
  const scatId = d.sous_categorie ? categorieId(db, d.sous_categorie, catId) : (Number(d.sous_categorie_id) || null);
  const hash = normaliser(intitule) + '#' + normaliser(reponse);
  const dup = db.prepare('SELECT id FROM questions WHERE langue = ? AND hash_norm = ? AND id != ?').get(langue, hash, id || 0);
  if (dup) throw new Error('Doublon de la question #' + dup.id);
  const v = {
    langue, intitule, reponse, mauvaises: JSON.stringify(mauvaises),
    acceptees: JSON.stringify((d.reponses_acceptees || []).map(String).filter(Boolean)), cat: catId, scat: scatId,
    diff: Math.min(5, Math.max(1, Number(d.difficulte) || 2)), explication: d.explication || null,
    source: d.source_verification || null, statut: ['valide', 'importee', 'a_verifier', 'rejetee'].includes(d.statut) ? d.statut : 'a_verifier', hash,
  };
  if (id) {
    db.prepare(`UPDATE questions SET langue=@langue, intitule=@intitule, reponse=@reponse, mauvaises=@mauvaises,
      reponses_acceptees=@acceptees, categorie_id=@cat, sous_categorie_id=@scat, difficulte=@diff, difficulte_source='manuelle',
      explication=@explication, source_verification=@source, statut=@statut, hash_norm=@hash, modifie_le=datetime('now'),
      date_verification = CASE WHEN @statut = 'valide' THEN date('now') ELSE date_verification END,
      motif_signalement = CASE WHEN @statut = 'valide' THEN NULL ELSE motif_signalement END WHERE id=@id`).run({ ...v, id });
    return id;
  }
  return db.prepare(`INSERT INTO questions(langue, intitule, reponse, mauvaises, reponses_acceptees, categorie_id, sous_categorie_id,
    difficulte, difficulte_source, explication, source_verification, statut, origine, hash_norm, date_verification)
    VALUES (@langue, @intitule, @reponse, @mauvaises, @acceptees, @cat, @scat, @diff, 'manuelle', @explication, @source, @statut,
    'admin', @hash, CASE WHEN @statut = 'valide' THEN date('now') END)`).run(v).lastInsertRowid;
}

async function api(req, res, url) {
  const p = url.pathname; const m = req.method;
  if (p === '/api/classement') return json(res, 200, classement());
  if (p === '/api/sante') return json(res, 200, { ok: true, salons: rooms.size, connectes: clients.size, party: enLigne(party) });
  if (!p.startsWith('/api/admin/')) return json(res, 404, { error: 'inconnu' });
  if (!isAdmin(req)) return json(res, 401, { error: ADMIN_PASSWORD ? 'Mot de passe admin requis' : 'Administration désactivée (ADMIN_PASSWORD non défini sur le serveur)' });
  const sub = p.slice('/api/admin/'.length);
  try {
    if (sub === 'questions' && m === 'GET') {
      const s = url.searchParams; const where = ['1=1']; const args = [];
      if (s.get('id')) { where.push('q.id = ?'); args.push(Number(s.get('id'))); }
      if (s.get('q')) { where.push('(q.intitule LIKE ? OR q.reponse LIKE ?)'); args.push('%' + s.get('q') + '%', '%' + s.get('q') + '%'); }
      if (s.get('categorie')) { where.push('q.categorie_id = ?'); args.push(Number(s.get('categorie'))); }
      if (s.get('statut')) { where.push('q.statut = ?'); args.push(s.get('statut')); }
      if (s.get('difficulte')) { where.push('q.difficulte = ?'); args.push(Number(s.get('difficulte'))); }
      if (s.get('langue')) { where.push('q.langue = ?'); args.push(s.get('langue')); }
      const tri = { recent: 'q.id DESC', utilisees: 'q.nb_utilisations DESC', difficiles: 'CAST(q.nb_correctes AS REAL)/MAX(q.nb_reponses,1) ASC', id: 'q.id ASC' }[s.get('tri')] || 'q.id DESC';
      const page = Math.max(0, Number(s.get('page')) || 0);
      const total = db.prepare(`SELECT COUNT(*) n ${QFROM} WHERE ${where.join(' AND ')}`).get(...args).n;
      const rows = db.prepare(`SELECT ${QCOLS} ${QFROM} WHERE ${where.join(' AND ')} ORDER BY ${tri} LIMIT 50 OFFSET ?`).all(...args, page * 50);
      return json(res, 200, { total, rows: rows.map((r) => ({ ...r, mauvaises: JSON.parse(r.mauvaises), reponses_acceptees: JSON.parse(r.reponses_acceptees) })) });
    }
    if (sub === 'questions' && m === 'POST') return json(res, 200, { id: saveQuestion(JSON.parse(await body(req))) });
    let mm;
    if ((mm = sub.match(/^questions\/(\d+)$/))) {
      const id = Number(mm[1]);
      if (m === 'PUT') { saveQuestion(JSON.parse(await body(req)), id); return json(res, 200, { ok: true }); }
      if (m === 'DELETE') { db.prepare('DELETE FROM questions WHERE id = ?').run(id); db.prepare('DELETE FROM vues WHERE question_id = ?').run(id); return json(res, 200, { ok: true }); }
    }
    if ((mm = sub.match(/^questions\/(\d+)\/statut$/)) && m === 'POST') {
      const d = JSON.parse(await body(req));
      if (!['valide', 'importee', 'a_verifier', 'rejetee'].includes(d.statut)) throw new Error('statut invalide');
      db.prepare(`UPDATE questions SET statut = ?, modifie_le = datetime('now'),
        source_verification = COALESCE(?, source_verification),
        date_verification = CASE WHEN ? = 'valide' THEN date('now') ELSE date_verification END,
        motif_signalement = CASE WHEN ? = 'valide' THEN NULL ELSE COALESCE(?, motif_signalement) END WHERE id = ?`)
        .run(d.statut, d.source || null, d.statut, d.statut, d.motif || null, Number(mm[1]));
      return json(res, 200, { ok: true });
    }
    if (sub === 'import' && m === 'POST') {
      const st = importer(db, await body(req), { statut: url.searchParams.get('statut') || 'a_verifier', origine: url.searchParams.get('origine') || 'import' });
      picker.refreshCounts(); return json(res, 200, st);
    }
    if (sub === 'doublons') {
      const rows = db.prepare(`SELECT substr(hash_norm, 1, instr(hash_norm, '#') - 1) AS cle, COUNT(*) n, group_concat(id) ids,
        MIN(intitule) intitule FROM questions GROUP BY langue, cle HAVING n > 1 ORDER BY n DESC LIMIT 200`).all();
      return json(res, 200, rows);
    }
    if (sub === 'stats') {
      const g = (sql, ...a) => db.prepare(sql).all(...a);
      const avg = db.prepare('SELECT AVG(nb_utilisations) a FROM questions WHERE nb_utilisations > 0').get().a || 0;
      return json(res, 200, {
        total: db.prepare('SELECT COUNT(*) n FROM questions').get().n,
        parStatut: g('SELECT statut, COUNT(*) n FROM questions GROUP BY 1'),
        parDifficulte: g('SELECT difficulte, COUNT(*) n FROM questions WHERE statut IN (\'valide\',\'importee\') GROUP BY 1'),
        parCategorie: g(`SELECT c.id, c.nom, COUNT(q.id) n, SUM(q.statut = 'valide') valides FROM categories c LEFT JOIN questions q ON q.categorie_id = c.id
          WHERE c.parent_id IS NULL GROUP BY c.id ORDER BY n DESC`),
        parLangue: g('SELECT langue, COUNT(*) n FROM questions GROUP BY 1'),
        tropUtilisees: g(`SELECT id, intitule, nb_utilisations FROM questions WHERE nb_utilisations > ? ORDER BY nb_utilisations DESC LIMIT 30`, Math.max(3, avg * 3)),
        jamaisUtilisees: db.prepare('SELECT COUNT(*) n FROM questions WHERE nb_utilisations = 0').get().n,
        plusRatees: g(`SELECT id, intitule, nb_reponses, nb_correctes FROM questions WHERE nb_reponses >= 10 ORDER BY CAST(nb_correctes AS REAL)/nb_reponses ASC LIMIT 15`),
        joueurs: db.prepare('SELECT COUNT(*) n FROM joueurs').get().n,
        parties: db.prepare('SELECT COUNT(*) n FROM parties').get().n,
        enLigne: { salons: rooms.size, connectes: clients.size },
      });
    }
    if (sub === 'categories' && m === 'GET') {
      const n1 = Object.fromEntries(db.prepare('SELECT categorie_id k, COUNT(*) n FROM questions GROUP BY 1').all().map((r) => [r.k, r.n]));
      const n2 = Object.fromEntries(db.prepare('SELECT sous_categorie_id k, COUNT(*) n FROM questions WHERE sous_categorie_id IS NOT NULL GROUP BY 1').all().map((r) => [r.k, r.n]));
      return json(res, 200, db.prepare('SELECT id, nom, parent_id FROM categories ORDER BY parent_id IS NOT NULL, nom').all().map((c) => ({ ...c, n: (c.parent_id ? n2[c.id] : n1[c.id]) || 0 })));
    }
    if (sub === 'categories' && m === 'POST') {
      const d = JSON.parse(await body(req));
      if (d.id && d.nom) { db.prepare('UPDATE categories SET nom = ? WHERE id = ?').run(String(d.nom).trim(), Number(d.id)); }
      else categorieId(db, String(d.nom).trim(), d.parent_id ? Number(d.parent_id) : null);
      picker.refreshCounts(); return json(res, 200, { ok: true });
    }
    if (sub === 'langues' && m === 'GET') return json(res, 200, db.prepare('SELECT l.*, (SELECT COUNT(*) FROM questions q WHERE q.langue = l.code) n FROM langues l').all());
    if (sub === 'langues' && m === 'POST') {
      const d = JSON.parse(await body(req));
      if (!/^[a-z]{2,3}(-[A-Z]{2})?$/.test(d.code || '')) throw new Error('Code langue attendu, ex. « nl » ou « en »');
      db.prepare('INSERT OR REPLACE INTO langues(code, nom, active) VALUES (?, ?, 1)').run(d.code, d.nom || d.code);
      return json(res, 200, { ok: true });
    }
    return json(res, 404, { error: 'inconnu' });
  } catch (e) { return json(res, 400, { error: e.message }); }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname.startsWith('/api/')) return api(req, res, url);
  if (['/kart', '/kart/', '/kart/index.html'].includes(url.pathname)) { res.writeHead(302, { Location: KART + url.search, 'Cache-Control': 'no-store' }); return res.end(); }
  if (kart.http(req, res, url.pathname) || party.http(req, res, url.pathname)) return;
  let file = url.pathname === '/' ? '/index.html' : url.pathname === '/admin' ? '/admin.html' : url.pathname;
  const root = file.startsWith('/shared/') ? path.join(__dirname, '..') : PUBLIC;
  const full = path.normalize(path.join(root, file));
  if (!full.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.readFile(full, (err, data) => {
    if (err) { res.writeHead(404); return res.end('Introuvable'); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(full)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(data);
  });
});

const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });
server.on('upgrade', (req, socket, head) => {
  const chemin = req.url.split('?')[0];
  if (chemin === '/ws') wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  else if (chemin === '/party/ws') party.upgrade(req, socket, head);
  else socket.destroy();
});
wss.on('connection', (ws) => {
  const client = { ws, dbId: null, room: null, rtts: [], budget: 40 };
  clients.set(ws, client);
  ws.on('message', (raw) => {
    if (--client.budget < 0) return; // anti-flood : ~40 messages / seconde
    let msg; try { msg = JSON.parse(raw); } catch { return; }
    try { onMessage(client, msg); } catch (e) { console.error(e); }
  });
  ws.on('close', () => {
    clients.delete(ws);
    if (players.get(client.dbId) === client) players.delete(client.dbId);
    const room = client.room;
    if (!room) return;
    if (room.state === 'playing') {
      // on laisse quelques secondes pour revenir (perte de réseau, appli en arrière-plan)
      const m = room.members.find((x) => x.dbId === client.dbId); if (m) m.client = null;
      client.leaveTimer = setTimeout(() => {
        if (m && !m.client) { room.game.leave('p' + client.dbId); if (!room.members.some((x) => x.client)) room.destroy(); }
      }, RECONNECT_MS);
    } else room.remove(client);
  });
});
setInterval(() => {
  const ts = Date.now();
  for (const c of clients.values()) { c.budget = 40; send(c.ws, 'ping', { ts }); }
}, 1000).unref();

server.listen(PORT, () => console.log(`Super Buzzer prêt sur http://localhost:${PORT}  (admin : /admin)`));
module.exports = { server };
