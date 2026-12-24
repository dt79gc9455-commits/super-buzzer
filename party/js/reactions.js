/* Réactions en ligne : 6 visages de son pilote, montrés aux autres dans une bulle. Pas de texte.
   La vraie tête du pilote (Scene.heads, de face, 256 × 256) est repeinte : on couvre les yeux et la bouche, puis on dessine l'humeur. */
'use strict';
const Reactions = (() => {
  const $ = (id) => document.getElementById(id), S = Scene, P = window.ZP, MOODS = ['Content', 'Fâché', 'Mort de rire', 'Bravo', 'Surpris', 'Pleure'], WAIT = 2000, SHOW = 2400, KEY = 'zinzin-party-sans-reactions';
  // Repères sur chaque tête : yeux (écart au centre, hauteur, rayon), bouche (hauteur), couleurs du contour des yeux et de la bouche, trait.
  const HEAD = {
    rouki: { cx: 127.5, ex: 29.5, ey: 174, r: 17, my: 212, skin: '#ef8038', lip: '#fbeadb' }, bulo: { cx: 128, ex: 43.5, ey: 138, r: 21, my: 192, skin: '#79bb3c', lip: '#a9cc58', big: 1.7 },
    momo: { cx: 126, ex: 32.5, ey: 158, r: 15, my: 203, skin: '#26262c', lip: '#f5f3f1', line: '#fff', out: '#2a1a2e' }, pipa: { cx: 128, ex: 32.5, ey: 158, r: 20, my: 203, skin: '#f9bcc9', lip: '#fbd0d6' },
    grizou: { cx: 127.5, ex: 29.5, ey: 148, r: 17, my: 197, skin: '#87502f', lip: '#dcae80' }, kiki: { cx: 128, ex: 29.5, ey: 157, r: 21, my: 196, skin: '#f8dc68', lip: '#f8dc68', beak: true },
    lulu: { cx: 126, ex: 36, ey: 177, r: 19, my: 209, skin: '#8f66b8', lip: '#cdb0de' }, zed: { cx: 128, ex: 30, ey: 174, r: 18, my: 201, skin: '#13151b', lip: '#13151b', line: '#5ff0ff' },
  };
  const INK = '#2a1a2e', SIZE = 200, OX = 28, OY = 46, made = {}, images = [];

  function draw(c, img, h, mood) {
    const line = h.line || INK, out = h.out || line, eyes = [-1, 1].map((d) => [h.cx + d * h.ex, h.ey, d]), dot = (x, y, rx, ry = rx) => { c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); }, w = 17 * (h.big || 1), my = h.my;
    const stroke = (col, n, f) => { c.strokeStyle = col; c.lineWidth = n; c.lineCap = c.lineJoin = 'round'; c.beginPath(); f(); c.stroke(); }, hide = (x, y, rx, ry, col) => { c.save(); c.filter = 'blur(1.5px)'; c.fillStyle = col; dot(x, y, rx, ry); c.fill(); c.restore(); };
    const cover = () => { for (const [x, y] of eyes) hide(x, y, h.r + 3, h.r + 4, h.skin); }, coverMouth = () => { hide(h.cx, my, w * (h.big ? 1.75 : 1.35), h.big ? 21 : 11, h.lip); if (h.beak) { c.fillStyle = '#f39a1c'; c.strokeStyle = '#c46a08'; c.lineWidth = 2; c.beginPath(); c.moveTo(h.cx - 17, my - 13); c.quadraticCurveTo(h.cx, my - 32, h.cx + 17, my - 13); c.quadraticCurveTo(h.cx, my - 5, h.cx - 17, my - 13); c.fill(); c.stroke(); } };
    const round = (k, pupil, py = 0) => { for (const [x, y] of eyes) { c.fillStyle = '#fff'; dot(x, y, h.r * k, h.r * k * 1.08); c.fill(); c.strokeStyle = INK; c.lineWidth = 3.5; c.stroke(); c.fillStyle = INK; dot(x, y + py, pupil); c.fill(); c.fillStyle = '#fff'; dot(x - pupil * .3, y + py - pupil * .35, pupil * .32); c.fill(); } };
    const brows = (inY, outY, n = 7) => { for (const [x, y, d] of eyes) stroke(h.out ? INK : line, n, () => { c.moveTo(x - d * h.r * .95, y - h.r + inY); c.lineTo(x + d * h.r * .95, y - h.r + outY); }); };
    const mouth = (ry, col = '#6d1526') => { c.fillStyle = col; c.strokeStyle = out; c.lineWidth = 4; c.beginPath(); c.moveTo(h.cx - w, my - 6); c.quadraticCurveTo(h.cx, my - 1, h.cx + w, my - 6); c.bezierCurveTo(h.cx + w, my + ry * 1.5, h.cx - w, my + ry * 1.5, h.cx - w, my - 6); c.closePath(); c.fill(); c.stroke(); c.save(); c.clip(); c.fillStyle = '#ff7d8d'; dot(h.cx, my + ry * 1.15, w * .62, ry * .55); c.fill(); c.restore(); };
    const drop = (x, y, s, a = 0) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s); c.fillStyle = '#4fc3ff'; c.strokeStyle = '#1277b8'; c.lineWidth = 2 / s; c.beginPath(); c.moveTo(0, -13); c.bezierCurveTo(12, 3, 9, 12, 0, 12); c.bezierCurveTo(-9, 12, -12, 3, 0, -13); c.fill(); c.stroke(); c.restore(); };
    c.clearRect(0, 0, SIZE, SIZE); c.save(); c.translate(-OX, -OY); if (mood === 2) { c.translate(h.cx, 160); c.rotate(-.16); c.translate(-h.cx, -160); } c.drawImage(img, 0, 0, 256, 256);
    if (mood === 1) { cover(); coverMouth(); c.save(); c.globalCompositeOperation = 'source-atop'; const g = c.createLinearGradient(0, 80, 0, 215); g.addColorStop(0, 'rgba(230,20,20,.62)'); g.addColorStop(1, 'rgba(230,20,20,0)'); c.fillStyle = g; c.fillRect(0, 0, 256, 256); c.restore(); }
    if (mood === 0 || mood === 3) { cover(); for (const [x, y] of eyes) stroke(line, 6.5, () => c.arc(x, y + h.r * .5, h.r * .82, Math.PI * 1.1, Math.PI * 1.9)); coverMouth(); mouth(mood ? 13 : 9); for (const [x, y, d] of eyes) { c.fillStyle = 'rgba(255,80,110,.38)'; dot(x + d * 9, y + h.r + 11, 10, 6.5); c.fill(); } }
    if (mood === 1) { round(.92, h.r * .42, 2); for (const [x, y, d] of eyes) for (const col of [h.skin, 'rgba(230,20,20,.35)']) { c.save(); dot(x, y, h.r * .92, h.r); c.clip(); c.fillStyle = col; c.beginPath(); c.moveTo(x - d * h.r * 1.2, y - h.r * .1); c.lineTo(x + d * h.r * 1.25, y - h.r * .95); c.lineTo(x + d * h.r * 1.25, y - h.r * 1.5); c.lineTo(x - d * h.r * 1.2, y - h.r * 1.5); c.fill(); c.restore(); } brows(h.r * .95, h.r * .02, 9); stroke(out, 6, () => { c.moveTo(h.cx - w, my + 7); c.quadraticCurveTo(h.cx, my - 9, h.cx + w, my + 7); }); }
    if (mood === 2) { cover(); for (const [x, y, d] of eyes) stroke(line, 6.5, () => { c.moveTo(x + d * h.r * .75, y - h.r * .6); c.lineTo(x - d * h.r * .6, y + 1); c.lineTo(x + d * h.r * .75, y + h.r * .6); }); coverMouth(); mouth(19); for (const [x, y, d] of eyes) drop(x + d * (h.r + 8), y + 8, 1.05, d * -.7); }
    if (mood === 4) { cover(); round(1.22, h.r * .36); brows(-h.r * .62, -h.r * .5, 6); coverMouth(); c.fillStyle = '#6d1526'; c.strokeStyle = out; c.lineWidth = 4; dot(h.cx, my + 4, 9.5, 12.5); c.fill(); c.stroke(); }
    if (mood === 5) { cover(); round(1, h.r * .55, 3); brows(-h.r * .35, h.r * .3, 7); coverMouth(); stroke(out, 6, () => { c.moveTo(h.cx - w * .8, my + 8); c.quadraticCurveTo(h.cx, my - 8, h.cx + w * .8, my + 8); }); for (const [x, y, d] of eyes) { drop(x + d * 5, y + h.r + 7, 1.15); drop(x + d * 9, y + h.r + 29, .85); } }
    c.restore();
    if (mood === 3) for (const d of [-1, 1]) { // deux mains qui applaudissent
      c.save(); c.translate(100 + d * 20, 176); c.rotate(d * -.32); c.fillStyle = '#fff'; c.strokeStyle = INK; c.lineWidth = 4; c.beginPath(); c.roundRect(-15, -20, 30, 40, 13); c.fill(); c.stroke(); for (const x of [-5, 5]) { c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, -18); c.lineTo(x, -7); c.stroke(); } c.restore(); stroke('#ff9d00', 5, () => { for (const [a, b] of [[34, 150], [46, 168]]) { c.moveTo(100 + d * a, b); c.lineTo(100 + d * (a + 13), b - 9); } });
    }
  }
  function face(racer, mood) { // une image par visage, dessinée une seule fois
    const k = racer + '-' + mood; if (made[k]) return made[k]; const img = images[racer] = images[racer] || new Image(), c = document.createElement('canvas'), h = HEAD[RACERS[racer].id]; c.width = c.height = SIZE; c.setAttribute('role', 'img'); c.setAttribute('aria-label', MOODS[mood]);
    if (!img.src) img.src = S.heads[racer]; const go = () => draw(c.getContext('2d'), img, h, mood); if (img.complete && img.naturalWidth) go(); else img.addEventListener('load', go, { once: true }); return (made[k] = c);
  }
  const copy = (racer, mood) => { const src = face(racer, mood), c = document.createElement('canvas'), put = () => c.getContext('2d').drawImage(src, 0, 0); c.width = c.height = SIZE; c.setAttribute('role', 'img'); c.setAttribute('aria-label', MOODS[mood]); if (images[racer].complete && images[racer].naturalWidth) put(); else images[racer].addEventListener('load', put, { once: true }); return c; };

  /* ---------- Bulles ---------- */
  const app = $('app'), layer = $('bubbles'), box = $('react'), list = $('react-list'), now = () => performance.now(), bubbles = new Map(); let muted = false, until = 0, mine = -1; try { muted = !!localStorage.getItem(KEY); } catch (e) { /* stockage indisponible */ }
  const mini = () => document.querySelector('.mini'), place = () => (mini() ? (mini().dataset.phase === 'fin' ? 'fin' : null) : $('game').hidden ? null : 'plateau');
  function spot(id) { // au-dessus du pilote ; sur sa ligne quand un tableau est ouvert ; sous son nom s'il est hors de l'écran
    const inApp = (e) => { let x = e.offsetWidth / 2, y = e.offsetHeight / 2; for (let n = e; n && n !== app; n = n.offsetParent) { x += n.offsetLeft - n.scrollLeft; y += n.offsetTop - n.scrollTop; } return [x, y]; }, row = [...document.querySelectorAll('.mini tr[data-id], #card tr[data-id]')].find((r) => r.dataset.id === id && r.offsetParent);
    if (row) return [...inApp(row.querySelector('img')), 'ligne']; const [W, H] = S.size, k = S.stage ? S.stage.pilots && S.stage.pilots[id] : S.pilots.get(id);
    if (k) { const [x, y] = S.project(k.root.position, 3.1); if (x > 44 && x < W - 44 && y > 150 && y < H + 20) return [x, y, 'pilote']; } if (S.stage) return null;
    const li = document.querySelector(`#players li[data-id="${CSS.escape(id)}"]`); if (!li) return null; const [x] = inApp(li); return [x, li.offsetTop + li.offsetHeight + $('top').offsetTop + 6, 'nom'];
  }
  function show(id, mood) {
    if (!P.online || !P.shown[id] || !place()) return; if (bubbles.has(id)) bubbles.get(id).el.remove(); const el = document.createElement('div'); el.className = 'bubble'; Son.play('pop'); el.append(copy(P.shown[id].racer, mood)); layer.append(el); bubbles.set(id, { el, end: now() + SHOW }); frame();
  }
  function frame() {
    const side = [];
    for (const [id, b] of bubbles) { const at = now() < b.end && place() && P.online && spot(id); if (!at) { b.el.remove(); bubbles.delete(id); continue; } const [x, y, how] = at; b.el.dataset.how = how; b.el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; b.el.classList.toggle('bye', b.end - now() < 250); if (how !== 'ligne') side.push({ x, y, el: b.el }); else b.el.style.setProperty('--dx', '0px'); }
    side.sort((a, b) => a.x - b.x); const n = side.length; for (let k = 0; k < 6; k++) for (let i = 1; i < n; i++) { const a = side[i - 1], b = side[i], over = 86 - (b.x + (b.d || 0) - a.x - (a.d || 0)); if (over > 0 && Math.abs(a.y - b.y) < 90) { a.d = (a.d || 0) - over / 2; b.d = (b.d || 0) + over / 2; } } // pilotes côte à côte : les bulles s'écartent
    for (const o of side) o.el.style.setProperty('--dx', (o.d || 0).toFixed(1) + 'px');
  }
  (function loop() { if (bubbles.size) frame(); requestAnimationFrame(loop); })();

  /* ---------- Bouton et choix ---------- */
  const open = (v) => { list.hidden = !v; $('react-open').setAttribute('aria-expanded', String(v)); };
  function build() { const r = P.shown[P.me].racer; if (r === mine) return; mine = r; $('react-open').replaceChildren(copy(r, 0)); $('react-faces').replaceChildren(...MOODS.map((name, i) => { const b = document.createElement('button'); b.setAttribute('aria-label', name); b.append(copy(r, i)); b.onclick = () => send(i); return b; })); }
  function label() { $('react-mute').setAttribute('aria-pressed', String(muted)); $('react-mute').textContent = muted ? 'Voir les réactions' : 'Ne plus les voir'; }
  function send(i) { if (now() < until || !Net.live) return; until = now() + WAIT; Net.send({ t: 'react', k: i }); show(P.me, i); open(false); $('react-open').style.setProperty('--wait', WAIT + 'ms'); $('react-open').classList.remove('wait'); void $('react-open').offsetWidth; $('react-open').classList.add('wait'); $('react-open').disabled = true; setTimeout(() => { $('react-open').disabled = false; $('react-open').classList.remove('wait'); }, WAIT); }
  $('react-open').onclick = () => { build(); open(list.hidden); }; $('react-mute').onclick = () => { muted = !muted; try { if (muted) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY); } catch (e) { /* stockage indisponible */ } label(); if (muted) for (const [id, b] of bubbles) if (id !== P.me) b.end = 0; }; label();
  app.addEventListener('pointerdown', (e) => { if (!list.hidden && !box.contains(e.target)) open(false); });
  setInterval(() => { const c = !$('card').hidden, on = !!P.online && !!P.shown[P.me] && !!place() && (!c || !!document.querySelector('#card tr[data-id]')); if (box.hidden === on) { box.hidden = !on; if (on) build(); else open(false); } }, 120);
  Net.on.react = (m) => { if (!muted && MOODS[m.k] && m.id !== P.me) show(m.id, m.k); };
  return { MOODS, face, show, send, get muted() { return muted; } };
})();
