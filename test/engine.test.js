// Tests des règles : node test/engine.test.js
const assert = require('assert');
const { Game } = require('../shared/engine');

// Horloge virtuelle : le temps n'avance que quand on le décide → tests rapides et déterministes
function virtualClock() {
  let now = 1_000_000; let seq = 0; const q = [];
  return {
    now: () => now,
    setTimeout: (fn, ms) => { const t = { at: now + ms, fn, id: ++seq, dead: false }; q.push(t); return t; },
    clearTimeout: (t) => { if (t) t.dead = true; },
    run(limit = 1e7) {
      while (q.length) {
        q.sort((a, b) => a.at - b.at || a.id - b.id);
        const t = q.shift(); if (t.dead) continue;
        now = t.at; if (now > 1_000_000 + limit) throw new Error('trop long');
        t.fn();
      }
    },
  };
}

let qid = 0;
const bank = () => ({ id: ++qid, text: 'Question test ' + qid, category: ['A', 'B', 'C'][qid % 3], answer: 'Bonne', wrong: ['F1', 'F2', 'F3'], difficulty: 2 });
const six = (bots) => ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, name: id.toUpperCase(), bot: bots ? { skill: 0.7, speed: 3000 } : null }));

// script(round, index) → { playerId: [ok:boolean, reactionMs] }
function scripted(script, extra = {}) {
  const clock = virtualClock(); const events = [];
  let game;
  game = new Game({
    players: six(false), clock, seed: 42, pickQuestion: () => bank(),
    emit: (type, p) => {
      events.push({ type, p });
      if (type === 'question') {
        const plan = script(p.round, p.index) || {};
        for (const [id, [ok, rt]] of Object.entries(plan)) {
          clock.setTimeout(() => {
            const q = game.q; const choice = ok ? q.correctIndex : (q.correctIndex + 1) % 4;
            game.answer(id, q.id, choice, rt);
          }, (p.unlockAt - clock.now()) + rt);
        }
      }
    },
    onEnd: (r) => { game.result = r; },
    ...extra,
  });
  game.start(); clock.run();
  return { game, events, of: (t) => events.filter((e) => e.type === t).map((e) => e.p) };
}

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

test('Manche 1 : 3 / 2 / 1 points selon l’ordre des bonnes réponses', () => {
  const { of } = scripted((round, i) => {
    if (round === 1 && i === 0) return { a: [true, 900], b: [true, 1200], c: [true, 1500], d: [false, 500], e: [true, 4000] };
    if (round === 1) return { a: [true, 1000], b: [true, 2000], c: [true, 3000], d: [true, 4000] };
    return { a: [true, 1000], b: [true, 2000] };
  });
  const r = of('reveal')[0];
  const d = Object.fromEntries(r.results.map((x) => [x.id, x.delta]));
  assert.deepStrictEqual(d, { a: 3, b: 2, c: 1, d: 0, e: 1, f: 0 });
  const end1 = of('round_end')[0];
  assert.deepStrictEqual(end1.qualified, ['a', 'b', 'c', 'd']);
  assert.deepStrictEqual(end1.eliminated.sort(), ['e', 'f']);
  assert.strictEqual(end1.standings[0].score, 15);
});

test('Manche 1 : ex aequo de rapidité (< 10 ms) = même rang', () => {
  const { of } = scripted((round, i) => (round === 1 && i === 0 ? { a: [true, 1000], b: [true, 1005], c: [true, 2000] } : {}));
  const d = Object.fromEntries(of('reveal')[0].results.map((x) => [x.id, x.delta]));
  assert.strictEqual(d.a, 3); assert.strictEqual(d.b, 3); assert.strictEqual(d.c, 2);
});

test('Manche 1 : départage automatique (bonnes réponses puis rapidité)', () => {
  const { of } = scripted((round, i) => {
    if (round !== 1) return {};
    // e et f : 3 points chacun. e : 3 bonnes à 1 pt ; f : une seule à 3 pts → e passe devant
    const base = { a: [true, 500], b: [true, 600], c: [true, 700], d: [true, 800] };
    if (i < 3) base.e = [true, 5000];
    if (i === 4) { delete base.a; delete base.b; delete base.c; delete base.d; base.f = [true, 400]; base.a = [true, 900]; }
    return base;
  });
  const end1 = of('round_end')[0];
  const rank = end1.standings.map((x) => x.id);
  assert.ok(rank.indexOf('e') < rank.indexOf('f'), 'e doit devancer f au départage');
  assert.strictEqual(end1.standings.find((x) => x.id === 'e').tiebreak, 'bonnes réponses');
});

