// Moteur de règles Zinzin Party — partagé entre le navigateur (solo) et le serveur (en ligne).
// Aucun affichage, aucun réseau, aucun chrono : on lui donne un plateau et 4 joueurs, puis on
// répond à ce qu'il attend (this.s.wait) avec act() ou miniResult(). Chaque appel renvoie la liste
// des événements à montrer, dans l'ordre. Tout l'état est dans this.s : JSON simple, à sauvegarder.
// Règles détaillées : party/PLAN.md.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ZPEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const CFG = {
    rounds: [8, 12, 15], players: 4,
    startCoins: 10, crownPrice: 20, crownMinDistance: 8, dice: 10,
    blue: 3, red: 3, finalRounds: 3, finalFactor: 2,
    bets: [5, 10], poorDuel: 3, bonusCrowns: 2,
    solo: [10, 6, 3, 1],                       // chacun pour soi
    team: { win: 8, lose: 2, draw: 5 },        // 2 contre 2
    giant: { solo: 10, trio: 6 },              // 1 contre 3
    rain: 4, treasure: 8, gull: 5, help: 8, share: 5, wind: 2, near: 4, // surprises : pluie pour tous, trésor, mouette, cadeau au dernier, partage du plus riche, cases du vent, distance à la Couronne après le toucan
    gift: 10, // Zinzin finale : pièces du cadeau au dernier
    bag: 3, chili: 3, trio: 3, sting: 6, storm: 3, // objets : place dans le sac, bonus du Piment, dés du Trio, vol de l'Abeille, cases sous l'Orage
    lava: 4, syrup: 3, // volcan : il déborde tous les 4 tours, pièces perdues dans le sirop
    fish: 8, slide: 3, // banquise : pièces données par le pingouin, cases qu'il fait à chaque tour
    items: { miel: 3, bulle: 3, piment: 5, balle: 5, orage: 7, abeille: 7, trio: 12 }, // prix, mesurés avec test/party-objets.js
  };

  const SURPRISES = ['pluie', 'couronne', 'cadeau', 'echange', 'vent', 'tresor', 'mouette', 'boite', 'partage', 'toucan']; // aucune ne touche aux Couronnes gagnées
  const TYPES = ['depart', 'bleue', 'rouge', 'surprise', 'boutique', 'duel', 'tremplin'];
  const LEVELS = ['tranquille', 'sport', 'zinzin'];
  const TITLES = { minijeux: 'miniCoins', marcheur: 'steps', depensier: 'spent', malchanceux: 'reds' }; // titre → compteur

  // Plusieurs joueurs : une seule liste de mini-jeux déjà vus. Un jeu compte comme récent dès qu'un seul d'entre eux vient d'y jouer.
  const together = (lists) => { const age = {}; for (const l of lists) l.forEach((id, i) => { age[id] = Math.min(age[id] ?? Infinity, l.length - i); }); return Object.keys(age).sort((a, b) => age[b] - age[a]); };

  // kind : 'solo' (chacun pour soi), 'team' (2 contre 2), 'giant' (1 contre 3)
  const MINIS = [
    { id: 'mangues', name: 'Pluie de Mangues', kind: 'solo' },
    { id: 'pile-dix', name: 'Pile Dix', kind: 'solo', duel: true },
    { id: 'dalles', name: 'Dalles Fondantes', kind: 'solo' },
    { id: 'barre', name: 'La Barre Folle', kind: 'solo' },
    { id: 'peinture', name: 'Peinture Fraîche', kind: 'solo' },
    { id: 'tambour', name: 'Suis le Tambour', kind: 'solo', duel: true },
    { id: 'baignoires', name: 'Course de Baignoires', kind: 'solo' },
    { id: 'ballon', name: 'Ballon Géant', kind: 'team' },
    { id: 'corde', name: 'Tir à la Corde', kind: 'team' },
    { id: 'geant', name: 'Le Géant et les Trois', kind: 'giant' },
    { id: 'lampe', name: 'La Lampe et les Ombres', kind: 'giant' },
    { id: 'coussins', name: 'Coussins Musicaux', kind: 'solo' },
    { id: 'coffres', name: 'Chacun Son Coffre', kind: 'solo' },
    { id: 'cocos', name: 'Passe-Passe Coco', kind: 'solo', duel: true },
    { id: 'crabes', name: 'Combien de Crabes ?', kind: 'solo', duel: true },
    { id: 'dodo', name: 'Chut, Il Dort !', kind: 'solo' },
    { id: 'gonfle', name: 'Gonfle, Pas Trop !', kind: 'solo', duel: true },
    { id: 'grimpette', name: 'La Grimpette', kind: 'solo', duel: true },
    { id: 'piment', name: 'Piment Brûlant', kind: 'solo' },
    { id: 'paniers', name: 'Tous aux Paniers', kind: 'team' },
    { id: 'boule', name: 'Gare à la Boule', kind: 'giant' },
    { id: 'puree', name: 'Bataille de Purée', kind: 'solo', duel: true },
    { id: 'toque', name: 'Rends-moi Ma Toque', kind: 'solo' },
    { id: 'rubans', name: 'Rubans Fous', kind: 'solo', duel: true },
    { id: 'pasteques', name: 'Gare aux Pastèques', kind: 'solo' },
    { id: 'pont', name: 'Le Pont Caché', kind: 'solo' },
    { id: 'taupes', name: 'Toc la Taupe', kind: 'solo', duel: true },
    { id: 'radeau', name: 'Tous à l\'Eau !', kind: 'solo' },
    { id: 'cocodor', name: 'Le Coco d\'Or', kind: 'solo' },
    { id: 'tresor', name: 'Cherche, Creuse !', kind: 'solo' },
    { id: 'neige', name: 'Bataille de Neige', kind: 'team' },
    { id: 'canon', name: 'Feu sur le Pont !', kind: 'giant' },
    { id: 'pirogue', name: 'La Pirogue', kind: 'team' },
    { id: 'plateau', name: 'Le Grand Plateau', kind: 'team' },
    { id: 'crepes', name: 'Tour de Crêpes', kind: 'team' },
    { id: 'totem', name: 'Le Faux Totem', kind: 'giant' },
    { id: 'pieuvre', name: 'La Pieuvre', kind: 'giant' },
    { id: 'chef', name: 'Le Chef d\'Orchestre', kind: 'giant' },
    { id: 'patate', name: 'La Patate Fantôme', kind: 'solo' },
    { id: 'photo', name: 'Photo de Groupe', kind: 'solo' },
    { id: 'pingouin', name: 'Glisse Pingouin', kind: 'solo', duel: true },
    { id: 'voleur', name: 'Le Voleur de Dodo', kind: 'solo' },
    { id: 'ombre', name: 'À Qui l\'Ombre ?', kind: 'solo', duel: true },
    { id: 'foule', name: 'Trouve-Moi !', kind: 'solo', duel: true },
    { id: 'symbole', name: 'Le Bon Symbole', kind: 'solo' },
    { id: 'tri', name: 'Le Tri Fou', kind: 'solo', duel: true },
    { id: 'sacs', name: 'Course en Sac', kind: 'solo', duel: true },
    { id: 'peche', name: 'Ça Mord !', kind: 'solo', duel: true },
    { id: 'fil', name: 'Sur le Fil', kind: 'solo', duel: true },
    { id: 'filet', name: 'Balle au Filet', kind: 'team' },
    { id: 'camp', name: 'Pas Chez Nous !', kind: 'team' },
    { id: 'chat', name: 'Chat Glacé', kind: 'giant' },
    { id: 'chiffres', name: 'Dans l\'Ordre !', kind: 'solo', duel: true },
    { id: 'frein', name: 'Freine !', kind: 'solo', duel: true },
    { id: 'cible', name: 'En Plein Mille', kind: 'solo', duel: true },
    { id: 'feuilles', name: 'De Feuille en Feuille', kind: 'solo', duel: true },
    { id: 'balance', name: 'Le Plus Lourd', kind: 'solo', duel: true },
    { id: 'labyrinthe', name: 'Le Labyrinthe', kind: 'solo' },
    { id: 'couleurs', name: 'Piège à Couleurs', kind: 'solo', duel: true },
    { id: 'chute', name: 'Chute Libre', kind: 'solo', duel: true },
    { id: 'tuyaux', name: 'Tuyaux Tordus', kind: 'solo', duel: true },
    { id: 'tour', name: 'La Tour de Blocs', kind: 'solo', duel: true },
    { id: 'paires', name: 'Les Jumeaux', kind: 'solo', duel: true },
    { id: 'ailes', name: 'Bats des Ailes !', kind: 'solo', duel: true },
    { id: 'scie', name: 'La Grande Scie', kind: 'team' },
    { id: 'drapeau', name: 'Prends le Drapeau', kind: 'team' },
    { id: 'char', name: 'Le Char à Deux', kind: 'team' },
    { id: 'pompiers', name: 'Au Feu !', kind: 'team' },
    { id: 'quatre', name: 'Quatre à la Suite', kind: 'team' },
    { id: 'bille', name: 'La Bille Têtue', kind: 'team' },
    { id: 'passe', name: 'À Toi, à Moi !', kind: 'team' },
    { id: 'gardien', name: 'Arrêt Magique', kind: 'giant' },
    { id: 'mur', name: 'Le Mur Troué', kind: 'giant' },
    { id: 'piege', name: 'Coupe le Fil !', kind: 'giant' },
    { id: 'sousmarin', name: 'Le Sous-Marin', kind: 'giant' },
    { id: 'pinata', name: 'La Piñata', kind: 'giant' },
    { id: 'fuites', name: 'Ça Fuit !', kind: 'giant' },
  ];

  /* ---------- Plateau : { id, start, cases: [{ type, next: [n…], vers? }], couronnes: [n…] } ---------- */

  // Nombre de cases à avancer pour aller de a vers toutes les autres.
  function distances(board, a) {
    const d = Array(board.cases.length).fill(Infinity), q = [a]; d[a] = 0;
    for (const n of q) for (const m of board.cases[n].next) if (d[m] === Infinity) { d[m] = d[n] + 1; q.push(m); }
    return d;
  }

  // Renvoie la liste des défauts d'un plateau (vide : tout va bien).
  function checkBoard(board) {
    const bad = [], N = board.cases.length, ok = (n) => Number.isInteger(n) && n >= 0 && n < N;
    board.cases.forEach((c, i) => {
      if (!TYPES.includes(c.type)) bad.push(`case ${i} : sorte inconnue ${c.type}`);
      if (!Array.isArray(c.next) || !c.next.length || !c.next.every(ok) || new Set(c.next).size !== c.next.length) bad.push(`case ${i} : suite incorrecte`);
      if (c.type === 'tremplin' && (!ok(c.vers) || c.vers === i || board.cases[c.vers].type === 'tremplin')) bad.push(`case ${i} : arrivée du tremplin incorrecte`);
    });
    if (!ok(board.start) || board.cases[board.start].type !== 'depart') bad.push('case Départ incorrecte');
    if (new Set(board.couronnes).size !== board.couronnes.length || board.couronnes.length < 2 || !board.couronnes.every(ok) || board.couronnes.includes(board.start)) bad.push('places de la Couronne incorrectes');
    const { train, volcan, peage, nuit } = board; // surprise propre au plateau, facultative
    if (train && (train.length < 3 || new Set(train).size !== train.length || !train.every(ok) || train.includes(board.start))) bad.push('gares du train incorrectes');
    if (volcan && (volcan.length < 2 || !volcan.every((c) => c.cases.length && c.cases.every(ok) && ok(c.vers) && !volcan.some((d) => d.cases.includes(c.vers)) && !c.cases.includes(board.start)))) bad.push('coulées du volcan incorrectes');
    if (peage) for (const k in peage) { const from = board.cases.filter((c) => c.next.includes(+k)); if (!ok(+k) || !(peage[k] > 0) || !from.length || !from.every((c) => c.next.some((n) => !peage[n]))) bad.push(`péage ${k} incorrect`); } // il reste toujours un chemin gratuit
    if (nuit && (nuit.cases.length !== N || nuit.start !== board.start || nuit.nuit || String(nuit.couronnes) !== String(board.couronnes))) bad.push('plateau de nuit différent'); else if (nuit) bad.push(...checkBoard(nuit).map((x) => 'nuit, ' + x));
    if (bad.length) return bad;
    for (let i = 0; i < N; i++) { const n = distances(board, i).filter((x) => x === Infinity).length; if (n) bad.push(`case ${i} : ${n} case(s) impossibles à atteindre`); }
    return bad;
  }

  /* ---------- Pièces d'un mini-jeu ----------
     solo  : result.scores = { joueur: nombre }, le plus grand gagne ; sans score valable : dernier
     team  : result.winner = 0, 1 (numéro d'équipe) ou null (match nul)
     giant : result.winner = 0 (le joueur seul) ou 1 (les trois) */
  function gains(mini, result) {
    const g = {}, r = result || {};
    if (mini.kind === 'solo') {
      const ids = mini.teams.flat(), score = (id) => { const v = r.scores && r.scores[id]; return Number.isFinite(v) ? v : -Infinity; };
      for (const id of ids) g[id] = CFG.solo[ids.filter((x) => score(x) > score(id)).length];
      return g;
    }
    if (mini.kind === 'team' && r.winner !== 0 && r.winner !== 1) { for (const id of mini.teams.flat()) g[id] = CFG.team.draw; return g; }
    const w = r.winner === 0 ? 0 : 1; // 1 contre 3 sans résultat : le joueur seul n'a pas gagné
    mini.teams.forEach((t, i) => t.forEach((id) => { g[id] = mini.kind === 'team' ? (i === w ? CFG.team.win : CFG.team.lose) : i !== w ? 0 : i ? CFG.giant.trio : CFG.giant.solo; }));
    return g;
  }

  // Pièces d'un duel : le gagnant prend la mise, ou un petit lot si personne n'avait de quoi miser.
  function duelGains(w, result) { const [a, b] = w.teams.flat(), d = Math.sign(result.scores[a] - result.scores[b]); return { [a]: d > 0 ? w.bet || CFG.poorDuel : d < 0 ? -w.bet || 0 : 0, [b]: d < 0 ? w.bet || CFG.poorDuel : d > 0 ? -w.bet || 0 : 0 }; }

  class Party {
    /* opts : board, players [{ id, name, racer, bot: niveau | null }], rounds, seed, minis (ids disponibles)
       ou opts.state : un état sauvegardé, pour reprendre la partie. */
    constructor(opts) {
      this.base = opts.board;
      const bad = checkBoard(this.board); if (bad.length) throw new Error('Plateau incorrect : ' + bad[0]);
      if (opts.state) { this.s = JSON.parse(JSON.stringify(opts.state)); this.s.honey = this.s.honey || []; if (this.s.shop === undefined) this.s.shop = true; for (const p of this.s.players) { p.items = p.items || []; p.shield = !!p.shield; p.slow = !!p.slow; } /* parties d'avant les objets */ return; }
      const P = opts.players || [];
      if (P.length !== CFG.players || new Set(P.map((p) => p.id)).size !== P.length) throw new Error('Une partie se joue à 4, avec 4 joueurs différents');
      if (!CFG.rounds.includes(opts.rounds)) throw new Error('Une partie dure 8, 12 ou 15 tours');
      if (P.some((p) => p.bot && !LEVELS.includes(p.bot))) throw new Error('Niveau de robot inconnu');
      const minis = opts.minis || MINIS.map((m) => m.id);
      if (!minis.length || !minis.every((id) => MINIS.some((m) => m.id === id))) throw new Error('Liste de mini-jeux incorrecte');
      this.s = {
        v: 1, board: this.board.id, rng: (opts.seed === undefined ? Math.floor(Math.random() * 4294967296) : opts.seed) >>> 0,
        rounds: opts.rounds, round: 1, turn: 0, order: [], crown: -1, shop: opts.items !== false, honey: [], minis: minis.slice(), bag: [], vus: (opts.vus || []).filter((id) => minis.includes(id)), lastMini: null, lastDuel: null, wait: null, move: null, result: null,
        players: P.map((p) => ({ id: p.id, name: p.name || String(p.id), racer: p.racer, bot: p.bot || null, pos: this.board.start, coins: CFG.startCoins, crowns: 0, bought: 0, miniCoins: 0, steps: 0, spent: 0, reds: 0, alone: 0, items: [], shield: false, slow: false })),
      };
      // Ordre de jeu : chacun lance un dé, les ex aequo relancent entre eux.
      const rolls = {}, sort = (ids) => {
        if (ids.length < 2) return ids; const r = {};
        for (const id of ids) { r[id] = this.roll(); (rolls[id] = rolls[id] || []).push(r[id]); }
        return [...new Set(Object.values(r))].sort((a, b) => b - a).flatMap((v) => sort(ids.filter((id) => r[id] === v)));
      };
      // Ou bien (opts.debut) : un mini-jeu « chacun pour soi » en décide, sans pièces à gagner.
      const solos = opts.debut ? MINIS.filter((m) => m.kind === 'solo' && minis.includes(m.id)).map((m) => m.id) : []; this.s.order = solos.length ? P.map((p) => p.id) : sort(P.map((p) => p.id));
      this.s.crown = this.pick(this.board.couronnes);
      if (this.board.nuit) this.s.nuit = 0; if (this.board.pingouin) this.s.ami = this.hide(this.board.start);
      if (this.board.train) this.s.train = 0; if (this.board.volcan) this.s.flow = this.int(this.board.volcan.length);
      if (solos.length) {
        const game = this.deal(solos)[0], teams = this.shuffle(this.s.order).map((id) => [id]); this.seen(game); this.s.lastMini = game;
        this.s.wait = { t: 'mini', debut: true, duel: false, game, kind: 'solo', teams }; this.opening = [{ t: 'debut' }, { t: 'mini', game, kind: 'solo', teams }]; return;
      }
      this.opening = [{ t: 'order', order: this.s.order.slice(), rolls }, { t: 'crown', to: this.s.crown }, { t: 'round', n: 1 }];
      this.ask('roll', this.s.order[0]);
    }

    /* ---------- Hasard : entièrement fixé par la graine, enregistré dans l'état ---------- */
    rand() {
      const a = this.s.rng = (this.s.rng + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    int(n) { return Math.floor(this.rand() * n); }
    roll() { return 1 + this.int(CFG.dice); }
    pick(a) { return a[this.int(a.length)]; }
    shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = this.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

    /* ---------- Lecture ---------- */
    get board() { return this.s && this.s.nuit ? this.base.nuit : this.base; } // un plateau peut changer en cours de partie
    p(id) { return this.s.players.find((x) => x.id === id); }
    get over() { return !!this.s.result; }
    get final() { return this.s.round > this.s.rounds - CFG.finalRounds; }
    ranking() { // Couronnes, puis pièces, puis pièces gagnées en mini-jeu ; place partagée si tout est égal
      const cmp = (a, b) => b.crowns - a.crowns || b.coins - a.coins || b.miniCoins - a.miniCoins;
      return this.s.players.slice().sort(cmp).map((p) => ({ id: p.id, place: 1 + this.s.players.filter((q) => cmp(q, p) < 0).length, crowns: p.crowns, coins: p.coins }));
    }
    lasts() { const l = this.ranking(), m = Math.max(...l.map((r) => r.place)); return l.filter((r) => r.place === m).map((r) => r.id); }
    // Ce que les joueurs ont le droit de voir : tout, sauf le hasard à venir.
    view() { const s = JSON.parse(JSON.stringify(this.s)); delete s.rng; delete s.bag; delete s.vus; return s; }

    /* ---------- Réponses ----------
       Selon this.s.wait.t :
       roll  → {} pour lancer, ou { item, target? } pour utiliser un objet avant (un seul par tour)
       path  → { to }        buy → { yes }            shop → { item } ou { item: null }
       gift  → { what } : 'pieces', 'trio' ou 'bulle'
       duel  → { target, bet }                        mini → miniResult(result)
       Une réponse interdite est refusée : act() renvoie null et rien ne change. */
    ask(t, id, more) { this.s.wait = Object.assign({ t, id }, more); }
    act(id, a) {
      const w = this.s.wait, ev = []; a = a || {};
      if (this.over || !w || w.t === 'mini' || w.id !== id) return null;
      const p = this.p(id);
      if (w.t === 'roll') {
        if (a.item !== undefined) { if (w.used || !this.use(p, a, ev)) return null; this.ask('roll', id, { used: a.item }); return ev; }
        const dice = Array.from({ length: w.used === 'trio' ? CFG.trio : 1 }, () => this.roll()), plus = w.used === 'piment' ? CFG.chili : 0, sum = dice.reduce((x, y) => x + y, plus), slow = p.slow && sum > CFG.storm, n = slow ? CFG.storm : sum;
        p.slow = false; this.s.move = { left: n, jumped: false }; ev.push({ t: 'dice', id, n, dice, plus, slow }); this.walk(p, ev);
      } else if (w.t === 'path') {
        if (!w.options.includes(a.to)) return null; const toll = this.toll(a.to); if (toll) this.coins(p, -toll, 'peage', ev);
        this.step(p, a.to, ev);
      } else if (w.t === 'buy') {
        if (typeof a.yes !== 'boolean') return null;
        if (a.yes) this.buy(p, ev);
        this.shop(p, ev);
      } else if (w.t === 'shop') {
        if (a.item !== null && !w.items.includes(a.item)) return null;
        if (a.item) { const price = CFG.items[a.item]; p.items.push(a.item); p.spent += price; ev.push({ t: 'item', id, item: a.item }); this.coins(p, -price, 'boutique', ev); }
        this.walk(p, ev);
      } else if (w.t === 'gift') { // cadeau au dernier, au début de la Zinzin finale
        if (!w.options.includes(a.what)) return null;
        ev.push({ t: 'gift', id, what: a.what }); if (a.what === 'pieces') this.coins(p, CFG.gift, 'cadeau', ev); else p.items.push(a.what);
        this.ask('roll', this.s.order[0]);
      } else if (w.t === 'duel') {
        if (!w.targets.includes(a.target) || !w.bets.includes(a.bet)) return null;
        const q = this.p(a.target), bet = Math.min(a.bet, p.coins, q.coins);
        const games = MINIS.filter((m) => m.duel && this.s.minis.includes(m.id)), last = this.s.lastDuel || this.s.lastMini, duels = games.filter((m) => m.id !== last), other = duels.length ? duels : MINIS.filter((m) => m.kind === 'solo' && m.id !== last && this.s.minis.includes(m.id)), pool = other.length ? other : games.length ? games : MINIS.filter((x) => x.duel), next = this.deal(pool.map((x) => x.id))[0], m = MINIS.find((x) => x.id === next); this.s.lastDuel = m.id; if (!p.bot || !q.bot) this.seen(m.id); // un duel entre deux robots ne se voit pas
        this.s.wait = { t: 'mini', duel: true, game: m.id, kind: 'solo', teams: [[p.id], [q.id]], bet };
        ev.push({ t: 'duel', id, target: q.id, bet, game: m.id });
      }
      return ev;
    }
    miniResult(result) {
      const w = this.s.wait, ev = []; if (this.over || !w || w.t !== 'mini') return null;
      if (w.debut) { // le premier du mini-jeu commence ; deux joueurs à égalité sont départagés au hasard
        const g = gains(w, result); this.s.order = this.shuffle(w.teams.flat()).sort((a, b) => g[b] - g[a]); ev.push({ t: 'order', order: this.s.order.slice(), debut: true }, { t: 'crown', to: this.s.crown }, { t: 'round', n: 1 }); this.ask('roll', this.s.order[0]); return ev;
      }
      if (w.duel) {
        const g = gains(w, result), [a, b] = w.teams.flat().map((id) => this.p(id)), win = g[a.id] === g[b.id] ? null : g[a.id] > g[b.id] ? a : b, lose = win === a ? b : a;
        ev.push({ t: 'duelEnd', winner: win ? win.id : null, bet: w.bet });
        if (win && w.bet) { this.coins(lose, -w.bet, 'duel', ev); this.coins(win, w.bet, 'duel', ev); } else if (win) this.coins(win, CFG.poorDuel, 'duel', ev);
        this.endTurn(ev); return ev;
      }
      const g = gains(w, result); ev.push({ t: 'miniEnd', game: w.game, gains: g });
      for (const p of this.s.players) { p.miniCoins += g[p.id]; this.coins(p, g[p.id], 'mini', ev); }
      if (this.s.round >= this.s.rounds) { this.finish(ev); return ev; }
      this.s.round++; this.s.turn = 0; ev.push({ t: 'round', n: this.s.round }); this.wonder(ev);
      if (this.s.round === this.s.rounds - CFG.finalRounds + 1) { const id = this.pick(this.lasts()); ev.push({ t: 'final', last: id }); this.ask('gift', id, { options: this.p(id).items.length < CFG.bag && this.s.shop ? ['pieces', 'trio', 'bulle'] : ['pieces'] }); return ev; }
      this.ask('roll', this.s.order[0]); return ev;
    }

    /* ---------- Déroulement ---------- */
    coins(p, n, why, ev) { const before = p.coins; p.coins = Math.max(0, p.coins + n); if (p.coins !== before) ev.push({ t: 'coins', id: p.id, n: p.coins - before, total: p.coins, why }); }
    walk(p, ev) { // avance jusqu'au prochain choix, ou jusqu'à l'arrêt
      if (!this.s.move.left) return this.land(p, ev);
      const next = this.board.cases[p.pos].next.filter((n) => this.toll(n) <= p.coins); // un chemin trop cher reste fermé
      if (next.length > 1) return this.ask('path', p.id, { options: next, left: this.s.move.left });
      this.step(p, next[0], ev);
    }
    toll(n) { return (this.board.peage && this.board.peage[n]) || 0; }
    hide(from) { const d = distances(this.board, from), l = d.map((_, i) => i).filter((i) => d[i] >= 8 && i !== this.board.start); return this.pick(l); } // le pingouin repart loin de celui qui l'a attrapé
    meet(p, ev) { if (this.s.ami !== p.pos) return; const at = p.pos; this.s.ami = this.hide(at); ev.push({ t: 'ami', id: p.id, at, to: this.s.ami }); this.coins(p, CFG.fish, 'ami', ev); }
    step(p, to, ev) {
      const from = p.pos; p.pos = to; p.steps++; this.s.move.left--; ev.push({ t: 'step', id: p.id, from, to, left: this.s.move.left }); this.meet(p, ev);
      const h = this.s.honey.find((x) => x.at === to && x.by !== p.id); // le miel d'un autre arrête, après les achats éventuels
      if (h) { this.s.honey.splice(this.s.honey.indexOf(h), 1); const blocked = p.shield; p.shield = false; if (!blocked) this.s.move.left = 0; ev.push({ t: 'stuck', id: p.id, at: to, blocked }); }
      if (to === this.s.crown && p.coins >= CFG.crownPrice) return this.ask('buy', p.id, { price: CFG.crownPrice, left: this.s.move.left });
      this.shop(p, ev);
    }
    shop(p, ev) { // un achat par passage, si on a la place et de quoi payer
      const l = this.s.shop && this.board.cases[p.pos].type === 'boutique' && p.items.length < CFG.bag ? Object.keys(CFG.items).filter((k) => CFG.items[k] <= p.coins) : [];
      if (l.length) return this.ask('shop', p.id, { items: l, left: this.s.move.left });
      this.walk(p, ev);
    }
    use(p, a, ev) { // renvoie false si ce choix est interdit
      const { item } = a, i = p.items.indexOf(item), others = this.s.players.filter((q) => q !== p), e = { t: 'use', id: p.id, item }; if (i < 0) return false;
      if (item === 'abeille' && !others.some((q) => q.id === a.target)) return false; if (item === 'miel' && this.s.honey.some((h) => h.at === p.pos)) return false; if (item === 'bulle' && p.shield) return false;
      p.items.splice(i, 1); ev.push(e); const hit = (q) => { if (!q.shield) return true; q.shield = false; return false; };
      if (item === 'miel') { e.at = p.pos; this.s.honey.push({ at: p.pos, by: p.id }); } else if (item === 'bulle') p.shield = true;
      else if (item === 'abeille') { const q = this.p(a.target), ok = hit(q), n = Math.min(CFG.sting, q.coins); e.target = q.id; e.blocked = !ok; if (ok) { this.coins(q, -n, 'abeille', ev); this.coins(p, n, 'abeille', ev); } }
      else if (item === 'orage') { e.hits = []; e.blocked = []; for (const q of others) if (hit(q)) { q.slow = true; e.hits.push(q.id); } else e.blocked.push(q.id); }
      else if (item === 'balle') { const far = others.filter((q) => q.pos !== p.pos), q = this.pick(far.length ? far : others), ok = hit(q); e.target = q.id; e.blocked = !ok; if (ok) { [p.pos, q.pos] = [q.pos, p.pos]; e.to = p.pos; e.back = q.pos; } }
      return true;
    }
    buy(p, ev) {
      p.crowns++; p.bought++; ev.push({ t: 'buy', id: p.id, crowns: p.crowns }); this.coins(p, -CFG.crownPrice, 'couronne', ev); this.moveCrown(p.pos, ev);
    }
    moveCrown(from, ev) {
      const d = distances(this.board, from), others = this.board.couronnes.filter((n) => n !== this.s.crown), far = others.filter((n) => d[n] >= CFG.crownMinDistance);
      this.s.crown = far.length ? this.pick(far) : others.reduce((a, b) => (d[b] > d[a] ? b : a)); ev.push({ t: 'crown', to: this.s.crown });
    }
    land(p, ev) {
      const c = this.board.cases[p.pos], k = this.final ? CFG.finalFactor : 1; ev.push({ t: 'land', id: p.id, at: p.pos, type: c.type });
      if (c.type === 'tremplin' && !this.s.move.jumped) { this.s.move.jumped = true; ev.push({ t: 'jump', id: p.id, from: p.pos, to: c.vers }); p.pos = c.vers; this.meet(p, ev); return this.land(p, ev); }
      if (c.type === 'bleue') this.coins(p, CFG.blue * k, 'bleue', ev);
      else if (c.type === 'rouge') { p.reds++; this.coins(p, -CFG.red * k, 'rouge', ev); }
      else if (c.type === 'surprise') {
        this.surprise(p, ev);
      } else if (c.type === 'duel') return this.ask('duel', p.id, { targets: this.s.players.filter((q) => q !== p).map((q) => q.id), bets: CFG.bets.slice() });
      this.endTurn(ev);
    }
    surprise(p, ev) { // on tire parmi les événements qui changeraient vraiment quelque chose
      const P = this.s.players, others = P.filter((q) => q !== p), D = (n) => distances(this.board, n)[this.s.crown], top = Math.max(...P.map((q) => q.coins)), low = Math.min(...P.map((q) => q.coins)), swap = others.filter((q) => q.items.length || p.items.length);
      const no = { cadeau: this.lasts().length > 1, echange: !swap.length, mouette: !p.coins, boite: !this.s.shop || p.items.length >= CFG.bag, partage: top === low, toucan: D(p.pos) <= CFG.near };
      const what = this.pick(SURPRISES.filter((k) => !no[k])), e = { t: 'surprise', id: p.id, what }; ev.push(e);
      if (what === 'pluie') for (const q of P) this.coins(q, CFG.rain, 'pluie', ev);
      else if (what === 'couronne') this.moveCrown(p.pos, ev);
      else if (what === 'cadeau') { e.target = this.lasts()[0]; this.coins(this.p(e.target), CFG.help, 'surprise', ev); }
      else if (what === 'echange') { const q = this.pick(swap); [p.items, q.items] = [q.items, p.items]; e.target = q.id; e.items = { [p.id]: p.items.slice(), [q.id]: q.items.slice() }; }
      else if (what === 'vent') { e.moves = {}; for (const q of P) { const l = e.moves[q.id] = []; for (let i = 0; i < CFG.wind; i++) l.push(q.pos = this.pick(this.board.cases[q.pos].next)); } } // on est porté : ni achat, ni miel, ni effet de case
      else if (what === 'tresor') this.coins(p, CFG.treasure, 'surprise', ev);
      else if (what === 'mouette') { e.n = Math.min(CFG.gull, p.coins); this.coins(p, -e.n, 'surprise', ev); }
      else if (what === 'boite') { e.item = this.pick(Object.keys(CFG.items)); p.items.push(e.item); }
      else if (what === 'partage') { const a = this.pick(P.filter((q) => q.coins === top)), b = this.pick(P.filter((q) => q.coins === low)), n = e.n = Math.min(CFG.share, top - low); e.from = a.id; e.target = b.id; this.coins(a, -n, 'surprise', ev); this.coins(b, n, 'surprise', ev); }
      else { p.pos = e.to = this.pick(this.board.cases.map((_, i) => i).filter((i) => D(i) === CFG.near)); }
    }
    endTurn(ev) {
      this.s.move = null;
      if (++this.s.turn < this.s.order.length) return this.ask('roll', this.s.order[this.s.turn]);
      // Un sac : chaque mini-jeu sort une fois avant qu'un autre revienne, et jamais deux fois de suite, duels compris.
      const fresh = (id) => id !== this.s.lastMini && id !== this.s.lastDuel; if (!this.s.bag.some(fresh)) this.s.bag.push(...this.deal(this.s.minis));
      const i = Math.max(0, this.s.bag.findIndex(fresh)), game = this.s.bag.splice(i, 1)[0], m = MINIS.find((x) => x.id === game); this.seen(game); this.s.lastMini = m.id; this.s.lastDuel = null; let ids = this.shuffle(this.s.players.map((p) => p.id)), teams;
      if (m.kind === 'solo') teams = ids.map((id) => [id]);
      else if (m.kind === 'team') teams = [ids.slice(0, 2), ids.slice(2)];
      else { const min = Math.min(...this.s.players.map((p) => p.alone)), one = ids.find((id) => this.p(id).alone === min); this.p(one).alone++; teams = [[one], ids.filter((id) => id !== one)]; }
      this.s.wait = { t: 'mini', duel: false, game: m.id, kind: m.kind, teams }; ev.push({ t: 'mini', game: m.id, kind: m.kind, teams });
    }
    // Les mini-jeux déjà vus, du plus ancien au plus récent, parties d'avant comprises (opts.vus). Au tirage : d'abord les jamais vus et les plus anciens, mélangés, puis les autres, le dernier joué à la fin.
    deal(ids) { const last = (this.s.vus || []).filter((id) => ids.includes(id)).slice(-Math.floor(ids.length * .7)); return [...this.shuffle(ids.filter((id) => !last.includes(id))), ...last]; }
    seen(id) { this.s.vus = [...(this.s.vus || []).filter((x) => x !== id), id]; const i = this.s.bag.indexOf(id); if (i >= 0) this.s.bag.splice(i, 1); }
    /* ---------- Surprise du plateau, au début de chaque tour ----------
       Train  : il avance d'une gare ; ceux qui l'attendent montent et descendent à la gare suivante, où il reste.
       Volcan : tous les CFG.lava tours, il déborde sur la coulée annoncée ; ceux qui y sont glissent plus bas et perdent des pièces.
       Pingouin : il avance de CFG.slide cases ; qui passe sur sa case, ou s'y arrête, gagne CFG.fish pièces.
       Minuit : passé la moitié de la partie, le plateau devient son plateau de nuit, avec les mêmes cases aux mêmes places. */
    get nextStop() { const l = this.board.train; return l ? l[(this.s.train + 1) % l.length] : -1; }
    get lavaIn() { return this.board.volcan ? CFG.lava - this.s.round % CFG.lava : 0; } // tours avant que ça déborde
    get midnight() { return Math.floor(this.s.rounds / 2) + 1; } // premier tour de nuit
    get nightIn() { return this.base.nuit && !this.s.nuit ? this.midnight - this.s.round : 0; } // tours avant que le plateau change ; 0 : jamais, ou déjà fait
    fate(n) { // où sera au prochain tour un pilote arrêté sur la case n, et ce qu'il perdra
      if (this.s.round >= this.s.rounds) return [n, 0]; const { train, volcan } = this.board;
      if (train && n === this.nextStop) return [train[(this.s.train + 2) % train.length], 0];
      if (volcan && this.lavaIn === 1 && volcan[this.s.flow].cases.includes(n)) return [volcan[this.s.flow].vers, CFG.syrup]; return [n, 0];
    }
    wonder(ev) {
      const { train, volcan } = this.board, s = this.s;
      if (train) { const at = (s.train + 1) % train.length, up = s.players.filter((p) => p.pos === train[at]), to = up.length ? (at + 1) % train.length : at; s.train = to; for (const p of up) p.pos = train[to]; ev.push({ t: 'train', at, to, riders: up.map((p) => p.id) }); }
      if (volcan && s.round % CFG.lava === 0) {
        const f = s.flow, hits = s.players.filter((p) => volcan[f].cases.includes(p.pos)); for (const p of hits) p.pos = volcan[f].vers;
        ev.push({ t: 'volcan', flow: f, hits: hits.map((p) => p.id), to: volcan[f].vers }); for (const p of hits) this.coins(p, -CFG.syrup, 'sirop', ev); s.flow = this.pick(volcan.map((_, i) => i).filter((i) => i !== f));
      }
      if (volcan) ev.push({ t: 'coulee', flow: s.flow, left: this.lavaIn });
      if (this.board.pingouin) { const path = []; for (let i = 0; i < CFG.slide; i++) path.push(s.ami = this.pick(this.board.cases[s.ami].next)); ev.push({ t: 'glisse', path }); }
      if (this.base.nuit && !s.nuit) { if (s.round >= this.midnight) { s.nuit = 1; ev.push({ t: 'minuit' }); } else ev.push({ t: 'horloge', left: this.nightIn }); }
    }
    finish(ev) {
      const bonus = [];
      for (const title of this.shuffle(Object.keys(TITLES))) {
        const best = Math.max(...this.s.players.map((p) => p[TITLES[title]])); if (!best || bonus.length === CFG.bonusCrowns) continue;
        const ids = this.s.players.filter((p) => p[TITLES[title]] === best).map((p) => p.id); bonus.push({ title, ids, value: best }); for (const id of ids) this.p(id).crowns++;
      }
      const ranking = this.ranking(); this.s.wait = null; this.s.result = { bonus, ranking, winners: ranking.filter((r) => r.place === 1).map((r) => r.id) };
      ev.push({ t: 'end', result: this.s.result });
    }

    /* ---------- Choix automatiques ---------- */

    // Réponse raisonnable quand un joueur est absent trop longtemps.
    auto() { const w = this.s.wait; return w.t === 'path' ? { to: this.toCrown(w.options) } : w.t === 'buy' ? { yes: true } : w.t === 'duel' ? { target: this.pick(w.targets), bet: w.bets[0] } : w.t === 'shop' ? { item: null } : w.t === 'gift' ? { what: 'pieces' } : {}; }

    // Choix d'un robot sur le plateau. Il ne voit que ce qu'un joueur voit.
    botAct() {
      const w = this.s.wait, p = this.p(w.id), level = p.bot || 'sport';
      if (w.t === 'path') {
        if (level === 'tranquille' && this.rand() < .5) return { to: this.pick(w.options) };
        return { to: level === 'zinzin' ? this.bestPath(p, w.options, w.left) : this.toCrown(w.options) };
      }
      if (w.t === 'duel') {
        if (level !== 'zinzin') return { target: this.pick(w.targets), bet: level === 'sport' ? this.pick(w.bets) : w.bets[0] };
        // Le plus faible aux mini-jeux jusqu'ici ; grosse mise seulement si on est meilleur que lui.
        const t = this.shuffle(w.targets).map((id) => this.p(id)).sort((a, b) => a.miniCoins - b.miniCoins)[0];
        return { target: t.id, bet: p.miniCoins > t.miniCoins ? w.bets[1] : w.bets[0] };
      }
      if (w.t === 'gift') return { what: level === 'tranquille' ? this.pick(w.options) : p.coins >= CFG.crownPrice && w.options.includes('trio') ? 'trio' : 'pieces' };
      if (w.t === 'shop') return { item: this.botShop(p, level, w.items) };
      if (w.t === 'roll' && !w.used && p.items.length) return this.botUse(p, level);
      return this.auto();
    }
    // Intérêt de chaque objet maintenant, en « pièces » ; 0 : le garder.
    worth(p) {
      const D = distances(this.board, p.pos), d = D[this.s.crown] || this.board.cases.length, rich = p.coins >= CFG.crownPrice, foes = this.s.players.filter((q) => q !== p).map((q) => ({ q, d: distances(this.board, q.pos)[this.s.crown], gap: distances(this.board, q.pos)[p.pos] }));
      const reach = (n) => Math.max(0, Math.min(1, (CFG.dice + 1 - n) / CFG.dice)), open = foes.filter((f) => !f.q.shield), bee = open.slice().sort((a, b) => b.q.coins - a.q.coins || a.d - b.d)[0], o = { piment: 0, trio: 0, miel: 0, bulle: 0, abeille: 0, orage: 0, balle: 0 };
      if (rich) { o.piment = 20 * (reach(d - CFG.chili) - reach(d)); o.trio = 20 * (d > 27 ? 0 : d > 16 ? .5 : 1) - 20 * reach(d); const l = foes.map((f) => reach(f.d)), avg = l.reduce((a, b) => a + b, 0) / 3; o.balle = 20 * (avg - reach(d)); }
      const back = foes.filter((f) => f.gap >= 1 && f.gap <= 12); if (!this.s.honey.some((h) => h.at === p.pos)) o.miel = back.length * 1.5 + back.filter((f) => f.q.coins >= CFG.crownPrice && f.d > f.gap).length * 4;
      if (!p.shield && foes.some((f) => f.q.items.some((k) => ['abeille', 'orage', 'balle'].includes(k)) || this.s.honey.length)) o.bulle = rich ? 6 : 4;
      if (bee) { o.abeille = Math.min(CFG.sting, bee.q.coins) * 1.4 + (bee.q.coins >= CFG.crownPrice && bee.q.coins - CFG.sting < CFG.crownPrice ? 5 : 0); o.target = bee.q.id; }
      o.orage = open.reduce((v, f) => v + (f.q.coins >= CFG.crownPrice && f.d > CFG.storm ? 14 * reach(f.d) : 1), 0); return o;
    }
    botUse(p, level) {
      if (level === 'tranquille' && this.rand() < .5) return {}; const o = this.worth(p), last = this.s.round >= this.s.rounds - 1, l = [...new Set(p.items)].filter((k) => !(k === 'miel' && this.s.honey.some((h) => h.at === p.pos)) && !(k === 'bulle' && p.shield)); if (!l.length) return {};
      const item = l.sort((a, b) => o[b] - o[a])[0], need = level === 'zinzin' ? (last ? 1 : { piment: 4, trio: 7, miel: 4, bulle: 3, abeille: 8, orage: 6, balle: 4 }[item]) : 3; if (o[item] < need) return {};
      return { item, target: item === 'abeille' ? (level === 'zinzin' ? o.target : this.pick(this.s.players.filter((q) => q !== p)).id) : undefined };
    }
    botShop(p, level, items) { // Tranquille passe devant une fois sur deux. Tous gardent de quoi payer la Couronne quand elle est proche.
      if (level === 'tranquille' && this.rand() < .5) return null;
      const d = distances(this.board, p.pos)[this.s.crown], keep = d <= 14 ? CFG.crownPrice : 0; if (this.s.round >= this.s.rounds) return null;
      const foes = this.s.players.filter((q) => q !== p), danger = foes.some((q) => q.items.some((k) => k === 'abeille' || k === 'orage' || k === 'balle')), l = items.filter((k) => !p.items.includes(k) && (p.coins - CFG.items[k] >= keep || p.coins < keep - 6));
      const v = (k) => this.rand() * (level === 'zinzin' ? 3 : 5) + ({ trio: p.coins - CFG.items.trio >= CFG.crownPrice - 6 ? 3 : -1, piment: 2, bulle: danger ? 2.5 : -2, orage: foes.filter((q) => q.coins >= CFG.crownPrice).length, abeille: 1.5, miel: 1, balle: d > 12 ? 1.5 : 0 }[k] || 0); return l.map((k) => [k, v(k)]).sort((x, y) => y[1] - x[1]).map((x) => x[0])[0] || null;
    }
    toCrown(options) { const d = options.map((n) => distances(this.board, n)[this.s.crown]); return options[d.indexOf(Math.min(...d))]; }
    bestPath(p, options, left) { // compare où mène chaque chemin avec les pas restants
      const k = this.final ? CFG.finalFactor : 1, worth = { bleue: CFG.blue * k, rouge: -CFG.red * k, duel: 1.5 };
      const later = this.nightIn === 1 ? this.base.nuit : this.board; // au prochain tour, on repartira peut-être dans l'autre sens
      const value = (n, r, coins) => {
        let v = n === this.s.ami ? CFG.fish : 0, toll = this.toll(n); if (toll > coins) return -99; v -= toll; coins -= toll; if (n === this.s.crown && coins >= CFG.crownPrice) { v += 40; coins -= CFG.crownPrice; }
        if (r > 0) return v + Math.max(...this.board.cases[n].next.map((m) => value(m, r - 1, coins)));
        const c = this.board.cases[n], at = c.type === 'tremplin' ? c.vers : n, need = Math.min(1, (coins + 6) / CFG.crownPrice), [then, lost] = this.fate(at);
        return v + (worth[this.board.cases[at].type] || 0) - lost - distances(later, then)[this.s.crown] * .6 * need;
      };
      const v = options.map((n) => value(n, left - 1, p.coins)); return options[v.indexOf(Math.max(...v))];
    }
  }

  return { Party, CFG, TYPES, SURPRISES, LEVELS, TITLES, MINIS, together, gains, duelGains, distances, checkBoard };
});
