/* Combien de Crabes ? Des crabes traversent la plage. On compte les rouges, puis on choisit le bon nombre. 3 manches.
   Règles en haut (testées dans Node), image en bas. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/commun')); else (root.ZPMinis = root.ZPMinis || {}).crabes = factory(root.ZPCommun);
})(typeof self !== 'undefined' ? self : this, function (U) {
  'use strict';
  const WAVE = [[4, 7, 0, 4.4], [6, 9, 4, 5], [8, 13, 7, 5.6]], LOOK = 8, HALF = 9.5, GOOD = { tranquille: [.7, .5, .3], sport: [.88, .7, .5], zinzin: [.97, .88, .72] }; // rouges au moins, au plus, bleus, vitesse
  const CFG = {
    rounds: 3, ask: 6, show: 2.8, look: () => LOOK,
    make(r, m) { const [a, b, blue, v] = WAVE[m], n = a + Math.floor(r() * (b - a + 1)), all = U.mix([...Array(n).fill(1), ...Array(blue).fill(0)], r), len = all.length, crabs = all.map((red, i) => { const s = v * (.9 + r() * .3), end = LOOK - .4 - HALF * 2 / s; return { red, at: .3 + (i + r() * .8) / len * Math.max(.5, end - .3), s, z: -3.4 + (i * 3 + Math.floor(r() * 2)) % 8 * .95, dir: r() < .5 ? -1 : 1 }; }), c = Math.floor(r() * 4), low = Math.max(1, n - c); return { n, crabs, l: [0, 1, 2, 3].map((i) => low + i), c: n - low }; },
    plan: (q, level, r, m) => ({ at: 1 + r() * 2.6, c: r() < GOOD[level][m] ? q.c : U.clamp(q.c + (r() < .5 ? -1 : 1), 0, 3) === q.c ? (q.c + 1) % 4 : U.clamp(q.c + 1, 0, 3) === q.c ? q.c - 1 : q.c + 1 }), points: U.quick((q, c) => q.c === c),
  };
  class Sim extends U.Rounds { constructor(o) { super(o, CFG); } }

  /* ---------- Image ---------- */
  const COLORS = ['#e8262c', '#2f7df0', '#ffc21f', '#2fae4e'], SIGNS = ['●', '▲', '■', '★'];
  const crab = (c, dark) => [[G.sph(.46, 18, 12), c, [0, .42, 0], [0, 0, 0], [1.25, .72, .95]], ...[-1, 1].flatMap((d) => [[G.sph(.2, 12, 8), c, [d * .72, .62, .28], [0, 0, 0], [1, .8, .8]], [G.cone(.13, .26, 6), dark, [d * .8, .82, .32]], [G.cyl(.045, .045, .3, 6), dark, [d * .18, .82, .24]], [G.sph(.13, 10, 8), '#fff', [d * .18, .98, .26]], [G.sph(.065, 8, 6), '#111', [d * .18, .99, .37]], ...[0, 1, 2].map((i) => [G.cap(.05, .34), dark, [d * .62, .2, -.22 + i * .2], [0, 0, d * .8]])])];
  function view(sim, st) {
    const d = U.decor(st, { sky: '#8fdcf2', ground: '#35bfe0', props: [['palm', -10.5, -6, 1.1], ['palm', 10.8, -6.2, 1.2], ['parasol', -5.4, -6.8, .9], ['parasol', 5, -7, 1], ['rock', 0, -7.6, .7]] }), n = sim.ids.length;
    d.solid([[G.cyl(1, 1.05, .9, 60), '#f7dc97', [0, -.46, 0], [0, 0, 0], [16, 1, 8.6]], [G.cyl(1, 1.04, .3, 60), '#c8f3f2', [0, -.8, 0], [0, 0, 0], [17, 1, 9.6]]]); d.flat(40, 8, { color: '#efd08a' }, 0, .012, -.4);
    const geo = [bake([...crab('#2f8bff', '#1550ad'), /* une coquille : rouge et bleu se distinguent aussi par la forme */ [G.sph(.44, 16, 12), '#fff3dc', [0, 1.02, -.2], [0, 0, 0], [1, 1.05, 1]], [G.tor(.36, .06, 20), '#8a6bd8', [0, 1, -.2], [1.2, 0, 0]], [G.tor(.26, .055, 18), '#8a6bd8', [0, 1.28, -.2], [1.2, 0, 0]], [G.cone(.14, .3, 8), '#fff3dc', [0, 1.55, -.2]]]), bake(crab('#ff3b2f', '#a81712'))]; let crabs = [], shown = -1; const box = document.createElement('div'); box.className = 'choix'; st.host.replaceChildren(box); let drawn = '';
    return {
      camera: { look: [0, .9, -1], tilt: .72, halfW: 8, halfH: 4.9 }, pick(point, e) { const b = e.target.closest('[data-pick]'); return b ? Number(b.dataset.pick) : null; },
      event(e) { if (e.t === 'pick' && e.id === st.me) st.beat(1); if (e.t !== 'show') return; for (const id of sim.ids) { const p = sim.points(id, e.m); st.float(id, p ? `+${p}` : 'Raté !', !p); if (id === st.me) { if (p) { st.beat(2); setTimeout(() => st.beat(3), 130); } else st.beat(0, true); } } },
      update(dt, T) {
        const m = sim.round, q = sim.qs[m], look = sim.kind === 'look', end = sim.kind === 'end', picks = sim.picks[m], mine = picks[st.me]; if (shown !== m) { shown = m; for (const c of crabs) st.scene.remove(c); crabs = q.crabs.map((c) => d.add(new THREE.Mesh(geo[c.red], d.mat))); }
        let k = 0; crabs.forEach((o, i) => { const c = q.crabs[i], x = c.dir * (-HALF + (sim.k - c.at) * c.s); if (end) { o.visible = !!c.red; if (c.red) { const j = k++, w = Math.min(1.35, 13 / q.n); o.position.set((j - (q.n - 1) / 2) * w, Math.abs(Math.sin(T * 7 + j)) * .15, -.6); o.rotation.set(0, 0, 0); } return; } o.visible = look && Math.abs(x) <= HALF + .5; o.position.set(x, Math.abs(Math.sin(T * 16 + i)) * .07, c.z); o.rotation.set(0, 0, Math.sin(T * 16 + i) * .07); });
        const key = [m, sim.kind, mine && mine.c].join(); if (key !== drawn) { drawn = key; box.innerHTML = look ? '' : `<p class="q">${end ? `Il y avait ${q.n} crabes rouges !` : 'Combien de crabes rouges ?'}</p><div class="a nombres">${q.l.map((v, i) => `<div data-pick="${i}" style="--c:${COLORS[i]}" class="${end ? (i === q.c ? 'ok' : 'no') : mine ? (mine.c === i ? 'mine' : 'off') : ''}"><i>${SIGNS[i]}</i><span>${v}</span>${end ? sim.ids.filter((id) => (picks[id] || {}).c === i).map((id) => `<img src="${st.info[id].face}" alt="">`).join('') : ''}</div>`).join('')}</div>`; }
        sim.ids.forEach((id, i) => { const good = end && picks[id] && picks[id].c === q.c; st.place(id, (i - (n - 1) / 2) * 3, good ? Math.abs(Math.sin(T * 9)) * .4 : 0, -5, 0, 0, false); st.pilots[id].hands(...(good ? U.HANDS.up : U.HANDS.run(Math.sin(T * 3 + i)))); st.pilots[id].head.rotation.y = look ? Math.sin(T * 2.2 + i) * .4 : 0; });
        st.hint(look ? (m ? 'Seulement les ROUGES !' : 'Compte les crabes rouges !') : '');
      },
    };
  }
  return { id: 'crabes', legal: U.Rounds.legal, name: 'Combien de Crabes ?', pick: true, verb: 'touche le bon nombre', keys: '1, 2, 3 ou 4', stick: false, unit: (n) => `${n} point${n > 1 ? 's' : ''}`, left: (sim) => (sim.kind === 'ask' ? Math.max(0, Math.ceil(CFG.ask - sim.k)) : null), rules: ['Compte les crabes rouges qui passent.', 'Les bleus à coquille ne comptent pas !', 'Touche le bon nombre, vite.'], Sim, view };
});
