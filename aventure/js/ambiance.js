/* Ce que l'on entend, et quand : l'air du moment, et le bruitage de chaque événement du jeu. Le son lui-même : js/sons.js. */
'use strict';
const Ambiance = (() => {
  const AIRS = ['plage', 'glacier', 'foire', 'volcan', 'jungle', 'bonbon'], GAMME = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], monde = (id) => AIRS[+String(id)[0] - 1] || 'plage';
  let suite = 0, quand = 0, T = 0, bpm = 0, niveau = '';

  /* L'air qui convient à ce moment du jeu */
  function choix(g) {
    if (g.done) return g.done.ami && g.level.id === '6-F' ? 'fin' : 'reussi'; const c = g.combat; if (c && c.etat !== 'dort') return c.won || c.etat === 'fuite' || c.etat === 'fini' ? null : c.def.machine === 'cuillere' ? 'final' : 'combat';
    return g.room !== 'principale' ? 'grotte' : g.level.boss ? 'forteresse' : monde(g.level.id);
  }
  function suivre(g, playing, dt) { // g : null quand rien n'est à l'écran
    if (!g) { Sons.air(null); return; }
    T += dt; Sons.passe(dt); Sons.bas = !playing && !g.done; Sons.eau = !!g.p.swim && !g.done; if (niveau !== g) { niveau = g; bpm = 0; suite = 0; }
    let nom = choix(g); const W = g.world, z = W.rythmes.length ? W.rythmes.find((q) => g.p.x >= q.x0 && g.p.x < q.x1) || (bpm ? null : W.rythmes[0]) : null; if (z) bpm = z.bpm;
    if (nom === 'grotte' && W.rythmes.length) nom = 'jungle'; const rythme = nom && W.rythmes.length && (nom === 'jungle' || nom === 'forteresse');
    if (rythme && bpm && bpm !== ZAirs.AIRS[nom].bpm) nom += '@' + bpm;
    Sons.air(nom, { vite: nom === 'final' ? 2 ** (Math.min(2, g.combat.hits) / 12) : 1, de: rythme ? W.tick / 60 : null }); // le dernier combat accélère à chaque coup reçu par le baron
    if (rythme && playing) Sons.cale(W.tick / 60);
  }
  /* Au départ d'un niveau : tout ce qu'il faudra est fabriqué d'avance */
  const depart = (l) => { Sons.joue('niveau'); Sons.prepare(l.boss ? 'forteresse' : monde(l.id), ...(l.boss ? [l.boss.machine === 'cuillere' ? 'final' : 'combat', l.id === '6-F' ? 'fin' : 'reussi'] : ['grotte', 'reussi']), ...(ZAventure.World && (l.rythmes || []).filter((q) => q.bpm !== 100).map((q) => (l.boss ? 'forteresse@' : 'jungle@') + q.bpm))); };
  const page = (nom, neuf) => // l'accueil, la carte
    { Sons.bas = Sons.eau = false; Sons.retient(0); Sons.air(nom, { neuf }); };

  const SIMPLES = { // un événement, un bruitage
    saut: 'saut', double: 'double', mur: 'mur', vrille: 'vrille', plongeon: 'plongeon', tete: 'tete', clochette: 'clochette', coeur: 'coeur', lanterne: 'lanterne', trou: 'trou', perdu: 'perdu', toboggan: 'toboggan', bouton: 'bouton', craque: 'craque', fele: 'craque', ruee: 'ruee', goutte: 'goutte', colle: 'miel', bulle: 'bulle', eclate: 'eclate', balle: 'balle', rebond: 'rebond', plonge: 'plonge', brasse: 'brasse', corde: 'corde', mat: 'corde', crue: 'crue', aie: 'aie', brise: 'caisse',
  };
  function evenement(e, g) {
    if (e.t === 'piece') { suite = T - quand < 1.1 ? Math.min(GAMME.length - 1, suite + 1) : 0; quand = T; Sons.joue('piece', { h: GAMME[suite], v: .75 }); } // de plus en plus haut quand on en prend à la suite
    else if (e.t === 'sol') { if (e.v > 5) Sons.joue('sol', { v: Math.min(1, e.v / 20) }); } else if (e.t === 'plouf') Sons.joue(e.onde ? 'onde' : 'plouf'); else if (e.t === 'tambour') Sons.joue(e.fort ? 'tambourfort' : 'tambour');
    else if (e.t === 'caisse') Sons.joue(e.fer ? 'fer' : 'caisse'); else if (e.t === 'fer') Sons.joue('refuse'); else if (e.t === 'coffre') Sons.joue(e.power ? 'pouvoir' : 'coffre'); else if (e.t === 'touche') { if (e.power) Sons.joue('pouvoirperdu'); }
    else if (e.t === 'battu') Sons.joue('battu', { h: Math.min(12, (e.serie || 0) * 2) }); else if (e.t === 'fin') { Sons.joue('gong'); if (e.ami) Sons.joue('clochette'); }
    else if (e.t === 'trou' && e.sirop) return; else if (SIMPLES[e.t]) Sons.joue(SIMPLES[e.t]);
    if (e.t === 'temps' && e.boss && e.n === 0) { if (g.combat.def.machine === 'cuillere') Sons.retient(2.5); else Sons.mesure(); } // l'attaque en quatre temps : la musique se cale, ou se tait pour laisser compter
  }
  document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('button'); if (b && b.closest('#menus, #carte, #plan, #heros, #pause')) Sons.joue(b.closest('#h-liste') && !b.classList.contains('ferme') ? 'choix' : 'clic'); });
  return { suivre, evenement, depart, page, choix, monde, SIMPLES };
})();
