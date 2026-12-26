'use strict';
/* Remise de la coupe : podium en 3D, pilotes debout, le champion soulève le trophée. game.js s'occupe de la caméra et des confettis. */
const TROPHEE = () => { // mesures relevées sur le dessin, en pixels depuis le bas du socle
  const E = 1 / 805, J = '#f6b52c', B = '#a8701c', S = '#4d3218', grp = new THREE.Group(), tour = (pts, n = 40) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r * E, y * E)), n), cyl = (r0, r1, y0, y1, n = 40) => G.cyl(r1 * E, r0 * E, (y1 - y0) * E, n).translate(0, (y0 + y1) / 2 * E, 0);
  const or = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .24, metalness: .72, envMap: shine.env, envMapIntensity: 1.5, emissive: '#7a4a00', emissiveIntensity: .32 }), laque = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .2, envMap: shine.env, envMapIntensity: .7 });
  const etoile = (R, h) => { const g = new THREE.ConeGeometry(1, h * E, 10, 1, true).toNonIndexed(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getX(i), p.getZ(i)), l = Math.hypot(p.getX(i), p.getZ(i)); if (l > .1) { const r = (Math.round(a / .62832) % 2 ? .5 : 1) * R * E; p.setX(i, Math.sin(a) * r); p.setZ(i, Math.cos(a) * r); } } g.rotateX(Math.PI / 2).rotateZ(Math.PI); g.computeVertexNormals(); return g; };
  const damier = (r, y, h, n, rangs) => [...Array(n * rangs)].map((_, i) => { const a = (i % n) / n * 6.2832, k = Math.floor(i / n); return [G.box(6.2832 * r / n * E, h * E, 5 * E), (i + k) % 2 ? J : S, [Math.sin(a) * r * E, (y + k * h) * E, Math.cos(a) * r * E], [0, a, 0]]; });
  const anse = d => { const t = pts => trompe(pts.map(([x, y, r]) => [d * x * E, y * E, 0, r * E]), 52); return [[t([[160, 672, 12], [186, 652, 15], [208, 672, 16], [196, 704, 17], [192, 738, 19], [224, 752, 22], [268, 738, 24], [296, 690, 25], [292, 620, 24], [262, 556, 23], [212, 500, 20], [172, 462, 17], [162, 432, 15], [140, 428, 11]]), J], [G.cone(20 * E, 52 * E, 10), J, [d * 282 * E, 764 * E, 0], [0, 0, -d * .25]], ...[[300, 660, .1], [288, 604, .35], [258, 550, .75]].map(([x, y, a]) => [G.tor(24 * E, 5 * E, 14), B, [d * x * E, y * E, 0], [Math.PI / 2, d * -a, 0]])]; };
  const gold = [[cyl(176, 176, 0, 58, 8).rotateY(Math.PI / 8), J], [cyl(176, 166, 58, 72, 8).rotateY(Math.PI / 8), J], [tour([[0, 215], [104, 215], [104, 242], [84, 250], [84, 268], [62, 280], [46, 306], [42, 345], [50, 366], [66, 368], [68, 384], [54, 392], [58, 402], [98, 432], [132, 490], [152, 560], [162, 640], [167, 742], [184, 748], [186, 792], [178, 804], [166, 802], [158, 780], [150, 640], [110, 500], [0, 450]]), J],
    [cyl(135, 135, 104, 150), B], ...damier(134, 158, 15, 30, 2), ...damier(166, 700, 17, 34, 2), ...[0, Math.PI].flatMap(a => { const z = Math.cos(a); return [[etoile(118, 14), B, [0, 592 * E, z * 157 * E], [z * .08, a, 0]], [etoile(102, 40), '#ffd25a', [0, 592 * E, z * 168 * E], [z * .08, a, 0]], [G.round(150 * E, 52 * E, 14 * E, 5 * E), J, [0, 132 * E, z * 134 * E]], [G.cyl(17 * E, 17 * E, 30 * E, 16), J, [0, 312 * E, z * 56 * E], [Math.PI / 2, 0, 0]]]; }),
    ...two(d => [...anse(d), [trompe([[d * 62, 112, 128, 12], [d * 108, 108, 104, 14], [d * 126, 142, 88, 14], [d * 150, 172, 84, 17]].map(p => p.map(v => v * E))), J], [trompe([[d * 30, 300, 40, 7], [d * 62, 312, 22, 8], [d * 68, 345, 10, 6]].map(p => p.map(v => v * E))), J]])];
  const reste = [[cyl(158, 154, 72, 100, 8).rotateY(Math.PI / 8), '#2c4a86'], [cyl(140, 140, 96, 112), '#c3202c'], [cyl(136, 136, 188, 214), '#34323c'], ...[-1, 1].map(z => [G.tor(28 * E, 11 * E, 20), '#2a2430', [0, 312 * E, z * 56 * E]])];
  for (const [g, m] of [[gold, or], [reste, laque]]) { const x = new THREE.Mesh(bake(g), m); x.castShadow = true; grp.add(x); } grp.scale.setScalar(1.3); return grp;
};
/* Pilote debout, bras articulés : hands(gauche, droite) place les mains où l'on veut.
   souple : jambes et queue à part, pour les animer (Zinzin Aventure). legs pivotent à la hanche, tail à sa base. */
