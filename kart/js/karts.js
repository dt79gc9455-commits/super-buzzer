'use strict';
/* Les six karts dessinés. Chaque volume suit les contours du dessin de côté (coordonnées de la planche : px vers l'arrière, py vers le bas)
   et reçoit sa peinture (img/kart-*.jpg). Le rouge du dessin prend la couleur du joueur et le motif, le jaune la couleur des détails. */
const KART_ART = {};
const kartArt = n => { // tant que l'image n'est pas là : rouge uni
  if (KART_ART[n]) return KART_ART[n]; const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 4; x.fillStyle = '#b01c1c'; x.fillRect(0, 0, 4, 4);
  const t = KART_ART[n] = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
};
const kartsReady = Promise.all(['bolide', 'tout', 'retro', 'fusee', 'requin', 'dragon'].map(n => loadImage('kart-' + n).then(i => { const t = kartArt(n); t.dispose(); t.image = i; t.needsUpdate = true; return true; }, () => false)));

/* Repère d'un dessin : f = roue avant (px), s = pixels par unité, g = sol (py), a = place de la roue avant, v = tassement en hauteur. */
function repere({ f, s, g, a, v = .85 }) {
  const Z = px => a - (px - f) / s, Y = py => (g - py) / s * v, P = (px, py, x = 0) => [x, Y(py), Z(px)];
  const sec = l => l.map(([px, w, haut, bas]) => [Z(px), w, Y(bas), Y(haut)]).reverse();
  const k = { Z, Y, P, coque: (l, e, n) => G.loft(sec(l), e, n), plat: (pts, w, r = .035) => G.profile(pts.map(([x, y]) => [Z(x), Y(y)]), w, r), rond: (pts, w, r) => k.plat(new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'centripetal').getPoints(pts.length * 4).slice(0, -1).map(q => [q.x, q.y]), w, r) };
  k.trou = (l, e, [x0, x1, bas], fond = .4) => { // coque ouverte pour le siège : renvoie la coque et le tour de l'ouverture
    const q = sec(l), geo = G.loft(q, e, 32), p = geo.attributes.position, z0 = Z(x1), z1 = Z(x0), at = (z, c) => { let i = 0; while (i < q.length - 2 && q[i + 1][0] < z) i++; const t = Math.max(0, Math.min(1, (z - q[i][0]) / (q[i + 1][0] - q[i][0]))); return q[i][c] * (1 - t) + q[i + 1][c] * t; };
    const h0 = at(z0, 3), h1 = at(z1, 3), low = Y(bas), rim = z => { const t = (z - z0) / (z1 - z0) * 2 - 1; return low + ((t < 0 ? h0 : h1) - low) * Math.pow(Math.abs(t), 3.4); };
    const half = z => { const lo = at(z, 2), hi = at(z, 3), u = Math.min(1, Math.abs((rim(z) - (lo + hi) / 2) / ((hi - lo) / 2))); return at(z, 1) * Math.pow(Math.max(0, 1 - Math.pow(u, e)), 1 / e); };
    for (let i = 0; i < p.count; i++) { const z = p.getZ(i); if (z <= z0 || z >= z1) continue; const r = rim(z); if (p.getY(i) > r) p.setY(i, r - fond * Math.min(1, Math.max(0, 1 - Math.abs(p.getX(i)) / (half(z) + .001)) * 5)); }
    geo.computeVertexNormals(); const tour = [], N = 14; for (const d of [1, -1]) for (let i = 0; i < N; i++) { const t = d > 0 ? i / N : 1 - i / N, z = z0 + (z1 - z0) * (.5 - .5 * Math.cos(t * Math.PI)); tour.push([d * half(z), rim(z) + .01, z]); }
    return [geo, tour];
  };
  return k;
}
const boucle = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), true), 56, r, 8, true);
function trompe(pts, n = 20) { // tube dont l'épaisseur varie : [x, y, z, rayon]
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], p[2]))), g = new THREE.TubeGeometry(c, n, 1, 10), p = g.attributes.position, o = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, o); const t = c.getUtoTmapping(i / n) * (pts.length - 1), j = Math.min(pts.length - 2, Math.floor(t)), r = pts[j][3] + (pts[j + 1][3] - pts[j][3]) * (t - j); for (let k = 0; k <= 10; k++) { const m = i * 11 + k; p.setXYZ(m, o.x + (p.getX(m) - o.x) * r, o.y + (p.getY(m) - o.y) * r, o.z + (p.getZ(m) - o.z) * r); } }
  g.computeVertexNormals(); return g;
}
const plaque = (pts, e = .05, r = .02) => { const s = new THREE.Shape(); pts.forEach((p, i) => i ? s.lineTo(...p) : s.moveTo(...p)); const g = new THREE.ExtrudeGeometry(s, { depth: e, bevelSize: r, bevelThickness: r, bevelSegments: 2 }); g.translate(0, 0, -e / 2); return g; };
const aile = (pts, e) => { const g = plaque(pts, e); g.rotateX(Math.PI / 2); return g; }; // à plat : [x, z]
const NOIR = '#2a2830', ACIER = '#77747f';
const baquet = (T, y = 0, z = 0) => [[G.round(.62, .98, .18, .085), NOIR, [0, .88 + y, -.7 + z], [-.1, 0, 0]], [G.round(.4, .8, .08, .03), T, [0, .84 + y, -.6 + z], [-.1, 0, 0]], [G.round(.8, .16, .8, .07), NOIR, [0, .5 + y, -.36 + z]]];
const tuyau = (x, y, z, r, c = ACIER, rx = 1.4) => [[G.cyl(r, r * .82, .5, 16), c, [x, y, z], [rx, 0, 0]], [G.tor(r * .92, r * .16, 16), ACIER, [x, y + .045, z - .25], [rx - 1.57, 0, 0]], [G.cyl(r * .86, r * .86, .02, 16), '#121016', [x, y + .044, z - .247], [rx, 0, 0]]];
const oeil = (x, y, z, r, iris, d, tx = .55) => { const f = [d * Math.sin(tx), .02, Math.cos(tx)], at = k => [x + f[0] * k, y + f[1] * k, z + f[2] * k]; return [[G.sph(r, 18, 12), '#ffffff', [x, y, z]], [G.sph(r * .62, 14, 10), iris, at(r * .5)], [G.sph(r * .38, 12, 8), '#141018', at(r * .82)], [G.sph(r * .13, 8, 6), '#ffffff', [at(r * 1.13)[0], y + r * .28, at(r * 1.13)[2]]]]; };
const bras = r => [0, 1].flatMap(i => two(d => [[G.cyl(.045, .045, .5, 8), NOIR, [d * .62, .36 * r[i] + .06, r[2 + i] + .1], [0, 0, 1.4 * d]], [G.cyl(.045, .045, .5, 8), NOIR, [d * .62, .36 * r[i] - .06, r[2 + i] - .1], [0, 0, 1.4 * d]]]));

