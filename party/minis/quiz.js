/* Quiz Éclair : 3 questions, 10 secondes chacune. Bonne réponse : 100 points, et jusqu'à 50 de plus si on est rapide. De 2 à 4 joueurs.
   En haut : les règles, testées dans Node. En bas : l'image.
   En ligne : chaque appareil date la réponse de son joueur ; le serveur décide de la fin de chaque question (événement « end »). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../js/questions')); else (root.ZPMinis = root.ZPMinis || {}).quiz = factory(root.ZPQuestions);
})(typeof self !== 'undefined' ? self : this, function (BANK) {
  'use strict';
  const ROUNDS = 3, INTRO = 1, ASK = 10, SHOW = 3.4;
  const BOTS = { tranquille: .4, sport: .6, zinzin: .8 }; // part de bonnes réponses ; ils répondent entre 4 et 8 s
  const random = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

  class Sim {
    constructor({ ids, seed = 1, bots = {}, mine = ids }) {
      this.ids = ids; this.bots = bots; this.mine = mine; this.t = 0; this.k = 0; this.round = 0; this.kind = 'intro'; this.net = ''; this.stop = {}; this.finished = false; this.time = ROUNDS * (INTRO + ASK + .5 + SHOW);
      const r = random(seed), used = new Set(); this.qs = []; while (this.qs.length < ROUNDS) { // trois thèmes différents
        const [th, q, a, w1, w2, w3, about] = BANK.list[Math.floor(r() * BANK.list.length)]; if (used.has(th)) continue; used.add(th); const l = [a, w1, w2, w3]; for (let i = 3; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } this.qs.push({ theme: BANK.themes[th], about: about || BANK.themes[th], q, l, c: l.indexOf(a) });
      }
      this.picks = this.qs.map(() => ({})); this.plan = Object.fromEntries(ids.map((id, i) => { const b = random(seed * 31 + i * 7919 + 5); return [id, this.qs.map((q) => ({ at: 4 + b() * 4, good: b(), c: (q.c + 1 + Math.floor(b() * 3)) % 4 }))]; }));
    }
    get over() { return this.finished; }
    answered(id) { return !!this.picks[this.round][id]; }
    good(id, m) { const p = this.picks[m][id]; return !!p && p.c === this.qs[m].c; }
    points(id, m) { return this.good(id, m) ? 100 + Math.round(50 * (1 - this.picks[m][id].at / ASK)) : 0; }
    closed(m) { return m < this.round || (m === this.round && this.kind === 'end'); }
    step(dt, inputs = {}) {
      const ev = []; if (this.over) return ev; this.t += dt; this.k += dt; const m = this.round;
      if (this.kind === 'intro' && this.k >= INTRO) { this.kind = 'ask'; this.k = 0; }
      else if (this.kind === 'ask') {
        if (this.k < ASK) for (const id of this.mine) if (!this.answered(id)) {
          let c = (inputs[id] || {}).pick; if (this.bots[id]) { const b = this.plan[id][m]; c = this.k >= b.at ? (b.good < BOTS[this.bots[id]] ? this.qs[m].c : b.c) : null; }
          if (Number.isInteger(c) && c >= 0 && c < 4) { const e = { t: 'pick', id, m, c, at: Math.round(this.k * 1000) / 1000 }; this.apply(e); ev.push(e); }
        }
        if (this.last === undefined && this.ids.every((id) => this.answered(id))) this.last = this.k;
        if (this.net !== 'ami' && this.stop[m] === undefined && (this.k >= ASK + .5 || this.k >= this.last + .5)) { const e = { t: 'end', m, at: this.t + (this.net ? .3 : 0) }; this.apply(e); ev.push(e); }
        if (this.t >= this.stop[m]) { this.kind = 'end'; this.k = this.t - this.stop[m]; this.last = undefined; ev.push({ t: 'show', m }); }
      } else if (this.kind === 'end' && this.k >= SHOW) { if (m + 1 >= ROUNDS) this.finished = true; else { this.round++; this.kind = 'intro'; this.k = 0; } }
      return ev;
    }
    apply(e) { if (e.t === 'end') { if (this.stop[e.m] === undefined) this.stop[e.m] = e.at; } else if (e.t === 'pick' && this.picks[e.m] && !this.picks[e.m][e.id]) this.picks[e.m][e.id] = { c: e.c, at: e.at }; }
    score(id) { let s = 0; this.qs.forEach((_, m) => { if (this.closed(m)) s += this.points(id, m); }); return s; } // jamais avant la fin de la question : ce serait un indice
    result() { return { scores: Object.fromEntries(this.ids.map((id) => [id, this.qs.reduce((s, _, m) => s + this.points(id, m), 0)])) }; }
    pose() { return {}; }
    setPose() { /* personne ne bouge */ }
  }

  /* ---------- Image : un plateau de télé en plein air. Question et réponses en vrai texte, par-dessus. ---------- */
  const COLORS = ['#e8262c', '#2f7df0', '#ffc21f', '#2fae4e'], SIGNS = ['●', '▲', '■', '★'], esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
  function view(sim, st) {
    const { scene } = st, mat = MATTE(), add = (m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; scene.add(m); return m; }, n = sim.ids.length, PX = (i) => (i - (n - 1) / 2) * (n > 2 ? 3.1 : 5); scene.background = new THREE.Color('#ff8f3f');
    const rays = canvasTex(1024, 512, (c) => { c.fillStyle = '#ff9d42'; c.fillRect(0, 0, 1024, 512); c.fillStyle = '#ffb560'; for (let i = 0; i < 18; i += 2) { const a = i * Math.PI / 9; c.beginPath(); c.moveTo(512, 400); c.arc(512, 400, 900, a, a + Math.PI / 9); c.fill(); } }), wall = add(new THREE.Mesh(new THREE.PlaneGeometry(44, 22), new THREE.MeshBasicMaterial({ map: rays })), 0, 5, -6.5); wall.castShadow = false;
    const floor = add(new THREE.Mesh(new THREE.PlaneGeometry(60, 30), new THREE.MeshLambertMaterial({ color: '#7a3fc4' })), 0, -.02, 0); floor.rotation.x = -Math.PI / 2; floor.castShadow = false;
    const parts = [[G.round(17, .5, 5.4, .2), '#5a2a9c', [0, .1, -.6]], [G.round(17.2, .14, 5.6, .06), '#ffd23f', [0, .38, -.6]]]; for (const s of [-1, 1]) { parts.push([G.cyl(.3, .36, 9, 14), '#ffd23f', [s * 9.6, 4, -4]], [G.cyl(.32, .37, .8, 14), '#e8262c', [s * 9.6, 2, -4]], [G.cyl(.32, .37, .8, 14), '#e8262c', [s * 9.6, 5, -4]]); }
    for (let i = 0; i < 17; i++) parts.push([G.sph(.17, 10, 8), i % 2 ? '#fff6d8' : '#ffd23f', [-8 + i, .2, 2.2]]); add(new THREE.Mesh(bake(parts), mat));
    const lamps = {}; sim.ids.forEach((id, i) => { const c = st.info[id].kart; add(new THREE.Mesh(bake([[G.round(2.1, 1.15, .9, .18), c, [0, 1, 1.25]], [G.round(2.3, .16, 1.1, .06), '#fff6e2', [0, 1.62, 1.25]], [G.cyl(.4, .46, .14, 20), '#2a1a2e', [0, 1.74, 1.25]]]), mat), PX(i)); const l = lamps[id] = add(new THREE.Mesh(G.sph(.34, 18, 12), new THREE.MeshLambertMaterial({ color: '#9aa0ab', emissive: '#000' })), PX(i), 1.8, 1.25); l.scale.y = .7; });
    // Le texte
    const box = document.createElement('div'); box.className = 'quiz'; st.host.replaceChildren(box); let drawn = ''; const hit = {}; for (const id of sim.ids) hit[id] = 9;
    const draw = () => {
      const m = sim.round, q = sim.qs[m], mine = sim.picks[m][st.me], end = sim.kind === 'end', key = [m, sim.kind, mine && mine.c].join(); if (key === drawn) return; drawn = key;
      if (sim.kind === 'intro') { box.innerHTML = `<p class="q"><small>Question ${m + 1} sur ${ROUNDS}</small>${esc(q.theme)}</p>`; return; }
      box.innerHTML = `<p class="q"><small>${esc(q.about)}</small>${esc(q.q)}</p><div class="a">${q.l.map((t, i) => { const who = end ? sim.ids.filter((id) => (sim.picks[m][id] || {}).c === i) : []; return `<div data-pick="${i}" style="--c:${COLORS[i]}" class="${end ? (i === q.c ? 'ok' : 'no') : mine ? (mine.c === i ? 'mine' : 'off') : ''}"><i>${end ? (i === q.c ? '✔' : '✘') : SIGNS[i]}</i><span>${esc(t)}</span>${who.map((id) => `<img src="${st.info[id].face}" alt="${esc(st.info[id].name)}">`).join('')}</div>`; }).join('')}</div>`;
    };
    return {
      camera: { look: [0, 2.2, 0], tilt: .16, halfW: 8, halfH: 4.6 },
      pick(point, e) { const b = e.target.closest('[data-pick]'); return b ? Number(b.dataset.pick) : null; },
      event(e) {
        if (e.t === 'pick') { hit[e.id] = 0; if (e.id === st.me) st.beat(1); }
        if (e.t === 'show') { for (const id of sim.ids) { const p = sim.points(id, e.m); st.float(id, p ? `+${p}` : '0', !p); if (p) st.burst(st.pilots[id].root.position, 12); } if (sim.ids.includes(st.me)) { if (sim.good(st.me, e.m)) { st.beat(2); setTimeout(() => st.beat(3), 130); } else st.beat(0, true); } }
      },
      update(dt, T) {
        draw(); const m = sim.round, end = sim.kind === 'end';
        for (const [i, id] of sim.ids.entries()) { const h = (hit[id] += dt), a = sim.answered(id), good = end && sim.good(id, m); st.place(id, PX(i), .45 + (good ? Math.abs(Math.sin(T * 9)) * .4 : 0), -.1, 0, 0, false); st.pilots[id].hands(...(good ? [[-.6, 1.95, .2], [.6, 1.95, .2]] : [[-.3, 1.3, .8], [.12, 1.42 - Math.max(0, 1 - h * 5) * .12, .95]])); st.pilots[id].head.rotation.set(end && !good ? .3 : 0, 0, sim.kind === 'ask' && !a ? Math.sin(T * 2.4 + i) * .12 : 0); const c = end ? (good ? '#37e05c' : '#ff3b30') : a ? '#ffd23f' : null; lamps[id].material.color.set(c || '#9aa0ab'); lamps[id].material.emissive.set(c || '#000').multiplyScalar(c ? .6 : 0); st.tag(id, sim.kind === 'ask' && a ? 'Prêt' : ''); }
        st.hint('');
      },
    };
  }
  // Contrôle du serveur : une seule réponse, à la bonne question, à une heure déjà passée.
  function legal(sim, id, e, x = 1) { return e.t === 'pick' && e.m === sim.round && sim.kind !== 'end' && !sim.answered(id) && Number.isInteger(e.c) && e.c >= 0 && e.c < 4 && Number.isFinite(e.at) && e.at >= 0 && e.at <= ASK + .05 && e.at <= (sim.kind === 'ask' ? sim.k : sim.k - INTRO) + .6 * x ? { t: 'pick', id, m: e.m, c: e.c, at: e.at } : null; }
  return { id: 'quiz', legal, name: 'Quiz Éclair', pick: true, verb: 'touche ta réponse', keys: '1, 2, 3 ou 4', stick: false, unit: (n) => `${n} point${n > 1 ? 's' : ''}`, left: (sim) => (sim.kind === 'ask' ? Math.max(0, Math.ceil(ASK - sim.k)) : null),
    rules: ['3 questions, 10 secondes chacune.', 'Bonne réponse : 100 points.', 'Plus tu es rapide, plus tu gagnes !'], credit: 'Questions : OpenQuizzDB (CC BY-SA 4.0) et Wikidata.', Sim, view, BOTS };
});
