/* Le fond de Plage Mangue, d'après le dessin : ciel, mer, et des îles et des nuages posés à des distances différentes.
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
  const all = new THREE.Group(); let nuages = [];

  /* La planche : une image vide tant que la vraie n'est pas là. */
  const vide = document.createElement('canvas'); vide.width = vide.height = 1; const planche = new THREE.Texture(vide); planche.colorSpace = THREE.SRGBColorSpace; planche.generateMipmaps = true; planche.anisotropy = 4;
  const ready = new Promise((ok) => { const i = new Image(); i.onload = () => { planche.dispose(); planche.image = i; planche.needsUpdate = true; ok(true); }; i.onerror = () => ok(false); i.src = SRC + 'fond1.webp'; });
  const encre = new THREE.MeshBasicMaterial({ map: planche, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });

  /* Ciel : un dégradé qui reste calé sur l'horizon. */
  const dome = new THREE.Mesh(new THREE.PlaneGeometry(460, 170), new THREE.MeshBasicMaterial({ fog: false, depthWrite: false, map: canvasTex(4, 512, (c, w, h) => { const g = c.createLinearGradient(0, 0, 0, h); CIEL.forEach((k, i) => g.addColorStop(.36 + i / (CIEL.length - 1) * .27, k)); c.fillStyle = g; c.fillRect(0, 0, w, h); }) })); dome.renderOrder = -9; all.add(dome);

  /* Mer : la couleur du dessin selon la distance, puis de longues vagues claires. */
  const mer = (() => { const n = 26, pos = [], col = [], idx = [], c = new THREE.Color(), a = new THREE.Color(), b = new THREE.Color(); for (let i = 0; i <= n; i++) { const D = 11 * Math.pow(212 / 11, i / n), k = Math.min(.999, 18.85 / D) * (MER.length - 1), j = Math.floor(k); c.copy(a.set(MER[j])).lerp(b.set(MER[Math.min(MER.length - 1, j + 1)]), k - j); for (const x of [-230, 230]) { pos.push(x, 0, 20 - D); col.push(c.r, c.g, c.b); } if (i) { const q = i * 2; idx.push(q - 2, q - 1, q, q - 1, q + 1, q); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: .96, depthWrite: false, side: THREE.DoubleSide })); })(); mer.renderOrder = -8; all.add(mer);
  const traits = canvasTex(1024, 1024, (c, w, h) => { c.clearRect(0, 0, w, h); for (let i = 0; i < 30; i++) { const x = (i * 389) % w, y = 30 + (i * 233) % (h - 60), l = 150 + (i * 97) % 260, e = 5 + (i * 5) % 9, up = i % 2 ? 1 : -1; c.fillStyle = `rgba(255,255,255,${(.3 + (i % 4) * .1).toFixed(2)})`; for (const o of [0, -w]) { c.beginPath(); c.moveTo(x + o, y); c.bezierCurveTo(x + o + l * .3, y - 26 * up, x + o + l * .65, y + 20 * up, x + o + l, y); c.bezierCurveTo(x + o + l * .65, y + 20 * up + e, x + o + l * .3, y - 26 * up + e, x + o, y); c.fill(); } } }, true); traits.repeat.set(13, 6);
  const vagues = new THREE.Mesh(new THREE.PlaneGeometry(460, 211), new THREE.MeshBasicMaterial({ map: traits, transparent: true, depthWrite: false, fog: false })); vagues.rotation.x = -Math.PI / 2; vagues.renderOrder = -7; all.add(vagues);

  /* Les îles d'un niveau : un seul objet par plan. */
  const carton = (into, nom, x, y, z, k) => { const [u, v, w, h, eau] = PLACES[nom], W2 = w * k / 2, b = y - eau * k, t = b + h * k, U = [u / L, (u + w) / L], V = [1 - (v + h) / H, 1 - v / H], n = into.pos.length / 3; into.pos.push(x - W2, b, z, x + W2, b, z, x + W2, t, z, x - W2, t, z); into.uv.push(U[0], V[0], U[1], V[0], U[1], V[1], U[0], V[1]); into.idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  function build(group, width) {
    nuages = []; PLANS.forEach((P, r) => { const d = { pos: [], uv: [], idx: [] }, marge = 20 - P.z; let i = 0; for (let x = -marge * .62; x < width + marge * .62; x += P.pas * (.86 + (i * 37 % 11) / 38), i++) { const nom = P.suite[i % P.suite.length]; if (nom) carton(d, nom, x, P.y ? P.y[i % P.y.length] : SEA, P.z - (i % 3) * 1.5, P.k * (1 + (i * 29 % 7) / 26)); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2)); g.setIndex(d.idx); const m = new THREE.Mesh(g, encre); m.renderOrder = -6 + r; m.frustumCulled = false; group.add(m); if (P.vent) nuages.push({ m, P }); });
  }
  /* x, y : ce que regarde la caméra. Le ciel suit la hauteur, pour que l'horizon reste à sa place. */
  function suit(x, y, T, calme) { dome.position.set(x, y + 21.5, -178); mer.position.set(x, SEA, 0); vagues.position.set(x, SEA + .012, -96); traits.offset.set((x + T * .4) / (460 / 13), T * .006); for (const { m, P } of nuages) { m.position.y = y * .9; m.position.x = x * .3 - (calme ? 0 : Math.sin(T * .02) * P.vent * 12); } }
  function carte(x, T) { mer.position.set(x, -.75, 4); vagues.position.set(x, -.74, -88); traits.offset.set((x + T * .4) / (460 / 13), T * .006); }
  return { all, ready, planche, build, suit, carte, SEA };
})();
