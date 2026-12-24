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
    '-': { over: true },                         // plateforme traversable par le dessous
    '/': { h: [0, 1] }, '\\': { h: [1, 0] },     // pentes raides
    '(': { h: [0, .5] }, ')': { h: [.5, 1] }, '[': { h: [1, .5] }, ']': { h: [.5, 0] }, // pentes douces, par deux
  };
  const sign = Math.sign, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), toward = (v, to, by) => v < to ? Math.min(to, v + by) : Math.max(to, v - by);

  /* rows : lignes de texte, la première est en haut. movers : { from: [x, y], to: [x, y], w, time } où x, y est le coin haut gauche et time l'aller-retour en secondes. */
  class World {
    constructor({ rows, movers = [] }) {
      this.h = rows.length; this.w = Math.max(...rows.map((r) => r.length)); this.rows = rows; this.tick = 0;
      this.movers = movers.map((m) => ({ thick: .4, time: 4, ...m })); this.place();
    }
    tile(cx, cy) { const r = this.rows[this.h - 1 - cy]; return r === undefined ? undefined : TILES[r[cx]]; }
    set(cx, cy, c) { const i = this.h - 1 - cy, r = this.rows[i]; this.rows = this.rows.slice(); this.rows[i] = r.slice(0, cx) + c + r.slice(cx + 1); } // change une case, sans toucher au niveau d'origine
    place() { // position d'après l'horloge seule : identique partout, sans dérive
      for (const m of this.movers) {
        const k = (this.tick * DT / m.time) % 1, a = k < .5 ? k * 2 : 2 - k * 2, s = a * a * (3 - 2 * a), x = m.from[0] + (m.to[0] - m.from[0]) * s, y = m.from[1] + (m.to[1] - m.from[1]) * s;
        m.dx = this.tick ? x - m.x : 0; m.dy = this.tick ? y - m.y : 0; m.x = x; m.y = y;
      }
    }
    step() { this.tick++; this.place(); }
  }

  /* Un personnage. commandes : { x: -1 à 1, down, jump }, où jump et down disent si le bouton est tenu.
     step renvoie les événements à montrer : { t: 'saut' | 'mur' | 'vrille' | 'plongeon' | 'sol' | 'plouf' | 'tambour' | 'tete' | 'trou', ... } */
  class Player {
    constructor({ x, y, g = 1 }) {
      Object.assign(this, { x, y, g, vx: 0, vy: 0, h: CFG.height, dir: 1, ground: false, low: false, spin: 0, spun: false, dive: false, wall: 0, last: 0, // last : côté du dernier saut de mur
        coyote: 0, buffer: 0, lock: 0, still: 0, boing: 0, boingY: 0, slope: 0, slopeY: 0, rising: false, ride: null, on: null, held: false, ducked: false, safe: { x, y, g } });
    }
    /* g : pesanteur (1 normale, 0,5 faible, -1 tête en bas). Tout se calcule « pieds en bas » : à l'envers, on retourne le monde. */
    get flip() { return this.g < 0; }
    at(W, cx, cy) { const t = W.tile(cx, this.flip ? W.h - 1 - cy : cy); return t && t.h && this.flip ? TILES['#'] : t; }
    solid(W, cx, cy) { const t = this.at(W, cx, cy); return !!t && !!t.solid; }
    firm(W, cx, cy) { const t = this.at(W, cx, cy); return !!t && !!t.solid && !t.crate && !t.drum; } // un sol qui sera encore là plus tard
    under(W, kind) { const cy = Math.round(this.y) - 1; return [...new Set([Math.floor(this.x - HALF + E), Math.floor(this.x + HALF - E)])].filter((cx) => (this.at(W, cx, cy) || {})[kind]).map((cx) => [cx, this.flip ? W.h - 1 - cy : cy]); }
    top(W, m) { return this.flip ? W.h - m.y + m.thick : m.y; } // dessus d'une plateforme mobile

    get state() {
      return this.dive ? 'plongeon' : this.still > 0 && this.still <= CFG.thud ? 'plouf' : this.ground ? this.low ? 'baisse' : Math.abs(this.vx) > .3 ? 'course' : 'attente' : this.wall ? 'mur' : this.spin > 0 ? 'vrille' : this.vy > 0 ? 'saut' : 'chute';
    }

    step(W, inp = {}) {
      const ev = [], C = CFG, jump = !!inp.jump, down = !!inp.down, duck = down && !this.ducked; let press = jump && !this.held; this.held = jump; this.ducked = down;
      const turn = () => { if (this.flip) this.y = W.h - this.y - this.h; }; turn();
      for (const k of ['coyote', 'buffer', 'lock', 'still', 'slope', 'boing']) this[k] = Math.max(0, this[k] - DT);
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
      if (inp.x && Math.abs(inp.x) >= C.tilt && !this.lock) this.dir = sign(inp.x);

      // Saut, saut de mur, vrille, plongeon
      if (press && this.boing > 0) { press = false; this.boing = 0; this.vy = Math.sqrt(Math.max(0, C.drumHigh ** 2 - 2 * C.up * (this.y - this.boingY))); ev.push({ t: 'tambour', fort: true, cells: [] }); } // appui juste après le tambour
      if (press) this.buffer = C.buffer + E;
      const near = this.touch(W);
      if (this.buffer > 0 && !this.dive && !this.still) {
        if (this.ground || this.coyote > 0) {
          if (!this.low || this.free(W, this.x, this.y, C.height)) {
            if (this.low) this.setLow(false); const m = this.ride; if (m) { this.vx += m.dx / DT; } if (s.belt) this.vx += s.belt;
            this.vy = C.jump * (s.jump || 1) * (Math.abs(this.g) < 1 ? .85 : 1); this.leave(); this.buffer = 0; this.rising = true; ev.push({ t: 'saut' });
          }
        } else if (near && near !== this.last) { // jamais deux fois de suite sur le même mur : un seul mur ne se grimpe pas
          this.vx = -near * C.wallX; this.vy = C.wallY; this.dir = -near; this.last = near; this.lock = C.wallLock; this.buffer = 0; this.rising = true; this.spun = false; this.spin = 0; ev.push({ t: 'mur' });
        } else if (press && !this.spun && !this.soon(W)) { this.spun = true; this.spin = C.spin; this.buffer = 0; ev.push({ t: 'vrille' }); }
      }
      if (duck && !this.ground && !this.dive) { this.dive = true; this.vx = 0; this.spin = 0; this.rising = false; this.vy = -C.dive; ev.push({ t: 'plongeon' }); }
      if (this.rising && !jump) { this.vy = Math.min(this.vy, C.cut); this.rising = false; } if (this.vy <= 0) this.rising = false;

      // Pesanteur
      const G = Math.abs(this.g); this.wall = 0;
      if (!this.ground && !this.dive) {
        this.vy -= (this.vy > 0 ? C.up : C.down) * G * DT; let max = C.fall;
        if (this.spin > 0 && this.vy <= 0) { this.spin = Math.max(0, this.spin - DT); max = C.spinFall; }
        else if (near && this.vy < 0 && sign(want) === near && !this.lock) { this.wall = near; max = C.slide; }
        this.vy = Math.max(this.vy, -max);
      }

      const x0 = this.x; if (this.moveX(W, (this.vx + (this.ground && s.belt || 0)) * DT)) this.vx = 0; this.moveY(W, x0, ev); this.wallEnd(W);
      if (this.ground && !this.ride && !(this.on && this.on.h) && this.firm(W, Math.floor(this.x - HALF), Math.round(this.y) - 1) && this.firm(W, Math.floor(this.x + HALF), Math.round(this.y) - 1)) this.safe = { x: this.x, y: this.flip ? W.h - this.y - this.h : this.y, g: this.g };
      turn();
      if (this.flip ? this.y > W.h + 2 : this.y < -2 - this.h) { const at = this.safe; Object.assign(this, new Player(at), { held: jump, ducked: down, still: CFG.back }); ev.push({ t: 'trou' }); }
      return ev;
    }

    hop() { this.leave(); this.vy = this.held ? CFG.hopHigh : CFG.hop; this.rising = this.held; this.dive = this.spun = false; this.spin = this.last = this.still = this.buffer = 0; } // rebondit sur un ennemi
    recoil(d) { if (!this.low) { this.leave(); this.vy = CFG.hitY; this.lock = CFG.hitLock; } this.vx = d * CFG.hitX; this.dive = this.rising = false; this.spin = this.still = this.buffer = 0; } // repoussé par un ennemi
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
        const t = this.at(W, cx, cy), side = !t ? 0 : t.solid ? 1 : t.h && enter ? t.h[d > 0 ? 0 : 1] : 0;
        if (side && this.y < cy + side - E && !(this.slope > 0 && cy + side <= this.slopeY + SLACK)) { // au bord d'une pente, on ne bute pas sur le palier
          if (this.vy <= 0 && cy + side - this.y <= .12 && this.free(W, nx, cy + side, this.h)) { this.y = cy + side; continue; } // petit rebord : on monte dessus
          const stop = d > 0 ? cx - HALF : cx + 1 + HALF; if (d > 0 ? stop < nx : stop > nx) { this.x = d > 0 ? Math.max(this.x, stop) : Math.min(this.x, stop); return true; } }
      }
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
          else { this.y = cy - this.h; this.vy = 0; const y = this.flip ? W.h - 1 - cy : cy; ev.push({ t: 'tete', cells: [...new Set([L, R])].filter(full).map((x) => [x, y]) }); }
        } else this.y = ny;
        const mid = Math.floor(this.x), r = Math.floor(this.y), t = this.at(W, mid, r); if (t && t.h && this.y < r + t.h[0] + (t.h[1] - t.h[0]) * (this.x - mid)) { this.x = x0; this.vx = 0; } // saut arrêté par un plafond bas, dans une pente : on ne s'y enfonce pas
        return;
      }
      const ny = was ? y0 - run - .05 : y0 + this.vy * DT, look = () => this.floor(W, y0, ny, run); let f = look();
      if (f && f.y > y0 && !this.free(W, this.x, f.y, this.h)) { this.x = x0; this.vx = run = 0; f = look(); if (f && f.y > y0 && !this.free(W, x0, f.y, this.h)) f.y = y0; } // la pente monte vers un plafond : on s'arrête
      if (f && f.tile.drum) { // rebond
        const fort = this.dive || this.buffer > 0; this.y = this.boingY = f.y; this.leave(); this.vy = fort ? CFG.drumHigh : CFG.drum; this.boing = fort ? 0 : CFG.drumTime + E; this.buffer = 0; this.dive = this.spun = this.rising = false; this.spin = 0; this.last = 0; ev.push({ t: 'tambour', fort, cells: this.under(W, 'drum') });
      } else if (f) {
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
