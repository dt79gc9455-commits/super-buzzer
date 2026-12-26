/* La grille des niveaux, pour construire : une ligne par case, les coordonnées, et le caractère de chaque case. */
'use strict';
const Grille = (() => {
  let canvas = null, on = false; const v = new THREE.Vector3();
  const at = (x, y) => { v.set(x, y, 0).project(Vue.camera); const [w, h] = Vue.size; return [(v.x + 1) / 2 * w, (1 - v.y) / 2 * h]; };
  function show(k) { on = k; if (on && !canvas) { canvas = document.createElement('canvas'); canvas.id = 'grille'; document.getElementById('view').after(canvas); } if (canvas) canvas.hidden = !on; }
  function draw(world) {
    if (!on) return; const [w, h] = Vue.size, r = Math.min(2, devicePixelRatio || 1); if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { canvas.width = Math.round(w * r); canvas.height = Math.round(h * r); }
    const c = canvas.getContext('2d'), e = Vue.eye; c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h); const x0 = Math.max(0, Math.floor(e.x - 12)), x1 = Math.min(world.w, Math.ceil(e.x + 12)), y0 = Math.max(0, Math.floor(e.y - 7)), y1 = Math.min(world.h, Math.ceil(e.y + 7)); c.textAlign = 'center'; c.textBaseline = 'middle';
    const line = (a, b, big) => { c.strokeStyle = big ? 'rgba(42,26,46,.75)' : 'rgba(42,26,46,.25)'; c.lineWidth = big ? 1.6 : 1; c.beginPath(); c.moveTo(...at(...a)); c.lineTo(...at(...b)); c.stroke(); };
    for (let x = x0; x <= x1; x++) line([x, y0], [x, y1], x % 5 === 0); for (let y = y0; y <= y1; y++) line([x0, y], [x1, y], y % 5 === 0);
    c.font = '600 12px Fredoka, sans-serif'; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = world.rows[world.h - 1 - y][x]; if (k === '.' || k === '#') continue; const [a, b] = at(x + .5, y + .5); c.lineWidth = 3; c.strokeStyle = '#fff'; c.strokeText(k, a, b); c.fillStyle = '#2a1a2e'; c.fillText(k, a, b); }
    c.fillStyle = '#d01f28'; c.strokeStyle = '#fff'; c.lineWidth = 3; const tag = (t, x, y) => { c.strokeText(t, x, y); c.fillText(t, x, y); }; for (let x = Math.ceil(x0 / 5) * 5; x <= x1; x += 5) tag(x, at(x, 0)[0], h - 10); for (let y = y0; y <= y1; y += 1) { const b = at(0, y)[1]; if (b > 70 && b < h - 20) tag(y, w / 2 - 100, b); }
  }
  return { show, draw, get on() { return on; } };
})();
