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
    blue: 3, red: 3, surprise: 5, finalRounds: 3, finalFactor: 2,
    bets: [5, 10], poorDuel: 3, bonusCrowns: 2,
    solo: [10, 6, 3, 1],                       // chacun pour soi
    team: { win: 8, lose: 2, draw: 5 },        // 2 contre 2
    giant: { solo: 10, trio: 6 },              // 1 contre 3
  };

  const TYPES = ['depart', 'bleue', 'rouge', 'surprise', 'boutique', 'duel', 'tremplin'];
  const LEVELS = ['tranquille', 'sport', 'zinzin'];
  const TITLES = { minijeux: 'miniCoins', marcheur: 'steps', depensier: 'spent', malchanceux: 'reds' }; // titre → compteur

  // kind : 'solo' (chacun pour soi), 'team' (2 contre 2), 'giant' (1 contre 3)
  const MINIS = [
    { id: 'mangues', name: 'Pluie de Mangues', kind: 'solo' },
    { id: 'pile-dix', name: 'Pile Dix', kind: 'solo', duel: true },
    { id: 'dalles', name: 'Dalles Fondantes', kind: 'solo' },
    { id: 'barre', name: 'La Barre Folle', kind: 'solo' },
    { id: 'peinture', name: 'Peinture Fraîche', kind: 'solo' },
    { id: 'tambour', name: 'Suis le Tambour', kind: 'solo', duel: true },
    { id: 'quiz', name: 'Quiz Éclair', kind: 'solo', duel: true },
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
      this.board = opts.board;
      const bad = checkBoard(this.board); if (bad.length) throw new Error('Plateau incorrect : ' + bad[0]);
      if (opts.state) { this.s = JSON.parse(JSON.stringify(opts.state)); return; }
      const P = opts.players || [];
      if (P.length !== CFG.players || new Set(P.map((p) => p.id)).size !== P.length) throw new Error('Une partie se joue à 4, avec 4 joueurs différents');
      if (!CFG.rounds.includes(opts.rounds)) throw new Error('Une partie dure 8, 12 ou 15 tours');
      if (P.some((p) => p.bot && !LEVELS.includes(p.bot))) throw new Error('Niveau de robot inconnu');
      const minis = opts.minis || MINIS.map((m) => m.id);
      if (!minis.length || !minis.every((id) => MINIS.some((m) => m.id === id))) throw new Error('Liste de mini-jeux incorrecte');
      this.s = {
        v: 1, board: this.board.id, rng: (opts.seed === undefined ? Math.floor(Math.random() * 4294967296) : opts.seed) >>> 0,
        rounds: opts.rounds, round: 1, turn: 0, order: [], crown: -1, minis: minis.slice(), bag: [], lastMini: null, lastDuel: null, wait: null, move: null, result: null,
        players: P.map((p) => ({ id: p.id, name: p.name || String(p.id), racer: p.racer, bot: p.bot || null, pos: this.board.start, coins: CFG.startCoins, crowns: 0, bought: 0, miniCoins: 0, steps: 0, spent: 0, reds: 0, alone: 0 })),
      };
      // Ordre de jeu : chacun lance un dé, les ex aequo relancent entre eux.
      const rolls = {}, sort = (ids) => {
        if (ids.length < 2) return ids; const r = {};
        for (const id of ids) { r[id] = this.roll(); (rolls[id] = rolls[id] || []).push(r[id]); }
        return [...new Set(Object.values(r))].sort((a, b) => b - a).flatMap((v) => sort(ids.filter((id) => r[id] === v)));
      };
      this.s.order = sort(P.map((p) => p.id));
      this.s.crown = this.pick(this.board.couronnes);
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
    p(id) { return this.s.players.find((x) => x.id === id); }
    get over() { return !!this.s.result; }
    get final() { return this.s.round > this.s.rounds - CFG.finalRounds; }
    ranking() { // Couronnes, puis pièces, puis pièces gagnées en mini-jeu ; place partagée si tout est égal
      const cmp = (a, b) => b.crowns - a.crowns || b.coins - a.coins || b.miniCoins - a.miniCoins;
      return this.s.players.slice().sort(cmp).map((p) => ({ id: p.id, place: 1 + this.s.players.filter((q) => cmp(q, p) < 0).length, crowns: p.crowns, coins: p.coins }));
    }
    // Ce que les joueurs ont le droit de voir : tout, sauf le hasard à venir.
    view() { const s = JSON.parse(JSON.stringify(this.s)); delete s.rng; delete s.bag; return s; }

    /* ---------- Réponses ----------
       Selon this.s.wait.t :
       roll  → {}            path → { to }            buy → { yes }
       duel  → { target, bet }                        mini → miniResult(result)
       Une réponse interdite est refusée : act() renvoie null et rien ne change. */
    ask(t, id, more) { this.s.wait = Object.assign({ t, id }, more); }
    act(id, a) {
      const w = this.s.wait, ev = []; a = a || {};
      if (this.over || !w || w.t === 'mini' || w.id !== id) return null;
      const p = this.p(id);
      if (w.t === 'roll') {
        const n = this.roll(); this.s.move = { left: n, jumped: false }; ev.push({ t: 'dice', id, n }); this.walk(p, ev);
      } else if (w.t === 'path') {
        if (!w.options.includes(a.to)) return null;
        this.step(p, a.to, ev);
      } else if (w.t === 'buy') {
        if (typeof a.yes !== 'boolean') return null;
        if (a.yes) this.buy(p, ev);
        this.walk(p, ev);
      } else if (w.t === 'duel') {
        if (!w.targets.includes(a.target) || !w.bets.includes(a.bet)) return null;
        const q = this.p(a.target), bet = Math.min(a.bet, p.coins, q.coins);
        const games = MINIS.filter((m) => m.duel && this.s.minis.includes(m.id)), last = this.s.lastDuel || this.s.lastMini, duels = games.filter((m) => m.id !== last), other = duels.length ? duels : MINIS.filter((m) => m.kind === 'solo' && m.id !== last && this.s.minis.includes(m.id)), m = this.pick(other.length ? other : games.length ? games : MINIS.filter((x) => x.duel)); this.s.lastDuel = m.id;
        this.s.wait = { t: 'mini', duel: true, game: m.id, kind: 'solo', teams: [[p.id], [q.id]], bet };
        ev.push({ t: 'duel', id, target: q.id, bet, game: m.id });
      }
      return ev;
    }
    miniResult(result) {
      const w = this.s.wait, ev = []; if (this.over || !w || w.t !== 'mini') return null;
      if (w.duel) {
        const g = gains(w, result), [a, b] = w.teams.flat().map((id) => this.p(id)), win = g[a.id] === g[b.id] ? null : g[a.id] > g[b.id] ? a : b, lose = win === a ? b : a;
        ev.push({ t: 'duelEnd', winner: win ? win.id : null, bet: w.bet });
        if (win && w.bet) { this.coins(lose, -w.bet, 'duel', ev); this.coins(win, w.bet, 'duel', ev); } else if (win) this.coins(win, CFG.poorDuel, 'duel', ev);
        this.endTurn(ev); return ev;
      }
      const g = gains(w, result); ev.push({ t: 'miniEnd', game: w.game, gains: g });
      for (const p of this.s.players) { p.miniCoins += g[p.id]; this.coins(p, g[p.id], 'mini', ev); }
      if (this.s.round >= this.s.rounds) { this.finish(ev); return ev; }
      this.s.round++; this.s.turn = 0; ev.push({ t: 'round', n: this.s.round });
      if (this.s.round === this.s.rounds - CFG.finalRounds + 1) ev.push({ t: 'final' });
      this.ask('roll', this.s.order[0]); return ev;
    }

    /* ---------- Déroulement ---------- */
    coins(p, n, why, ev) { const before = p.coins; p.coins = Math.max(0, p.coins + n); if (p.coins !== before) ev.push({ t: 'coins', id: p.id, n: p.coins - before, total: p.coins, why }); }
    walk(p, ev) { // avance jusqu'au prochain choix, ou jusqu'à l'arrêt
      if (!this.s.move.left) return this.land(p, ev);
      const next = this.board.cases[p.pos].next;
      if (next.length > 1) return this.ask('path', p.id, { options: next.slice(), left: this.s.move.left });
      this.step(p, next[0], ev);
    }
    step(p, to, ev) {
      const from = p.pos; p.pos = to; p.steps++; this.s.move.left--; ev.push({ t: 'step', id: p.id, from, to, left: this.s.move.left });
      if (to === this.s.crown && p.coins >= CFG.crownPrice) return this.ask('buy', p.id, { price: CFG.crownPrice, left: this.s.move.left });
      this.walk(p, ev);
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
      if (c.type === 'tremplin' && !this.s.move.jumped) { this.s.move.jumped = true; ev.push({ t: 'jump', id: p.id, from: p.pos, to: c.vers }); p.pos = c.vers; return this.land(p, ev); }
      if (c.type === 'bleue') this.coins(p, CFG.blue * k, 'bleue', ev);
      else if (c.type === 'rouge') { p.reds++; this.coins(p, -CFG.red * k, 'rouge', ev); }
      else if (c.type === 'surprise') {
        const what = this.pick(['gain', 'perte', 'couronne']); ev.push({ t: 'surprise', id: p.id, what });
        if (what === 'couronne') this.moveCrown(p.pos, ev); else this.coins(p, what === 'gain' ? CFG.surprise : -CFG.surprise, 'surprise', ev);
      } else if (c.type === 'duel') return this.ask('duel', p.id, { targets: this.s.players.filter((q) => q !== p).map((q) => q.id), bets: CFG.bets.slice() });
      this.endTurn(ev);
    }
    endTurn(ev) {
      this.s.move = null;
      if (++this.s.turn < this.s.order.length) return this.ask('roll', this.s.order[this.s.turn]);
      // Un sac : chaque mini-jeu sort une fois avant qu'un autre revienne, et jamais deux fois de suite, duels compris.
      const fresh = (id) => id !== this.s.lastMini && id !== this.s.lastDuel; if (!this.s.bag.some(fresh)) this.s.bag.push(...this.shuffle(this.s.minis));
      const i = Math.max(0, this.s.bag.findIndex(fresh)), game = this.s.bag.splice(i, 1)[0], m = MINIS.find((x) => x.id === game); this.s.lastMini = m.id; this.s.lastDuel = null; let ids = this.shuffle(this.s.players.map((p) => p.id)), teams;
      if (m.kind === 'solo') teams = ids.map((id) => [id]);
      else if (m.kind === 'team') teams = [ids.slice(0, 2), ids.slice(2)];
      else { const min = Math.min(...this.s.players.map((p) => p.alone)), one = ids.find((id) => this.p(id).alone === min); this.p(one).alone++; teams = [[one], ids.filter((id) => id !== one)]; }
      this.s.wait = { t: 'mini', duel: false, game: m.id, kind: m.kind, teams }; ev.push({ t: 'mini', game: m.id, kind: m.kind, teams });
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
    auto() { const w = this.s.wait; return w.t === 'path' ? { to: this.toCrown(w.options) } : w.t === 'buy' ? { yes: true } : w.t === 'duel' ? { target: this.pick(w.targets), bet: w.bets[0] } : {}; }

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
      return this.auto();
    }
    toCrown(options) { const d = options.map((n) => distances(this.board, n)[this.s.crown]); return options[d.indexOf(Math.min(...d))]; }
    bestPath(p, options, left) { // compare où mène chaque chemin avec les pas restants
      const k = this.final ? CFG.finalFactor : 1, worth = { bleue: CFG.blue * k, rouge: -CFG.red * k, duel: 1.5 };
      const value = (n, r, coins) => {
        let v = 0; if (n === this.s.crown && coins >= CFG.crownPrice) { v += 40; coins -= CFG.crownPrice; }
        if (r > 0) return v + Math.max(...this.board.cases[n].next.map((m) => value(m, r - 1, coins)));
        const c = this.board.cases[n], at = c.type === 'tremplin' ? c.vers : n, need = Math.min(1, (coins + 6) / CFG.crownPrice);
        return v + (worth[this.board.cases[at].type] || 0) - distances(this.board, at)[this.s.crown] * .6 * need;
      };
      const v = options.map((n) => value(n, left - 1, p.coins)); return options[v.indexOf(Math.max(...v))];
    }
  }

  return { Party, CFG, TYPES, LEVELS, TITLES, MINIS, gains, duelGains, distances, checkBoard };
});
