// Moteur de règles Super Buzzer — partagé entre le serveur (autorité) et la démo hors ligne.
// Il ne connaît ni le réseau ni la base : on lui fournit une horloge, un tireur de questions
// et une fonction emit(type, payload). Toutes les décisions (classement, points, dégâts,
// qualification, départage) sont prises ici.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.SBEngine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ROUNDS = {
    1: { name: 'La course aux points', short: 'Manche 1', questions: 5, keep: 4,
      rules: '5 questions — 1er : 3 pts, 2e : 2 pts, autres bonnes réponses : 1 pt. Les 4 meilleurs se qualifient.' },
    2: { name: 'Le sprint', short: 'Manche 2', questions: 5, keep: 2, values: [1, 1, 2, 2, 3],
      rules: 'Scores remis à zéro. Questions à 1, 1, 2, 2 puis 3 pts — une erreur fait perdre la valeur ! +1 pour le plus rapide. Les 2 meilleurs vont en finale.' },
    3: { name: 'Le Fight', short: 'Finale', questions: 6, damage: 20, window: 2000,
      rules: '100 % de vie chacun. Le premier qui trouve frappe : −20 %. Deux bonnes réponses à moins de 2 s d’écart : coup double ! KO ou plus de vie après 6 questions.' },
  };

  const DEFAULTS = {
    introMs: 5000,        // écran d'annonce de manche
    readMinMs: 2200,      // lecture de l'intitulé avant ouverture du buzzer
    readMaxMs: 4800,
    readPerCharMs: 22,
    answerMs: 10000,      // temps pour répondre une fois les propositions affichées
    graceMs: 250,         // tolérance réseau après la fin du chrono
    choicesLeadMs: 450,   // les propositions partent un peu avant l'ouverture pour arriver à temps
    revealMs: 4200,
    fightRevealMs: 4600,
    roundEndMs: 7000,
    minReactionMs: 250,   // en dessous : physiquement impossible, ramené à ce plancher
    tieMs: 10,            // deux temps à moins de 10 ms = ex aequo
    suddenDeathMax: 6,
  };

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Regroupe les bonnes réponses par rang ; deux temps à moins de tieMs partagent le rang.
  function rankGroups(correct, tieMs) {
    const sorted = correct.slice().sort((a, b) => a.reaction - b.reaction || a.recv - b.recv);
    const groups = [];
    for (const r of sorted) {
      const g = groups[groups.length - 1];
      if (g && r.reaction - g[0].reaction <= tieMs) g.push(r); else groups.push([r]);
    }
    return groups;
  }

  class Game {
    constructor(opts) {
      this.cfg = Object.assign({}, DEFAULTS, opts.config || {});
      this.clock = opts.clock || { now: () => Date.now(), setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (t) => clearTimeout(t) };
      this.emit = opts.emit || (() => {});
      this.pickQuestion = opts.pickQuestion;
      this.onEnd = opts.onEnd || (() => {});
      this.onQuestionResult = opts.onQuestionResult || (() => {});
      this.rng = opts.rng || mulberry32((opts.seed || Date.now()) >>> 0);
      this.players = opts.players.map((p, i) => ({
        id: p.id, name: p.name, avatar: p.avatar || {}, bot: p.bot || null, seat: i,
        gone: false, eliminatedIn: 0,
      }));
      // 6 joueurs en format classique, jusqu'à 8 en ligne (les 4 meilleurs passent quand même en manche 2)
      if ((this.players.length < 6 || this.players.length > 8) && !opts.allowAnyCount) throw new Error('Une partie se joue de 6 à 8 joueurs');
      this.round = 0; this.qIndex = -1; this.phase = 'idle';
      this.used = new Set(); this.recentCats = [];
      this.timers = new Set();
      this.history = [];
      this.finished = false;
    }

    // ---------- utilitaires ----------
    later(ms, fn) {
      const t = this.clock.setTimeout(() => { this.timers.delete(t); if (!this.finished || fn.always) fn(); }, ms);
      this.timers.add(t); return t;
    }
    clearTimers() { for (const t of this.timers) this.clock.clearTimeout(t); this.timers.clear(); }
    p(id) { return this.players.find((x) => x.id === id); }
    active() { return this.players.filter((x) => x.eliminatedIn === 0); }
    publicPlayers() {
      return this.players.map((x) => ({ id: x.id, name: x.name, avatar: x.avatar, bot: !!x.bot, seat: x.seat, gone: x.gone, eliminatedIn: x.eliminatedIn }));
    }

    snapshot() {
      return {
        round: this.round, roundName: ROUNDS[this.round] && ROUNDS[this.round].name, qIndex: this.qIndex,
        phase: this.phase, players: this.publicPlayers(), scores: this.scores || {}, hp: this.hp || null,
        question: this.q && this.phase !== 'reveal' ? this.publicQuestion(true) : null,
      };
    }

    publicQuestion(withChoices) {
      const q = this.q;
      const out = {
        round: this.round, index: this.qIndex, total: this.totalQuestions(), qid: q.id, text: q.text,
        category: q.category, value: this.questionValue(), unlockAt: q.unlockAt, duration: this.cfg.answerMs,
        sudden: !!this.sudden,
      };
      if (withChoices) out.choices = q.choices;
      return out;
    }

    totalQuestions() { return this.sudden ? ROUNDS[3].questions + this.suddenCount : ROUNDS[this.round].questions; }
    questionValue() { return this.round === 2 ? ROUNDS[2].values[this.qIndex] : null; }

    // ---------- déroulement ----------
    start() {
      this.emit('game_start', { players: this.publicPlayers(), size: this.players.length });
      this.startRound(1);
    }

    startRound(n) {
      this.round = n; this.qIndex = -1; this.phase = 'intro';
      this.scores = {}; this.stats = {};
      for (const pl of this.active()) { this.scores[pl.id] = 0; this.stats[pl.id] = { correct: 0, speed: 0 }; }
      if (n === 3) { this.hp = {}; for (const pl of this.active()) this.hp[pl.id] = 100; this.sudden = false; this.suddenCount = 0; }
      this.emit('round_intro', { round: n, name: ROUNDS[n].name, short: ROUNDS[n].short, rules: ROUNDS[n].rules, players: this.active().map((x) => x.id), hp: this.hp || null });
      this.later(this.cfg.introMs, () => {
        const absent = n === 3 && this.active().find((x) => x.gone);
        if (absent) return this.finish(this.active().find((x) => x.id !== absent.id).id, 'forfait');
        this.nextQuestion();
      });
    }

    nextQuestion() {
      this.qIndex++;
      const raw = this.pickQuestion({ round: this.round, index: this.qIndex, used: this.used, recentCats: this.recentCats.slice(-3), players: this.active().map((x) => x.id) });
      if (!raw) { this.emit('error', { message: 'Plus de questions disponibles' }); return this.abort(); }
      this.used.add(raw.id);
      this.recentCats.push(raw.category);
      // mélange des propositions côté serveur : la position de la bonne réponse change à chaque fois
      const choices = [raw.answer].concat(raw.wrong.slice(0, 3));
      for (let i = choices.length - 1; i > 0; i--) { const j = Math.floor(this.rng() * (i + 1)); [choices[i], choices[j]] = [choices[j], choices[i]]; }
      const now = this.clock.now();
      const readMs = Math.round(Math.min(this.cfg.readMaxMs, Math.max(this.cfg.readMinMs, raw.text.length * this.cfg.readPerCharMs)));
      this.q = {
        id: raw.id, text: raw.text, category: raw.category, difficulty: raw.difficulty, choices, explanation: raw.explanation || null,
        correctIndex: choices.indexOf(raw.answer), unlockAt: now + readMs, answers: new Map(),
      };
      this.phase = 'reading';
      this.emit('question', this.publicQuestion(false));
      this.later(Math.max(0, readMs - this.cfg.choicesLeadMs), () => {
        this.emit('choices', { qid: this.q.id, choices: this.q.choices, unlockAt: this.q.unlockAt });
      });
      this.later(readMs, () => this.openBuzzers());
    }

    openBuzzers() {
      this.phase = 'open';
      const q = this.q;
      for (const pl of this.active()) if (pl.bot && !pl.gone) this.scheduleBot(pl, q);
      this.closeTimer = this.later(this.cfg.answerMs + this.cfg.graceMs, () => this.resolve());
    }

    scheduleBot(pl, q) {
      const b = pl.bot; const r = this.rng;
      const diff = q.difficulty || 2;
      if (r() > (b.answerRate ?? 0.93)) return;
      const pCorrect = Math.max(0.15, Math.min(0.97, (b.skill ?? 0.7) - (diff - 2) * 0.07));
      const correct = r() < pCorrect;
      // temps de réaction log-normal autour de la vitesse du bot
      const g = Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
      const reaction = Math.max(600, Math.min(this.cfg.answerMs - 100, Math.exp(Math.log(b.speed ?? 3200) + g * 0.35)));
      let choice = q.correctIndex;
      if (!correct) { const others = q.choices.map((_, i) => i).filter((i) => i !== q.correctIndex); choice = others[Math.floor(r() * others.length)]; }
      this.later(reaction, () => { if (this.q === q && this.phase === 'open') this.answer(pl.id, q.id, choice, Math.round(reaction)); });
    }

    // reaction = temps effectif (ms) depuis l'ouverture, déjà validé par la couche réseau.
    answer(playerId, qid, choice, reaction) {
      const pl = this.p(playerId);
      if (!pl || pl.eliminatedIn) return { ok: false, reason: 'not_playing' };
      if (!this.q || this.q.id !== qid) return { ok: false, reason: 'stale' };
      if (this.phase !== 'open') return { ok: false, reason: this.phase === 'reading' ? 'too_early' : 'closed' };
      if (this.q.answers.has(playerId)) return { ok: false, reason: 'double' };
      const now = this.clock.now();
      if (now > this.q.unlockAt + this.cfg.answerMs + this.cfg.graceMs) return { ok: false, reason: 'late' };
      if (!Number.isInteger(choice) || choice < 0 || choice >= this.q.choices.length) return { ok: false, reason: 'bad_choice' };
      let rt = Number(reaction);
      if (!Number.isFinite(rt)) rt = now - this.q.unlockAt;
      rt = Math.max(this.cfg.minReactionMs, Math.min(this.cfg.answerMs, rt));
      const order = this.q.answers.size + 1;
      this.q.answers.set(playerId, { id: playerId, choice, reaction: rt, recv: now, correct: choice === this.q.correctIndex });
      // on annonce qui a buzzé (et dans quel ordre) sans révéler la justesse
      this.emit('buzz', { qid, playerId, order });
      const waiting = this.active().filter((x) => !x.gone && !this.q.answers.has(x.id));
      if (waiting.length === 0) { this.clock.clearTimeout(this.closeTimer); this.timers.delete(this.closeTimer); this.later(350, () => this.resolve()); }
      return { ok: true, order };
    }

    resolve() {
      if (this.phase !== 'open') return;
      this.phase = 'reveal';
      const q = this.q; const cfg = this.cfg;
      const all = this.active().map((pl) => q.answers.get(pl.id) || { id: pl.id, choice: null, reaction: null, correct: false });
      const correct = all.filter((a) => a.correct);
      const groups = rankGroups(correct, cfg.tieMs);
      const rankOf = new Map(); groups.forEach((g, i) => g.forEach((a) => rankOf.set(a.id, i + 1)));
      const results = []; let hits = []; let ko = [];

      for (const a of all) {
        let delta = 0; const rank = rankOf.get(a.id) || null;
        if (this.round === 1) {
          if (a.correct) delta = rank === 1 ? 3 : rank === 2 ? 2 : 1;
        } else if (this.round === 2) {
          const v = this.questionValue();
          if (a.correct) delta = v + (rank === 1 ? 1 : 0);
          else if (a.choice != null) delta = -v;
        }
        if (this.round !== 3) this.scores[a.id] += delta;
        if (a.correct) { this.stats[a.id].correct++; this.stats[a.id].speed += a.reaction; }
        results.push({ id: a.id, choice: a.choice, correct: a.correct, reaction: a.reaction, rank, delta });
      }

      if (this.round === 3 && groups.length) {
        const first = groups[0][0];
        let hitters;
        if (this.sudden) hitters = groups[0]; // mort subite : seuls les plus rapides frappent
        else hitters = correct.filter((a) => a.reaction - first.reaction < ROUNDS[3].window);
        for (const h of hitters) {
          const target = this.active().find((x) => x.id !== h.id);
          const dmg = this.sudden ? this.hp[target.id] : ROUNDS[3].damage;
          hits.push({ from: h.id, to: target.id, dmg, double: hitters.length > 1 });
        }
        for (const h of hits) this.hp[h.to] = Math.max(0, this.hp[h.to] - h.dmg);
        ko = Object.keys(this.hp).filter((id) => this.hp[id] <= 0);
        for (const r of results) r.delta = -hits.filter((h) => h.to === r.id).reduce((s, h) => s + h.dmg, 0);
      }

      this.history.push({ round: this.round, qid: q.id, results });
      this.onQuestionResult({ qid: q.id, round: this.round, results, difficulty: q.difficulty });
      this.emit('reveal', {
        qid: q.id, correctIndex: q.correctIndex, answer: q.choices[q.correctIndex], explanation: q.explanation, results,
        scores: Object.assign({}, this.scores), hp: this.hp ? Object.assign({}, this.hp) : null, hits, ko,
        index: this.qIndex, round: this.round,
      });

      const wait = this.round === 3 ? cfg.fightRevealMs + (ko.length ? 1800 : 0) : cfg.revealMs;
      this.later(wait, () => this.afterQuestion(ko));
    }

    afterQuestion(ko) {
      if (this.round === 3) return this.afterFightQuestion(ko);
      if (this.qIndex + 1 < ROUNDS[this.round].questions) return this.nextQuestion();
      this.endRound();
    }

    standings() {
      const prev = this.prevRanks || {};
      const list = this.active().map((pl) => ({ id: pl.id, score: this.scores[pl.id], correct: this.stats[pl.id].correct, speed: this.stats[pl.id].speed, prev: prev[pl.id] || 99, tb: this.rng() }));
      list.sort((a, b) => b.score - a.score || b.correct - a.correct || a.speed - b.speed || a.prev - b.prev || a.tb - b.tb);
      // explique le départage aux joueurs quand des scores sont égaux autour de la ligne de qualification
      list.forEach((x, i) => {
        x.rank = i + 1;
        const tie = list.filter((y) => y.score === x.score).length > 1;
        if (tie) {
          const same = list.filter((y) => y.score === x.score && y.id !== x.id);
          const byCorrect = same.every((y) => y.correct !== x.correct);
          x.tiebreak = byCorrect ? 'bonnes réponses' : same.every((y) => y.correct !== x.correct || y.speed !== x.speed) ? 'rapidité cumulée' : 'classement précédent';
        }
      });
      return list;
    }

    endRound() {
      this.phase = 'round_end';
      const st = this.standings();
      const keep = ROUNDS[this.round].keep;
      const qualified = st.slice(0, keep).map((x) => x.id);
      const eliminated = st.slice(keep).map((x) => x.id);
      for (const id of eliminated) this.p(id).eliminatedIn = this.round;
      this.prevRanks = Object.fromEntries(st.map((x) => [x.id, x.rank]));
      this.roundStandings = this.roundStandings || {}; this.roundStandings[this.round] = st;
      this.emit('round_end', { round: this.round, name: ROUNDS[this.round].name, standings: st.map(({ tb, ...r }) => r), qualified, eliminated });
      this.later(this.cfg.roundEndMs, () => this.startRound(this.round + 1));
    }

    afterFightQuestion(ko) {
      const [a, b] = this.active();
      if (ko.length === 2) {
        // double KO : mort subite, les deux repartent à 20 %
        this.hp[a.id] = 20; this.hp[b.id] = 20; this.enterSudden('double_ko');
        return this.nextQuestion();
      }
      if (ko.length === 1) return this.finish(ko[0] === a.id ? b.id : a.id, 'ko');
      const asked = this.qIndex + 1;
      if (!this.sudden && asked < ROUNDS[3].questions) return this.nextQuestion();
      if (!this.sudden) {
        if (this.hp[a.id] !== this.hp[b.id]) return this.finish(this.hp[a.id] > this.hp[b.id] ? a.id : b.id, 'points');
        this.enterSudden('egalite');
        return this.nextQuestion();
      }
      this.suddenCount++;
      if (this.suddenCount >= this.cfg.suddenDeathMax) {
        // filet de sécurité : la rapidité cumulée sur la finale décide
        const sa = this.stats[a.id], sb = this.stats[b.id];
        const w = sa.correct !== sb.correct ? (sa.correct > sb.correct ? a.id : b.id) : (sa.speed <= sb.speed ? a.id : b.id);
        return this.finish(w, 'rapidite');
      }
      this.nextQuestion();
    }

    enterSudden(reason) {
      if (!this.sudden) this.suddenCount = 0;
      this.sudden = true;
      this.emit('sudden_death', { reason, hp: Object.assign({}, this.hp) });
    }

    finish(winnerId, how) {
      this.phase = 'over'; this.finished = true;
      const finalist = this.active().find((x) => x.id !== winnerId);
      const r2 = (this.roundStandings[2] || []).slice(2).map((x) => x.id);
      const r1 = (this.roundStandings[1] || []).slice(4).map((x) => x.id);
      const ranking = [winnerId, finalist && finalist.id].concat(r2, r1).filter(Boolean);
      const result = { winner: winnerId, how, ranking, hp: Object.assign({}, this.hp), history: this.history };
      this.emit('game_over', { winner: winnerId, how, ranking, hp: result.hp });
      this.clearTimers();
      this.onEnd(result);
    }

    abort() { this.phase = 'over'; this.finished = true; this.clearTimers(); this.emit('game_over', { aborted: true }); this.onEnd({ aborted: true }); }

    // Un joueur quitte : il ne répond plus. En finale, l'adversaire gagne par forfait.
    leave(playerId) {
      const pl = this.p(playerId); if (!pl || this.finished) return;
      pl.gone = true;
      this.emit('player_left', { playerId });
      if (this.round === 3 && !pl.eliminatedIn) {
        const other = this.active().find((x) => x.id !== playerId);
        return this.finish(other.id, 'forfait');
      }
      if (this.phase === 'open' && this.active().filter((x) => !x.gone && !this.q.answers.has(x.id)).length === 0) {
        this.clock.clearTimeout(this.closeTimer); this.later(200, () => this.resolve());
      }
    }
    rejoin(playerId) { const pl = this.p(playerId); if (pl) pl.gone = false; }
  }

  return { Game, ROUNDS, DEFAULTS, rankGroups, mulberry32 };
});
