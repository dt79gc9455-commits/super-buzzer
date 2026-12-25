// Mouvement de Zinzin Aventure — le même fichier pour le navigateur et les tests.
// Aucun affichage, aucun hasard. Le temps avance par pas fixes de 1/60 s : world.step(), puis p.step(world, commandes).
// 1 case = 1 mètre, y vers le haut. p.x = milieu des pieds, p.y = bas du corps. Règles : aventure/PLAN.md, chapitre 3.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.ZAventure = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Tous les réglages du mouvement (cases et secondes). */
  const CFG = {
    width: .8, height: 1.5, low: .9,             // place prise par le personnage ; low : baissé
    run: 8, walk: 4, tilt: .2, push: .7,         // vitesses ; joystick : à partir de tilt on marche, de push on court
    accel: 32, brake: 67,                        // au sol : 0,25 s d'élan, 0,12 s pour s'arrêter
    airAccel: 40, airBrake: 18,                  // en l'air : on se dirige bien, on garde un peu d'élan
    jump: 19.4, cut: 11.5,                       // départ du saut ; vitesse gardée si on relâche
    up: 45, down: 56, fall: 18,                  // pesanteur en montant, en tombant, chute la plus rapide
    coyote: .1, buffer: .12,                     // saut après le bord ; saut demandé avant le sol
    slide: 3, wallX: 8, wallY: 17.5, wallLock: .14, // glisse sur un mur ; saut de mur et temps sans commande
    spin: .3, spinFall: 2,                       // vrille
    dive: 26, thud: .1,                          // plongeon et petit arrêt au sol
    back: .5,                                    // après une chute dans un trou : on ne repart pas tout de suite dedans
    corner: .3,                                  // coin de bloc : décalage le plus grand
    drum: 21.6, drumHigh: 25.5, drumTime: .1,    // tambour : 5 cases, 7 en appuyant au bon moment (juste avant, ou jusqu'à drumTime après)
    hop: 12.5, hopHigh: 18.5,                    // petit rebond sur un ennemi ; plus haut si Saut est tenu
    hitX: 5, hitY: 8, hitLock: .22,              // recul quand un ennemi touche
    crawl: 3, sled: 11, sledAccel: 26,           // baissé : sous un plafond bas ; en glissant sur une pente
    rush: 21.5, rushTime: 14 / 60, rushRest: 1,  // Piment : ruée de 5 cases, puis recharge
    climb: 4.5, ceil: 5, grab: 5, unstick: .14,  // Miel : vitesse sur un mur, au plafond ; on s'accroche quand on ne monte plus trop vite ; temps à tirer du côté opposé pour lâcher
    bubble: 2, rise: 2.4, drift: 5, dip: -1.6, lift: 3.2, pop: 13, bubbleRest: .4, // Bulle : durée, vitesse vers le haut, sur le côté, en tirant vers le bas, vers le haut ; petit saut en l'éclatant
    swim: 5, swimAccel: 22, stroke: 7.2, sink: 2.2, deep: 5.5, heavy: 13, surge: 18, // nage : vitesse de côté, élan, une brasse (Saut), descente, descente voulue, pesanteur dans l'eau, saut hors de l'eau
    hang: 1.45, ropeClimb: 3.2, ropeJump: 15.5, ropeRest: .35, mast: 4.6,            // corde : des pieds aux mains, monter ou descendre, saut pour la quitter, temps avant d'en reprendre une ; mât : vitesse
    crumble: .6, regrow: 3.5,                    // planche fragile : temps avant de tomber, puis de revenir
  };
  const DT = 1 / 60, E = 1e-7, HALF = CFG.width / 2, SLACK = .55; // SLACK : marche tolérée au bord d'une pente

  /* Cases d'un niveau. h : hauteur du sol à gauche et à droite ; les pentes vont toujours sur du plein. */
  const TILES = {
    '#': { solid: true },
    '*': { solid: true, grip: .12 },             // glace : on accélère et on freine mal
    '>': { solid: true, belt: 3 }, '<': { solid: true, belt: -3 }, // tapis roulants
    '%': { solid: true, speed: .45, jump: .75 }, // caramel : on colle
    'X': { solid: true, crate: true },           // caisse de fruits
    'T': { solid: true, drum: true },            // tambour à ressort
    'H': { solid: true, door: 'i' }, 'J': { solid: true, door: 'j' }, // portes, ouvertes par le bouton i ou j
    '-': { over: true },                         // plateforme traversable par le dessous
    '=': { over: true, weak: true },             // planche fragile : tombe peu après qu'on a marché dessus
    'V': { solid: true, door: 'V' },             // grille du baron, ouverte quand il est battu
    '+': { solid: true },                        // le bois du bateau : comme le sol
    '&': { solid: true, gate: true },            // vanne : fermée à marée haute, ouverte à marée basse
    '|': { mast: true },                         // mât : on y grimpe
    '/': { h: [0, 1] }, '\\': { h: [1, 0] },     // pentes raides
    '(': { h: [0, .5] }, ')': { h: [.5, 1] }, '[': { h: [1, .5] }, ']': { h: [.5, 0] }, // pentes douces, par deux
  };
  const sign = Math.sign, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), toward = (v, to, by) => v < to ? Math.min(to, v + by) : Math.max(to, v - by);

  /* maree : { bas, haut, time, rise, crue } : hauteur de l'eau à marée basse et haute, secondes pour un cycle, pour monter ou descendre ; crue { x, to, speed } : passé x, l'eau monte jusqu'à to sans redescendre.
     cordes : { x, y, len, amp, time, late } : attache, longueur, angle le plus grand, secondes d'un aller-retour, retard (0 à 1). ponts : { x, y, w, amp, time } (ou { libre, x, w, y0, y1 } : le bras d'une machine, posé par le combat) : pont qui penche autour de son milieu ; amp : pente la plus forte.
     rows : lignes de texte, la première est en haut. movers : { from: [x, y], to: [x, y], w, time } où x, y est le coin haut gauche et time l'aller-retour en secondes ; flot : radeau posé sur l'eau, à cette hauteur au-dessus d'elle. */
  class World {
    constructor({ rows, movers = [], theme = null, eau = theme ? null : .3, maree = null, cordes = [], ponts = [] }) { // eau : hauteur de la mer, au fond des trous ; pas d'eau dans une grotte
      this.sea = eau; this.maree = maree && { time: 12, rise: 1.8, ...maree }; this.cordes = cordes.map((c) => ({ len: 4, amp: .75, time: 3, late: 0, ...c })); this.ponts = ponts.map((d) => ({ amp: .24, time: 7, ...d }));
      this.h = rows.length; this.w = Math.max(...rows.map((r) => r.length)); this.rows = rows; this.tick = 0;
      this.movers = movers.map((m) => ({ thick: .4, time: 4, ...m })); this.place();
    }
    tile(cx, cy) { const r = this.rows[this.h - 1 - cy]; return r === undefined ? undefined : TILES[r[cx]]; }
    set(cx, cy, c) { const i = this.h - 1 - cy, r = this.rows[i]; this.rows = this.rows.slice(); this.rows[i] = r.slice(0, cx) + c + r.slice(cx + 1); } // change une case, sans toucher au niveau d'origine
    /* L'eau à un instant donné. flood : l'instant où la crue a commencé pour ce joueur, ou null. */
    tide(tick, flood = null) {
      const m = this.maree; if (!m) return null; const ease = (k) => k * k * (3 - 2 * k), half = m.time / 2, at = (n) => { const t = n * DT % m.time, up = t < half ? clamp((t - half + m.rise) / m.rise, 0, 1) : 1 - clamp((t - m.time + m.rise) / m.rise, 0, 1); return m.bas + (m.haut - m.bas) * ease(up); };
      return flood === null ? at(tick) : Math.max(m.bas, Math.min(m.crue.to, at(flood) + (tick - flood) * DT * m.crue.speed));
    }
    shut(flood = null) { const m = this.maree; return !!m && this.tide(this.tick, flood) > m.bas + (m.haut - m.bas) * .4; } // les vannes sont-elles fermées ?
    corde(c, tick = this.tick) { const w = 2 * Math.PI / c.time, a = (tick * DT / c.time + c.late) * 2 * Math.PI; return { a: c.amp * Math.sin(a), va: c.amp * w * Math.cos(a) }; } // angle, et sa vitesse
    pente(d, tick = this.tick) { return d.libre ? (d.y1 - d.y0) / d.w : d.amp * Math.sin(tick * DT / d.time * 2 * Math.PI); } // plus de 0 : le bout droit est en haut
    deck(d, x) { return d.libre ? d.y0 + (x - d.x) * this.pente(d) : d.y + (x - d.x - d.w / 2) * this.pente(d); }
    place() { // position d'après l'horloge seule : identique partout, sans dérive
      for (const m of this.movers) {
        const k = (this.tick * DT / m.time) % 1, a = k < .5 ? k * 2 : 2 - k * 2, s = a * a * (3 - 2 * a), x = m.from[0] + (m.to[0] - m.from[0]) * s, y = m.flot === undefined ? m.from[1] + (m.to[1] - m.from[1]) * s : this.tide(this.tick) + m.flot;
        m.dx = this.tick ? x - m.x : 0; m.dy = this.tick ? y - m.y : 0; m.x = x; m.y = y;
      }
    }
    step() { this.tick++; this.place(); }
  }

  /* Un personnage. commandes : { x: -1 à 1, up, down, jump, power }, où jump, down et power disent si le bouton est tenu ; up ne sert qu'à grimper.
     power (le champ) : le pouvoir porté, donné par la partie. Piment et Miel changent le mouvement.
     step renvoie les événements à montrer : { t: 'saut' | 'mur' | 'vrille' | 'plongeon' | 'sol' | 'plouf' | 'tambour' | 'tete' | 'trou' | 'ruee' | 'brise' | 'colle' | 'lache' | 'bulle' | 'eclate' | 'plonge' | 'brasse' | 'corde' | 'mat' | 'quitte' | 'craque' | 'crue', ... } */
  class Player {
    constructor({ x, y, g = 1 }) {
      Object.assign(this, { x, y, g, vx: 0, vy: 0, h: CFG.height, dir: 1, ground: false, low: false, spin: 0, spun: false, dive: false, wall: 0, last: 0, // last : côté du dernier saut de mur
        coyote: 0, buffer: 0, lock: 0, still: 0, boing: 0, boingY: 0, slope: 0, slopeY: 0, rising: false, ride: null, on: null, held: false, ducked: false, safe: { x, y, g },
        power: null, shot: false, rush: 0, hot: 0, cling: 0, loose: 0, bubble: 0, wet: false, aired: false,
        swim: false, flood: null, rope: null, along: 0, pole: null, free0: 0, weak: null }); // swim : dans l'eau ; flood : début de la crue ; rope, along : corde tenue, et à quelle distance de l'attache ; pole : mât tenu ; free0 : temps avant de s'accrocher à nouveau ; weak : planches touchées, { 'x,y': instant }, jamais modifié sur place
      // bubble : temps qu'il reste dans la bulle ; wet : elle flotte ; aired : déjà servie depuis le dernier sol ; rush : ruée en cours ; hot : recharge ; cling : collé à un mur (-1, 1) ou au plafond (2)
    }
    /* g : pesanteur (1 normale, 0,5 faible, -1 tête en bas). Tout se calcule « pieds en bas » : à l'envers, on retourne le monde. */
    get flip() { return this.g < 0; }
    at(W, cx, cy) { const t = W.tile(cx, this.flip ? W.h - 1 - cy : cy); if (t && t.weak && this.gone(W, cx, cy)) return undefined; if (t && t.gate && (!W.shut(this.flood) || (this.x + HALF > cx && this.x - HALF < cx + 1 && this.y + this.h > cy && this.y < cy + 1))) return undefined; /* jamais coincé dans une vanne */ return t && t.h && this.flip ? TILES['#'] : t; }
    gone(W, cx, cy) { const t = this.weak && this.weak[cx + ',' + cy]; if (t === undefined || t === null) return false; const s = (W.tick - t) * DT; return s > CFG.crumble && s < CFG.crumble + CFG.regrow; } // planche tombée
    water(W) { return this.flip ? null : W.maree ? W.tide(W.tick, this.flood) : W.sea; }
    solid(W, cx, cy) { const t = this.at(W, cx, cy); return !!t && !!t.solid; }
    firm(W, cx, cy) { const t = this.at(W, cx, cy); return !!t && !!t.solid && !t.crate && !t.drum && !t.door && !t.gate; } // un sol qui sera encore là plus tard
    under(W, kind) { const cy = Math.round(this.y) - 1; return [...new Set([Math.floor(this.x - HALF + E), Math.floor(this.x + HALF - E)])].filter((cx) => (this.at(W, cx, cy) || {})[kind]).map((cx) => [cx, this.flip ? W.h - 1 - cy : cy]); }
    top(W, m) { return this.flip ? W.h - m.y + m.thick : m.y; } // dessus d'une plateforme mobile

    get state() {
      return this.bubble > 0 ? 'bulle' : this.rope !== null ? 'corde' : this.pole !== null ? 'mat' : this.swim ? 'nage' : this.rush > 0 ? 'ruee' : this.cling === 2 ? 'plafond' : this.cling ? 'grimpe' : this.dive ? 'plongeon' : this.still > 0 && this.still <= CFG.thud ? 'plouf' : this.ground ? this.low ? 'baisse' : Math.abs(this.vx) > .3 ? 'course' : 'attente' : this.wall ? 'mur' : this.spin > 0 ? 'vrille' : this.vy > 0 ? 'saut' : 'chute';
    }

    step(W, inp = {}) {
      const ev = [], C = CFG, jump = !!inp.jump, down = !!inp.down, duck = down && !this.ducked; let press = jump && !this.held; const fire = !!inp.power && !this.shot; this.held = jump; this.ducked = down; this.shot = !!inp.power;
      const turn = () => { if (this.flip) this.y = W.h - this.y - this.h; }; turn();
      for (const k of ['coyote', 'buffer', 'lock', 'still', 'slope', 'boing', 'hot', 'free0']) this[k] = Math.max(0, this[k] - DT);
      const sea = this.water(W); if (W.maree && W.maree.crue && this.flood === null && this.x > W.maree.crue.x) { this.flood = W.tick; ev.push({ t: 'crue' }); }
      if (this.rope !== null) { this.swing(W, inp, press, ev); return ev; } if (this.pole !== null) { this.climbing(W, inp, press, ev); return ev; }
      if (this.cling) { if (this.power !== 'miel') this.cling = 0; else { this.stick(W, inp, press, duck, ev); turn(); return ev; } }
      if (this.ground) this.aired = false;
      if (this.bubble > 0) { this.fly(W, inp, press, fire, ev); turn(); return ev; }
      if (fire && this.power === 'bulle' && !this.hot && !this.still && (!this.aired || (sea !== null && this.y < sea + 1.2)) && this.free(W, this.x, this.y, C.height)) { // Bulle : une fois par saut, et toujours au ras de l'eau
        this.leave(); this.setLow(false); this.bubble = C.bubble; this.aired = true; this.dive = this.spun = this.rising = false; this.swim = false; this.wet = sea !== null && !inp.up && (W.maree ? this.y < sea : this.y < sea + 1.2 && !this.floor(W, this.y + .1, -1, 0)); this.spin = this.lock = this.wall = this.buffer = this.last = 0; this.vy = Math.max(-6, Math.min(this.vy, C.rise)); ev.push({ t: 'bulle' }); this.fly(W, inp, false, false, ev); turn(); return ev;
      }
      if (fire && this.power === 'piment' && !this.rush && !this.hot && !this.still) { // Piment : la ruée, tout droit
        this.rush = C.rushTime; if (Math.abs(inp.x || 0) >= C.tilt) this.dir = sign(inp.x); this.dive = this.rising = false; this.spin = this.lock = 0; ev.push({ t: 'ruee', dir: this.dir });
      }
      if (W.maree && !this.rush && sea !== null && this.y + .75 < sea) { this.paddle(W, inp, press, sea, ev); return ev; } this.swim = false;
      if (!this.flip && !this.rush && !this.dive && !this.free0 && !this.lock && !this.bubble && (!this.ground || inp.up) && this.catch(W, ev, this.ground)) return ev;
      const rushing = this.rush > 0; if (rushing) press = false;
      let want = clamp(inp.x || 0, -1, 1); want = Math.abs(want) < C.tilt ? 0 : sign(want) * (Math.abs(want) < C.push ? C.walk : C.run);
      if (this.lock > 0) want = this.vx; if (this.still > 0) want = 0;

      if (this.ride) { // emporté par la plateforme
        const m = this.ride, y = this.top(W, m), f = y < this.y ? this.floor(W, this.y, y, 0, false) : null;
        if (f) { this.y = f.y; this.on = f.tile; this.ride = null; } // elle descend plus bas que le sol : on y reste
        else if (this.free(W, this.x, y, this.h)) this.y = y; else { this.ride = null; this.ground = false; }
        if (this.ride) this.moveX(W, m.dx);
      }

      // Baissé, ou coincé sous un plafond bas
      if (this.ground && down) { if (!this.low) this.setLow(true); } else if (this.low && this.free(W, this.x, this.y, C.height)) this.setLow(false);
      const s = this.ground && this.on || {}, slope = s.h ? s.h[1] - s.h[0] : 0;

      // Vitesse de côté
      if (this.low && this.ground && down && slope) this.vx = toward(this.vx, -sign(slope) * C.sled, C.sledAccel * Math.abs(slope) * DT); // luge
      else {
        if (this.low && this.ground) want = this.free(W, this.x, this.y, C.height) ? 0 : sign(want) * Math.min(Math.abs(want), C.crawl);
        want *= s.speed || 1; const slow = Math.abs(want) < Math.abs(this.vx) || want * this.vx < 0;
        const rate = this.ground ? (slow ? C.brake : C.accel) * (this.low && slow ? .25 : 1) * (s.grip || 1) : slow && !want ? C.airBrake : C.airAccel;
        if (!this.dive) this.vx = toward(this.vx, want, rate * DT);
      }
      if (rushing) { this.vx = this.dir * C.rush; this.vy = 0; } else if (inp.x && Math.abs(inp.x) >= C.tilt && !this.lock) this.dir = sign(inp.x);

      // Saut, saut de mur, vrille, plongeon
      if (press && this.boing > 0) { press = false; this.boing = 0; this.vy = Math.sqrt(Math.max(0, C.drumHigh ** 2 - 2 * C.up * (this.y - this.boingY))); ev.push({ t: 'tambour', fort: true, cells: [] }); } // appui juste après le tambour
      if (press) this.buffer = C.buffer + E;
      const near = this.touch(W);
      if (this.buffer > 0 && !this.dive && !this.still && !rushing) {
        if (this.ground || this.coyote > 0) {
          if (!this.low || this.free(W, this.x, this.y, C.height)) {
            if (this.low) this.setLow(false); const m = this.ride; if (m) { this.vx += m.dx / DT; } if (s.belt) this.vx += s.belt;
            this.vy = C.jump * (s.jump || 1) * (Math.abs(this.g) < 1 ? .85 : 1); this.leave(); this.buffer = 0; this.rising = true; ev.push({ t: 'saut' });
          }
        } else if (near && near !== this.last) { // jamais deux fois de suite sur le même mur : un seul mur ne se grimpe pas
          this.vx = -near * C.wallX; this.vy = C.wallY; this.dir = -near; this.last = near; this.lock = C.wallLock; this.buffer = 0; this.rising = true; this.spun = false; this.spin = 0; ev.push({ t: 'mur' });
        } else if (press && !this.spun && !this.soon(W)) { this.spun = true; this.spin = C.spin; this.buffer = 0; ev.push({ t: 'vrille' }); }
      }
      if (duck && !this.ground && !this.dive && !rushing) { this.dive = true; this.vx = 0; this.spin = 0; this.rising = false; this.vy = -C.dive; ev.push({ t: 'plongeon' }); }
      if (this.rising && !jump) { this.vy = Math.min(this.vy, C.cut); this.rising = false; } if (this.vy <= 0) this.rising = false;

      if (this.power === 'miel' && near && !this.ground && !this.dive && !this.lock && !this.low && this.vy < C.grab && sign(want) === near) { // Miel : collé au mur
        this.grip(near, ev); turn(); return ev;
      }

      // Pesanteur
      const G = Math.abs(this.g); this.wall = 0;
      if (!this.ground && !this.dive && !rushing) {
        this.vy -= (this.vy > 0 ? C.up : C.down) * G * DT; let max = C.fall;
        if (this.spin > 0 && this.vy <= 0) { this.spin = Math.max(0, this.spin - DT); max = C.spinFall; }
        else if (near && this.vy < 0 && sign(want) === near && !this.lock) { this.wall = near; max = C.slide; }
        this.vy = Math.max(this.vy, -max);
      }

      const x0 = this.x; if (this.moveX(W, (this.vx + (this.ground && s.belt || 0)) * DT)) { this.vx = 0; if (rushing) this.rush = DT; }
      if (rushing) { // casse ce qu'il traverse, puis reprend sa course
        const cells = this.crates(W); if (cells.length) ev.push({ t: 'brise', cells }); this.rush = Math.max(0, this.rush - DT); if (this.rush < E) { this.rush = 0; this.hot = C.rushRest; this.vx = clamp(this.vx, -C.run, C.run); }
      }
      this.moveY(W, x0, ev); this.wallEnd(W);
      if (this.ground && !this.ride && !(this.on && this.on.h) && this.firm(W, Math.floor(this.x - HALF), Math.round(this.y) - 1) && this.firm(W, Math.floor(this.x + HALF), Math.round(this.y) - 1)) this.safe = { x: this.x, y: this.flip ? W.h - this.y - this.h : this.y, g: this.g };
      turn();
      if (this.flip ? this.y > W.h + 2 : this.y < -2 - this.h) { const at = this.safe; Object.assign(this, new Player(at), { held: jump, ducked: down, still: CFG.back }); ev.push({ t: 'trou' }); }
      return ev;
    }

    /* Miel : sur un mur, vers le mur ou vers le haut on monte, vers le bas on descend ; au plafond, à gauche et à droite. Saut : quitte le mur, ou lâche le plafond. */
    grip(to, ev) { this.leave(); this.cling = to; this.vx = this.vy = this.last = this.spin = this.buffer = this.loose = this.wall = 0; this.rising = this.dive = this.spun = false; if (Math.abs(to) === 1) this.dir = to; ev.push({ t: 'colle', cling: to }); }
    drop(vy, ev) { this.cling = 0; this.vy = vy; this.rising = false; if (ev) ev.push({ t: 'lache' }); }
    side(W, d, y) { return this.solid(W, Math.floor(this.x + d * (HALF + .06)), Math.floor(y)); }
    above(W, x) { const cy = Math.floor(this.y + this.h + .02); return this.solid(W, Math.floor(x), cy); }
    stick(W, inp, press, duck, ev) {
      const C = CFG, X = Math.abs(inp.x || 0) < C.tilt ? 0 : sign(inp.x), d = this.cling;
      if (d === 2) {
        if (X) this.dir = X; const near = this.solid(W, Math.floor(this.x - HALF - .06), Math.floor(this.y + .3)) ? -1 : this.solid(W, Math.floor(this.x + HALF + .06), Math.floor(this.y + .3)) ? 1 : 0;
        if (press) { this.drop(0, ev); return; } if (duck) { if (near) this.grip(near, ev); else this.drop(0, ev); return; } // vers le bas, dans un coin : on passe sur le mur
        const x0 = this.x; this.vx = toward(this.vx, X * C.ceil, C.accel * DT); if (this.moveX(W, this.vx * DT)) this.vx = 0; this.wallEnd(W);
        if (!this.above(W, this.x)) { if (this.above(W, x0)) { this.x = x0; this.vx = 0; } else this.drop(0, ev); } return; // au bout du plafond, on s'arrête
      }
      if (press) { this.cling = 0; this.vx = -d * C.wallX; this.vy = C.wallY; this.dir = -d; this.last = 0; this.lock = C.wallLock; this.rising = true; ev.push({ t: 'mur' }); return; }
      const up = X === d || !!inp.up, lid = this.above(W, this.x - HALF + E) || this.above(W, this.x + HALF - E); let v = up ? C.climb : inp.down ? -C.climb : 0;
      if (X === -d) { const cy = Math.floor(this.y + this.h + .4); if (this.solid(W, Math.floor(this.x), cy) && this.free(W, this.x, cy - this.h, this.h)) { this.y = cy - this.h; this.grip(2, ev); this.vx = X * C.ceil / 2; this.dir = X; return; } this.loose += DT; if (this.loose > C.unstick) { this.vx = X * C.walk; this.drop(0, ev); return; } } else this.loose = 0;
      if (v > 0 && lid) v = 0; if (v < 0 && !this.side(W, d, this.y + .3 + v * DT)) v = 0; // plafond ; bas du mur
      if (v < 0) { const f = this.floor(W, this.y, this.y + v * DT, 0); if (f) { this.drop(v); return; } }
      this.y = this.lid(W, this.y + v * DT, v > 0);
      this.vy = v; if (this.side(W, d, this.y + E) || this.side(W, d, this.y + .7) || this.side(W, d, this.y + 1.1)) return;
      this.cling = 0; this.vx = d * C.walk; this.vy = v > 0 ? 3 : 0; // en haut du mur : on passe dessus
    }
    lid(W, y, up) { if (!up) return y; const cy = Math.floor(y + this.h - E), hit = [this.x - HALF + E, this.x + HALF - E].some((x) => { const t = this.at(W, Math.floor(x), cy); return !!t && (t.solid || !!t.h); }); return hit ? cy - this.h : y; } // monte, sans entrer dans le plafond
    /* Bulle : monte doucement, se dirige partout, flotte sur l'eau sans limite de temps (lancée au ras de l'eau, elle s'y pose ; vers le haut, elle repart). Pouvoir ou Saut : l'éclater, avec un petit saut. */
    burst(vy, ev) { this.bubble = 0; this.wet = false; this.hot = CFG.bubbleRest; this.vy = vy; this.vx = clamp(this.vx, -CFG.run, CFG.run); ev.push({ t: 'eclate' }); }
    fly(W, inp, press, fire, ev) {
      const C = CFG, X = Math.abs(inp.x || 0) < C.tilt ? 0 : clamp(inp.x, -1, 1), sea = this.water(W); if (X) this.dir = sign(X);
      if (press || fire) { this.burst(press ? C.jump : C.pop, ev); this.rising = press; return; }
      if (sea !== null && this.y <= sea + .1 && !inp.up) this.wet = true; if (inp.up) this.wet = false;
      this.vx = toward(this.vx, X * C.drift, 16 * DT); this.vy = toward(this.vy, this.wet ? clamp((sea + .05 - this.y) * 6, -4, 4) : inp.up ? C.lift : inp.down ? C.dip : C.rise, 30 * DT);
      if (this.moveX(W, this.vx * DT)) this.vx = 0; this.wallEnd(W);
      if (this.vy < 0) { const f = this.floor(W, this.y, this.y + this.vy * DT, 0); if (f) { this.burst(-1, ev); return; } } // posée au sol, elle éclate
      const y = this.y + this.vy * DT; this.y = this.lid(W, y, this.vy > 0); if (this.y < y) this.vy = 0;
      this.bubble = this.wet ? C.bubble : this.bubble - DT; if (this.bubble < E || this.y < -2) this.burst(0, ev);
    }
    /* Nage : Saut donne une brasse vers le haut ; tout près de la surface, il fait sauter hors de l'eau. Sans rien toucher, on coule doucement. */
    paddle(W, inp, press, sea, ev) {
      const C = CFG, X = Math.abs(inp.x || 0) < C.tilt ? 0 : clamp(inp.x, -1, 1); if (X) this.dir = sign(X);
      if (!this.swim) { this.swim = true; ev.push({ t: 'plonge', v: -this.vy, y: sea }); this.vy = clamp(this.vy, -7, 6); this.dive = this.rising = false; this.spin = this.lock = this.wall = this.still = 0; } this.spun = false; this.last = this.buffer = this.coyote = 0;
      if (this.low && this.free(W, this.x, this.y, C.height)) this.setLow(false); this.ride = null;
      this.vx = toward(this.vx, X * C.swim, C.swimAccel * DT);
      if (press) { const out = this.y + 1.45 > sea; this.leave(); this.vy = out ? C.surge : Math.max(this.vy, C.stroke); this.rising = out; ev.push({ t: out ? 'saut' : 'brasse' }); }
      if (!this.ground) this.vy = this.vy > 0 ? this.vy - C.heavy * DT : toward(this.vy, inp.down ? -C.deep : -C.sink, C.heavy * DT);
      const x0 = this.x; if (this.moveX(W, this.vx * DT)) this.vx = 0; this.moveY(W, x0, ev); this.coyote = 0; this.wallEnd(W);
    }

    /* Corde et mât : on s'y accroche tout seul en l'air ; au pied d'un mât, en poussant vers le haut. Saut pour les quitter. */
    catch(W, ev, foot = false) {
      const hx = this.x, hy = this.y + CFG.hang; if (!foot) for (let i = 0; i < W.cordes.length; i++) { const c = W.cordes[i]; if (Math.abs(hx - c.x) > c.len + 1 || hy > c.y || hy < c.y - c.len - 1.2) continue;
        const { a } = W.corde(c), dx = hx - c.x, dy = c.y - hy, l = clamp(dx * Math.sin(a) + dy * Math.cos(a), 1, c.len - .6), ex = c.x + Math.sin(a) * l - hx, ey = c.y - Math.cos(a) * l - hy; if (Math.hypot(ex, ey) > .6) continue;
        this.leave(); this.take(ev, 'corde'); this.rope = i; this.along = l; return true; }
      const cx = Math.floor(this.x), m = (y) => { const t = this.at(W, cx, Math.floor(y)); return !!t && !!t.mast; }; if (Math.abs(this.x - cx - .5) > .42 || !m(this.y + 1) || (!foot && this.vy > 9)) return false;
      this.leave(); this.take(ev, 'mat'); this.pole = cx; this.x = cx + .5; return true;
    }
    take(ev, t) { this.setLow(false); this.vx = this.vy = this.spin = this.last = this.lock = this.buffer = this.wall = 0; this.rising = this.dive = this.spun = this.aired = false; ev.push({ t }); }
    let(vx, vy, ev) { this.rope = this.pole = null; this.free0 = CFG.ropeRest; this.vx = vx; this.vy = vy; this.rising = vy > 0; if (vx) this.dir = sign(vx); ev.push({ t: 'quitte' }); }
    swing(W, inp, press, ev) {
      const C = CFG, c = W.cordes[this.rope], { a, va } = W.corde(c), X = Math.abs(inp.x || 0) < C.tilt ? 0 : sign(inp.x), l = this.along = clamp(this.along + (inp.down ? 1 : inp.up ? -1 : 0) * C.ropeClimb * DT, 1, c.len - .6); // la corde dépasse un peu sous ses mains
      const x = c.x + Math.sin(a) * l, y = c.y - Math.cos(a) * l - C.hang, vx = va * l * Math.cos(a), vy = va * l * Math.sin(a); if (X) this.dir = X;
      if (!this.free(W, x, y, this.h)) { this.let(0, 0, ev); return; } this.x = x; this.y = y; this.vx = vx; this.vy = 0; this.wallEnd(W);
      if (press) this.let(clamp(vx * .8 + X * 4.5, -C.run - 2, C.run + 2), C.ropeJump + Math.max(0, vy) * .4, ev);
    }
    climbing(W, inp, press, ev) {
      const C = CFG, X = Math.abs(inp.x || 0) < C.tilt ? 0 : sign(inp.x), m = (y) => { const t = this.at(W, this.pole, Math.floor(y)); return !!t && !!t.mast; }; if (X) this.dir = X;
      if (press) { this.let(X * C.run, inp.down ? 0 : C.wallY, ev); return; } let v = inp.up ? C.mast : inp.down ? -C.mast : 0; if (v > 0 && !m(this.y + 1.2 + v * DT)) v = 0; // les mains s'arrêtent en haut du mât
      if (v < 0) { const f = this.floor(W, this.y, this.y + v * DT, 0); if (f || !m(this.y + .6 + v * DT)) { this.let(0, v, ev); return; } }
      const y = this.lid(W, this.y + v * DT, v > 0); this.vy = y > this.y ? v : v < 0 ? v : 0; this.y = y; this.vx = 0;
    }
    crates(W) { const l = []; for (let cy = Math.floor(this.y + E); cy <= Math.floor(this.y + this.h - E); cy++) for (let cx = Math.floor(this.x - HALF + E); cx <= Math.floor(this.x + HALF - E); cx++) if ((this.at(W, cx, cy) || {}).crate) l.push([cx, this.flip ? W.h - 1 - cy : cy]); return l; } // les caisses que le corps traverse

    hop() { this.leave(); this.cling = this.bubble = 0; this.rope = this.pole = null; this.aired = false; this.vy = this.held ? CFG.hopHigh : CFG.hop; this.rising = this.held; this.dive = this.spun = false; this.spin = this.last = this.still = this.buffer = 0; } // rebondit sur un ennemi
    recoil(d) { this.cling = this.rush = this.bubble = 0; this.rope = this.pole = null; this.free0 = .5; if (!this.low) { this.leave(); this.vy = CFG.hitY; this.lock = CFG.hitLock; } this.vx = d * CFG.hitX; this.dive = this.rising = false; this.spin = this.still = this.buffer = 0; } // repoussé par un ennemi
    setLow(on) { this.low = on; this.h = on ? CFG.low : CFG.height; }
    leave() { this.ground = false; this.ride = null; this.on = null; this.coyote = 0; }
    wallEnd(W) { if (this.x < HALF) { this.x = HALF; this.vx = Math.max(0, this.vx); } else if (this.x > W.w - HALF) { this.x = W.w - HALF; this.vx = Math.min(0, this.vx); } }
    free(W, x, y, h) { // la place est-elle libre ? (le bas ne compte pas : on peut avoir un pied dans une pente)
      for (let cy = Math.floor(y + SLACK); cy <= Math.floor(y + h - E); cy++) for (let cx = Math.floor(x - HALF + E); cx <= Math.floor(x + HALF - E); cx++) if (this.solid(W, cx, cy)) return false; return true;
    }
    touch(W) { // -1 ou 1 : mur juste à côté
      if (this.ground) return 0; for (const d of [this.dir, -this.dir]) { const cx = Math.floor(this.x + d * (HALF + .06)); if (this.solid(W, cx, Math.floor(this.y + .3)) && this.solid(W, cx, Math.floor(this.y + 1.1))) return d; } return 0;
    }
    soon(W) { // le sol arrive avant la fin du délai : on garde l'appui pour sauter, sans vrille
      return this.vy < 0 && this.floor(W, this.y, this.y + this.vy * CFG.buffer, 0) !== null;
    }

    moveX(W, dx) { // vrai si un mur arrête
      if (!dx) return false; const d = sign(dx), from = this.x + d * HALF, nx = this.x + dx, cx = Math.floor(nx + d * HALF - d * E), enter = Math.floor(from - d * E) !== cx;
      for (let cy = Math.floor(this.y + E); cy <= Math.floor(this.y + this.h - E); cy++) {
        const t = this.at(W, cx, cy), side = !t || (t.crate && this.rush > 0) ? 0 : t.solid ? 1 : t.h && enter ? t.h[d > 0 ? 0 : 1] : 0;
        if (side && this.y < cy + side - E && !(this.slope > 0 && cy + side <= this.slopeY + SLACK)) { // au bord d'une pente, on ne bute pas sur le palier
          if (this.vy <= 0 && cy + side - this.y <= .12 && this.free(W, nx, cy + side, this.h)) { this.y = cy + side; continue; } // petit rebord : on monte dessus
          const stop = d > 0 ? cx - HALF : cx + 1 + HALF; if (d > 0 ? stop < nx : stop > nx) { this.x = d > 0 ? Math.max(this.x, stop) : Math.min(this.x, stop); return true; } }
      }
      if (!this.flip) for (const q of W.ponts) { const edge = d > 0 ? q.x : q.x + q.w, y = W.deck(q, edge); if ((edge - this.x) * d >= HALF - E && (edge - nx) * d < HALF && y > this.y + .3 && y - 1.2 < this.y + this.h) { this.x = edge - d * HALF; return true; } } // le bout levé d'un pont arrête : il faut sauter dessus
      this.x = nx; return false;
    }

    /* Le sol le plus haut entre y1 et y0. run : distance faite de côté, pour suivre une pente. Renvoie { y, tile, ride } ou null. */
    floor(W, y0, y1, run, movers = true) {
      let best = null; const mid = Math.floor(this.x), take = (y, tile, ride = null) => { if (!best || y > best.y) best = { y, tile, ride }; }, up = run + .02;
      for (let cy = Math.floor(y0 + up); cy >= Math.floor(y1) - 1; cy--) {
        const t = this.at(W, mid, cy);
        if (t && t.h) { const y = cy + t.h[0] + (t.h[1] - t.h[0]) * (this.x - mid); if (y <= y0 + up && y >= y1) { if (this.ground) return { y, tile: t, ride: null }; take(y, t); } }
        for (let cx = Math.floor(this.x - HALF + E); cx <= Math.floor(this.x + HALF - E); cx++) {
          const f = this.at(W, cx, cy), ok = cx === mid && this.slope > 0 ? up : E; if (f && (f.solid || f.over) && cy + 1 <= y0 + ok && cy + 1 >= y1) { if (!best || cy + 1 > best.y || cx === mid) take(cy + 1 + (cx === mid ? E / 10 : 0), f); }
        }
      }
      if (!this.flip && movers) for (const d of W.ponts) if (this.x > d.x && this.x < d.x + d.w) { const y = W.deck(d, this.x), k = W.pente(d); if (y <= y0 + (this.ground ? .3 : .12) && y >= y1 - (this.ground ? .12 : 0)) take(y, d.libre ? { bras: true } : { h: [0, k], belt: -k * 14 }); } // pont penché : on glisse vers le bas
      if (best) best.y = Math.abs(best.y - Math.round(best.y)) < E ? Math.round(best.y) : best.y;
      if (movers) for (const m of W.movers) if (this.x + HALF > m.x && this.x - HALF < m.x + m.w) { const y = this.top(W, m), was = y - (this.flip ? -m.dy : m.dy); if (y0 >= Math.min(y, was) - .02 && y >= y1 && this.free(W, this.x, y, this.h)) take(y, {}, m); } // jamais écrasé : sous un plafond, on passe à travers
      return best;
    }

    moveY(W, x0, ev) {
      const was = this.ground, y0 = this.y; let run = Math.abs(this.x - x0);
      if (this.vy > 0) { // plafond
        const ny = y0 + this.vy * DT, a = Math.floor(y0 + this.h - E) + 1, cy = Math.floor(ny + this.h - E);
        const full = (cx) => { const t = this.at(W, cx, cy); return !!t && (t.solid || !!t.h); }, L = Math.floor(this.x - HALF + E), R = Math.floor(this.x + HALF - E);
        if (cy >= a && (full(L) || full(R))) {
          const gap = full(L) && !full(R) ? L + 1 - (this.x - HALF) : full(R) && !full(L) ? R - (this.x + HALF) : 0; // juste le coin : on se décale
          if (gap && Math.abs(gap) <= CFG.corner && this.free(W, this.x + gap, ny, this.h)) { this.x += gap; this.y = ny; }
          else { this.y = cy - this.h; this.vy = 0; const y = this.flip ? W.h - 1 - cy : cy; ev.push({ t: 'tete', cells: [...new Set([L, R])].filter(full).map((x) => [x, y]) });
            if (this.power === 'miel' && this.held && !this.low && this.solid(W, Math.floor(this.x), cy) && ![L, R].some((x) => (this.at(W, x, cy) || {}).crate)) this.grip(2, ev); } // Miel : Saut tenu, il reste collé au plafond
        } else this.y = ny;
        const mid = Math.floor(this.x), r = Math.floor(this.y), t = this.at(W, mid, r); if (t && t.h && this.y < r + t.h[0] + (t.h[1] - t.h[0]) * (this.x - mid)) { this.x = x0; this.vx = 0; } // saut arrêté par un plafond bas, dans une pente : on ne s'y enfonce pas
        return;
      }
      const ny = was ? y0 - run - .05 : y0 + this.vy * DT, look = () => this.floor(W, y0, ny, run); let f = look();
      if (f && f.y > y0 && !this.free(W, this.x, f.y, this.h)) { this.x = x0; this.vx = run = 0; f = look(); if (f && f.y > y0 && !this.free(W, x0, f.y, this.h)) f.y = y0; } // la pente monte vers un plafond : on s'arrête
      if (f && f.tile.drum) { // rebond
        const fort = this.dive || this.buffer > 0; this.y = this.boingY = f.y; this.leave(); this.vy = fort ? CFG.drumHigh : CFG.drum; this.boing = fort ? 0 : CFG.drumTime + E; this.buffer = 0; this.dive = this.spun = this.rising = false; this.spin = 0; this.last = 0; ev.push({ t: 'tambour', fort, cells: this.under(W, 'drum') });
      } else if (f) {
        if (f.tile.weak) { const cy = Math.round(f.y) - 1; for (const cx of new Set([Math.floor(this.x - HALF + E), Math.floor(this.x + HALF - E)])) { const k = cx + ',' + cy, t = this.weak && this.weak[k]; if ((this.at(W, cx, cy) || {}).weak && (t === undefined || t === null || (W.tick - t) * DT > CFG.crumble)) { this.weak = { ...this.weak, [k]: W.tick }; ev.push({ t: 'craque', cx, cy }); } } }
        this.y = f.y; this.on = f.tile; this.ride = f.ride; this.ground = true; if (f.tile.h) { this.slope = .1; this.slopeY = f.y; }
        if (!was) { if (f.ride) this.vx -= f.ride.dx / DT; if (this.dive) { this.still = CFG.thud; ev.push({ t: 'plouf', v: -this.vy, cells: this.under(W, 'crate') }); } else ev.push({ t: 'sol', v: -this.vy }); this.dive = this.spun = false; this.spin = 0; this.last = 0; }
        this.vy = 0;
      } else if (was) { // le sol s'arrête
        const m = this.ride; if (m) this.vx += m.dx / DT; else if (this.on && this.on.belt) this.vx += this.on.belt; this.leave(); this.coyote = CFG.coyote + E; this.vy = 0; if (this.low && this.free(W, this.x, this.y, CFG.height)) this.setLow(false);
      } else this.y = ny;
    }
  }

  /* Transforme le temps réel en pas fixes. run(secondes, pas) appelle pas() ; k (0 à 1) sert à dessiner entre deux pas. */
  class Clock {
    constructor() { this.rest = 0; }
    run(seconds, step) { this.rest += Math.min(seconds, .1); let n = 0; while (this.rest >= DT - E) { this.rest -= DT; step(); n++; } return n; } // au-delà de 0,1 s (page en pause), le jeu attend
    get k() { return clamp(this.rest / DT, 0, 1); }
  }

  return { CFG, DT, TILES, World, Player, Clock };
});
