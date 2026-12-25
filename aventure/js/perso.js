/* Un personnage animé : prend le pilote debout du kart (makePilot, jambes et queue à part) et le met en mouvement.
   Ne connaît pas les règles : on lui dit où il est et ce qu'il fait. */
'use strict';
const PERSO_SCALE = .7; // Rouki mesure alors 1,7 case, oreilles comprises
/* La tenue montre le pouvoir : couleurs, et un accessoire du kart. */
const TENUES = { piment: { suit: ['#ff7a1a', '#ffe14d', '#c41224'] }, miel: { suit: ['#ffc21f', '#6b3d14', '#6b3d14'] }, bulle: { suit: ['#8be4ff', '#ffffff', '#ff8fc7'] }, balle: { suit: ['#2f62f0', '#ffd23f', '#ffffff'] } };
/* La façon de courir de chacun. pas : longueur d'une foulée, en cases ; saute : rebond du corps ; penche : corps en avant ; bras : hauteur des mains en plus ; balance : roulis d'un pied sur l'autre ; ample : jambes ; joint : les deux jambes presque ensemble ; raide : gestes par à-coups. */
const ALLURES = {
  rouki: { pas: 2.5, saute: .13, penche: 0, bras: 0, balance: 0, ample: 1 }, bulo: { pas: 3.3, saute: .3, penche: .05, bras: .12, balance: 0, ample: 1.15 }, momo: { pas: 2.9, saute: .06, penche: -.08, bras: -.08, balance: .17, ample: .75 }, lulu: { pas: 2.7, saute: .05, penche: .2, bras: -.05, balance: 0, ample: 1.2, arriere: .35 },
  grizou: { pas: 3.2, saute: .16, penche: -.12, bras: .1, balance: .1, ample: 1.05, large: .16 }, kiki: { pas: 1.55, saute: .08, penche: .05, bras: .3, balance: .07, ample: .8, arriere: .3, large: .22 }, zed: { pas: 2.4, saute: .04, penche: -.05, bras: .15, balance: 0, ample: .9, raide: true }, pipa: { pas: 3.4, saute: .34, penche: .1, bras: .15, balance: 0, ample: 1, joint: .75 },
};
/* La danse de victoire de chacun : t en secondes, s : où il regarde. */
const DANSES = {
  bulo: (t, s) => { const j = Math.abs(Math.sin(t * 4.2)); return { yaw: s * .35, legL: -.2 - j * .9, legR: -.2 - j * .9, lx: -.85 - j * .1, ly: 1.1 + j * .85, lz: .25, rx: .85 + j * .1, ry: 1.1 + j * .85, rz: .25, sink: j * .95 - .12, nod: -.2 * j }; }, // de très grands bonds
  momo: (t, s) => { const a = Math.sin(t * 5), tap = Math.max(0, Math.sin(t * 10)); return { yaw: s * .3 + a * .15, tilt: a * .2, lx: -.34, ly: .78 + tap * .22, lz: .5 + (1 - tap) * .05, rx: .34, ry: .78 + (1 - tap) * .22, rz: .5 + tap * .05, legL: Math.max(0, a) * .5, legR: Math.max(0, -a) * .5, sink: Math.abs(a) * .06, nod: .12 }; }, // il se dandine et tapote son ventre
  lulu: (t, s) => { const a = Math.sin(t * 3.2); return { yaw: s * .3, lx: -.45, ly: 1.75 + a * .2, lz: .15, rx: .8, ry: 1.05 - a * .15, rz: .1, legR: -.7, legL: .05, sink: .06 + Math.abs(a) * .08, tail: a * .7, wag: .5, nod: -.1 }; }, // une pirouette sur une jambe
  grizou: (t, s) => { const a = Math.sin(t * 6.5) > 0 ? 1 : -1, k = Math.abs(Math.sin(t * 6.5)); return { yaw: s * .3, lx: a > 0 ? -.75 : -.3, ly: a > 0 ? 1.95 : .98, lz: a > 0 ? .1 : .55, rx: a > 0 ? .3 : .75, ry: a > 0 ? .98 : 1.95, rz: a > 0 ? .55 : .1, legL: a > 0 ? -.75 * k : 0, legR: a > 0 ? 0 : -.75 * k, tilt: a * .1 * k, sink: .04 * k, nod: -.2 }; }, // il tape des pieds, un poing en l'air
  kiki: (t, s) => { const j = Math.abs(Math.sin(t * 9)), f = Math.sin(t * 30); return { yaw: s * .35 + Math.sin(t * 3) * .5, lx: -.98, ly: 1.2 + f * .38, lz: -.05, rx: .98, ry: 1.2 + f * .38, rz: -.05, legL: Math.sin(t * 18) * .4, legR: -Math.sin(t * 18) * .4, sink: j * .4, nod: -.15 }; }, // il bat des ailes en sautillant
  zed: (t, s) => { const n = Math.floor(t * 3.4), q = [[-.8, 1.9, .8, .75], [-.95, 1.2, .95, 1.2], [-.8, .75, .8, 1.9], [-.35, 1.5, .35, 1.5]][n % 4]; return { yaw: s * .3 + [.35, 0, -.35, 0][n % 4], lx: q[0], ly: q[1], lz: .25, rx: q[2], ry: q[3], rz: .25, legL: n % 2 ? -.45 : 0, legR: n % 2 ? 0 : -.45, tilt: [.1, 0, -.1, 0][n % 4], sink: n % 2 ? .05 : -.05, nod: [.2, -.1, .2, -.1][n % 4] }; }, // la danse du robot, par à-coups
  pipa: (t, s) => { const j = Math.abs(Math.sin(t * 6)), c = Math.max(0, Math.sin(t * 12)); return { yaw: s * .3 + (Math.floor(t * 6 / Math.PI) % 2 ? .45 : -.45), lx: -.1 - c * .35, ly: 1.5, lz: .55, rx: .1 + c * .35, ry: 1.5, rz: .55, legL: -.4 * j, legR: -.4 * j, sink: j * .5, nod: -.1, tilt: Math.sin(t * 6) * .08 }; }, // de petits bonds en tapant dans ses mains
};
function makePerso(racer, tenue = null) {
  const A = ALLURES[racer.id] || ALLURES.rouki, danse = DANSES[racer.id];
  if (tenue) racer = { ...racer, ...TENUES[tenue] };
  const k = makePilot(racer, null, true), root = new THREE.Group(), turn = new THREE.Group(), flip = new THREE.Group(); // turn : regarde à gauche ou à droite ; flip : culbute autour du ventre
  flip.position.y = .75; k.root.position.y = -.75; k.root.scale.setScalar(PERSO_SCALE); flip.add(k.root); turn.add(flip); root.add(turn);
  const [grand, monte] = { bulo: [1.08, .04], momo: [1.17, .02], lulu: [1.05, 0], grizou: [1.2, .05], kiki: [1.2, .03], zed: [1.05, 0], pipa: [1.14, .05] }[racer.id] || [1, 0], coiffe = new THREE.Group(); coiffe.scale.setScalar(grand); coiffe.position.y = monte; if (tenue) k.head.add(coiffe); // les accessoires sont taillés pour Rouki : on les ajuste à chaque tête
  if (tenue === 'piment') { // une crête de flammes, un piment au col et du feu aux talons
    const add = (to, parts) => { const m = new THREE.Mesh(bake(parts), PAINT()); m.castShadow = true; to.add(m); }, flamme = (x, y, z, h, tip, c) => [[G.sph(h * .3, 12, 8), c, [x, y, z]], [G.cone(h * .285, h, 12), c, [x - Math.sin(tip) * h * .5, y + Math.cos(tip) * h * .5 + h * .08, z], [0, 0, tip]]];
    add(coiffe, [...flamme(0, .5, -.08, .62, 0, '#ff3b1f'), ...flamme(-.2, .46, -.1, .44, .45, '#ff3b1f'), ...flamme(.2, .46, -.1, .44, -.45, '#ff3b1f'), ...flamme(0, .47, .06, .38, 0, '#ffb52e'), ...flamme(-.13, .45, .03, .25, .4, '#ffd23f'), ...flamme(.13, .45, .03, .25, -.4, '#ffd23f')]);
    add(k.body, [[ITEMS.piment.geo(), '#fff', [.02, .84, .32], [0, 0, .1], .24]]); for (const l of k.legs) add(l, [-1, 0, 1].map((i) => [G.cone(.06, .26, 7), i ? '#ff3b1f' : '#ffd23f', [i * .07, -.36 + (i ? 0 : .07), -.2], [-1.15, 0, -i * .3]]));
  } else if (tenue === 'miel') { // rayures, antennes et un pot de miel dans le dos
    const b = new THREE.Mesh(bake([...[.72, .92].map((y) => [G.tor(.335, .045, 24), '#6b3d14', [0, y, 0], [Math.PI / 2, 0, 0]]), [G.sph(.24, 16, 12), '#ff9f1a', [0, .86, -.42], [0, 0, 0], [1, 1.05, .85]], [G.cyl(.17, .17, .1, 16), '#fff0c2', [0, 1.1, -.42]], [G.sph(.1, 10, 8), '#ffd35c', [.1, .98, -.6], [0, 0, 0], [.8, 1.7, .6]]]), PAINT()); b.castShadow = true; k.body.add(b);
    const a = new THREE.Mesh(bake([-1, 1].flatMap((d) => [[G.tube([[d * .14, .5, 0], [d * .2, .82, .04], [d * .36, .98, .1]], .03, 10), '#6b3d14'], [G.sph(.085, 12, 8), '#ffc21f', [d * .37, 1, .1]]])), PAINT()); a.castShadow = true; coiffe.add(a);
  } else if (tenue === 'bulle') { // un masque de plongée relevé, un tuba et des bulles
    const add = (to, parts) => { const m = new THREE.Mesh(bake(parts), PAINT()); m.castShadow = true; to.add(m); };
    add(coiffe, [[G.tor(.4, .05, 26), '#ff8fc7', [0, .3, -.04], [1.25, 0, 0]], [G.round(.56, .3, .16, .07), '#ff8fc7', [0, .45, .34], [-.5, 0, 0]], [G.round(.44, .2, .1, .04), '#bff4ff', [0, .47, .41], [-.5, 0, 0]], [G.tube([[.42, .1, .1], [.52, .3, 0], [.52, .85, -.04], [.44, 1, -.04]], .05, 16), '#ffffff'], [G.cyl(.065, .065, .14, 10), '#ff8fc7', [.52, .72, -.03]]]);
    add(k.body, [[G.sph(.13, 12, 8), '#d9f8ff', [-.18, .82, .3]], [G.sph(.08, 10, 8), '#ffffff', [.04, .96, .3]], [G.sph(.1, 10, 8), '#d9f8ff', [.17, .74, .31]]]);
  } else if (tenue === 'balle') { // un bandeau de sportif, une ceinture et une balle dans le dos
    const add = (to, parts) => { const m = new THREE.Mesh(bake(parts), PAINT()); m.castShadow = true; to.add(m); };
    add(coiffe, [[G.tor(.42, .07, 28), '#ffd23f', [0, .28, 0], [1.4, 0, 0]], [G.tor(.425, .03, 28), '#ffffff', [0, .28, 0], [1.4, 0, 0]], [G.cone(.09, .36, 6), '#ffd23f', [-.12, .22, -.5], [-2.2, 0, .3]], [G.cone(.09, .36, 6), '#ffd23f', [.12, .2, -.5], [-2.2, 0, -.3]]]);
    add(k.body, [[ITEMS.balle.geo(), '#fff', [0, .88, -.46], [0, 2.6, 0], .38], [G.tor(.335, .045, 24), '#ffffff', [0, .7, 0], [Math.PI / 2, 0, 0]]]);
  }
  const now = { yaw: .6, lean: 0, legL: 0, legR: 0, lx: -.5, ly: .8, lz: .1, rx: .5, ry: .8, rz: .1, sink: 0, nod: 0, tail: 0, wag: 0, tilt: 0, wide: 1, tall: 1 }, goal = { ...now };
  let over = 0, t = 0, run = 0, spin = 0, roll = 0, punch = 0, was = 'attente';
  const set = (o) => Object.assign(goal, o), damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));

  /* s : { state, vx, vy, dir, wall, slope } ; x : place, pour que les pas suivent le sol. */
  let hang = 0, tourne = 0;
  function update(dt, s, x, y = 0) {
    if (s.envers) s = { ...s, dir: -s.dir, wall: -s.wall }; /* tête en bas : tout est vu à l'envers */ t += dt; const v = Math.abs(s.vx), speed = Math.min(1, v / 8), st = s.state; run = x * Math.PI * 2 / A.pas; if (A.raide) run = Math.round(run / .7854) * .7854;
    if (st !== was) { if (st === 'saut') punch = -.16; if (st === 'plongeon') roll = 0; was = st; }
    set({ yaw: s.dir * 1.02, lean: 0, legL: 0, legR: 0, lx: -.5, ly: .8, lz: .1, rx: .5, ry: .8, rz: .1, sink: 0, nod: 0, tail: Math.sin(t * 2.6) * .16, wag: 0, tilt: 0 });
    if (st === 'course') { // bras et jambes opposés, le corps penche et rebondit
      const a = Math.sin(run) * s.dir, w = .35 + .75 * speed, l = .46 + (A.large || 0), z = .12 - (A.arriere || 0) * speed, j = A.joint || 0, L = a * (1 - j) + Math.cos(run) * j * s.dir, R = -a * (1 - j) + Math.cos(run) * j * s.dir;
      set({ lean: .1 + (.2 + A.penche) * speed, legL: L * w * 1.15 * A.ample, legR: R * w * 1.15 * A.ample, lx: -l, rx: l, ly: .82 + A.bras * speed + Math.max(0, a) * .16, ry: .82 + A.bras * speed + Math.max(0, -a) * .16, lz: z + a * .5 * w, rz: z - a * .5 * w, sink: j ? Math.max(0, -Math.sin(run)) * A.saute * speed : -Math.abs(Math.cos(run)) * .13 * speed + Math.abs(Math.sin(run)) * (A.saute - .13) * speed, nod: -.12 * speed, tail: Math.sin(run) * .3, wag: -.35 * speed, tilt: s.slope * .35 + Math.sin(run) * A.balance * speed });
    } else if (st === 'attente') { const b = Math.sin(t * 2.6); set({ yaw: s.dir * .62, ly: .74 + b * .03, ry: .74 + b * .03, sink: b * .015, nod: b * .03, tilt: s.slope * .3 }); }
    else if (st === 'saut') { // le poing levé est toujours celui du côté de la caméra
      const up = [.82, 1.62, .42], low = [.6, 1, -.25], [l, r] = s.dir > 0 ? [up, low] : [low, up]; set({ lean: .1, legL: -.85, legR: .55, lx: -l[0], ly: l[1], lz: l[2], rx: r[0], ry: r[1], rz: r[2], nod: -.18, wag: -.5 });
    } else if (st === 'chute') { const f = Math.sin(t * 16) * .16; set({ lean: -.05, legL: -.35 + f, legR: .35 - f, lx: -.82, ly: 1.42 + f * .6, lz: .05, rx: .82, ry: 1.42 - f * .6, rz: .05, nod: .16, wag: .55 }); }
    else if (st === 'vrille') set({ legL: .12, legR: -.12, lx: -.95, ly: 1.12, lz: 0, rx: .95, ry: 1.12, rz: 0, wag: .3 });
    else if (st === 'plongeon') set({ yaw: s.dir * .5, legL: -1.35, legR: -1.35, lx: -.62, ly: 1.3, lz: -.1, rx: .62, ry: 1.3, rz: -.1, nod: .3, sink: .12 });
    else if (st === 'plouf') set({ yaw: s.dir * .5, legL: -1.45, legR: -1.45, lx: -.75, ly: .55, lz: .2, rx: .75, ry: .55, rz: .2, sink: -.42, nod: .2 });
    else if (st === 'touche') { const f = Math.sin(t * 26) * .25; set({ yaw: s.dir * .35, lean: -.35, legL: -.7 + f, legR: -.5 - f, lx: -.85, ly: 1.55 + f, lz: .2, rx: .85, ry: 1.55 - f, rz: .2, nod: -.25, wag: .6 }); }
    else if (st === 'bravo' && danse) set(danse(t, s.dir));
    else if (st === 'plane') { const f = Math.sin(t * 34) * .34; set({ yaw: s.dir * .8, lean: .3, legL: -.4 + f * .5, legR: -.2 - f * .5, lx: -1, ly: 1.3 + f, lz: -.05, rx: 1, ry: 1.3 + f, rz: -.05, nod: -.2, wag: .4, sink: f * .06 }); } // Kiki bat des ailes
    else if (st === 'bravo') { const j = Math.abs(Math.sin(t * 7)); set({ yaw: s.dir * .35, legL: -.3 * j, legR: .3 * j, lx: -.62, ly: 1.95, lz: .2, rx: .62, ry: 1.95, rz: .2, sink: j * .35, nod: -.1, tail: Math.sin(t * 14) * .4 }); }
    else if (st === 'ruee') { const f = Math.sin(t * 40) * .06; set({ yaw: s.dir * 1.35, lean: .75, legL: .9 + f, legR: .7 - f, lx: -.4, ly: 1.5, lz: .75, rx: .4, ry: 1.5, rz: .75, nod: -.55, wag: -.8, sink: .05 }); }
    else if (st === 'grimpe') { const a = Math.sin(y * 3.4); set({ yaw: s.wall * 2.1, lean: .08, legL: -.75 + a * .4, legR: -.75 - a * .4, lx: -.36, ly: 1.4 + a * .28, lz: .42, rx: .36, ry: 1.4 - a * .28, rz: .42, nod: -.25, wag: .4 }); } // face au mur, presque de dos
    else if (st === 'plafond') { const a = Math.sin(run); set({ yaw: -s.dir * .95, lean: .06, legL: a * .6, legR: -a * .6, lx: -.55, ly: .95 + a * .15, lz: .2, rx: .55, ry: .95 - a * .15, rz: .2, nod: -.2, wag: -.3 }); }
    else if (st === 'bulle') { const f = Math.sin(t * 3.4); set({ yaw: s.dir * .75, lean: s.vx * .03, legL: -.75 + f * .22, legR: -.45 - f * .22, lx: -.72, ly: 1.2 + f * .1, lz: .3, rx: .72, ry: 1.2 - f * .1, rz: .3, nod: -.12, wag: .3, sink: f * .03 }); } // il flotte, bras écartés
    else if (st === 'lance') set({ lean: .28, legL: -.5, legR: .5, lx: -.6, ly: .95, lz: -.2, rx: .5, ry: 1.25, rz: .95, nod: -.05, wag: -.3 });
    else if (st === 'nage') { const f = Math.sin(t * 9), up = s.vy > 1; set({ yaw: s.dir * 1.15, lean: up ? .25 : .5 + speed * .5, legL: f * .7, legR: -f * .7, lx: -.55, ly: up ? .7 : 1.25 + f * .25, lz: up ? -.2 : .55, rx: .55, ry: up ? .7 : 1.25 - f * .25, rz: up ? -.2 : .55, nod: -.35, wag: -.3, tail: f * .35 }); }
    else if (st === 'corde') { const f = Math.sin(t * 5) * .12; set({ yaw: s.dir * .9, legL: -.7 + f, legR: -.35 - f, lx: -.12, ly: 1.78, lz: .22, rx: .12, ry: 2.02, rz: .22, nod: -.2, wag: .5 }); }
    else if (st === 'fil') { const f = Math.sin(t * 7) * .1; set({ yaw: s.dir * .95, lean: -.42, legL: -.95 + f, legR: -.6 - f, lx: -.14, ly: 1.95, lz: .3, rx: .14, ry: 2.02, rz: .12, nod: .1, wag: .8 }); } // suspendu à la liane, les pieds en avant
    else if (st === 'mat') { const a = Math.sin(y * 3.4); set({ yaw: Math.PI * .86 * (s.dir || 1), lean: .04, legL: -.85 + a * .4, legR: -.85 - a * .4, lx: -.2, ly: 1.42 + a * .26, lz: .5, rx: .2, ry: 1.42 - a * .26, rz: .5, nod: -.2, wag: .4 }); } // de dos, autour du mât
    else if (st === 'mur') set({ yaw: -s.wall * .75, lean: -.1, legL: -.7, legR: -.25, lx: -.62, ly: 1.5, lz: -.25, rx: .62, ry: 1.5, rz: -.25, nod: .12, tilt: -s.wall * .12, wag: .2 }); // dos au mur
    else if (st === 'baisse') set({ yaw: s.dir * .9, lean: v > 3 ? -.25 : .1, legL: -1.5, legR: -1.35, lx: -.42, ly: .62, lz: .42, rx: .42, ry: .62, rz: .42, sink: -.46, nod: v > 3 ? .1 : .25, tilt: s.slope * .7 });

    const fast = st === 'course' ? 26 : A.raide || st === 'plane' ? 40 : 18; for (const a in now) if (a !== 'yaw') now[a] = damp(now[a], goal[a], fast, dt); now.yaw = damp(now.yaw, goal.yaw, 16, dt);
    spin = st === 'vrille' ? spin + dt * 24 : st === 'bravo' && racer.id === 'lulu' ? (spin + dt * 7) % 628.32 : damp(spin, Math.round(spin / 6.2832) * 6.2832, 14, dt); if (st === 'vrille') spin %= 628.32;
    roll = st === 'plongeon' ? Math.min(1, roll + dt * 7) : 0;
    punch = damp(punch, 0, 11, dt); const pull = st === 'saut' || st === 'chute' || st === 'plongeon' ? Math.min(.13, Math.abs(s.vy) * .0065) : 0, low = st === 'baisse' ? .8 : 1;
    now.tall = damp(now.tall, (1 + pull) * low, 20, dt); const tall = now.tall * (1 - punch), wide = 1 / Math.sqrt(Math.max(.4, tall));
    over = damp(over, st === 'plafond' || s.envers ? 1 : 0, s.envers || tourne > 0 ? 11 : 16, dt); tourne = s.envers ? .4 : Math.max(0, tourne - dt); root.scale.set(wide, tall, wide); hang = damp(hang, s.angle || 0, 30, dt); root.rotation.z = now.tilt + hang; turn.rotation.z = over * Math.PI; turn.position.y = over * (s.haut || 1.5) / (s.envers ? tall : 1); // au plafond : les pieds en haut
    turn.rotation.y = now.yaw + spin; flip.rotation.x = st === 'plongeon' && roll < 1 ? roll * 6.2832 : now.lean;
    k.body.position.y = now.sink; k.head.rotation.set(now.nod, 0, 0); k.legs[0].rotation.x = now.legL; k.legs[1].rotation.x = now.legR; k.legs[0].position.y = k.legs[1].position.y = .5; k.hands([now.lx, now.ly, now.lz], [now.rx, now.ry, now.rz]);
    if (k.tail) k.tail.rotation.set(now.wag, 0, now.tail);
  }
  return { root, update, land(v) { punch = Math.min(.34, .06 + v * .014); } }; // atterrissage : s'écrase un peu, selon la vitesse
}