function dessins() {
  const L = [];
  { // ---------- Bolide
    const o = { f: 612, s: 137, g: 710, a: 1.1 }, k = repere(o), { P, Y, Z } = k, r = [.97, 1.18, 1.1, -1.05];
    L.push({ name: 'Bolide', art: 'bolide', repere: o, lum: [.2, .8], roues: r, lift: .06, feu: [.34, Y(556), Z(992)],
      coque: () => { const [c, t] = k.trou([[469, .05, 622, 636], [490, .14, 608, 645], [530, .24, 588, 655], [580, .33, 566, 664], [640, .43, 544, 670], [700, .52, 532, 672], [760, .56, 522, 675], [815, .56, 512, 675], [860, .5, 516, 668], [900, .38, 526, 655], [945, .24, 560, 640]], 2.7, [652, 812, 582]); k.b = t;
        return [[c], [k.coque([[806, .2, 482, 560], [830, .27, 479, 560], [860, .25, 488, 560], [900, .12, 512, 560]], 2.4)], ...two(d => [[k.coque([[690, .15, 598, 668], [700, .2, 592, 674], [780, .2, 588, 676], [832, .1, 600, 672]], 4), [d * .6, 0, 0]]])]; },
      reste: (T, C) => [...baquet(T, .02), [boucle(k.b, .045), C], [G.round(2.05, .06, .5, .025), C, [0, Y(684), Z(505)]], [aile([[-1, 0], [-.98, .3], [-.25, .42], [-.2, .1]], .05), T, [0, Y(668), Z(520)], [-.12, 0, 0]], [aile([[1, 0], [.98, .3], [.25, .42], [.2, .1]], .05), T, [0, Y(668), Z(520)], [-.12, 0, 0]],
        [plaque([[-1, .1], [-.5, 0], [.5, 0], [1, .1], [1, .17], [.5, .07], [-.5, .07], [-1, .17]], .5), C, [0, Y(478), Z(912)], [.12, 0, 0]], ...two(d => [[k.rond([[868, 475], [880, 448], [905, 436], [978, 440], [985, 455], [975, 478], [950, 500], [905, 502]], .07, .025), T, [d * 1.02, .03, 0]], [k.plat([[872, 540], [900, 482], [925, 482], [905, 545]], .07, .02), C, [d * .36, 0, 0]],
          [G.round(.06, .26, .56, .025), T, [d * 1.02, Y(668), Z(508)]], [G.round(.3, .36, .05, .02), '#121016', [d * .6, Y(633), Z(690)]], [G.cyl(.15, .12, .62, 18), NOIR, [d * .34, Y(566), Z(938)], [1.3, 0, 0]], [G.cyl(.18, .16, .2, 18), T, [d * .34, Y(556), Z(976)], [1.3, 0, 0]], [G.cyl(.14, .14, .03, 18), '#121016', [d * .34, Y(553), Z(989)], [1.3, 0, 0]],
          [k.plat([[480, 630], [512, 640], [510, 682], [488, 682]], .05, .02), C, [d * .12, 0, 0]], [G.tube([[d * .3, .5, 1.25], [d * .75, .4, 1.12]], .03, 4), NOIR], [G.tube([[d * .35, .32, .95], [d * .75, .32, 1.08]], .03, 4), NOIR]]), [G.sph(.09), '#ff3b30', [0, Y(620), Z(950)]], ...bras(r)],
      verre: () => [plaque([[-.32, 0], [.32, 0], [.24, .2], [-.24, .2]], .02, .005), [0, Y(548), Z(650)], [-.75, 0, 0]] }); }
  { // ---------- Tout-terrain
    const o = { f: 593, s: 138, g: 757, a: 1.15 }, k = repere(o), { P, Y, Z } = k, r = [1.26, 1.26, 1.15, -1.15];
    L.push({ name: 'Tout-terrain', art: 'tout', repere: o, lum: [.36, .56], roues: r, lift: .22, feu: [.3, Y(598), Z(985)],
      coque: () => { const [c, t] = k.trou([[531, .42, 562, 626], [537, .48, 552, 640], [575, .53, 540, 645], [640, .56, 533, 655], [690, .58, 531, 660], [760, .58, 531, 662], [820, .58, 527, 660], [870, .58, 522, 650], [940, .57, 521, 630], [972, .53, 525, 590], [978, .48, 535, 580]], 6.5, [664, 836, 588]); k.b = t;
        return [[c], ...two(d => [[k.rond([[540, 584], [548, 568], [578, 558], [640, 556], [662, 574], [692, 642], [672, 644], [648, 598], [628, 577], [590, 574]], .5, .04), [d * .82, 0, 0]], [k.rond([[810, 644], [838, 582], [866, 550], [900, 543], [956, 542], [961, 560], [895, 562], [866, 576], [846, 604], [832, 644]], .5, .04), [d * .82, 0, 0]]])]; },
      reste: (T, C) => [...baquet(T, .2), [boucle(k.b, .035), C], [k.plat([[572, 545], [578, 528], [640, 522], [646, 534]], .46, .03), T], [G.box(.34, .06, .06), '#121016', [0, Y(533), Z(576)]],
        ...[-3, -2, -1, 0, 1, 2, 3].map(i => [G.round(.045, .2, .05, .02), '#121016', [i * .085, Y(592), Z(530)]]), [G.round(1.25, .2, .24, .05), NOIR, [0, Y(633), Z(512)]], [G.tube([[-.38, Y(628), Z(505)], [-.32, Y(582), Z(502)], [.32, Y(582), Z(502)], [.38, Y(628), Z(505)]], .05, 26), T], [G.round(.75, .14, .3, .04), T, [0, Y(655), Z(530)]],
        [G.tube([[-.5, Y(525), Z(850)], [-.48, Y(440), Z(846)], [-.36, 2.34, Z(843)], [.36, 2.34, Z(843)], [.48, Y(440), Z(846)], [.5, Y(525), Z(850)]], .062, 44), C], [G.cyl(.075, .075, .6, 12), NOIR, [0, 2.35, Z(843)], [0, 0, 1.571]], ...[-.36, -.12, .12, .36].flatMap(x => [[G.sph(.125, 14, 10), T, [x, 2.5, Z(845)]], [G.cyl(.1, .1, .03, 14), '#fff6d0', [x, 2.5, Z(828)], [1.571, 0, 0]]]),
        [G.round(.9, .1, .5, .04), NOIR, [0, Y(518), Z(905)]], [G.box(.7, .03, .24), C, [0, Y(552), Z(980)]], [G.tube([[-.62, Y(640), Z(958)], [-.5, Y(612), Z(990)], [.5, Y(612), Z(990)], [.62, Y(640), Z(958)]], .055, 26), T], [G.cyl(.05, .05, .9, 10), T, [0, Y(640), Z(985)], [0, 0, 1.571]],
        ...two(d => [...lampe(d * .4, Y(585), Z(529), .1), [G.sph(.05), '#ffb52e', [d * .5, Y(633), Z(494)]], [G.tube([[d * .47, Y(470), Z(848)], [d * .5, Y(500), Z(905)], [d * .5, Y(525), Z(940)]], .055, 12), C], [G.cyl(.078, .078, .3, 12), T, [d * .49, Y(472), Z(847)], [.03, 0, 0]], [G.cyl(.06, .06, .8, 10), T, [d * .64, Y(662), Z(752)], [1.571, 0, 0]],
          [G.cyl(.08, .08, .03, 14), '#ff7a2e', [d * .44, Y(552), Z(979)], [1.571, 0, 0]], ...[0, 1, 2, 3, 4].flatMap(i => [[G.tor(.075, .02, 10), T, [d * .6, .66 + i * .06, 1.15], [1.571, 0, 0]], [G.tor(.075, .02, 10), T, [d * .6, .66 + i * .06, -1.15], [1.571, 0, 0]]])]), ...tuyau(.3, Y(602), Z(960), .12), ...bras(r)] }); }
  { // ---------- Rétro
    const o = { f: 562, s: 138, g: 721, a: 1.2 }, k = repere(o), { P, Y, Z } = k, r = [1.12, 1.16, 1.2, -1.15];
    L.push({ name: 'Rétro', art: 'retro', repere: o, lum: [.26, .65], roues: r, lift: .16, feu: [.36, Y(642), Z(1012)],
      coque: () => { const [c, t] = k.trou([[500, .24, 520, 655], [530, .29, 497, 660], [600, .37, 492, 662], [660, .46, 488, 666], [700, .54, 488, 668], [760, .58, 489, 668], [835, .59, 487, 666], [880, .55, 491, 662], [930, .45, 510, 655], [968, .31, 538, 640], [996, .09, 575, 612]], 2.9, [686, 846, 566]); k.b = t;
        return [[c], ...two(d => [[k.rond([[497, 598], [510, 572], [540, 560], [576, 558], [612, 572], [646, 606], [676, 640], [702, 652], [802, 654], [802, 668], [670, 668], [644, 650], [618, 612], [594, 590], [560, 583], [522, 588]], .42, .07), [d * .82, 0, 0]], [k.rond([[798, 662], [812, 612], [838, 576], [880, 553], [922, 560], [956, 590], [986, 626], [962, 628], [934, 594], [900, 579], [866, 581], [838, 602], [822, 636], [816, 668]], .42, .07), [d * .84, 0, 0]]])]; },
      reste: (T, C) => [...baquet(T, .1, -.08), [boucle(k.b, .05), T], [k.coque([[490, .2, 535, 640], [494, .27, 510, 658], [506, .3, 500, 664], [514, .26, 500, 660]], 2.4), CHROME], ...[-3, -2, -1, 0, 1, 2, 3].map(i => [G.round(.035, .62 - Math.abs(i) * .05, .05, .015), '#26242b', [i * .062, Y(582), Z(488)]]), [G.sph(.05), CHROME, [0, Y(496), Z(525)]], [G.cyl(.05, .07, .07), CHROME, [0, Y(488), Z(876)]],
        ...two(d => [...lampe(d * .43, Y(548), Z(520), .18), [G.cyl(.022, .022, .3, 8), CHROME, [d * .5, Y(500), Z(690)], [-.25, 0, 0]], [G.sph(.075, 12, 8), CHROME, [d * .62, Y(502), Z(686)], [0, 0, 0], [1, .8, .6]], [G.round(.3, .03, .5, .012), T, [d * .84, Y(650), Z(760)]], [G.sph(.055), '#ff3b30', [d * .4, Y(590), Z(975)]], ...tuyau(d * .36, Y(645), Z(970), .065, CHROME, 1.571)]), ...bras(r)],
      verre: () => [plaque([[-.48, 0], [.48, 0], [.44, .22], [.3, .33], [-.3, .33], [-.44, .22]], .02, .008), [0, Y(496), Z(684)], [-.35, 0, 0]] }); }
  { // ---------- Fusée
    const o = { f: 611, s: 139, g: 745, a: 1.02 }, k = repere(o), { P, Y, Z } = k, r = [1.05, 1.2, 1.02, -1];
    L.push({ name: 'Fusée', art: 'fusee', repere: o, lum: [.26, .6], roues: r, lift: .24, feu: [0, Y(563), Z(1010), 2],
      coque: () => { const [c, t] = k.trou([[483, .02, 583, 590], [488, .1, 572, 601], [500, .22, 557, 617], [520, .33, 544, 634], [545, .43, 531, 648], [575, .51, 519, 660], [620, .58, 506, 668], [700, .61, 494, 671], [780, .61, 482, 670], [835, .59, 474, 662], [885, .54, 480, 645], [937, .46, 498, 630]], 2.1, [620, 842, 575]); k.b = t;
        return [[c], [k.plat([[842, 482], [880, 446], [906, 434], [954, 434], [949, 462], [934, 492], [860, 496]], .13, .045)]]; },
      reste: (T, C) => [...baquet(T, .2, -.06), [boucle(k.b, .058), T], [G.tor(.42, .06, 28), T, [0, Y(563), Z(942)]], [G.cyl(.4, .32, .4, 24), NOIR, [0, Y(563), Z(966)], [1.571, 0, 0]], [G.tor(.31, .035, 24), ACIER, [0, Y(563), Z(994)]], [G.cyl(.3, .3, .02, 24), '#ff8a1f', [0, Y(563), Z(994)], [1.571, 0, 0]], [G.cyl(.16, .16, .03, 20), '#ffe08a', [0, Y(563), Z(995)], [1.571, 0, 0]],
        ...[...Array(12)].map((_, i) => { const a = i * .5236; return [G.box(.035, .035, .3), T, [Math.sin(a) * .385, Y(563) + Math.cos(a) * .385, Z(966)], [0, 0, -a]]; }), ...[...Array(10)].map((_, i) => { const a = i * .628; return [G.sph(.03, 8, 6), CHROME, [Math.sin(a) * .45, Y(563) + Math.cos(a) * .45, Z(944)]]; }),
        ...two(d => [[aile([[d * .5, .38], [d * 1.02, .02], [d * 1.02, -.24], [d * .5, -.34]], .07), T, [0, Y(628), Z(752)], [0, 0, -d * .12]], [aile([[d * .74, .06], [d * 1.03, -.06], [d * 1.03, -.25], [d * .74, -.29]], .085), C, [0, Y(628), Z(752)], [0, 0, -d * .12]], [G.loft([[-.46, .06, -.06, .06], [-.3, .13, -.13, .13], [.1, .15, -.15, .15], [.36, .1, -.1, .1], [.46, .02, -.02, .02]], 2), C, [d * .68, Y(553), Z(900)]],
          ...tuyau(d * .68, Y(553), Z(955), .09, T, 1.571), [G.loft([[-.14, .03, -.03, .03], [0, .06, -.06, .06], [.24, .01, -.01, .01]], 2), T, [d * .5, Y(560), Z(590)]]]), ...bras(r)],
      verre: () => [plaque([[-.42, 0], [.42, 0], [.33, .24], [.16, .32], [-.16, .32], [-.33, .24]], .02, .008), [0, Y(510), Z(638)], [-.6, 0, 0]] }); }
  { // ---------- Requin
    const o = { f: 630, s: 125, g: 737, a: 1.02, v: .82 }, k = repere(o), { P, Y, Z } = k, r = [1.03, 1.27, 1.02, -1];
    const dents = (T, n, y, bas) => [...Array(n)].map((_, i) => { const t = i / (n - 1) * 2 - 1, a = t * 1.35, x = Math.sin(a) * .43, z = Z(588) + Math.cos(a) * (bas ? .36 : .46); return [G.cone(.062, .17, 7), '#ffffff', [x, y(Math.abs(t)), z], [bas ? 0 : Math.PI, 0, 0], [1, 1, .7]]; });
    L.push({ name: 'Requin', art: 'requin', repere: o, lum: [.36, .56], roues: r, lift: .3, feu: [.25, Y(612), Z(975)],
      coque: () => { const [c, t] = k.trou([[485, .06, 562, 574], [498, .2, 551, 586], [525, .36, 537, 595], [565, .48, 525, 600], [600, .54, 518, 604], [622, .57, 514, 630], [650, .59, 511, 672], [720, .61, 505, 678], [790, .61, 492, 675], [822, .57, 482, 655], [860, .47, 488, 620], [900, .31, 504, 592], [935, .17, 514, 562], [962, .07, 524, 548]], 2.5, [630, 824, 567]); k.b = t;
        return [[c], [k.coque([[534, .22, 646, 662], [550, .38, 640, 674], [590, .48, 632, 680], [640, .53, 600, 680], [670, .5, 600, 678]], 2.6)], [k.rond([[812, 490], [835, 450], [860, 422], [892, 414], [880, 448], [882, 478], [892, 502], [830, 505]], .15, .05)], [k.rond([[905, 512], [935, 490], [955, 455], [985, 421], [1018, 408], [1019, 418], [1003, 448], [987, 505], [985, 535], [1002, 588], [962, 570], [935, 545], [912, 545]], .15, .05)]]; },
      reste: (T, C) => [...baquet(T, .26), [boucle(k.b, .06), T], [k.coque([[545, .3, 592, 652], [570, .4, 590, 655], [625, .5, 588, 655]], 2.6), '#6d1420'], [G.sph(.2, 14, 8), '#e8637a', [0, Y(646), Z(560)], [0, 0, 0], [1.1, .3, 1]], ...dents(T, 9, t => Y(603) - .02 + t * .02, false), ...dents(T, 8, t => Y(640) + .05 + t * .04, true),
        ...two(d => [...oeil(d * .415, Y(568), Z(557), .14, '#f2b52c', d, .8), [G.sph(.135, 16, 10), C, [d * .385, Y(568) + .045, Z(560) - .035]], [aile([[d * .5, .4], [d * .82, .18], [d * 1.1, -.36], [d * .98, -.4], [d * .5, -.22]], .07), C, [0, Y(615), Z(735)], [0, 0, -d * .22]], [aile([[d * .94, -.02], [d * 1.11, -.37], [d * .97, -.42], [d * .8, -.34]], .08), T, [0, Y(615), Z(735)], [0, 0, -d * .22]],
          [aile([[d * .3, .3], [d * .72, -.1], [d * .82, -.36], [d * .3, -.16]], .06), C, [0, Y(553), Z(880)], [0, 0, -d * .12]], [G.sph(.02, 8, 6), '#5a0f18', [d * .13, Y(570), Z(490)]], [G.cyl(.15, .13, .4, 16), C, [d * .25, Y(618), Z(925)], [1.45, 0, 0]], ...tuyau(d * .25, Y(614), Z(945), .14)]), ...bras(r)] }); }
  { // ---------- Dragon
    const o = { f: 627, s: 129, g: 741, a: 1.02 }, k = repere(o), { P, Y, Z } = k, r = [1.08, 1.26, 1.02, -1], q = (px, py, x, w) => [...P(px, py, x), w];
    L.push({ name: 'Dragon', art: 'dragon', repere: o, lum: [.45, .6], roues: r, lift: .27, feu: [.3, Y(603), Z(985)],
      coque: () => { const [c, t] = k.trou([[588, .3, 530, 630], [625, .45, 522, 645], [660, .54, 517, 665], [700, .59, 516, 676], [760, .61, 512, 680], [800, .61, 504, 678], [830, .58, 497, 665], [870, .5, 500, 640], [910, .36, 512, 612], [945, .16, 520, 590]], 2.6, [646, 834, 580]); k.b = t;
        return [[c], [k.coque([[472, .15, 572, 596], [480, .25, 563, 604], [500, .29, 561, 605], [520, .28, 564, 602], [538, .32, 540, 606], [560, .38, 520, 618], [582, .39, 515, 634], [606, .35, 521, 638], [625, .28, 527, 630]], 2.5)], [k.coque([[496, .14, 630, 646], [510, .25, 628, 655], [535, .28, 624, 652], [562, .29, 610, 643], [592, .26, 600, 640]], 2.6)], [trompe([q(895, 545, 0, .3), q(930, 545, 0, .24), q(955, 520, 0, .19), q(968, 485, 0, .15), q(985, 455, 0, .11), q(1006, 443, 0, .07)])]]; },
      reste: (T, C) => { const os = (d, pts, w = .035) => [trompe(pts.map(([x, y, z = 0], i) => [d * x, y, z, w * (1 - i / pts.length * .6)]), 10), C]; return [...baquet(T, .2), [boucle(k.b, .06), T], [k.coque([[505, .2, 598, 634], [540, .24, 596, 634], [585, .24, 590, 634]], 2.6), '#6d1420'], [G.sph(.16, 14, 8), '#e8637a', [0, Y(628), Z(530)], [0, 0, 0], [1, .3, 1.7]],
        [k.plat([[986, 430], [1036, 440], [997, 469], [1003, 451]], .1, .04), T], ...[[560, 516, .2], [592, 510, .16], [636, 515, .17], [860, 494, .3], [890, 500, .24], [915, 510, .17], [930, 505, .16], [945, 482, .16], [962, 456, .13]].map(([x, y, h], i) => [G.cone(h * .42, h * 1.5, 8), T, [0, Y(y) + h * .4, Z(x) - (i > 5 ? -.1 : .05)], [i > 5 ? .5 : -.5, 0, 0], [.6, 1, 1]]),
        ...two(d => [...oeil(d * .235, Y(556), Z(539), .13, '#8a4a1c', d, .3), [G.sph(.147, 16, 10), C, [d * .24, Y(556) + .07, Z(539) - .065]], [trompe([[d * .2, Y(525), Z(588), .1], [d * .29, Y(505), Z(606), .075], [d * .34, Y(478), Z(632), .015]]), T], [G.sph(.05, 10, 8), C, [d * .13, Y(565), Z(476)]], [G.sph(.026, 8, 6), '#3d0d12', [d * .14, Y(566), Z(471) - .0]],
          [plaque([[0, .2], [d * .34, .34], [d * .24, .1], [d * .34, .02], [d * .2, -.06], [d * .22, -.22], [0, -.14]], .04), T, [d * .34, Y(572), Z(600)], [0, d * .5, 0]], ...[[.34, .34], [.34, .02], [.22, -.22]].map(([x, y]) => [trompe([[0, y * .4, 0, .035], [d * x, y, 0, .012]], 6), C, [d * .34, Y(572), Z(600)], [0, d * .5, 0]]),
          ...[[482, 612, .17, -1, .1], [500, 611, .1, -1, .22], [515, 611, .1, -1, .24], [530, 612, .1, -1, .25], [502, 625, .13, 1, .13], [520, 621, .11, 1, .22], [537, 617, .1, 1, .24]].map(([x, y, h, s, w]) => [G.cone(h * .33, h, 7), '#fff3cf', [d * w, Y(y), Z(x)], [s < 0 ? Math.PI : 0, 0, 0]]),
          [plaque([[0, 0], [d * .2, .52], [d * .62, .5], [d * .9, .26], [d * .68, .2], [d * .56, -.02], [d * .38, .05], [d * .22, -.14]], .03, .01), T, [d * .46, Y(545), Z(848)], [0, d * .55, 0]], ...[os(d, [[0, -.05], [.12, .28], [.2, .54]], .06), os(d, [[.2, .54], [.6, .52], [.92, .25]], .045), os(d, [[.2, .54], [.46, .3], [.57, -.03]]), os(d, [[.2, .54], [.28, .2], [.23, -.15]])].map(b => [...b, [d * .46, Y(545), Z(848)], [0, d * .55, 0]]), [G.cone(.05, .18, 8), T, [d * .57, Y(545) + .6, Z(848) - .1]],
          [trompe([q(610, 600, d * .5, .05), q(636, 594, d * .56, .06), q(664, 604, d * .59, .06), q(682, 630, d * .6, .06), q(695, 662, d * .58, .05)]), T], [trompe([q(800, 662, d * .6, .05), q(812, 618, d * .61, .06), q(845, 584, d * .57, .06), q(890, 578, d * .47, .06), q(922, 594, d * .36, .04)]), T], ...tuyau(d * .3, Y(606), Z(955), .11)]), ...bras(r)]; } }); }
  return L;
}
BODIES.unshift(...dessins());

