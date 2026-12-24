/* Un personnage animé : prend le pilote debout du kart (makePilot, jambes et queue à part) et le met en mouvement.
   Ne connaît pas les règles : on lui dit où il est et ce qu'il fait. */
'use strict';
const PERSO_SCALE = .7; // Rouki mesure alors 1,7 case, oreilles comprises
function makePerso(racer) {
  const k = makePilot(racer, null, true), root = new THREE.Group(), turn = new THREE.Group(), flip = new THREE.Group(); // turn : regarde à gauche ou à droite ; flip : culbute autour du ventre
  flip.position.y = .75; k.root.position.y = -.75; k.root.scale.setScalar(PERSO_SCALE); flip.add(k.root); turn.add(flip); root.add(turn);
  const now = { yaw: .6, lean: 0, legL: 0, legR: 0, lx: -.5, ly: .8, lz: .1, rx: .5, ry: .8, rz: .1, sink: 0, nod: 0, tail: 0, wag: 0, tilt: 0, wide: 1, tall: 1 }, goal = { ...now };
  let t = 0, run = 0, spin = 0, roll = 0, punch = 0, was = 'attente';
  const set = (o) => Object.assign(goal, o), damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));

  /* s : { state, vx, vy, dir, wall, slope } ; x : place, pour que les pas suivent le sol. */
  function update(dt, s, x) {
    t += dt; const v = Math.abs(s.vx), speed = Math.min(1, v / 8), st = s.state; run = x * Math.PI * 2 / 2.5;
    if (st !== was) { if (st === 'saut') punch = -.16; if (st === 'plongeon') roll = 0; was = st; }
    set({ yaw: s.dir * 1.02, lean: 0, legL: 0, legR: 0, lx: -.5, ly: .8, lz: .1, rx: .5, ry: .8, rz: .1, sink: 0, nod: 0, tail: Math.sin(t * 2.6) * .16, wag: 0, tilt: 0 });
    if (st === 'course') { // bras et jambes opposés, le corps penche et rebondit
      const a = Math.sin(run) * s.dir, w = .35 + .75 * speed;
      set({ lean: .1 + .2 * speed, legL: a * w * 1.15, legR: -a * w * 1.15, lx: -.46, rx: .46, ly: .82 + Math.max(0, a) * .16, ry: .82 + Math.max(0, -a) * .16, lz: .12 + a * .5 * w, rz: .12 - a * .5 * w, sink: -Math.abs(Math.cos(run)) * .13 * speed, nod: -.12 * speed, tail: Math.sin(run) * .3, wag: -.35 * speed, tilt: s.slope * .35 });
    } else if (st === 'attente') { const b = Math.sin(t * 2.6); set({ yaw: s.dir * .62, ly: .74 + b * .03, ry: .74 + b * .03, sink: b * .015, nod: b * .03, tilt: s.slope * .3 }); }
    else if (st === 'saut') { // le poing levé est toujours celui du côté de la caméra
      const up = [.82, 1.62, .42], low = [.6, 1, -.25], [l, r] = s.dir > 0 ? [up, low] : [low, up]; set({ lean: .1, legL: -.85, legR: .55, lx: -l[0], ly: l[1], lz: l[2], rx: r[0], ry: r[1], rz: r[2], nod: -.18, wag: -.5 });
    } else if (st === 'chute') { const f = Math.sin(t * 16) * .16; set({ lean: -.05, legL: -.35 + f, legR: .35 - f, lx: -.82, ly: 1.42 + f * .6, lz: .05, rx: .82, ry: 1.42 - f * .6, rz: .05, nod: .16, wag: .55 }); }
    else if (st === 'vrille') set({ legL: .12, legR: -.12, lx: -.95, ly: 1.12, lz: 0, rx: .95, ry: 1.12, rz: 0, wag: .3 });
    else if (st === 'plongeon') set({ yaw: s.dir * .5, legL: -1.35, legR: -1.35, lx: -.62, ly: 1.3, lz: -.1, rx: .62, ry: 1.3, rz: -.1, nod: .3, sink: .12 });
    else if (st === 'plouf') set({ yaw: s.dir * .5, legL: -1.45, legR: -1.45, lx: -.75, ly: .55, lz: .2, rx: .75, ry: .55, rz: .2, sink: -.42, nod: .2 });
    else if (st === 'touche') { const f = Math.sin(t * 26) * .25; set({ yaw: s.dir * .35, lean: -.35, legL: -.7 + f, legR: -.5 - f, lx: -.85, ly: 1.55 + f, lz: .2, rx: .85, ry: 1.55 - f, rz: .2, nod: -.25, wag: .6 }); }
    else if (st === 'bravo') { const j = Math.abs(Math.sin(t * 7)); set({ yaw: s.dir * .35, legL: -.3 * j, legR: .3 * j, lx: -.62, ly: 1.95, lz: .2, rx: .62, ry: 1.95, rz: .2, sink: j * .35, nod: -.1, tail: Math.sin(t * 14) * .4 }); }
    else if (st === 'mur') set({ yaw: -s.wall * .75, lean: -.1, legL: -.7, legR: -.25, lx: -.62, ly: 1.5, lz: -.25, rx: .62, ry: 1.5, rz: -.25, nod: .12, tilt: -s.wall * .12, wag: .2 }); // dos au mur
    else if (st === 'baisse') set({ yaw: s.dir * .9, lean: v > 3 ? -.25 : .1, legL: -1.5, legR: -1.35, lx: -.42, ly: .62, lz: .42, rx: .42, ry: .62, rz: .42, sink: -.46, nod: v > 3 ? .1 : .25, tilt: s.slope * .7 });

    const fast = st === 'course' ? 26 : 18; for (const a in now) if (a !== 'yaw') now[a] = damp(now[a], goal[a], fast, dt); now.yaw = damp(now.yaw, goal.yaw, 16, dt);
    spin = st === 'vrille' ? spin + dt * 24 : damp(spin, Math.round(spin / 6.2832) * 6.2832, 14, dt); if (st === 'vrille') spin %= 628.32;
    roll = st === 'plongeon' ? Math.min(1, roll + dt * 7) : 0;
    punch = damp(punch, 0, 11, dt); const pull = st === 'saut' || st === 'chute' || st === 'plongeon' ? Math.min(.13, Math.abs(s.vy) * .0065) : 0, low = st === 'baisse' ? .8 : 1;
    now.tall = damp(now.tall, (1 + pull) * low, 20, dt); const tall = now.tall * (1 - punch), wide = 1 / Math.sqrt(Math.max(.4, tall));
    root.scale.set(wide, tall, wide); root.rotation.z = now.tilt; turn.rotation.y = now.yaw + spin; flip.rotation.x = st === 'plongeon' && roll < 1 ? roll * 6.2832 : now.lean;
    k.body.position.y = now.sink; k.head.rotation.set(now.nod, 0, 0); k.legs[0].rotation.x = now.legL; k.legs[1].rotation.x = now.legR; k.legs[0].position.y = k.legs[1].position.y = .5; k.hands([now.lx, now.ly, now.lz], [now.rx, now.ry, now.rz]);
    if (k.tail) k.tail.rotation.set(now.wag, 0, now.tail);
  }
  return { root, update, land(v) { punch = Math.min(.34, .06 + v * .014); } }; // atterrissage : s'écrase un peu, selon la vitesse
}
