'use strict';
/* Force de chaque objet : node test/party-objets.js [parties] [niveau] ['{"trio":10}' prix à essayer].
   Le premier robot n'achète que l'objet mesuré, les trois autres rien : 25 % de victoires = objet neutre à son prix.
   La Bulle se mesure à part, contre trois robots qui attaquent. Le titre Dépensier est retiré : il donnerait un avantage à qui achète n'importe quoi. */
const E = require('../shared/party'), { serie } = require('./party-simu'), n = +process.argv[2] || 2000, level = process.argv[3] || 'zinzin', P = E.Party.prototype, shop = P.botShop, ATTAQUE = ['abeille', 'orage', 'balle'];
Object.assign(E.CFG.items, JSON.parse(process.argv[4] || '{}')); delete E.TITLES.depensier;
const mesure = (mien, autres) => E.CFG.rounds.map((rounds) => { let used = 0; P.botShop = function (p, l, items) { return (p.id === 'p0' ? mien : autres).call(this, p, l, items); }; const o = serie({ n, rounds, levels: Array(4).fill(level), watch: (g, ev) => { for (const e of ev) if (e.t === 'use' && e.id === 'p0') used += 1 / n; } }); return `${(o.wins[0] * 100).toFixed(0)} % (${used.toFixed(1)} fois)`.padStart(18); });
const rien = () => null, seul = (x) => function (p, l, items) { const d = E.distances(this.board, p.pos)[this.s.crown], keep = d <= 12 && p.coins >= E.CFG.crownPrice ? E.CFG.crownPrice : 0; return items.includes(x) && p.items.length < 2 && p.coins - E.CFG.items[x] >= keep && this.s.round < this.s.rounds ? x : null; };
const attaque = function (p, l, items) { const o = items.filter((k) => ATTAQUE.includes(k)); return o.length ? this.pick(o) : null; }, ligne = (t, l) => console.log(t.padEnd(30), ...l);
console.log(`Robots ${level}, ${n} parties`); ligne('', E.CFG.rounds.map((r) => `${r} tours`.padStart(18))); ligne('aucun objet', mesure(rien, rien));
for (const x in E.CFG.items) if (x !== 'bulle') ligne(`${x} (${E.CFG.items[x]} pièces)`, mesure(seul(x), rien));
ligne('attaqué, sans bulle', mesure(rien, attaque)); ligne(`attaqué, bulle (${E.CFG.items.bulle} pièces)`, mesure(seul('bulle'), attaque)); ligne('tous les objets, seul à acheter', mesure(shop, rien)); ligne('tous les objets, pour tous', mesure(shop, shop));