/* Peinture d'un kart dessiné : le dessin donne l'ombre et les détails, le joueur donne les couleurs et le motif. */
const motifs = {};
const motifMask = i => motifs[i] = motifs[i] || canvasTex(256, 512, (c, w, h) => { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; MOTIFS[i][1](c); });
function drawnSkin(r, b) {
  const m = new THREE.MeshStandardMaterial({ map: kartArt(b.art), roughness: .25, metalness: .05, envMap: shine.env, envMapIntensity: .6 }), T = r.trim === r.kart ? '#ffffff' : r.trim;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { kC: { value: new THREE.Color(r.kart) }, kT: { value: new THREE.Color(T) }, kL: { value: new THREE.Vector2(...b.lum) }, kM: { value: motifMask(r.motif || 0) } });
    s.vertexShader = 'attribute vec2 mot; varying vec2 vMot;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMot = mot;');
    s.fragmentShader = 'varying vec2 vMot; uniform vec3 kC, kT; uniform vec2 kL; uniform sampler2D kM;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 a = diffuseColor.rgb; float hi = max(a.r, .004), paint = smoothstep(.22, .5, (a.r - a.b) / hi), y = smoothstep(.2, .34, (a.g - a.b) / hi);
        vec3 c = mix(kC, mix(kT, kC * .55, step(distance(kC, kT), .02)), texture2D(kM, vMot).r); float l = pow(hi / mix(kL.x, kL.y, y), .75);
        diffuseColor.rgb = mix(a, mix(c, kT, y) * clamp(l, .22, 1.35) + min(a.b, .5) * .25 * (1. - y), paint); }`);
  }; m.customProgramCacheKey = () => 'kart-dessin'; return m;
}
function drawnUV(g, b) { // retrouve, pour chaque point, sa place sur le dessin
  const { f, s, g: sol, a, v = .85 } = b.repere, p = g.attributes.position, uv = new Float32Array(p.count * 2); wrapSkin(g); g.setAttribute('mot', g.attributes.uv);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = (f + (a - p.getZ(i)) * s - 460) / 580; uv[i * 2 + 1] = 1 - (sol - p.getY(i) * s / v - 400) / 350; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