test('Manche 2 : remise à zéro, valeurs 1-1-2-2-3, pénalités et bonus du plus rapide', () => {
  const { of } = scripted((round, i) => {
    if (round === 1) return { a: [true, 500], b: [true, 600], c: [true, 700], d: [true, 800] };
    if (round === 2) return { a: [true, 1000], b: [true, 1500], c: [false, 500] }; // d ne répond pas
    return { a: [true, 1000] };
  });
  const r2 = of('reveal').filter((r) => r.round === 2);
  const dA = r2.map((r) => r.results.find((x) => x.id === 'a').delta);
  const dB = r2.map((r) => r.results.find((x) => x.id === 'b').delta);
  const dC = r2.map((r) => r.results.find((x) => x.id === 'c').delta);
  const dD = r2.map((r) => r.results.find((x) => x.id === 'd').delta);
  assert.deepStrictEqual(dA, [2, 2, 3, 3, 4]);
  assert.deepStrictEqual(dB, [1, 1, 2, 2, 3]);
  assert.deepStrictEqual(dC, [-1, -1, -2, -2, -3]);
  assert.deepStrictEqual(dD, [0, 0, 0, 0, 0]);
  const end2 = of('round_end')[1];
  assert.deepStrictEqual(end2.qualified, ['a', 'b']);
  assert.strictEqual(end2.standings.find((x) => x.id === 'c').score, -9);
});

test('Fight : premier qui trouve frappe 20 %, KO en 5 coups', () => {
  const { of, game } = scripted((round) => {
    if (round < 3) return { a: [true, 500], b: [true, 600], c: [true, 700], d: [true, 800] };
    return { a: [true, 1000], b: [true, 3500] }; // 2,5 s d'écart : seul a frappe
  });
  const r3 = of('reveal').filter((r) => r.round === 3);
  assert.strictEqual(r3.length, 5);
  assert.deepStrictEqual(r3[0].hits.map((h) => [h.from, h.to, h.dmg]), [['a', 'b', 20]]);
  assert.strictEqual(r3[4].hp.b, 0);
  const over = of('game_over')[0];
  assert.strictEqual(over.winner, 'a'); assert.strictEqual(over.how, 'ko');
  assert.strictEqual(over.ranking.length, 6);
  assert.strictEqual(new Set(game.history.map((h) => h.qid)).size, game.history.length, 'aucune question répétée');
});

test('Fight : deux bonnes réponses à moins de 2 s = coup double', () => {
  const { of } = scripted((round, i) => {
    if (round < 3) return { a: [true, 500], b: [true, 600], c: [true, 700], d: [true, 800] };
    if (i === 0) return { a: [true, 1000], b: [true, 2900] };
    return { a: [true, 1000] };
  });
  const r = of('reveal').filter((x) => x.round === 3)[0];
  assert.strictEqual(r.hits.length, 2);
  assert.deepStrictEqual(r.hp, { a: 80, b: 80 });
});

test('Fight : mauvaise réponse = aucun dégât, personne = question suivante, victoire aux points après 6', () => {
  const { of } = scripted((round, i) => {
    if (round < 3) return { a: [true, 500], b: [true, 600], c: [true, 700], d: [true, 800] };
    if (i === 0) return { a: [false, 500], b: [false, 600] };
    if (i === 1) return {};
    if (i === 2) return { b: [true, 1000] };
    return { a: [false, 900] };
  });
  const r3 = of('reveal').filter((x) => x.round === 3);
  assert.strictEqual(r3.length, 6);
  assert.deepStrictEqual(r3[0].hits, []); assert.deepStrictEqual(r3[1].hits, []);
  const over = of('game_over')[0];
  assert.strictEqual(over.winner, 'b'); assert.strictEqual(over.how, 'points');
});

test('Fight : égalité de vie après 6 questions → mort subite', () => {
  const { of } = scripted((round, i) => {
    if (round < 3) return { a: [true, 500], b: [true, 600], c: [true, 700], d: [true, 800] };
    if (i < 6) return {};
    return { b: [true, 1500], a: [true, 1600] }; // mort subite : seul le plus rapide frappe
  });
  assert.strictEqual(of('sudden_death').length, 1);
  const over = of('game_over')[0];
  assert.strictEqual(over.winner, 'b'); assert.strictEqual(over.how, 'ko');
});

