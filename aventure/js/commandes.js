/* Les commandes : joystick sous le pouce gauche, toute la partie droite pour sauter, clavier. Commandes.read() donne { x, up, down, jump, power }. */
'use strict';
const Commandes = (() => {
  const $ = (id) => document.getElementById(id), pad = $('pad'), stick = $('stick'), knob = stick.firstElementChild, zone = $('zone'), leap = $('saut'), power = $('pouvoir');
  const FULL = 26, EDGE = 40, keys = new Set(), at = { x: 0, y: 0 }; let finger = null, origin = null, thumb = null, trigger = null, tap = false, onPower = () => {}, onPause = () => {}, live = false, climb = false;
  const LEFT = ['ArrowLeft', 'KeyA'], RIGHT = ['ArrowRight', 'KeyD'], DOWN = ['ArrowDown', 'KeyS'], JUMP = ['Space', 'ArrowUp', 'KeyW'], any = (l) => l.some((k) => keys.has(k));

  const shoot = () => { tap = true; onPower(); }; // tap : même un appui très court compte
  function drop() { finger = null; at.x = at.y = 0; stick.style.cssText = ''; stick.classList.remove('on'); knob.style.transform = ''; }
  function drag(e) { // le socle suit le pouce s'il s'éloigne : on peut toujours repartir dans l'autre sens d'un petit geste
    const q = Vue.point(e); let dx = q[0] - origin[0], dy = q[1] - origin[1]; const l = Math.hypot(dx, dy);
    if (l > EDGE) { const m = (l - EDGE) / l; origin[0] += dx * m; origin[1] += dy * m; dx -= dx * m; dy -= dy * m; }
    stick.style.cssText = `left:${origin[0]}px;top:${origin[1]}px;bottom:auto`; knob.style.transform = `translate(${dx}px,${dy}px)`; const k = (v) => Math.abs(v) < 5 ? 0 : Math.max(-1, Math.min(1, v / FULL)); at.x = k(dx); at.y = k(dy);
  }
  pad.addEventListener('pointerdown', (e) => { finger = e.pointerId; origin = Vue.point(e); stick.classList.add('on'); drag(e); });
  addEventListener('pointermove', (e) => { if (e.pointerId === finger) drag(e); });
  const press = (e) => { thumb = e.pointerId; leap.classList.add('on'); }, lift = (e) => { if (e.pointerId === finger) drop(); if (e.pointerId === trigger) { trigger = null; power.classList.remove('on'); } if (e.pointerId === thumb) { thumb = null; leap.classList.remove('on'); } };
  zone.addEventListener('pointerdown', press); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, lift); // on écoute toute la page : un doigt perdu ne reste jamais appuyé
  power.addEventListener('pointerdown', (e) => { e.stopPropagation(); trigger = e.pointerId; power.classList.add('on'); shoot(); });
  for (const e of [pad, zone, power]) for (const n of ['touchstart', 'touchmove']) e.addEventListener(n, (t) => { if (t.cancelable) t.preventDefault(); }, { passive: false }); // ni défilement, ni loupe
  addEventListener('contextmenu', (e) => e.preventDefault());

  addEventListener('keydown', (e) => {
    if (e.code === 'Escape' || e.code === 'KeyP') { if (!e.repeat) onPause(); return; } if (!live) return; document.body.classList.add('clavier');
    if (e.code.startsWith('Shift')) { if (!e.repeat) { keys.add('Pouvoir'); shoot(); } return; } if ([...LEFT, ...RIGHT, ...DOWN, ...JUMP].includes(e.code)) { e.preventDefault(); keys.add(e.code); }
  });
  addEventListener('keyup', (e) => keys.delete(e.code.startsWith('Shift') ? 'Pouvoir' : e.code)); addEventListener('blur', () => release());
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') document.body.classList.remove('clavier'); }, true);
  function release() { keys.clear(); drop(); thumb = trigger = null; tap = false; power.classList.remove('on'); leap.classList.remove('on'); }

  return {
    read() {
      const kx = any(RIGHT) - any(LEFT), low = at.y > .75 && at.y > Math.abs(at.x) * 1.15, fire = tap || trigger !== null || keys.has('Pouvoir'); tap = false; // vers le bas : un geste net, pour ne pas plonger en courant
      return { x: kx || (low ? 0 : at.x), up: at.y < -.6 || (climb && keys.has('ArrowUp')) || (climb && keys.has('KeyW')), power: fire, down: any(DOWN) || low, jump: thumb !== null || (climb ? keys.has('Space') : any(JUMP)) }; // sur une corde ou un mât, la flèche du haut fait grimper
    },
    release, set climb(v) { climb = v; }, set live(v) { live = v; release(); }, set power(f) { onPower = f; }, set pause(f) { onPause = f; },
  };
})();
