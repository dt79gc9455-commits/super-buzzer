// Une partie de Zinzin Aventure : pièces, Clochettes, caisses, lanternes, coffres, toboggans, gong, cœurs.
// Même fichier pour le navigateur et les tests ; aucun affichage. Le mouvement est dans aventure.js. Règles : aventure/PLAN.md, chapitres 2 et 5.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./aventure'), require('./aventure-ennemis'), require('./aventure-boss')); else root.ZPartie = factory(root.ZAventure, root.ZEnnemis, root.ZBoss);
})(typeof self !== 'undefined' ? self : this, function (moteur, ennemis, boss) {
  'use strict';
  const { DT, World, Player } = moteur, { ESPECES, PAR_CAR, Troupe } = ennemis, { Combat, MACHINES } = boss;
  const REGLES = {
    hearts: 3, purse: 50,                        // cœurs ; pièces pour en regagner un
    crate: 3, fer: 15, chest: 10,                // pièces d'une caisse, d'une caisse de fer, d'un coffre
    gong: [5, 10, 20, 30, 50], step: 1.5,        // pièces de chaque gong, du bas vers le haut ; hauteur d'un gong
    shield: 2,                                   // secondes sans danger après avoir été touché
    drop: { x: 11, y: 5, pull: 24, slow: 3, rest: .45, max: 2, size: .3, life: 2 }, // goutte de miel : départ, pesanteur, secondes de ralenti, attente entre deux, nombre à la fois
    ball: { x: 8, y: 4.5, pull: 52, up: 13, drum: 24, r: .28, bounces: 4, rest: .3, max: 2, far: 19 }, // balle rebond : départ, pesanteur, rebond, rebond sur un tambour, rayon, nombre de rebonds, attente, nombre à la fois, distance où elle disparaît
    cage: 50,                                    // pièces pour un ami libéré
    slide: .9, half: .5,                         // durée d'un toboggan ; moment où l'on change de salle
  };
  const POWERS = { p: 'piment', m: 'miel', b: 'bulle', r: 'balle' };
  const BOUTONS = { i: 'H', j: 'J' };            // chaque bouton ouvre toutes les portes de sa lettre, dans sa salle
  /* Les caractères d'un niveau, en plus du terrain (TILES). Un objet posé au sol se met dans la case juste au-dessus du sol. */
  const LEGENDE = {
    '.': 'vide', '#': 'sol', '*': 'glace', '>': 'tapis vers la droite', '<': 'tapis vers la gauche', '%': 'caramel : on colle', U: 'gelée : on rebondit, aussi au plafond', '-': 'plateforme traversable par-dessous', '~': 'eau glacée : comme un trou ; un gros bloc la bouche', ':': 'sol fissuré : un gros bloc de glace passe au travers', $: 'dalle de roche : la machine du baron la casse', g: 'gros bloc de glace à pousser, 2 cases sur 2 (la lettre : en bas à gauche)', y: 'bouton vert : remet les blocs à leur place', '!': 'glaçon : tremble puis tombe quand on passe dessous', '=': 'planche fragile : tombe après 0,6 s', '|': 'mât où grimper', '+': 'bois : comme le sol', '&': 'vanne : fermée à marée haute', '/': 'pente raide qui monte', '\\': 'pente raide qui descend', '(': 'pente douce qui monte (1 sur 2)', ')': 'pente douce qui monte (2 sur 2)', '[': 'pente douce qui descend (1 sur 2)', ']': 'pente douce qui descend (2 sur 2)',
    '@': 'départ', o: 'pièce mangue', 1: 'Clochette 1', 2: 'Clochette 2', 3: 'Clochette 3', X: 'caisse de fruits', N: 'caisse de fer : seul Grizou la casse', T: 'tambour à ressort', L: 'lanterne', K: 'coffre de pièces', p: 'coffre : piment', m: 'coffre : miel', b: 'coffre : bulle', r: 'coffre : balle rebond', G: 'grand gong de fin', i: 'bouton rouge : ouvre les portes H', H: 'porte rouge', j: 'bouton bleu : ouvre les portes J', J: 'porte bleue', h: 'cœur à ramasser', V: 'grille du baron', Q: 'cage de l’ami à libérer',
  };
  for (const s of Object.values(ESPECES)) if (s.car) LEGENDE[s.car] = s.nom;
  for (const c of 'ABCDEF') LEGENDE[c] = `toboggan ${c} (deux fois la même lettre : l'entrée et la sortie)`;
  const SOLO = /[A-F]/;

  /* Lit un niveau : { id, name, rows, movers, signs, salles: { nom: { rows, movers, signs, theme } } }. */
  function lire(level) {
    const rooms = { principale: level, ...(level.salles || {}) }, out = { start: level.start ? { room: 'principale', ...level.start } : null, gong: null, bells: [], lanterns: [], chests: [], slides: [], coins: [], crates: [], foes: [], buttons: [], doors: [], hearts: [], retours: [], cage: null };
    for (const [room, def] of Object.entries(rooms)) def.rows.forEach((row, i) => [...row].forEach((c, cx) => {
      const cy = def.rows.length - 1 - i, at = { room, x: cx + .5, y: cy, cx, cy };
      if (c === 'o') out.coins.push(at); else if (c === 'X') out.crates.push(at); else if (BOUTONS[c]) out.buttons.push({ ...at, car: c }); else if (c === 'H' || c === 'J') out.doors.push({ ...at, car: c }); else if (c === 'h') out.hearts.push(at); else if (c === 'y') out.retours.push(at); else if (c === 'Q') out.cage = at; else if (c === '@') out.start = at; else if (c === 'G') out.gong = at; else if (c === 'L') out.lanterns.push(at);
      else if ('123'.includes(c)) out.bells.push({ ...at, n: Number(c) }); else if (c === 'K' || POWERS[c]) out.chests.push({ ...at, power: POWERS[c] || null }); else if (PAR_CAR[c]) { const kind = PAR_CAR[c], envers = (def.envers || []).some((z) => at.x >= z.x0 && at.x < z.x1 && cy + .5 >= (z.y0 || 0) && cy + .5 < (z.y1 === undefined ? 99 : z.y1)); out.foes.push({ ...at, kind, ...(envers ? { envers, y: cy + 1 - ESPECES[kind].h } : {}) }); } // la tête en bas : la lettre juste sous le plafond
      else if (SOLO.test(c)) out.slides.push({ ...at, id: c });
    })); return out;
  }

  /* Ce qui cloche dans un niveau, en français. Liste vide : tout va bien. */
  function verifier(level) {
    const bad = [], L = lire(level), rooms = { principale: level, ...(level.salles || {}) };
    for (const [room, def] of Object.entries(rooms)) {
      const w = def.rows[0].length, W = new World(def); def.rows.forEach((r, i) => { if (r.length !== w) bad.push(`${room}, ligne ${i + 1} : ${r.length} cases au lieu de ${w}`); for (const c of r) if (!LEGENDE[c]) bad.push(`${room}, ligne ${i + 1} : caractère inconnu « ${c} »`); });
      const floor = (o, what) => { const t = W.tile(o.cx, o.cy + (o.envers ? 1 : -1)); if (o.room === room && !(t && t.solid && !t.crate && !t.drum && !t.gelee && !t.door && !t.gate)) bad.push(`${room} : ${what} en ${o.cx}, ${o.cy} n'est pas posé sur le sol`); };
      L.lanterns.forEach((o) => floor(o, 'la lanterne')); L.chests.forEach((o) => floor(o, 'le coffre')); L.slides.forEach((o) => floor(o, `le toboggan ${o.id}`)); if (L.gong) floor(L.gong, 'le gong'); L.retours.forEach((o) => floor(o, 'le bouton vert')); for (const b of W.blocs) { const at = (x, y) => W.tile(x, y) || {}; if (![0, 1].every((d) => at(b.x + d, b.y - 1).solid) || [0, 1].some((d) => at(b.x + d, b.y).solid || at(b.x + d, b.y + 1).solid)) bad.push(`${room} : le bloc en ${b.x}, ${b.y} n'a pas sa place`); } for (const g of W.glacons) if (!(W.tile(Math.floor(g.x), g.y + 1) || {}).solid) bad.push(`${room} : le glaçon en ${g.x}, ${g.y} n'est pas accroché`); if (W.blocs.length && !L.retours.some((o) => o.room === room)) bad.push(`${room} : il faut un bouton vert avec les blocs`); L.foes.forEach((o) => { if (!ESPECES[o.kind].fly) floor(o, ESPECES[o.kind].nom); });
    }
    for (const o of [L.start, L.gong, ...L.lanterns, ...L.chests, ...L.slides]) if (o) { const W = new World(rooms[o.room]); if (W.gravite(o.x, o.y + .75) < 0) bad.push(`${o.room} : un objet en ${o.cx}, ${o.cy} est dans une zone renversée`); } // on n'arrive jamais la tête en bas
    { const W = new World(level); W.tournants.forEach((q, i) => { for (let cx = q.x; cx < q.x + q.n; cx++) for (let cy = q.y; cy < q.y + q.n; cy++) if (W.salle(cx, cy) === i && !'#.123'.includes(level.rows[W.h - 1 - cy][cx])) bad.push(`la salle qui tourne ${i} contient « ${level.rows[W.h - 1 - cy][cx]} » en ${cx}, ${cy}`); if (!W.leviers.some((l) => l.salles.includes(i))) bad.push(`la salle qui tourne ${i} n'a pas de levier`); });
      for (const l of W.leviers) { if (W.salle(Math.floor(l.x), l.y) >= 0) bad.push(`le levier en ${l.x}, ${l.y} est dans une salle qui tourne`); const t = W.tile(Math.floor(l.x), l.y - 1); if (!t || !t.solid || W.salle(Math.floor(l.x), l.y - 1) >= 0) bad.push(`le levier en ${l.x}, ${l.y} n'est pas posé sur un sol fixe`); }
      for (const f of L.foes) if (f.room === 'principale') W.tournants.forEach((q, i) => { const r = ESPECES[f.kind].range + 1; if (f.x + r > q.x && f.x - r < q.x + q.n && f.y + 2 > q.y && f.y < q.y + q.n) bad.push(`${ESPECES[f.kind].nom} en ${f.cx}, ${f.cy} est trop près de la salle qui tourne ${i}`); }); }
    if (!L.start) bad.push('pas de départ'); if (!L.gong && !L.cage) bad.push('pas de gong'); if (!!L.cage !== !!level.boss) bad.push('une cage va avec un combat'); if (level.boss && !MACHINES[level.boss.machine]) bad.push('machine inconnue'); if (L.cage) { const at = L.lanterns[L.lanterns.length - 1]; if (!at || at.x > level.boss.x0) bad.push('il faut une lanterne juste avant le combat'); if (!level.rows.some((r) => r.includes('V'))) bad.push('il manque la grille du baron'); } if (L.gong && L.gong.room !== 'principale') bad.push('le gong doit être dans la salle principale');
    for (const n of [1, 2, 3]) if (L.bells.filter((b) => b.n === n).length !== 1) bad.push(`il faut une seule Clochette ${n}`);
    for (const id of new Set(L.slides.map((s) => s.id))) if (L.slides.filter((s) => s.id === id).length !== 2) bad.push(`le toboggan ${id} doit apparaître deux fois`);
    for (const room of Object.keys(rooms)) for (const [b, d] of Object.entries(BOUTONS)) { const n = L.buttons.some((o) => o.room === room && o.car === b), m = L.doors.some((o) => o.room === room && o.car === d); if (n !== m) bad.push(n ? `${room} : le bouton ${b} n'a pas de porte ${d}` : `${room} : la porte ${d} n'a pas de bouton ${b}`); }
    for (const f of L.foes) if (!ESPECES[f.kind].ami) for (const [o, what] of [[L.start, 'du départ'], ...L.lanterns.map((l) => [l, 'd’une lanterne']), ...L.slides.map((s) => [s, 'd’un toboggan'])]) if (o && o.room === f.room && Math.abs(o.y - f.y) < 4 && Math.abs(o.x - f.x) < ESPECES[f.kind].range + 2) bad.push(`${f.room} : ${ESPECES[f.kind].nom} en ${f.cx}, ${f.cy} est trop près ${what}`); // on n'arrive jamais sur un ennemi
    return bad;
  }

  class Partie {
    constructor(level, qui = null) { // qui : le Zinzin qui joue, pour son petit avantage
      this.level = level; this.qui = qui; this.map = lire(level); this.rooms = {}; for (const [id, def] of Object.entries({ principale: level, ...(level.salles || {}) })) this.rooms[id] = { id, def, world: new World(def) };
      this.taken = new Set(); this.emptied = new Set(); this.lit = new Set(); this.opened = new Set(); this.pressed = new Set(); // pièces prises, caisses déjà payées, lanternes allumées, coffres ouverts, boutons enfoncés
      this.combat = level.boss ? new Combat(level.boss) : null; this.used = new Set(); // cœurs ramassés
      this.bag = new Set(); this.kept = new Set();                                                       // Clochettes prises depuis la dernière lanterne ; Clochettes gardées
      this.hearts = REGLES.hearts; this.coins = 0; this.power = null; this.time = 0; this.falls = 0; this.done = null; this.slide = null; this.down = true; this.shield = 0; this.drops = []; this.balls = []; this.wait = 0; this.shot = false; this.wake();
      this.check = { room: this.map.start.room, x: this.map.start.x, y: this.map.start.y }; this.enter(this.check);
    }
    wake() { this.troupes = {}; for (const id of Object.keys(this.rooms)) this.troupes[id] = new Troupe(this.map.foes.filter((f) => f.room === id)); }
    get foes() { return this.troupes[this.room]; }
    get world() { return this.rooms[this.room].world; }
    enter({ room, x, y }, held = {}) { this.room = room; this.drops = []; this.balls = []; this.p = new Player({ x, y, qui: this.qui, g: this.world.gravite(x, y + .75) }); Object.assign(this.p, { ground: true, on: {} }, held); if (room === 'principale') Object.assign(this.p, { tours: this.tours || null, tires: this.tires || null, levier: this.world.leviers.findIndex((l) => Math.abs(l.x - x) < 1.1 && Math.abs(l.y - y) < 1) }); this.foes.unseen(); }
    get eau() { return this.world.maree ? this.p.water(this.world) : null; } // hauteur de l'eau, dans une salle à marée
    etat() { const L = this.map.lanterns.find((l) => l.room === this.check.room && l.x === this.check.x && l.y === this.check.y); return { lanterne: L ? this.key(L) : null, kept: [...this.kept], lit: [...this.lit], taken: [...this.taken], emptied: [...this.emptied], opened: [...this.opened], pressed: [...this.pressed], tours: this.tours || null, tires: this.tires || null, coins: this.coins, time: this.time, power: this.power }; } // à garder quand une lanterne s'allume
    reprendre(e) { // repart de cette lanterne ; faux si le niveau a changé depuis et qu'elle n'existe plus
      const L = e && this.map.lanterns.find((l) => this.key(l) === e.lanterne); if (!L) return false; for (const k of ['kept', 'lit', 'taken', 'emptied', 'opened', 'pressed']) this[k] = new Set(Array.isArray(e[k]) ? e[k] : []); this.coins = Math.max(0, +e.coins || 0); this.time = Math.max(0, +e.time || 0); this.power = ['piment', 'miel', 'bulle', 'balle'].includes(e.power) ? e.power : null; const T = this.rooms.principale.world.tournants.length; this.tours = Array.isArray(e.tours) && e.tours.length === T && e.tours.every((n) => n >= 0 && n < 4) ? e.tours : null; this.tires = this.tours && e.tires && typeof e.tires === 'object' ? { ...e.tires } : null; for (const b of this.map.buttons) if (this.pressed.has(this.key(b))) this.open(b); this.check = { room: L.room, x: L.x, y: L.y }; this.enter(this.check); return true;
    }
    bells() { return [1, 2, 3].map((n) => this.kept.has(n) ? 'gardée' : this.bag.has(n) ? 'prise' : null); }
    key(o) { return `${o.room}:${o.cx},${o.cy}`; }
    ici(o) { if (!this.tours || o.room !== 'principale') return o; const [cx, cy] = this.rooms.principale.world.ou(this.tours, o.cx, o.cy); return cx === o.cx && cy === o.cy ? o : { ...o, x: cx + .5, y: cy }; } // une Clochette tourne avec sa salle
    touch(o, w, h) { return o.room === this.room && Math.abs(this.p.x - o.x) < w && this.p.y < o.y + h && this.p.y + this.p.h > o.y; }

    earn(n, ev) { const before = Math.floor(this.coins / REGLES.purse); this.coins += n; if (Math.floor(this.coins / REGLES.purse) > before && this.hearts < REGLES.hearts) { this.hearts++; ev.push({ t: 'coeur' }); } }
    smash(cells, ev) {
      for (const [cx, cy] of cells) {
        const t = this.world.tile(cx, cy); if (!t || !(t.crate || t.fer)) continue; const k = `${this.room}:${cx},${cy}`, n = this.emptied.has(k) ? 0 : t.fer ? REGLES.fer : REGLES.crate; this.emptied.add(k); this.world.set(cx, cy, '.'); ev.push({ t: 'caisse', cx, cy, n, ...(t.fer ? { fer: true } : {}) }); if (n) this.earn(n, ev);
        for (const e of this.foes.list) if (!e.dead && e.ground && Math.abs(e.x - cx - .5) < .9 && Math.abs(e.y - cy - 1) < .1 && !ESPECES[e.kind].fly && !ESPECES[e.kind].ami) this.battre(e, ev); // il était posé dessus
      }
    }
    open(b) { const cells = this.map.doors.filter((d) => d.room === b.room && d.car === BOUTONS[b.car]).map((d) => [d.cx, d.cy]); for (const [x, y] of cells) this.rooms[b.room].world.set(x, y, '.'); return cells; }
    replace(b, ev) { const p = this.p, W = this.world; if (!p.blocs || p.blocs === W.blocs) return; p.blocs = W.blocs; if (p.on && p.on.bloc !== undefined) p.leave(); for (const e of this.foes.list) if (e.dead && ESPECES[e.kind].bloc) Object.assign(e, { dead: false, x: e.homeX, y: e.homeY, vy: 0, seen: 0, ground: true }); ev.push({ t: 'replace', x: b.x, y: b.y + .5, blocs: W.blocs.map((o) => [o.x + o.s / 2, o.y]) }); } // les blocs et les Glaglas reviennent ; le sol fissuré reste ouvert
    grille() { const W = this.rooms.principale.world, l = []; W.rows.forEach((r, i) => [...r].forEach((c, x) => { if (c === 'V') l.push([x, W.h - 1 - i]); })); for (const [x, y] of l) W.set(x, y, '.'); return l; } // la grille du baron s'ouvre
    push(b, ev) { const k = this.key(b); if (this.pressed.has(k)) return; this.pressed.add(k); ev.push({ t: 'bouton', x: b.x, y: b.y + .5, car: b.car, doors: this.open(b) }); } // une porte ouverte le reste
    battre(e, ev) { if (ESPECES[e.kind].dur) { this.foes.reveille(e); return; } if (!e.dead) this.foes.moitie(e); e.dead = true; const serie = this.foes.serie, n = this.foes.gain(); ev.push({ t: 'battu', kind: e.kind, id: e.n, x: e.x, y: e.y, dir: e.dir, n, serie }); this.earn(n, ev); } // par un saut, une caisse, ou un pouvoir (étape 7)
    touche(e, ev) { // un ennemi touche Rouki : il perd son pouvoir, ou un cœur
      if (this.shield > 0) return; const lost = this.power; ev.push({ t: 'touche', kind: e.kind, power: lost, x: this.p.x, y: this.p.y }); if (lost) this.power = null; else if (this.hurt(ev)) return; this.shield = REGLES.shield; if (e.kind !== 'barre') this.p.recoil(this.p.x < e.x ? -1 : 1); // assis dans le wagon, il n'en tombe pas
    }
    hurt(ev) { // un cœur en moins ; sans cœur, retour à la dernière lanterne
      this.hearts--; this.shield = REGLES.shield; ev.push({ t: 'aie' }); if (this.hearts > 0) return false; this.falls++; this.wake(); this.used.clear(); if (this.combat && !this.combat.won) this.combat = new Combat(this.level.boss); this.hearts = REGLES.hearts; this.power = null; this.bag.clear(); for (const r of Object.values(this.rooms)) r.world.rows = r.def.rows; for (const b of this.map.buttons) if (this.pressed.has(this.key(b))) this.open(b); if (this.combat && this.combat.won) this.grille(); // les caisses reviennent, vides ; les pièces gagnées restent gagnées
      const same = this.room === this.check.room; this.enter(this.check, { held: true, ducked: true, still: .5 }); ev.push({ t: 'perdu', change: !same }); return true;
    }

    /* Un pas de 1/60 s. Renvoie les événements du mouvement, plus : piece, clochette, coeur, caisse, lanterne, coffre, toboggan, salle, sortie, aie, battu, touche, perdu, fin, goutte, englue, flaque, balle, rebond, balle-fin, bouton. */
    step(inp = {}) {
      const ev = []; for (const r of Object.values(this.rooms)) r.world.step(); if (!this.done) this.time += DT; const duck = !!inp.down && !this.down; this.down = !!inp.down;
      if (this.slide) return this.sliding(ev, inp); if (this.done) inp = {};
      this.shield = Math.max(0, this.shield - DT); const p = this.p; p.power = this.power; if (!this.done) this.foes.step(this.world, p); const rushed = p.rush > 0, moves = p.step(this.world, inp); ev.push(...moves); if (this.room === 'principale' && p.tires !== null) { this.tours = p.tours; this.tires = p.tires; } if (this.done) return ev; if (p.tourne) { this.drops = []; this.balls = []; return ev; }
      for (const e of moves) {
        if (e.t === 'tete') { const hit = e.cells.filter(([x, y]) => { const t = this.world.tile(x, y) || {}; return t.crate || (t.fer && p.don.fer); }); if (hit.length) this.smash([hit.sort((a, b) => Math.abs(a[0] + .5 - p.x) - Math.abs(b[0] + .5 - p.x))[0]], ev); } // une seule caisse : la plus proche du milieu de la tête
        else if (e.t === 'plouf' || e.t === 'brise' || e.t === 'fer') { this.smash(e.cells, ev); if (e.onde) for (const f of this.foes.list) { const s = ESPECES[f.kind]; if (!f.dead && f.awake && !s.ami && f.ground && !s.fly && Math.abs(f.x - p.x) < e.onde + s.w && Math.abs(f.y - p.y) < .6) this.battre(f, ev); } } else if (e.t === 'glacon' || e.t === 'ecrase' || e.t === 'barre' || e.t === 'piston') { this.touche({ kind: { ecrase: 'boule' }[e.t] || e.t, x: e.x }, ev); if (p !== this.p) return ev; } else if (e.t === 'brule') { if (this.shield <= 0 && this.hurt(ev)) return ev; } else if (e.t === 'trou') { this.hurt(ev); return ev; }
      }

      if (rushed || p.rush > 0) for (const e of this.foes.list) { const s = ESPECES[e.kind]; if (!e.dead && e.awake && !s.ami && Math.abs(p.x - e.x) < .5 + s.w && p.y < e.y + s.h && p.y + p.h > e.y) this.battre(e, ev); } // la ruée bat tout, même les piquants
      if (this.combat && this.room === 'principale') { this.combat.step(this, ev); if (p !== this.p) return ev; }
      this.shoot(inp, p, ev);
      const { battus, touche, copains } = this.foes.meet(p); for (const e of copains) ev.push({ t: 'copain', kind: e.kind, id: e.n, x: e.x, y: e.y }); for (const e of battus) this.battre(e, ev); if (touche) { this.touche(touche, ev); if (p !== this.p) return ev; }

      const W = this.world; for (let cy = Math.floor(p.y - .4); cy <= Math.floor(p.y + p.h + .4); cy++) for (let cx = Math.floor(p.x - .9); cx <= Math.floor(p.x + .9); cx++) { // pièces : on compare des cases, pas toute la liste
        const row = W.rows[W.h - 1 - cy]; if (!row || row[cx] !== 'o') continue; const k = `${this.room}:${cx},${cy}`, x = cx + .5, y = cy + .5; if (this.taken.has(k) || Math.abs(p.x - x) > .75 || y < p.y - .3 || y > p.y + p.h + .3) continue; this.taken.add(k); ev.push({ t: 'piece', x, y }); this.earn(1, ev);
      }
      for (const h of this.map.hearts) if (this.hearts < REGLES.hearts && !this.used.has(this.key(h)) && this.touch(h, .8, 1)) { this.used.add(this.key(h)); this.hearts++; ev.push({ t: 'coeur', x: h.x, y: h.y }); }
      const cage = this.map.cage; if (cage && this.combat.won && this.touch(cage, 1.6, 3)) { this.done = { gong: null, coins: REGLES.cage, ami: this.level.ami }; this.earn(REGLES.cage, ev); this.bag.forEach((b) => this.kept.add(b)); this.bag.clear(); ev.push({ t: 'fin', ami: this.level.ami, n: REGLES.cage, x: cage.x, y: cage.y + 1 }); }
      for (const b of this.map.buttons) if (this.touch(b, .7, 1)) this.push(b, ev);
      { const b = this.map.retours.find((o) => this.touch(o, .6, 1)); if (b && !this.remis) this.replace(b, ev); this.remis = !!b; if (p.fondus) { for (const o of p.fondus) ev.push({ t: 'fondu', x: o.x + o.s / 2, y: o.y, s: o.s }); p.fondus = null; } }
      for (const b of this.map.bells) if (!this.bag.has(b.n) && !this.kept.has(b.n) && this.touch(this.ici(b), .85, 1)) { this.bag.add(b.n); const o = this.ici(b); ev.push({ t: 'clochette', n: b.n, x: o.x, y: o.y + .5 }); }
      for (const l of this.map.lanterns) if (!this.lit.has(this.key(l)) && this.touch(l, .8, 3)) { this.lit.add(this.key(l)); this.check = { room: l.room, x: l.x, y: l.y }; this.hearts = REGLES.hearts; const saved = [...this.bag]; saved.forEach((n) => this.kept.add(n)); this.bag.clear(); ev.push({ t: 'lanterne', x: l.x, y: l.y, saved }); }
      for (const c of this.map.chests) {
        const k = this.key(c), open = this.opened.has(k);
        if (!open && this.touch(c, .9, 1)) { this.opened.add(k); if (c.power) this.power = c.power; ev.push({ t: 'coffre', x: c.x, y: c.y, power: c.power, n: c.power ? 0 : REGLES.chest }); if (!c.power) this.earn(REGLES.chest, ev); }
        else if (open && c.power && this.power !== c.power && (c.room !== this.room || Math.abs(p.x - c.x) > 5)) this.opened.delete(k); // un pouvoir perdu se retrouve
      }
      if (duck && p.ground) { const from = this.map.slides.find((s) => s.room === this.room && Math.abs(p.x - s.x) < .8 && Math.abs(p.y - s.y) < .1); if (from) { this.slide = { from, to: this.map.slides.find((s) => s.id === from.id && s !== from), t: 0 }; p.vx = 0; ev.push({ t: 'toboggan', x: from.x, y: from.y }); } }
      const g = this.map.gong; if (g && g.room === this.room && p.x + .4 >= g.x && p.x < g.x + 1.5 && p.y > g.y - .5) {
        const n = Math.max(0, Math.min(REGLES.gong.length - 1, Math.floor((p.y + p.h / 2 - g.y) / REGLES.step))); this.done = { gong: n, coins: REGLES.gong[n] }; this.earn(REGLES.gong[n], ev); this.bag.forEach((b) => this.kept.add(b)); this.bag.clear(); ev.push({ t: 'fin', gong: n, n: REGLES.gong[n], x: g.x, y: g.y + (n + .5) * REGLES.step });
      }
      return ev;
    }
    shoot(inp, p, ev) { // les gouttes de miel et les balles
      const D = REGLES.drop, W = this.world, fire = !!inp.power && !this.shot; this.shot = !!inp.power; this.wait = Math.max(0, this.wait - DT);
      if (fire && this.power === 'miel' && !this.wait && this.drops.length < D.max) { const d = Math.abs(p.cling) === 1 ? -p.cling : p.dir; this.wait = D.rest; this.drops.push({ x: p.x + d * .3, y: p.y + .9, vx: d * D.x + p.vx * .3, vy: p.cling === 2 ? 0 : D.y, t: 0 }); ev.push({ t: 'goutte', x: p.x + d * .5, y: p.y + .9, dir: d }); }
      const B = REGLES.ball; if (fire && this.power === 'balle' && !this.wait && this.balls.length < B.max) { this.wait = B.rest; this.balls.push({ x: p.x + p.dir * .1, y: p.y + .9, vx: p.dir * (B.x + Math.max(0, p.vx * p.dir) * .25), vy: B.y, n: 0 }); ev.push({ t: 'balle', x: p.x + p.dir * .5, y: p.y + .9, dir: p.dir }); }
      this.balls = this.balls.filter((b) => this.roll(b, p, ev));
      this.drops = this.drops.filter((o) => {
        o.t += DT; o.vy -= D.pull * DT; o.x += o.vx * DT; o.y += o.vy * DT; const t = W.tile(Math.floor(o.x), Math.floor(o.y)), foe = this.foes.list.find((e) => !e.dead && !ESPECES[e.kind].ami && Math.abs(e.x - o.x) < ESPECES[e.kind].w + D.size && o.y > e.y - D.size && o.y < e.y + ESPECES[e.kind].h + D.size);
        if (foe) { foe.slow = D.slow; ev.push({ t: 'englue', id: foe.n, x: foe.x, y: foe.y }); return false; } if (t && (t.solid || t.h)) { ev.push({ t: 'flaque', x: o.x, y: o.y }); return false; } return o.t < D.life && o.y > -2;
      });
    }
    roll(b, p, ev) { // un pas d'une balle ; faux quand elle disparaît
      const B = REGLES.ball, W = this.world, tile = (x, y) => W.tile(Math.floor(x), Math.floor(y)) || {}, hit = (more = {}) => { b.n++; ev.push({ t: 'rebond', x: b.x, y: b.y, ...more }); };
      b.vy = Math.max(-18, b.vy - B.pull * DT); const d = Math.sign(b.vx), nx = b.x + b.vx * DT; if (nx < B.r || nx > W.w - B.r || tile(nx + d * B.r, b.y).solid) { b.vx = -b.vx; hit(); } else b.x = nx;
      const ny = b.y + b.vy * DT; if (b.vy > 0) { if (tile(b.x, ny + B.r).solid) b.vy = 0; else b.y = ny; }
      else {
        const cx = Math.floor(b.x), cy = Math.floor(ny - B.r), t = tile(b.x, ny - B.r), top = t.h ? cy + t.h[0] + (t.h[1] - t.h[0]) * (b.x - cx) : cy + 1;
        if ((t.solid || t.h || (t.over && b.y - B.r >= cy + 1 - 1e-6)) && ny - B.r <= top) { b.y = top + B.r; b.vy = t.drum ? B.drum : B.up; hit(t.drum ? { cells: [[cx, cy]] } : {}); if (t.drum) b.n--; } else b.y = ny; // un tambour ne compte pas comme un rebond
      }
      for (const o of this.map.buttons) if (o.room === this.room && Math.abs(b.x - o.x) < .45 + B.r && Math.abs(b.y - o.y - .5) < .45 + B.r) this.push(o, ev);
      const foe = this.foes.list.find((e) => !e.dead && e.awake && !ESPECES[e.kind].ami && Math.abs(e.x - b.x) < ESPECES[e.kind].w + B.r && b.y > e.y - B.r && b.y < e.y + ESPECES[e.kind].h + B.r); if (foe) { this.battre(foe, ev); b.vy = B.up * .8; b.n++; }
      if (b.n > B.bounces) { ev.push({ t: 'balle-fin', x: b.x, y: b.y }); return false; } return b.y > -2 && Math.abs(b.x - p.x) < B.far;
    }
    get recharge() { const p = this.p; if (this.power === 'bulle') return p.bubble > 0 ? p.bubble / moteur.CFG.bubble : p.aired || p.hot ? 0 : 1; if (this.power === 'balle') return this.balls.length >= REGLES.ball.max ? 0 : 1 - this.wait / REGLES.ball.rest; return this.power === 'piment' ? this.p.rush > 0 ? 0 : 1 - this.p.hot / moteur.CFG.rushRest : this.power === 'miel' ? 1 - this.wait / REGLES.drop.rest : 1; } // 1 : le bouton Pouvoir est prêt
    sliding(ev, inp) {
      const s = this.slide, was = s.t; s.t += DT;
      if (was < REGLES.half && s.t >= REGLES.half) { const change = s.to.room !== this.room; this.enter(s.to, { held: !!inp.jump, ducked: true }); ev.push({ t: 'salle', change }); }
      if (s.t >= REGLES.slide) { this.slide = null; this.p.held = !!inp.jump; ev.push({ t: 'sortie' }); } return ev;
    }
    get dedans() { const s = this.slide; return !s ? 0 : s.t < REGLES.half ? s.t / REGLES.half : 1 - (s.t - REGLES.half) / (REGLES.slide - REGLES.half); } // 0 : dehors, 1 : tout au fond du toboggan
  }
  return { REGLES, POWERS, BOUTONS, LEGENDE, Partie, lire, verifier };
});
