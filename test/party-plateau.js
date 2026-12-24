// Petit plateau d'essai pour les tests des règles : 36 cases et le Départ, 2 carrefours, 5 places de Couronne.
// Les vrais plateaux seront dans party/js/boards.js (étape 4).
const T = { D: 'depart', b: 'bleue', r: 'rouge', s: 'surprise', o: 'boutique', d: 'duel', t: 'tremplin' };
//             0         1         2         3
//             0123456789012345678901234567890123456
const sortes = 'Dbbsbrobtbdbsrbbsbotbrbsdbbrsbtborsrd'.split('');
const cases = sortes.map((x, i) => ({ type: T[x], next: [(i + 1) % 28] })); // la grande boucle : 0 à 27
cases[5].next = [6, 28]; for (let i = 28; i < 32; i++) cases[i].next = [i + 1]; cases[32].next = [13]; // chemin 28 à 32
cases[17].next = [18, 33]; for (let i = 33; i < 36; i++) cases[i].next = [i + 1]; cases[36].next = [24]; // chemin 33 à 36
cases[8].vers = 13; cases[19].vers = 24; cases[30].vers = 15;
module.exports = { id: 'essai', start: 0, cases, couronnes: [4, 11, 21, 31, 35] };
