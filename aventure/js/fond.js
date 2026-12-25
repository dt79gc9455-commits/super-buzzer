/* Les fonds, d'après les dessins : un par monde. D'abord Plage Mangue : ciel, mer, et des îles et des nuages posés à des distances différentes.
   La caméra avance : ce qui est loin défile lentement, ce qui est près défile vite. Rien n'est répété bord à bord, donc aucun raccord.
   Les morceaux viennent de aventure/img/fond1.webp, fabriqué par scripts/dessins-aventure.py. */
'use strict';
const Fond = (() => {
  const SRC = document.currentScript.src.replace(/js\/[^/]*$/, 'img/'), L = 1024, H = 696, SEA = .3;
  /* morceau : x, y, largeur, hauteur dans la planche ; distance entre son bas et la ligne d'eau */
  const PLACES = { grande: [2, 2, 524, 260, 49], ilot: [530, 2, 268, 181, 32], deux: [339, 266, 230, 172, 34], phare: [302, 445, 198, 154, 22], dune: [504, 445, 390, 140, 22], mont: [302, 609, 196, 42, 0], n1: [2, 266, 333, 175, 0], n2: [2, 445, 296, 160, 0], n3: [573, 266, 318, 164, 0], n4: [2, 609, 170, 84, 0], n5: [176, 609, 122, 64, 0] };
  /* Les plans, du plus loin au plus près : profondeur, taille d'un pixel du dessin, écart, et ce qu'on y pose dans l'ordre (nom, hauteur pour les nuages). */
  const PLANS = [
    { z: -168, k: .078, pas: 34, y: [17, 27, 12, 21, 30], suite: ['n1', 'n5', 'n3', 'n4', 'n2'], vent: .35 },
    { z: -150, k: .085, pas: 40, suite: ['mont'] },
    { z: -100, k: .05, pas: 37, suite: ['phare', 'dune', 'mont', 'dune'] },
    { z: -60, k: .042, pas: 31, suite: ['ilot', '', 'deux'] },
    { z: -34, k: .026, pas: 47, suite: ['grande', '', 'ilot'] },
  ];
  const CIEL = ['#8bd6f5', '#8bd6f5', '#93d8f2', '#a6deee', '#c0e4ea', '#dcede4', '#f4f2df', '#f8f4e2'], MER = ['#7fd1e1', '#89d8dd', '#89e0da', '#7fdad7', '#6ad1d1', '#5fc7cc', '#58becc', '#4cb5ca']; // couleurs relevées dans le dessin, de haut en bas
  const all = new THREE.Group(), plage = new THREE.Group(); let nuages = [], ici = 1; all.add(plage);

  /* La planche : une image vide tant que la vraie n'est pas là. */
  const vide = document.createElement('canvas'); vide.width = vide.height = 1; const planche = new THREE.Texture(vide); planche.colorSpace = THREE.SRGBColorSpace; planche.generateMipmaps = true; planche.anisotropy = 4;
  const ready = new Promise((ok) => { const i = new Image(); i.onload = () => { planche.dispose(); planche.image = i; planche.needsUpdate = true; ok(true); }; i.onerror = () => ok(false); i.src = SRC + 'fond1.webp'; });
  const encre = new THREE.MeshBasicMaterial({ map: planche, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });

  /* Ciel : un dégradé qui reste calé sur l'horizon. */
  const dome = new THREE.Mesh(new THREE.PlaneGeometry(460, 170), new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, map: canvasTex(4, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); CIEL.forEach((k, i) => g.addColorStop(.36 + i / (CIEL.length - 1) * .27, k)); c.fillStyle = g; c.fillRect(0, 0, w, h); }) })); dome.renderOrder = -9; plage.add(dome);

  /* Mer : la couleur du dessin selon la distance, puis de longues vagues claires. */
  const mer = (() => { const n = 26, pos = [], col = [], idx = [], c = new THREE.Color(), a = new THREE.Color(), b = new THREE.Color(); for (let i = 0; i <= n; i++) { const D = 11 * Math.pow(212 / 11, i / n), k = Math.min(.999, 18.85 / D) * (MER.length - 1), j = Math.floor(k); c.copy(a.set(MER[j])).lerp(b.set(MER[Math.min(MER.length - 1, j + 1)]), k - j); for (const x of [-230, 230]) { pos.push(x, 0, 20 - D); col.push(c.r, c.g, c.b); } if (i) { const q = i * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: .96, depthWrite: false, side: THREE.DoubleSide })); })(); mer.renderOrder = -8; plage.add(mer);
  const traits = canvasTex(1024, 1024, (c, w, h) => { c.clearRect(0, 0, w, h); for (let i = 0; i < 30; i++) { const x = (i * 389) % w, y = 30 + (i * 233) % (h - 60), l = 150 + (i * 97) % 260, e = 5 + (i * 5) % 9, up = i % 2 ? 1 : -1; c.fillStyle = `rgba(255,255,255,${(.3 + (i % 4) * .1).toFixed(2)})`; for (const o of [0, -w]) { c.beginPath(); c.moveTo(x + o, y); c.bezierCurveTo(x + o + l * .3, y - 26 * up, x + o + l * .65, y + 20 * up, x + o + l, y); c.bezierCurveTo(x + o + l * .65, y + 20 * up + e, x + o + l * .3, y - 26 * up + e, x + o, y); c.fill(); } } }, true); traits.repeat.set(13, 6);
  const vagues = new THREE.Mesh(new THREE.PlaneGeometry(460, 211), new THREE.MeshBasicMaterial({ map: traits, transparent: true, depthWrite: false, fog: false })); vagues.rotation.x = -Math.PI / 2; vagues.renderOrder = -7; plage.add(vagues);

  /* Les îles d'un niveau : un seul objet par plan. */
  const carton = (into, nom, x, y, z, k) => { const [u, v, w, h, eau] = PLACES[nom], W2 = w * k / 2, b = y - eau * k, t = b + h * k, U = [u / L, (u + w) / L], V = [1 - (v + h) / H, 1 - v / H], n = into.pos.length / 3; into.pos.push(x - W2, b, z, x + W2, b, z, x + W2, t, z, x - W2, t, z); into.uv.push(U[0], V[0], U[1], V[0], U[1], V[1], U[0], V[1]); into.idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  function build(group, width) {
    if (ici > 1) { AUTRES[ici].build(group, width); return; }
    nuages = []; PLANS.forEach((P, r) => { const d = { pos: [], uv: [], idx: [] }, marge = 20 - P.z; let i = 0; for (let x = -marge * .62; x < width + marge * .62; x += P.pas * (.86 + (i * 37 % 11) / 38), i++) { const nom = P.suite[i % P.suite.length]; if (nom) carton(d, nom, x, P.y ? P.y[i % P.y.length] : SEA, P.z - (i % 3) * 1.5, P.k * (1 + (i * 29 % 7) / 26)); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2)); g.setIndex(d.idx); const m = new THREE.Mesh(g, encre); m.renderOrder = -6 + r; m.frustumCulled = false; group.add(m); if (P.vent) nuages.push({ m, P }); });
  }
  /* x, y : ce que regarde la caméra. Le ciel suit la hauteur, pour que l'horizon reste à sa place. */
  function suit(x, y, T, calme) { if (ici > 1) { AUTRES[ici].suit(x, y, T, calme); return; } dome.position.set(x, y + 21.5, -178); mer.position.set(x, SEA, 0); vagues.position.set(x, SEA + .012, -96); traits.offset.set((x + T * .4) / (460 / 13), T * .006); for (const { m, P } of nuages) { m.position.y = y * .9; m.position.x = x * .3 - (calme ? 0 : Math.sin(T * .02) * P.vent * 12); } }
  /* ---------- Outils des mondes suivants : une image chargée au premier besoin, des cartons posés dans un seul objet, un sol plat jusqu'à l'horizon ---------- */
  const image = (nom) => { const c = document.createElement('canvas'); c.width = c.height = 1; const t = new THREE.Texture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.charge = () => { if (t.partie) return; t.partie = true; const i = new Image(); i.onload = () => { t.dispose(); t.image = i; t.needsUpdate = true; }; i.src = SRC + nom; }; return t; };
  const mat = (map, opacity = 1) => new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, fog: false, side: THREE.DoubleSide }),
    quads = (l) => { const q = new THREE.BufferGeometry(), pos = [], uv = [], idx = []; l.forEach(([x0, y0, x1, y1, z, u0, v0, u1, v1], i) => { pos.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z); uv.push(u0, v0, u1, v0, u1, v1, u0, v1); const n = i * 4; idx.push(n, n + 1, n + 2, n, n + 2, n + 3); }); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setIndex(idx); return q; };
  const nappe = (couleurs) => { const n = 26, pos = [], col = [], idx = [], c = new THREE.Color(), a = new THREE.Color(), b = new THREE.Color(); for (let i = 0; i <= n; i++) { const D = 11 * Math.pow(212 / 11, i / n), k = Math.min(.999, 18.85 / D) * (couleurs.length - 1), j = Math.floor(k); c.copy(a.set(couleurs[j])).lerp(b.set(couleurs[Math.min(couleurs.length - 1, j + 1)]), k - j); for (const x of [-230, 230]) { pos.push(x, 0, 20 - D); col.push(c.r, c.g, c.b); } if (i) { const q = i * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); } } const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); q.setIndex(idx); return new THREE.Mesh(q, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, depthWrite: false, side: THREE.DoubleSide })); };
  /* ---------- Glacier Menthe : le ciel et ses aurores, la chaîne de montagnes, des rives de sapins, un lac gelé ---------- */
  const Glacier = (() => {
    const g = new THREE.Group(), LIEUX = { aurore: [0, 0, 1024, 215], gauche: [0, 218, 512, 219], droite: [516, 218, 508, 233] }, FL = 1024, FH = 512, HAUT = ['#a3c5cc', '#aacad0', '#b8d7d6', '#c0dcd9', '#c8e1dc', '#d3e8dd', '#d9ecdf', '#dcece6'], LAC = ['#e3f0e9', '#cfe2e1', '#c9dfdf', '#bfdadb', '#b2d3d6', '#a3cad0', '#97c2ca']; g.visible = false; all.add(g);
    const monts = image('fond2.webp'), rives = image('fond2b.webp');
    const mMonts = mat(monts), mRives = mat(rives), mAurore = mat(rives, .95), _t = mAurore.color.set('#b4ffdc'), dans = ([x, y, w, h], miroir) => { const a = (x + .5) / FL, b = (x + w - .5) / FL; return [miroir ? b : a, 1 - (y + h) / FH, miroir ? a : b, 1 - y / FH]; };
    const voute = new THREE.Mesh(new THREE.PlaneGeometry(460, 170), new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, map: canvasTex(4, 512, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); HAUT.forEach((k, i) => q.addColorStop(.3 + i / (HAUT.length - 1) * .33, k)); c.fillStyle = q; c.fillRect(0, 0, w, h); }) })); voute.renderOrder = -9; g.add(voute);
    const aurore = new THREE.Mesh(quads([[-118, 0, 118, 49.5, 0, ...dans(LIEUX.aurore)]]), mAurore); aurore.renderOrder = -8.5; aurore.frustumCulled = false; g.add(aurore);
    const etoiles = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...Array(46)].flatMap((_, i) => [(i * 61.8) % 230 - 115, 16 + (i * 23.7) % 46, 0]), 3)), new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, transparent: true, opacity: .75, fog: false, depthWrite: false })); etoiles.renderOrder = -8.4; etoiles.frustumCulled = false; g.add(etoiles);
    const lac = nappe(LAC); lac.renderOrder = -8; g.add(lac);
    const fentes = canvasTex(1024, 1024, (c, w, h) => { // les fentes claires de la glace, et de larges reflets
      c.clearRect(0, 0, w, h); c.lineCap = 'round'; for (let i = 0; i < 9; i++) { const x = (i * 389) % w, y = 60 + (i * 233) % (h - 120), l = 190 + (i * 97) % 220, q = c.createRadialGradient(x, y, 0, x, y, l * .5); q.addColorStop(0, 'rgba(255,255,255,.34)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; for (const o of [0, -w, w]) { c.setTransform(1, 0, 0, .35, o, y * .65); c.fillRect(x - l, y - l, l * 2, l * 2); } } c.setTransform(1, 0, 0, 1, 0, 0);
      for (let i = 0; i < 13; i++) { let x = (i * 271) % w, y = 40 + (i * 157) % (h - 80), a = (i % 2 ? .25 : -.2) + (i % 5) * .05; const pts = [[x, y]]; for (let k = 0; k < 6; k++) { x += 55 + (i * 13 + k * 29) % 40; y += Math.tan(a + Math.sin(i + k * 2) * .35) * 60; pts.push([x, y]); } for (const o of [0, -w]) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 3.4 - i % 3; c.beginPath(); pts.forEach((p, k) => c[k ? 'lineTo' : 'moveTo'](p[0] + o, p[1])); c.moveTo(pts[2][0] + o, pts[2][1]); c.lineTo(pts[2][0] + o + 60, pts[2][1] + (i % 2 ? 55 : -50)); c.stroke(); } }
    }, true); fentes.repeat.set(11, 5); const glace = new THREE.Mesh(new THREE.PlaneGeometry(460, 211), new THREE.MeshBasicMaterial({ map: fentes, transparent: true, depthWrite: false, fog: false })); glace.rotation.x = -Math.PI / 2; glace.renderOrder = -7; g.add(glace);
    let loin = null; const KM = .078, LM = 2000 * KM;
    return { g, monts, rives, charge() { monts.charge(); rives.charge(); },
      build(group, width) {
        const l = [], bas = -46 * KM; for (let x = -LM * 1.4, i = 0; x < width + LM * 1.2; x += LM, i++) l.push([x, bas, x + LM, bas + 496 * KM, 0, i % 2 ? 1 : 0, 0, i % 2 ? 0 : 1, 1]); loin = new THREE.Mesh(quads(l), mMonts); loin.position.set(0, SEA, -150); loin.renderOrder = -6; loin.frustumCulled = false; group.add(loin);
        for (const [z, k, pas, dec, o] of [[-74, .034, 62, 12, -5], [-40, .027, 71, 44, -4]]) { const b = []; let i = 0; for (let x = -(20 - z) * .62 - 30 + dec; x < width + (20 - z) * .62; x += pas * (.9 + (i * 37 % 11) / 40), i++) { const nom = i % 2 ? 'droite' : 'gauche', [, , w, h] = LIEUX[nom], W2 = w * 1.25 * k, H2 = h * 1.25 * k, y = SEA - 12 * k, m = i % 2 === 0; b.push([x - W2, y, x, y + H2, z, ...dans(LIEUX[nom], m)], [x, y, x + W2, y + H2, z, ...dans(LIEUX[nom], !m)]); } const m = new THREE.Mesh(quads(b), mRives); m.renderOrder = o; m.frustumCulled = false; group.add(m); }
      },
      suit(x, y, T, calme) { voute.position.set(x, y + 21.5, -178); etoiles.position.set(x, y, -177); etoiles.material.opacity = calme ? .7 : .55 + Math.sin(T * 1.3) * .2; aurore.position.set(x * .97, y + 7, -176); aurore.scale.set(1, calme ? 1 : 1 + Math.sin(T * .35) * .05, 1); mAurore.opacity = calme ? .9 : .8 + Math.sin(T * .5) * .18; lac.position.set(x, SEA, 0); glace.position.set(x, SEA + .012, -96); fentes.offset.set(x / (460 / 11), 0); },
    };
  })();
  /* ---------- Nuit Foraine : la nuit violette, la lune, la fête au loin et ses lumières, des chapiteaux plus près ---------- */
  const Foraine = (() => {
    const g = new THREE.Group(), LIEUX3 = { gauche: [0, 0, 640, 398], lune: [660, 0, 300, 300], droite: [0, 404, 600, 384], n1: [648, 310, 372, 112], n3: [648, 440, 260, 68] }, GL = 1024, GH = 792, HAUT = ['#3f4078', '#4d4e86', '#5b5a90', '#6a6899', '#7b76a4', '#9189af', '#a493b6', '#b9a1bc'], TERRE = ['#c6aeaa', '#b8a1a5', '#a28d9c', '#8a7790', '#726184', '#5d4e76', '#4d4169']; g.visible = false; all.add(g);
    const loin = image('fond3.webp'), pres = image('fond3b.webp'), mLoin = mat(loin), mPres = mat(pres), mNuages = mat(pres, .85), dans = ([x, y, w, h], miroir) => { const a = (x + .5) / GL, b = (x + w - .5) / GL; return [miroir ? b : a, 1 - (y + h - .5) / GH, miroir ? a : b, 1 - (y + .5) / GH]; };
    const voute = new THREE.Mesh(new THREE.PlaneGeometry(460, 170), new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, map: canvasTex(4, 512, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); HAUT.forEach((k, i) => q.addColorStop(.2 + i / (HAUT.length - 1) * .42, k)); c.fillStyle = q; c.fillRect(0, 0, w, h); }) })); voute.renderOrder = -9; g.add(voute);
    const points = (n, place, color, size) => { const p = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([...Array(n)].flatMap((_, i) => place(i)), 3)), new THREE.PointsMaterial({ color, size, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false })); p.frustumCulled = false; return p; }, etoiles = points(70, (i) => [(i * 61.8) % 230 - 115, 14 + (i * 23.7) % 50, 0], '#fff6dc', 2.2); etoiles.renderOrder = -8.4; g.add(etoiles);
    const lune = new THREE.Mesh(quads([[-15, -15, 15, 15, 0, ...dans(LIEUX3.lune)]]), mat(pres)); lune.renderOrder = -8.3; lune.frustumCulled = false; g.add(lune); const nuages = new THREE.Mesh(quads([[-74, 0, -32, 12.6, 0, ...dans(LIEUX3.n1)], [30, 9, 60, 17, 0, ...dans(LIEUX3.n3)], [96, -3, 138, 9.6, 0, ...dans(LIEUX3.n1, true)], [-128, 10, -100, 17.4, 0, ...dans(LIEUX3.n3, true)]]), mNuages); nuages.renderOrder = -8.2; nuages.frustumCulled = false; g.add(nuages);
    const terre = nappe(TERRE); terre.renderOrder = -8; g.add(terre); const KM = .074, LM = 2000 * KM, HM = 652 * KM, teints = [mLoin, mPres, mNuages, voute.material, terre.material, lune.material];
    let feux = [];
    return { g, loin, pres, charge() { loin.charge(); pres.charge(); },
      build(group, width) {
        const l = [], ou = []; feux = []; for (let x = -LM * 1.4, i = 0; x < width + LM * 1.2; x += LM, i++) { const m = i % 2; l.push([x, -1.6, x + LM, -1.6 + HM, 0, m ? 1 : 0, 0, m ? 0 : 1, 1]); ou.push([x, m]); } const fete = new THREE.Mesh(quads(l), mLoin); fete.position.set(0, SEA, -150); fete.renderOrder = -6; fete.frustumCulled = false; group.add(fete);
        for (const s of [0, 1]) { const a = 18, p = points(ou.length * a, (i) => { const [x, m] = ou[Math.floor(i / a)], t = (i % a + s * .5) / a * 6.2832, u = .642 + Math.cos(t) * .0795, v = 1 - (168 + Math.sin(t) * 122) / 500; return [x + LM * (m ? 1 - u : u), SEA - 1.6 + v * HM, -149.5]; }, s ? '#ffd9f2' : '#fff3b0', 3); p.renderOrder = -5.9; group.add(p); feux.push(p); } // les ampoules de la grande roue du fond, qui clignotent à tour de rôle
        for (const [z, k, pas, dec, o] of [[-78, .042, 74, 22, -5], [-42, .03, 83, 58, -4]]) { const b = []; let i = 0; for (let x = -(20 - z) * .62 - 30 + dec; x < width + (20 - z) * .62; x += pas * (.9 + (i * 37 % 11) / 40), i++) { const nom = (i + (o === -4 ? 1 : 0)) % 2 ? 'droite' : 'gauche', [, , w, h] = LIEUX3[nom], W2 = w * 1.28 * k / 2; b.push([x - W2, SEA - .3, x + W2, SEA - .3 + h * 1.28 * k, z, ...dans(LIEUX3[nom], i % 4 > 1)]); } const m = new THREE.Mesh(quads(b), mPres); m.renderOrder = o; m.frustumCulled = false; group.add(m); }
      },
      suit(x, y, T, calme) { voute.position.set(x, y + 21.5, -178); etoiles.position.set(x, y, -177); etoiles.material.opacity = calme ? .8 : .65 + Math.sin(T * 1.3) * .25; lune.position.set(x * .985 - 34, y + 31, -176); nuages.position.set(x * .97 + (calme ? 0 : Math.sin(T * .02) * 14), y + 21, -175); terre.position.set(x, SEA, 0); feux.forEach((f, i) => { f.material.opacity = calme ? .8 : .35 + .6 * (Math.floor(T * 1.6) % 2 === i); }); },
      nuit(l) { const k = .07 + .93 * l; for (const m of teints) m.color.setScalar(k); for (const f of feux) f.visible = l > .5; },
    };
  })();
  const suite = (group, x0, x1, l, h, y, z, m, o) => { const b = []; for (let x = x0, i = 0; x < x1; x += l, i++) b.push([x, y, x + l, y + h, z, i % 2 ? 1 : 0, 0, i % 2 ? 0 : 1, 1]); const q = new THREE.Mesh(quads(b), m); q.renderOrder = o; q.frustumCulled = false; group.add(q); }; // une image sur deux est retournée : les bords se rejoignent
  /* ---------- Volcan Grenadine : le soir rose, le volcan qui crache son sirop, puis des collines violettes plus près ---------- */
  const Grenadine = (() => {
    const g = new THREE.Group(), SOIR = '#e4b6bd', TERRE = ['#947098', '#87668e', '#7b5c82', '#7b5c82', '#76577e', '#6f5178', '#694b72'], loin = image('fond4.webp'), pres = image('fond4b.webp'), KM = .058, LM = 2000 * KM, HM = 1125 * KM; g.visible = false; all.add(g);
    const voute = new THREE.Mesh(new THREE.PlaneGeometry(460, 170), new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, color: SOIR })); voute.renderOrder = -9; g.add(voute); const terre = nappe(TERRE); terre.renderOrder = -8; g.add(terre);
    return { g, loin, pres, charge() { loin.charge(); pres.charge(); },
      build(group, width) { suite(group, -LM * 1.32, width + LM * 1.2, LM, HM, SEA - 12, -150, mat(loin), -6); const l = 2000 * .042; suite(group, -l * 1.6, width + l, l, 265 * .042, SEA - 8.6, -70, mat(pres), -5); },
      suit(x, y) { voute.position.set(x, y, -178); terre.position.set(x, SEA, 0); },
    };
  })();
  /* ---------- Jungle Tambour : la forêt du dessin, entière ; au-dessus, l'ombre des feuilles ; en bas, la brume ---------- */
  const Tambour = (() => {
    const g = new THREE.Group(), OMBRE = '#4d6c5b', TERRE = ['#c3d8c8', '#b4cdbb', '#a5c0ad', '#98b5a1', '#8ba79a', '#86a294', '#7f9b8c'], loin = image('fond5.webp'), KM = .058, LM = 2000 * KM, HM = 1125 * KM; g.visible = false; all.add(g);
    const voute = new THREE.Mesh(new THREE.PlaneGeometry(460, 170), new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, color: OMBRE })); voute.renderOrder = -9; g.add(voute); const terre = nappe(TERRE); terre.renderOrder = -8; g.add(terre);
    return { g, loin, charge() { loin.charge(); }, build(group, width) { suite(group, -LM * 1.32, width + LM * 1.2, LM, HM, SEA - 12, -150, mat(loin), -6); }, suit(x, y) { voute.position.set(x, y, -178); terre.position.set(x, SEA, 0); } };
  })();
  /* ---------- Planète Bonbon : tout l'espace du dessin, sans horizon. Il suit la caméra en hauteur : il est très loin. ---------- */
  const Sucrerie = (() => {
    const g = new THREE.Group(), loin = image('fond6.webp'), KM = .088, LM = 2000 * KM, HM = 1125 * KM, TONS = ['#a99fcf', '#b0a3d4', '#c4a8d6', '#d3add4', '#c0a6d6', '#b6a2d4']; let ciel = null; g.visible = false; all.add(g);
    const voute = new THREE.Mesh(new THREE.PlaneGeometry(460, 200), new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, map: canvasTex(4, 512, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); TONS.forEach((k, i) => q.addColorStop(.25 + i / (TONS.length - 1) * .5, k)); c.fillStyle = q; c.fillRect(0, 0, w, h); }) })); voute.renderOrder = -9; g.add(voute);
    return { g, loin, charge() { loin.charge(); }, build(group, width) { suite(group, -LM * 1.32, width + LM * 1.2, LM, HM, -HM / 2, -150, mat(loin), -6); ciel = group.children[group.children.length - 1]; }, suit(x, y) { voute.position.set(x, y, -178); if (ciel) ciel.position.y = y * .94 + 1; } };
  })();
  const AUTRES = { 6: Sucrerie, 2: Glacier, 3: Foraine, 4: Grenadine, 5: Tambour };
  function monde(n) { ici = n; plage.visible = n === 1; Glacier.g.visible = n === 2; Foraine.g.visible = n === 3; Grenadine.g.visible = n === 4; Tambour.g.visible = n === 5; Sucrerie.g.visible = n === 6; if (n === 6) Sucrerie.charge(); if (n === 2) Glacier.charge(); if (n === 3) { Foraine.charge(); Foraine.nuit(1); } if (n === 4) Grenadine.charge(); if (n === 5) Tambour.charge(); }
  function carte(x, T) { mer.position.set(x, -.75, 4); vagues.position.set(x, -.74, -88); traits.offset.set((x + T * .4) / (460 / 13), T * .006); }
  return { all, ready, planches: [planche, Glacier.monts, Glacier.rives, Foraine.loin, Foraine.pres, Grenadine.loin, Grenadine.pres, Tambour.loin, Sucrerie.loin], monde, nuit: Foraine.nuit, prepare() { Glacier.charge(); Foraine.charge(); Grenadine.charge(); Tambour.charge(); Sucrerie.charge(); }, build, suit, carte, SEA };
})();
