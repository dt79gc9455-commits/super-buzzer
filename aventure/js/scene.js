/* L'image de Zinzin Aventure : décor de plage et de neige, terrain, caméra de côté, poussière. Ne connaît pas les règles.
   1 case = 1 unité ; le personnage marche dans le plan z = 0. */
'use strict';
const Vue = (() => {
  const $ = (id) => document.getElementById(id), app = $('app'), view = $('view'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas: view, antialias: true, powerPreference: 'high-performance' }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const FOV = 28, WIDE = 16, HIGH = 7.5, FRONT = .85, BACK = -2.7, SEA = Fond.SEA, scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 1, 400); scene.fog = new THREE.Fog('#d9f1ea', 45, 190); scene.background = new THREE.Color('#f4f2df');
  const hemi = new THREE.HemisphereLight('#eefaff', '#f0c896', 1.7); scene.add(hemi); const sun = new THREE.DirectionalLight('#fff2d2', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 13, bottom: -13, near: 1, far: 50 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03; scene.add(sun, sun.target);
  let W = 1, H = 1, turned = false, sharp = 2, dist = 20, T = 0, base = HIGH;

  /* ---------- Écran : toujours en paysage. Téléphone tenu droit : #tourne invite à le tourner ; si sa rotation est bloquée, le jeu est couché dans la page ---------- */
  function resize() {
    turned = matchMedia('(pointer: coarse)').matches && innerHeight > innerWidth; app.classList.toggle('turn', turned); W = turned ? innerHeight : innerWidth; H = turned ? innerWidth : innerHeight;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, sharp)); renderer.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); base = Math.max(HIGH, WIDE / cam.aspect); dist = base / 2 / Math.tan(FOV * Math.PI / 360);
  }
  let heard = () => {}; addEventListener('resize', () => { const was = turned; resize(); if (turned !== was) heard(turned); }); resize();
  const point = (e) => (turned ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY]);

  /* ---------- Ciel, mer et îles au loin ---------- */
  scene.add(Fond.all); // js/fond.js

  /* ---------- Le terrain, d'après les caractères du niveau ---------- */
  const LOOKS = { '#': ['#ffe3a1', '#f7c96f'], '+': ['#d9a05c', '#b9773a'], '*': ['#e9fdff', '#a9e6f2'], '>': ['#5b5566', '#ffd23f'], '<': ['#5b5566', '#ffd23f'], '%': ['#c98236', '#a3601f'] };
  const strata = (base, light, dark, pale, deep) => canvasTex(512, 512, (c, w, h) => { // la roche : couches et galets
    c.fillStyle = base; c.fillRect(0, 0, w, h); for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? light : dark; c.beginPath(); c.moveTo(0, k * 128 + 30); for (let x = 0; x <= w; x += 16) c.lineTo(x, k * 128 + 30 + Math.sin(x / w * 12.566 + k * 2) * 11); for (let x = w; x >= 0; x -= 16) c.lineTo(x, k * 128 + 78 + Math.sin(x / w * 6.283 + k) * 13); c.fill(); }
    for (let i = 0; i < 26; i++) { const x = 24 + (i * 173) % (w - 48), y = 20 + (i * 89) % (h - 40), r = 6 + (i * 7) % 12; c.fillStyle = i % 3 ? pale : deep; c.beginPath(); c.ellipse(x, y, r * 1.35, r, .3, 0, 6.3); c.fill(); }
  }, true);
  const earth = strata('#ef9468', 'rgba(255,190,140,.34)', 'rgba(190,84,58,.2)', 'rgba(255,214,170,.55)', 'rgba(160,66,48,.3)'), crypt = strata('#6b5bb5', 'rgba(150,130,225,.3)', 'rgba(50,40,110,.3)', 'rgba(170,150,240,.4)', 'rgba(40,30,95,.35)');
  const hull = canvasTex(512, 512, (c, w, h) => { // les planches de la coque, avec leurs clous
    for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? '#a8653a' : '#b87343'; c.fillRect(0, k * 128, w, 128); c.fillStyle = 'rgba(70,32,20,.55)'; c.fillRect(0, k * 128, w, 7); c.fillRect((k * 197 + 90) % w, k * 128, 6, 128); c.strokeStyle = 'rgba(90,45,24,.35)'; c.lineWidth = 4; for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(0, k * 128 + 34 + i * 30); c.bezierCurveTo(w * .3, k * 128 + 22 + i * 32, w * .7, k * 128 + 46 + i * 28, w, k * 128 + 34 + i * 30); c.stroke(); } c.fillStyle = '#ffd98a'; for (const d of [-16, 18]) { c.beginPath(); c.arc((k * 197 + 93 + d + w) % w, k * 128 + 64, 7, 0, 7); c.fill(); } }
  }, true);
  const brique = canvasTex(512, 512, (c, w, h) => { // les murs du fort : des briques de sable
    c.fillStyle = '#d98b52'; c.fillRect(0, 0, w, h); for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { const x = i * 128 + (j % 2) * 64, y = j * 64; c.fillStyle = ['#efb374', '#f3bd80', '#e8a868'][(i * 5 + j * 3 + 9) % 3]; c.beginPath(); c.roundRect(x + 4, y + 4, 120, 56, 12); c.fill(); c.fillStyle = 'rgba(255,240,200,.4)'; c.fillRect(x + 16, y + 9, 90, 6); c.fillStyle = 'rgba(150,80,40,.25)'; for (const k of [0, 1, 2]) { c.beginPath(); c.arc(x + 24 + k * 34 + j % 3 * 5, y + 28 + (k * 13 + i * 7 + 14) % 22, 3.5, 0, 7); c.fill(); } }
  }, true);
  /* Glacier Menthe : roche bleu menthe sous la neige, glace de la crevasse, briques de glace du palais */
  const givre = strata('#5fb6c6', 'rgba(190,240,240,.4)', 'rgba(32,110,140,.24)', 'rgba(220,252,250,.55)', 'rgba(30,100,130,.28)'), crevasse = strata('#2f6fb0', 'rgba(120,200,240,.3)', 'rgba(16,40,100,.32)', 'rgba(150,220,250,.4)', 'rgba(12,34,90,.35)');
  const palais = canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#3f8fbf'; c.fillRect(0, 0, w, h); for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) { const x = i * 256 + (j % 2) * 128, y = j * 128; c.fillStyle = ['#78c6e2', '#86d0e8', '#6bbbdb'][(i * 5 + j * 3 + 9) % 3]; c.beginPath(); c.roundRect(x + 6, y + 6, 244, 116, 18); c.fill(); c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.roundRect(x + 24, y + 16, 150, 11, 5); c.fill(); c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 5; c.beginPath(); c.moveTo(x + 50, y + 96); c.lineTo(x + 92, y + 50); c.moveTo(x + 82, y + 98); c.lineTo(x + 108, y + 70); c.stroke(); } }, true);
  const GARDE = new Set([earth, crypt, hull, brique, givre, crevasse, palais, ...Fond.planches]); let froid = false;
  const verglas = new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 130, specular: '#ffffff', emissive: '#1d5f86', emissiveIntensity: .25 }); // la glace qui glisse : bleue et brillante, jamais blanche comme la neige
  let level = null, movers = [], palms = [], cave = false, high = 0;
  const plank = (len, deep, h, a, b) => [...Array(Math.max(1, Math.round(len * 2)))].map((_, i, l) => [G.round(len / l.length - .04, h, deep, .05), i % 2 ? a : b, [-len / 2 + (i + .5) * len / l.length, -h / 2, 0]]);
  function vide() { // enlève le décor en place ; renvoie le nouveau, vide
    if (level) { scene.remove(level); level.traverse((o) => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) if (m.map && !GARDE.has(m.map)) m.map.dispose(); }); } level = new THREE.Group(); movers = []; palms = []; scene.add(level); return level;
  }
  function ciel(grotte, neige = false) { cave = grotte; froid = neige; Fond.monde(neige ? 2 : 1); Fond.all.visible = !cave; const nuit = neige ? '#123a66' : '#2b1d3f'; scene.background.set(cave ? nuit : neige ? '#dcece6' : '#f4f2df'); scene.fog.color.set(cave ? nuit : neige ? '#cfe6e6' : '#d9f1ea'); hemi.intensity = cave ? 1.25 : neige ? 1.45 : 1.7; hemi.groundColor.set(neige ? '#b9d3e2' : cave ? '#8a6cc0' : '#f0c896'); sun.color.set(neige ? '#fff6e8' : '#fff2d2'); }
  /* Une cabine du téléphérique : un plancher où l'on marche, un dossier, et un bras derrière, accroché au câble. */
  function cabine(m) {
    const w = m.w, g = new THREE.Group(), R = '#e8433c', B = '#fff6e4', corps = new THREE.Mesh(bake([[G.round(w, .34, 2.1, .1), R, [0, -.17, 0]], [G.round(w - .1, .1, 2.14, .04), '#ffd23f', [0, -.05, 0]], [G.round(w - .3, .2, 1.7, .08), '#a32a2c', [0, -.4, 0]], [G.round(w, .3, .16, .06), R, [0, 1.5, -.98]], ...[-1, 0, 1].map((d) => [G.round(.18, 1.5, .16, .05), R, [d * (w / 2 - .12), .75, -.98]]), [G.round(w - .2, .5, .1, .04), B, [0, .28, -.98]], [G.round(.26, 2.3, .2, .06), '#5d6b7d', [0, 2.4, -1.15]], [G.cyl(.34, .34, .3, 20), '#ffd23f', [0, 3.5, -1.15], [Math.PI / 2, 0, 0]], [G.cyl(.12, .12, .36, 12), '#5d6b7d', [0, 3.5, -1.15], [Math.PI / 2, 0, 0]]]), PAINT()), cable = new THREE.Mesh(G.cyl(.06, .06, 40, 6), new THREE.MeshLambertMaterial({ color: '#4d5968' })); corps.castShadow = corps.receiveShadow = true; cable.position.set(.3, 23.5, -1.15); g.add(corps, cable); return g;
  }
  function build(def, world) {
    vide(); ciel(def.theme === 'grotte' || def.theme === 'crevasse', ['neige', 'crevasse', 'palais'].includes(def.theme)); high = world.h; const top = froid ? cave ? ['#d3efff', '#8cc4ec'] : ['#ffffff', '#d5eff2'] : cave ? ['#c9b3f2', '#9a7fd6'] : LOOKS['#'], looks = { ...LOOKS, '#': top, ...(froid ? { '*': ['#6fd6f7', '#38b4e4'] } : {}) };
    const roc = { pos: [], nor: [], uv: [] }, bois = { pos: [], nor: [], uv: [] }; let into = roc; const quad = (p, n, flat) => { const { pos, nor, uv } = into; for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...p[i]); nor.push(...n); uv.push(...(flat ? [p[i][2] / 4, p[i][1] / 4] : [p[i][0] / 4, p[i][1] / 4])); } };
    const char = (x, y) => (world.rows[world.h - 1 - y] || '')[x] || '.', T1 = (x, y) => { const t = world.tile(x, y); return t && (t.crate || t.drum || t.door || t.gate || t.mast || t.weak || t.fele || t.froid) ? undefined : t; }, /* caisses, tambours, portes, vannes, mâts et planches : dessinés par objets.js */ full = (x, y) => { const t = T1(x, y); return !!t && !!t.solid; }, some = (x, y) => { const t = T1(x, y); return !!t && !t.over; }, tops = [], bake1 = (parts, mat) => { const m = new THREE.Mesh(bake(parts), mat || PAINT()); m.castShadow = m.receiveShadow = true; level.add(m); return m; };
    for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w; x++) {
      const t = T1(x, y); if (!t || t.over) continue; const [l, r] = t.h || [1, 1], lo = y ? y : -1; into = char(x, y) === '+' ? bois : roc;
      quad([[x, lo, FRONT], [x + 1, lo, FRONT], [x + 1, y + r, FRONT], [x, y + l, FRONT]], [0, 0, 1]);
      if (l && !some(x - 1, y)) quad([[x, lo, BACK], [x, lo, FRONT], [x, y + l, FRONT], [x, y + l, BACK]], [-1, 0, 0], true); if (r && !some(x + 1, y)) quad([[x + 1, lo, FRONT], [x + 1, lo, BACK], [x + 1, y + r, BACK], [x + 1, y + r, FRONT]], [1, 0, 0], true);
      if (y && !some(x, y - 1)) quad([[x, y, BACK], [x + 1, y, BACK], [x + 1, y, FRONT], [x, y, FRONT]], [0, -1, 0]);
    }
    into = roc; if (cave) { const w = world.w, h = world.h, M = 14, z = FRONT; for (const [a, b, c, d] of [[-M, 0, -M, h + M], [w, w + M, -M, h + M], [0, w, -M, -1], [0, w, h, h + M]]) quad([[a, c, z], [b, c, z], [b, d, z], [a, d, z]], [0, 0, 1]); quad([[0, 0, BACK], [w, 0, BACK], [w, h, BACK], [0, h, BACK]], [0, 0, 1]); } // la grotte est creusée dans la roche
    for (const [d, map] of [[roc, froid ? cave ? crevasse : def.theme === 'palais' ? palais : givre : cave ? crypt : def.theme === 'fort' ? brique : earth], [bois, hull]]) if (d.pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(d.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(d.uv, 2)); const body = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map })); body.castShadow = body.receiveShadow = true; level.add(body); }

    // Dessus : une dalle de sable par morceau plat, avec un bord en vagues ; une dalle penchée par pente
    const deep = FRONT - BACK, mid = (FRONT + BACK) / 2, caps = [], lisse = [];
    const lip = (len, color) => { const s = new THREE.Shape(), n = Math.max(1, Math.round(len * 1.25)), d = len / n; s.moveTo(-len / 2, 0); s.lineTo(len / 2, 0); s.lineTo(len / 2, -.36); for (let i = n; i-- > 0;) s.quadraticCurveTo(-len / 2 + (i + .5) * d, -.36 - (i % 2 ? .34 : .5), -len / 2 + i * d, -.36); s.closePath(); return [new THREE.ShapeGeometry(s, 5), color]; };
    const reflets = (x, y, a) => { for (const [d, z, w] of [[-.25, .35, .09], [0, .1, .16], [.42, -.7, .07]]) lisse.push([G.box(w, .012, .85), '#e9fbff', [x + d * Math.cos(a), y + d * Math.sin(a), z], [0, -.5, a]]); }; // traits clairs : la glace se reconnaît sans sa couleur
    for (let y = 0; y < world.h; y++) for (let x = 0; x < world.w;) {
      const c = char(x, y), t = T1(x, y);
      if (t && t.solid && !some(x, y + 1) && !(cave && y === world.h - 1)) { let e = x + 1; while (char(e, y) === c && full(e, y) && !some(e, y + 1)) e++; const len = e - x, [a, b] = looks[c] || top, ou = froid && c === '*' ? lisse : caps; tops.push({ x, y: y + 1, len, c }); ou.push([G.round(len + .08, .34, deep + .16, .1), a, [x + len / 2, y + .83, mid]]); const [f, k] = lip(len, b); ou.push([f, k, [x + len / 2, y + .8, FRONT + .03]]); if (ou === lisse) for (let q = .7; q < len - .3; q += 1.7) reflets(x + q, y + 1.004, 0); x = e; continue; }
      if (t && t.h) { const [l, r] = t.h, len = Math.hypot(1, r - l), a = Math.atan2(r - l, 1), g2 = froid && world.glace, ou = g2 ? lisse : caps, tt = g2 ? looks['*'] : top; if (g2 && x % 2) reflets(x + .5, y + (l + r) / 2 + .004, a); ou.push([G.round(len + .16, .34, deep + .16, .1), tt[0], [x + .5 + Math.sin(a) * .17, y + (l + r) / 2 - Math.cos(a) * .17, mid], [0, 0, a]]); const [f, k] = lip(len + .02, tt[1]); ou.push([f, k, [x + .5, y + (l + r) / 2 - .2, FRONT + .03], [0, 0, a]]); }
      if (t && t.over) { let e = x + 1; while (char(e, y) === c) e++; const len = e - x; caps.push(...plank(len, 1.9, .22, '#c98a4b', '#dba262').map(([a, b, p]) => [a, b, [p[0] + x + len / 2, p[1] + y + 1, -.35]]), ...[-1, 1].map((d) => [G.round(.16, .5, 1.5, .05), '#9a6231', [x + len / 2 + d * (len / 2 - .35), y + .62, -.35]])); x = e; continue; }
      x++;
    }
    if (caps.length) bake1(caps); if (lisse.length) bake1(lisse, verglas).castShadow = false;

    // Plantes sur les grands plats, toujours derrière le chemin
    const put = (geo, x, y, z, k, turn = 0) => { const m = new THREE.Mesh(geo, plant); m.position.set(x, y, z); m.scale.setScalar(k); m.rotation.y = turn; m.castShadow = true; level.add(m); return m; }, plant = PAINT(), crystal = bake([[G.cone(.22, 1.3, 5), '#7df0e6', [0, .6, 0]], [G.cone(.16, .9, 5), '#b58cff', [.28, .4, .1], [0, 0, -.35]], [G.cone(.15, .8, 5), '#ff9be0', [-.26, .36, .1], [0, 0, .4]]]), pin = froid && SCENERY.pine(), bonhomme = froid && SCENERY.snowman(), glacons = froid && SCENERY.ice(), cristal = froid && bake([[G.cone(.22, 1.3, 5), '#bff2ff', [0, .6, 0]], [G.cone(.16, .9, 5), '#7fd4ff', [.28, .4, .1], [0, 0, -.35]], [G.cone(.15, .8, 5), '#e6fbff', [-.26, .36, .1], [0, 0, .4]]]), palm = SCENERY.palm(), fern = SCENERY.fern(), rock = SCENERY.rock(), para = SCENERY.parasol(), busy = (x, y) => [-1, 0, 1].some((d) => /[LKGTXpmbrijHJA-F|=hQVgy!asd]/.test(char(Math.floor(x) + d, y))), bare = (x) => !(def.signs || []).some((s) => Math.abs(s[0] - x) < 2.4);
    for (const { x, y, len, c } of tops) if (c === '#' && len >= 5) for (let i = 1.5, n = Math.round(x * 7 + y); i < len - 1; i += 3.1 + (n % 3) * .7, n += 5) { const at = x + i, k = n % 6; if (!bare(at) || busy(at, y) || some(Math.floor(at), y + 3)) continue; if (froid) { if (cave) put(cristal, at, y, -1.9, .7 + (n % 3) * .25, n); else if (def.theme === 'palais') put(glacons, at, y - .1, -2.05, .34 + (n % 3) * .05, n); else if (k < 4) put(pin, at, y - .15, -2, .3 + (n % 4) * .05, n); else if (k === 4) put(bonhomme, at, y - .06, -1.9, .38, .35); else put(glacons, at, y - .1, -2, .36, n); continue; } if (cave) { put(crystal, at, y, -1.9, .7 + (n % 3) * .25, n); continue; } if (k < 2) palms.push(put(palm, at, y - .1, -2, .5 + (n % 4) * .05, n)); else if (k < 4) put(fern, at, y, -1.9, .42, n); else if (k === 4) put(rock, at, y - .12, -1.9, .42, n); else put(para, at, y - .05, -2, .62, n); }

    // Panneaux
    for (const [x, y, text] of def.signs || []) {
      const map = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#e9b36b'; c.fillRect(0, 0, w, h); c.strokeStyle = '#a86c33'; c.lineWidth = 20; c.strokeRect(0, 0, w, h); c.fillStyle = '#3a2130'; c.textAlign = 'center'; c.textBaseline = 'middle'; let px = 118; do { c.font = `600 ${px}px Fredoka, sans-serif`; px -= 6; } while (c.measureText(text).width > w - 90); c.fillText(text, w / 2, h / 2 + 6); });
      const s = new THREE.Mesh(new THREE.BoxGeometry(3.9, .98, .12), [0, 0, 0, 0, 1, 0].map((f) => new THREE.MeshLambertMaterial(f ? { map } : { color: '#a86c33' }))); s.position.set(x, y + 2.75, -1.7); s.castShadow = true; level.add(s); put(bake([-1, 1].map((d) => [G.cyl(.09, .1, 2.6, 8), '#a86c33', [d * 1.35, 1.3, 0]])), x, y, -1.82, 1);
    }

    // Plateformes mobiles : un radeau rayé, avec deux bouées
    for (const m of world.movers) { if (m.cabine) { const r = cabine(m); level.add(r); movers.push({ m, r }); continue; } const r = new THREE.Mesh(bake([...plank(m.w, 1.9, .3, '#22a7b8', '#fff3da'), ...[-1, 1].map((d) => [G.tor(.34, .15, 20), '#ff6a3d', [d * (m.w / 2 - .5), -.5, .1], [Math.PI / 2, 0, 0]])]), PAINT()); r.castShadow = r.receiveShadow = true; level.add(r); movers.push({ m, r }); }

    snap = true; if (cave) return;

    if (def.theme === 'fort' || froid && def.theme === 'palais') { const TT = def.theme === 'fort' ? ['#f7c96f', '#ffe3a1', '#e98a4e', '#f0c07c', '#f4c988', '#eab673', '#f7cf8e', '#fff0c8', '#7a4030'] : ['#dff6ff', '#ffffff', '#3d9fd0', '#8fd3ea', '#a3dcee', '#7fc8e4', '#c4ecf8', '#fff3b0', '#2f6f9f']; // derrière : les remparts et les tours d'un immense château de sable
      const tour = (h, r, c) => [[G.cyl(r, r * 1.12, h, 22), c, [0, h / 2, 0]], [G.cyl(r * 1.16, r * 1.1, .5, 22), TT[0], [0, h, 0]], ...[...Array(8)].map((_, i) => [G.round(.5, .6, .4, .08), TT[1], [Math.cos(i * .785) * r * 1.02, h + .5, Math.sin(i * .785) * r * 1.02], [0, -i * .785 + 1.57, 0]]), [G.cone(r * .95, r * 1.7, 20), TT[2], [0, h + r * .85 + .3, 0]], [G.cyl(.05, .05, 1.8, 6), '#9a6231', [0, h + r * 1.7 + 1, 0]], [G.box(1.1, .6, .05), '#8d48c9', [.58, h + r * 1.7 + 1.55, 0]], ...[.35, .68].map((k) => [G.round(.5, .9, .3, .14), TT[8], [0, h * k, r * 1.03]]), [G.sph(.22, 12, 8), froid ? '#ffffff' : '#ff9be0', [r * .6, h * .5, r * .8], [0, 0, 0], [1, 1, .5]]];
      const A = bake(tour(9, 1.7, TT[3])), B = bake(tour(13, 2.2, TT[4])), mur = bake([[G.round(13, 5.5, 1.4, .1), TT[5], [0, 2.75, 0]], ...[...Array(9)].map((_, i) => [G.round(.8, .8, 1.4, .1), TT[6], [-6 + i * 1.5, 5.8, 0]]), ...[-3.5, 0, 3.5].map((x) => [G.sph(.35, 14, 8), TT[7], [x, 3.4, .7], [0, 0, 0], [1, 1, .4]])]), sable = PAINT();
      for (let x = -4, i = 0; x < world.w + 12; x += 13, i++) { const put3 = (geo, dx, z) => { const m = new THREE.Mesh(geo, sable); m.position.set(x + dx, 0, z); level.add(m); }; put3(mur, 6.5, -11); put3(i % 2 ? A : B, 0, -10.5); }
    }
    Fond.build(level, world.w);
  }

  /* ---------- Poussière et éclaboussures ---------- */
  const N = 70, dust = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshLambertMaterial({ transparent: true, opacity: .9 }), N), grains = [...Array(N)].map(() => ({ life: 0 })), M = new THREE.Matrix4(), tint = new THREE.Color(); dust.frustumCulled = false; let next = 0; for (let i = 0; i < N; i++) dust.setColorAt(i, tint.set('#fff')); scene.add(dust);
  function puff(x, y, n = 6, { color = froid ? '#ffffff' : '#fff1cf', force = 2.2, up = 1.6, size = .17, side = 0 } = {}) { for (let i = 0; i < n; i++) { const a = (i + .5) / n * 2 - 1; Object.assign(grains[next], { life: 1, x: x + a * .3, y: y + .08, z: .35 + (i % 3) * .2, vx: a * force + side, vy: up * (.5 + (i * 7 % 5) / 5), size: size * (.7 + (i * 3 % 4) / 5), fall: up > 4 ? 14 : 2 }); dust.setColorAt(next, tint.set(color)); next = (next + 1) % N; } dust.instanceColor.needsUpdate = true; }
  function blow(dt) { for (let i = 0; i < N; i++) { const g = grains[i]; if (g.life > 0) { g.life -= dt * (g.fall > 5 ? 1.4 : 2.6); g.x += g.vx * dt; g.y += g.vy * dt; g.vx *= Math.exp(-3 * dt); g.vy -= g.fall * dt; } const s = g.life > 0 ? g.size * Math.sin(Math.min(1, g.life * 1.1) * 2.4 + .4) : 0; M.makeScale(s, s, s).setPosition(g.x || 0, g.y || 0, g.z || 0); dust.setMatrixAt(i, M); } dust.instanceMatrix.needsUpdate = true; }

  /* ---------- Caméra : un peu en avant, et stable pendant les petits sauts ---------- */
  const eye = { x: 0, y: 4, ahead: 2 }; let floor = 2, snap = true;
  let quake = 0, arene = null, big = 1; // arene : pendant un combat, la caméra recule et montre toute la salle
  function follow(dt, x, y, s, wide) {
    const fuit = !!s.boule && !s.boule.fin; big += ((arene ? Math.max(1, 10.8 / base) : fuit ? 1.22 : 1) - big) * (snap ? 1 : 1 - Math.exp(-2.5 * dt)); const tall = base * big, far = dist * big;
    if (s.ground || s.wall || s.cling || s.bubble > 0 || s.swim || s.rope !== null || s.pole !== null) floor = s.cling === 2 ? y - 2 : s.bubble > 0 || s.swim || s.rope !== null ? y - 1 : y; else if (y < floor) floor = y; else if (y > floor + 3.4) floor = y - 3.4; // en l'air, on garde la hauteur du sol quitté
    const k = (r) => snap ? 1 : 1 - Math.exp(-r * dt), want = fuit ? -1.4 : Math.abs(s.vx) > 2 ? Math.sign(s.vx) * 2.6 : s.dir * 1.2; eye.ahead += (want - eye.ahead) * k(2.2); const half = tall * cam.aspect / 2;
    const edge = cave ? .5 : 2, lo = half - edge, hi = wide - half + edge; eye.x += ((lo > hi ? wide / 2 : Math.max(lo, Math.min(hi, x + eye.ahead))) - eye.x) * k(9); eye.y += (Math.max(tall / 2 - .7, floor + tall * .27) - eye.y) * k(s.ground ? 5 : 7); snap = false;
    eye.y = Math.max(Math.min(eye.y, Math.max(tall / 2 - .7, y + tall / 2 - 1)), y + 2.1 - tall / 2); // montée ou chute rapide : jamais hors de l'image
    if (arene) { const a = arene.x0 + half - .6, b = arene.x1 - half + 4, m = arene.machine, but = m === undefined ? a > b ? (arene.x0 + arene.x1) / 2 : Math.max(a, Math.min(b, x)) : m > (arene.x0 + arene.x1) / 2 ? Math.min(m + 4.6 - half, x + half - 1.6) : Math.max(m - 4.4 + half, x - half + 1.6); eye.x += (but - eye.x) * k(m === undefined ? 5 : 3); eye.y += (arene.y - 1.5 + tall / 2 - eye.y) * k(9); }
    if (cave) eye.y = Math.max(tall / 2 - .7, Math.min(high - tall / 2 + .5, eye.y));
    quake = Math.max(0, quake - dt); const q = quake ? Math.sin(T * 60) * .07 * Math.min(1, quake) : 0; cam.position.set(eye.x, eye.y + 1.3 + q, far); cam.lookAt(eye.x, eye.y, 0); sun.target.position.set(eye.x, eye.y, 0); sun.position.set(eye.x - 6, eye.y + 17, 11);
    Fond.suit(eye.x, eye.y, T, calm);
  }

  /* draw : dt, perso (avec sa place interpolée), état du joueur, k = part du pas en cours */
  /* plan : la carte des mondes, vue d'en haut ; la caméra va où on lui dit */
  function plan(dt, x, z, near = 1) {
    T += dt; if (!calm) palms.forEach((p, i) => { p.rotation.z = Math.sin(T * 1.1 + i) * .03; }); const d = Math.max(1, 24 / (base * cam.aspect * 1.12)) * near; cam.position.set(x, 13.5 * d, z + 21 * d); cam.lookAt(x, .8, z); eye.x = x; eye.y = 4; sun.target.position.set(x, 0, 0); sun.position.set(x - 8, 19, 12); Fond.carte(x, T); blow(dt); renderer.render(scene, cam); snap = true;
  }
  let slow = 0, part = 1; function draw(dt, x, y, s, k, wide) {
    part = k;    T += dt; for (const { m, r } of movers) r.position.set(m.x + m.w / 2 - m.dx * (1 - k), m.y - m.dy * (1 - k), -.35); if (!calm) palms.forEach((p, i) => { p.rotation.z = Math.sin(T * 1.1 + i) * .03; }); follow(dt, x, y, s, wide); blow(dt); renderer.render(scene, cam);
    slow = dt > .026 ? slow + 1 : Math.max(0, slow - 1); if (slow > 90 && sharp > 1) { sharp -= .5; slow = 0; resize(); } // téléphone à la peine : image un peu moins fine
  }
  return { get level() { return level; }, get eye() { return eye; }, get part() { return part; }, get size() { return [W, H]; }, get tall() { return base * big; }, scene, camera: cam, info: renderer.info, build, vide, ciel, plan, sway(m) { palms.push(m); return m; }, draw, puff, point, resize, SEA, cut() { snap = true; }, shake(s) { quake = s; }, set arene(d) { arene = d; }, set onturn(f) { heard = f; }, get turned() { return turned; } };
})();