function makePilot(r, medal, souple) {
  const root = new THREE.Group(), body = new THREE.Group(), [S1, S2, S3] = r.suit, manche = r.id === 'grizou' ? r.fur : S1, parts = [], jambes = [[], []];
  for (const d of [-1, 1]) (souple ? jambes[(d + 1) / 2] : parts).push([G.cap(.13, .2), S1, [d * .16, .26, -.34]], [G.round(.22, .14, .34, .06), S3, [d * .17, .07, -.3]]);
  if (medal) parts.push([G.tor(.2, .022, 18), '#e8262c', [0, .98, -.02], [-.35, 0, 0], [1, 1.15, 1]], [G.cyl(.11, .11, .04, 20), medal, [0, .76, .06], [1.45, 0, 0]]);
  const queue = ([g, , p]) => souple && g.type === 'SphereGeometry' && p[2] < -.7, torse = buste(r);
  const b = new THREE.Mesh(bake([...torse.filter(q => !queue(q)).map(([g, c, p = [0, 0, 0], ...z]) => [g, c, [p[0], p[1] + .04, p[2]], ...z]), ...parts]), PAINT()); b.position.z = .34; b.castShadow = true;
  const head = makeHead(r); head.position.set(0, 1.66, .04); body.add(b, head); root.add(body); const mat = PAINT(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
  const arms = [-1, 1].map(d => { const g = new THREE.Group(), s = new THREE.Mesh(new THREE.BufferGeometry(), mat), h = new THREE.Mesh(bake([[G.sph(.15), S3, [0, 0, 0]], [G.cyl(.13, .13, .08), S2, [0, -.12, 0]]]), mat); s.geometry = bake([[G.cyl(.1, .115, 1, 12), manche, [0, .5, 0]]]); s.castShadow = h.castShadow = true; g.position.set(d * .33, 1.08, .1); g.add(s, h); body.add(g); return { g, s, h }; });
  const reach = (a, x, y, z) => { v.set(x, y, z).sub(a.g.position); const l = v.length(); a.g.quaternion.setFromUnitVectors(up, v.normalize()); a.s.scale.y = l; a.h.position.y = l; };
  const piece = (list, x, y, z) => { const g = new THREE.Group(), m = new THREE.Mesh(bake(list.map(([a, c, p, ...q]) => [a, c, [p[0] - x, p[1] - y, p[2] - z], ...q])), b.material); m.castShadow = true; g.add(m); g.position.set(x, y, z + .34); body.add(g); return g; };
  const legs = souple && jambes.map((l, i) => piece(l, (i * 2 - 1) * .16, .5, -.34)), bout = torse.filter(queue), tail = bout.length ? piece(bout, .18, .66, -.8) : null;
  return { root, body, head, legs, tail, hands(l, r) { reach(arms[0], ...l); reach(arms[1], ...r); } };
}
const MARCHES = [[0, 1.15, '#f2b21a', '#ffd700'], [-2.15, .75, '#98a3b3', '#dfe5ee'], [2.15, .5, '#c0733a', '#d98a4e']];
function makeFete(top) { // top : pilotes habillés, du premier au troisième
  const group = new THREE.Group(), pil = [], blocs = [[G.round(7.6, .12, 4.2, .05), '#c3202c', [0, .06, .3]], [G.round(7.9, .08, 4.5, .03), '#ffd23f', [0, .03, .3]]];
  MARCHES.forEach(([x, h, c]) => blocs.push([G.round(2.05, h, 1.9, .08), c, [x, .1 + h / 2, 0]], [G.round(2.13, .1, 1.98, .04), '#fff6e2', [x, .1 + h, 0]]));
  const socle = new THREE.Mesh(bake(blocs), PAINT()); socle.castShadow = socle.receiveShadow = true; group.add(socle);
  MARCHES.forEach(([x, h, c], i) => { const t = canvasTex(128, 128, (q, w, hh) => { q.font = '104px "Titan One", sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.lineWidth = 12; q.strokeStyle = '#2a1a2e'; q.strokeText(i + 1, w / 2, hh / 2 + 6); q.fillStyle = '#fff'; q.fillText(i + 1, w / 2, hh / 2 + 6); }), s = Math.min(.85, h * .85), n = new THREE.Mesh(new THREE.PlaneGeometry(s, s), new THREE.MeshBasicMaterial({ map: t, transparent: true })); n.position.set(x, .08 + h / 2, .97); group.add(n); });
  top.slice(0, 3).forEach((r, i) => { const [x, h, , m] = MARCHES[i], p = makePilot(r, i ? m : null); p.y = h + .15; p.root.position.set(x, p.y, .1); if (i) p.root.rotation.y = -x * .13; group.add(p.root); pil.push(p); });
  const kart = chassis(top[0]); kart.position.set(-4.4, 0, -3.3); kart.rotation.y = .75; group.add(kart); // son kart, garé à côté
  const coupe = TROPHEE(), box = new THREE.Box3().setFromObject(pil[0].head), haut = Math.max(2.3, Math.min(2.62, box.max.y - pil[0].y + .02)); pil[0].body.add(coupe);
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2); // dépasse un peu, puis se pose
  return { group, lift: 2.5, haut: pil[0].y + haut,
    update(t) {
      const k = ease((t - 2.5) / .75), calme = Math.max(0, t - 3.4), hop = t > 3.3 ? Math.abs(Math.sin((t - 3.3) * 4.2)) * .22 * (.45 + .55 * Math.exp(-calme * .25)) : t > 2.1 && t < 2.5 ? -.09 * Math.sin((t - 2.1) / .4 * Math.PI) : 0, sway = Math.sin(calme * 2.1) * .07 * Math.min(1, calme);
      const y = .4 + (haut - .4) * k, z = .62 + (.3 - .62) * k; coupe.position.set(sway, y, z); coupe.rotation.set(0, Math.sin(calme * 1.05) * .35, -sway * 1.4); const hx = .42 + .07 * k, hy = y + .18 + .54 * k;
      pil[0].hands([sway - hx, hy, z], [sway + hx, hy, z]); pil[0].root.position.y = pil[0].y + hop; pil[0].head.rotation.set(-.2 * k, sway, 0);
      pil.slice(1).forEach((p, i) => { const c = Math.abs(Math.sin(t * 7.5 + i)) * .2, joie = t > 2.9 ? Math.abs(Math.sin(t * 3.6 + i * 1.3)) * .13 : 0; p.hands([-.06 - c, 1.02 + c * .3, .58], [.06 + c, 1.02 + c * .3, .58]); p.root.position.y = p.y + joie; p.head.rotation.set(0, (i ? -1 : 1) * .32, Math.sin(t * 2.4 + i) * .07); });
    } };
}
