'use strict';
/* Remise de la coupe : podium en 3D, pilotes debout, le champion soulève le trophée. game.js s'occupe de la caméra et des confettis. */
const TROPHEE = () => {
  const prof = [[0, 0], [.2, 0], [.2, .05], [.07, .1], [.055, .2], [.1, .26], [.24, .36], [.33, .55], [.36, .78], [.385, .8], [.36, .82], [.33, .79], [.3, .56], [.2, .4], [0, .36]].map(p => new THREE.Vector2(...p));
  const or = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .16, metalness: .75, envMap: shine.env, envMapIntensity: 1.5, emissive: '#7a4a00', emissiveIntensity: .35 }), J = '#ffc52e';
  const etoile = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * .6283 + 1.571, q = i % 2 ? .055 : .125; etoile[i ? 'lineTo' : 'moveTo'](Math.cos(a) * q, Math.sin(a) * q); }
  const m = new THREE.Mesh(bake([[new THREE.LatheGeometry(prof, 36), J, [0, .16, 0]], [G.cyl(.23, .27, .16, 28), '#5a3420', [0, .08, 0]], [G.tor(.235, .02, 28), J, [0, .15, 0], [1.571, 0, 0]], [new THREE.ExtrudeGeometry(etoile, { depth: .05, bevelSize: .012, bevelThickness: .012, bevelSegments: 2 }), '#fff3c0', [0, .74, .3], [-.18, 0, 0]],
    ...two(d => [[trompe([[d * .32, .88, 0, .035], [d * .56, .88, 0, .04], [d * .58, .66, 0, .04], [d * .4, .5, 0, .035], [d * .24, .54, 0, .03]]), J]])]), or); m.castShadow = true; return m;
};
/* Pilote debout, bras articulés : hands(gauche, droite) place les mains où l'on veut. */
function makePilot(r, medal) {
  const root = new THREE.Group(), body = new THREE.Group(), [S1, S2, S3] = r.suit, manche = r.id === 'grizou' ? r.fur : S1, parts = [];
  for (const d of [-1, 1]) parts.push([G.cap(.13, .2), S1, [d * .16, .26, -.34]], [G.round(.22, .14, .34, .06), S3, [d * .17, .07, -.3]]);
  if (medal) parts.push([G.tor(.2, .022, 18), '#e8262c', [0, .98, -.02], [-.35, 0, 0], [1, 1.15, 1]], [G.cyl(.11, .11, .04, 20), medal, [0, .76, .06], [1.45, 0, 0]]);
  const b = new THREE.Mesh(bake([...buste(r).map(([g, c, p = [0, 0, 0], ...z]) => [g, c, [p[0], p[1] + .04, p[2]], ...z]), ...parts]), PAINT()); b.position.z = .34; b.castShadow = true;
  const head = makeHead(r); head.position.set(0, 1.66, .04); body.add(b, head); root.add(body); const mat = PAINT(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3();
  const arms = [-1, 1].map(d => { const g = new THREE.Group(), s = new THREE.Mesh(new THREE.BufferGeometry(), mat), h = new THREE.Mesh(bake([[G.sph(.15), S3, [0, 0, 0]], [G.cyl(.13, .13, .08), S2, [0, -.12, 0]]]), mat); s.geometry = bake([[G.cyl(.1, .115, 1, 12), manche, [0, .5, 0]]]); s.castShadow = h.castShadow = true; g.position.set(d * .33, 1.08, .1); g.add(s, h); body.add(g); return { g, s, h }; });
  const reach = (a, x, y, z) => { v.set(x, y, z).sub(a.g.position); const l = v.length(); a.g.quaternion.setFromUnitVectors(up, v.normalize()); a.s.scale.y = l; a.h.position.y = l; };
  return { root, body, head, hands(l, r) { reach(arms[0], ...l); reach(arms[1], ...r); } };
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
      const y = .78 + (haut - .78) * k, z = .62 + (.3 - .62) * k; coupe.position.set(sway, y, z); coupe.rotation.set(0, Math.sin(calme * 1.05) * .35, -sway * 1.4); const hx = .42 + .14 * k, hy = y + .16 + .36 * k;
      pil[0].hands([sway - hx, hy, z], [sway + hx, hy, z]); pil[0].root.position.y = pil[0].y + hop; pil[0].head.rotation.set(-.2 * k, sway, 0);
      pil.slice(1).forEach((p, i) => { const c = Math.abs(Math.sin(t * 7.5 + i)) * .2, joie = t > 2.9 ? Math.abs(Math.sin(t * 3.6 + i * 1.3)) * .13 : 0; p.hands([-.06 - c, 1.02 + c * .3, .58], [.06 + c, 1.02 + c * .3, .58]); p.root.position.y = p.y + joie; p.head.rotation.set(0, (i ? -1 : 1) * .32, Math.sin(t * 2.4 + i) * .07); });
    } };
}
