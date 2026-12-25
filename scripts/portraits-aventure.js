/* Les portraits de la page « Choisis ton Zinzin » de Zinzin Aventure, photographiés sur les personnages du jeu : aventure/img/zinzins.webp (8 côte à côte, dans l'ordre d'ORDRE).
   À relancer seulement si un personnage change : node scripts/portraits-aventure.js (il faut Playwright). */
const http = require('http'), fs = require('fs'), path = require('path'), { chromium } = require('playwright'), R = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html;charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.png': 'image/png' }, ORDRE = ['rouki', 'bulo', 'momo', 'lulu', 'grizou', 'kiki', 'zed', 'pipa'], L = 150, H = 240;
(async () => {
  const s = http.createServer((q, a) => { let u = q.url.split('?')[0]; if (u.endsWith('/')) u += 'index.html'; fs.readFile(path.join(R, path.normalize(u)), (e, b) => { a.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(u)] || 'application/octet-stream' }); a.end(b); }); }); await new Promise((r) => s.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage(); await p.goto(`http://127.0.0.1:${s.address().port}/aventure/`); await p.waitForFunction(() => window.JEU, null, { timeout: 60000 });
  const url = await p.evaluate(({ ORDRE, L, H }) => {
    const c = document.createElement('canvas'), r = new THREE.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(L * 2, H * 2, false); const out = document.createElement('canvas'); out.width = L * ORDRE.length; out.height = H; const x = out.getContext('2d'); x.imageSmoothingQuality = 'high';
    ORDRE.forEach((id, i) => { const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(24, L / H, .1, 50), q = makePerso(RACERS.find((z) => z.id === id)); scene.add(new THREE.HemisphereLight('#ffffff', '#c9b8d6', 1.9)); const sun = new THREE.DirectionalLight('#fff3dc', 2.2); sun.position.set(3, 6, 6); scene.add(sun, q.root); for (let k = 0; k < 60; k++) q.update(1 / 60, { state: 'attente', vx: 0, vy: 0, dir: .55, wall: 0, slope: 0 }, 0, 0);
      const box = new THREE.Box3().setFromObject(q.root), y = (box.min.y + box.max.y) / 2, h = Math.max(box.max.y - box.min.y, (box.max.x - box.min.x) * H / L); cam.position.set(0, y + .25, h * 1.08 / 2 / Math.tan(12 * Math.PI / 180) + .5); cam.lookAt((box.min.x + box.max.x) / 2, y, 0); r.render(scene, cam); x.drawImage(c, i * L, 0, L, H); });
    return out.toDataURL('image/webp', .9);
  }, { ORDRE, L, H });
  const f = path.join(R, 'aventure/img/zinzins.webp'); fs.writeFileSync(f, Buffer.from(url.split(',')[1], 'base64')); console.log(f, Math.round(fs.statSync(f).size / 1024) + ' Ko'); await b.close(); s.close();
})();