test('Fight : double KO → mort subite à 20 % chacun', () => {
  const { of } = scripted((round, i) => {
    if (round < 3) return { a: [true, 500], b: [true, 600], c: [true, 700], d: [true, 800] };
    if (i < 5) return { a: [true, 1000], b: [true, 1500] };
    return { a: [true, 800] };
  });
  const sd = of('sudden_death')[0];
  assert.strictEqual(sd.reason, 'double_ko'); assert.deepStrictEqual(sd.hp, { a: 20, b: 20 });
  assert.strictEqual(of('game_over')[0].winner, 'a');
});

test('Anti-triche : double buzzer, réponse avant ouverture, hors délai, joueur éliminé', () => {
  const clock = virtualClock(); let game; const res = [];
  game = new Game({
    players: six(false), clock, seed: 1, pickQuestion: () => bank(),
    emit: (type, p) => {
      if (type === 'question' && p.round === 1 && p.index === 0) {
        clock.setTimeout(() => res.push(game.answer('a', p.qid, 0, 300)), 100); // trop tôt
        clock.setTimeout(() => { res.push(game.answer('a', p.qid, 0, 800)); res.push(game.answer('a', p.qid, 1, 900)); }, p.unlockAt - clock.now() + 800);
        clock.setTimeout(() => res.push(game.answer('b', p.qid, 0, 10)), p.unlockAt - clock.now() + 50); // temps impossible
        clock.setTimeout(() => res.push(game.answer('c', p.qid, 0, 9000)), p.unlockAt - clock.now() + 10400);
      }
    },
  });
  game.start(); clock.run();
  assert.strictEqual(res[0].reason, 'too_early');
  assert.ok(res.some((r) => r.reason === 'double'));
  assert.ok(res.some((r) => r.reason === 'closed' || r.reason === 'late'));
  const b = game.history[0].results.find((r) => r.id === 'b');
  if (b.choice != null) assert.ok(b.reaction >= 250, 'temps plancher appliqué');
});

test('500 parties complètes avec 6 bots : toujours un vainqueur, jamais de question répétée', () => {
  let ko = 0, points = 0, sudden = 0, maxQ = 0;
  for (let s = 1; s <= 500; s++) {
    const clock = virtualClock(); let result; let n = 0;
    const g = new Game({ players: six(true), clock, seed: s, pickQuestion: ({ used }) => { const q = bank(); assert.ok(!used.has(q.id)); n++; return q; }, onEnd: (r) => { result = r; }, emit: (t) => { if (t === 'sudden_death') sudden++; } });
    g.start(); clock.run();
    assert.ok(result && result.winner, 'partie ' + s + ' sans vainqueur');
    assert.strictEqual(new Set(result.ranking).size, 6);
    if (result.how === 'ko') ko++; else points++;
    maxQ = Math.max(maxQ, n);
  }
  console.log(`    → KO : ${ko}, aux points/rapidité : ${points}, mort subite déclenchée : ${sudden}, max questions/partie : ${maxQ}`);
});

test('Parties à 7 et 8 joueurs : 4 qualifiés, puis 2, classement final complet', () => {
  for (const n of [7, 8]) {
    for (let s = 1; s <= 100; s++) {
      const clock = virtualClock(); let result; const ends = [];
      const players = Array.from({ length: n }, (_, i) => ({ id: 'j' + i, name: 'J' + i, bot: { skill: 0.7, speed: 3000 } }));
      const g = new Game({ players, clock, seed: s, pickQuestion: () => bank(), onEnd: (r) => { result = r; }, emit: (t, p) => { if (t === 'round_end') ends.push(p); } });
      g.start(); clock.run();
      assert.strictEqual(ends[0].qualified.length, 4); assert.strictEqual(ends[0].eliminated.length, n - 4);
      assert.strictEqual(ends[1].qualified.length, 2);
      assert.strictEqual(new Set(result.ranking).size, n);
    }
  }
  assert.throws(() => new Game({ players: Array.from({ length: 9 }, (_, i) => ({ id: 'x' + i })), pickQuestion: bank }));
});

let fail = 0;
for (const [name, fn] of tests) {
  try { fn(); console.log('✔', name); } catch (e) { fail++; console.log('✘', name, '\n   ', e.message); }
}
console.log(fail ? `${fail} échec(s)` : `Tous les tests passent (${tests.length})`);
process.exit(fail ? 1 : 0);
