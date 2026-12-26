// La progression de Zinzin Aventure, gardée sur le téléphone : 3 parties, réglages. Même fichier pour le navigateur et les tests.
// Règle : une nouvelle version du jeu n'efface jamais une ancienne sauvegarde. Pour changer le format : augmenter VERSION, ajouter une étape dans ETAPES, ne rien retirer, et ajouter un exemple dans test/aventure-sauvegarde.test.js.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(); else root.ZSauvegarde = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const VERSION = 1, CLE = 'zinzin-aventure', PLACES = 3;
  const MONDES = [ // un monde sans niveau n'est pas encore construit
    { nom: 'Plage Mangue', ami: 'bulo', niveaux: ['1-1', '1-2', '1-3', '1-F'] }, { nom: 'Glacier Menthe', ami: 'momo', niveaux: ['2-1', '2-2', '2-3', '2-F'] }, { nom: 'Nuit Foraine', ami: 'lulu', niveaux: ['3-1', '3-2', '3-3', '3-F'] },
    { nom: 'Volcan Grenadine', ami: 'grizou', niveaux: ['4-1', '4-2', '4-3', '4-F'] }, { nom: 'Jungle Tambour', ami: 'kiki', niveaux: ['5-1', '5-2', '5-3', '5-F'] }, { nom: 'Planète Bonbon', ami: 'zed', niveaux: ['6-1', '6-2', '6-3', '6-F'] },
  ];
  const PIPA = 30, AMIS = MONDES.map((m) => m.ami).concat('pipa'); // Pipa se libère avec 30 Clochettes d'or
  const ETAPES = {}; // ETAPES[1] = (d) => { ... } : passe de la version 1 à la version 2, en gardant tout
  const compte = (p) => Object.values(p.niveaux).reduce((n, l) => n + l.cloches.length, 0);
  const objet = (v) => !!v && typeof v === 'object' && !Array.isArray(v), nombre = (v, d = 0) => Number.isFinite(v) && v >= 0 ? v : d, liste = (v) => Array.isArray(v) ? v : [];

  const neuve = () => ({ niveaux: {}, pieces: 0, amis: [], lieu: '1-1', encours: null, duree: 0, heros: 'rouki', vus: 1 }); // heros : le Zinzin choisi ; vus : combien de Zinzins jouables il avait la dernière fois qu'il a ouvert la page du choix
  function partie(p) { // complète ce qui manque, sans rien retirer : ce qu'on ne connaît pas vient peut-être d'une version plus récente
    if (!objet(p)) return null; const n = { ...neuve(), ...p }; n.pieces = nombre(n.pieces); n.duree = nombre(n.duree); n.amis = [...new Set(liste(n.amis))]; if (typeof n.lieu !== 'string') n.lieu = '1-1'; if (!objet(n.encours) || typeof n.encours.id !== 'string') n.encours = null; n.niveaux = objet(n.niveaux) ? { ...n.niveaux } : {};
    for (const [id, l] of Object.entries(n.niveaux)) if (objet(l)) n.niveaux[id] = { ...l, fini: !!l.fini, cloches: [...new Set(liste(l.cloches))].filter((c) => c >= 1 && c <= 3).sort(), temps: Number.isFinite(l.temps) && l.temps > 0 ? l.temps : null }; else delete n.niveaux[id];
    if (compte(n) >= PIPA && !n.amis.includes('pipa')) n.amis.push('pipa'); if (n.heros !== 'rouki' && !n.amis.includes(n.heros)) n.heros = 'rouki'; n.vus = nombre(n.vus, 1); return n;
  }
  function lire(texte) { // texte gardé -> données complètes, ou null si illisible
    let d; try { d = JSON.parse(texte); } catch (e) { return null; } if (!objet(d) || !Array.isArray(d.parties)) return null; d.version = nombre(d.version, 1) || 1; for (; d.version < VERSION; d.version++) if (ETAPES[d.version]) ETAPES[d.version](d);
    d.reglages = objet(d.reglages) ? d.reglages : {}; d.parties = d.parties.map(partie); while (d.parties.length < PLACES) d.parties.push(null); d.derniere = nombre(d.derniere) % PLACES; return d;
  }

  class Sauvegarde {
    constructor(coffre) { this.coffre = coffre; this.ok = true; this.charge(); }
    get(k) { try { return this.coffre.getItem(k); } catch (e) { return null; } }
    set(k, v) { try { this.coffre.setItem(k, v); return true; } catch (e) { return false; } }
    charge() {
      const brut = this.get(CLE), d = brut === null ? null : lire(brut); if (brut !== null && !d) this.set(CLE + '.illisible', brut); // on garde une copie de ce qu'on n'a pas su lire
      this.d = d || lire(this.get(CLE + '.avant') || '') || { version: VERSION, derniere: 0, reglages: {}, parties: [null, null, null] }; this.bon = d ? brut : null;
    }
    ecris() { const t = JSON.stringify(this.d); if (this.bon && this.bon !== t) this.set(CLE + '.avant', this.bon); this.ok = this.set(CLE, t); if (this.ok) this.bon = t; return this.ok; } // la version d'avant reste en secours
    get reglages() { return { musique: true, son: true, grand: false, ...this.d.reglages }; }
    regle(nom, v) { this.d.reglages[nom] = v; this.ecris(); }
    get parties() { return this.d.parties.slice(0, PLACES); }
    get p() { return this.d.parties[this.d.derniere]; }
    ouvre(n) { this.d.derniere = n; if (!this.d.parties[n]) this.d.parties[n] = neuve(); this.ecris(); return this.p; }
    efface(n) { this.d.parties[n] = null; this.ecris(); }

    niveau(id, p = this.p) { return { fini: false, cloches: [], temps: null, ...((p && p.niveaux[id]) || {}) }; }
    note(id, plus) { this.p.niveaux[id] = { ...this.niveau(id), ...plus }; }
    ouvert(id, p = this.p) { // le premier niveau, puis le suivant de chaque niveau fini ; un niveau déjà fini reste ouvert
      const tous = MONDES.flatMap((m) => m.niveaux), i = tous.indexOf(id); return i === 0 || (i > 0 && (this.niveau(id, p).fini || this.niveau(tous[i - 1], p).fini));
    }
    va(id) { this.p.lieu = id; this.ecris(); }
    lanterne(id, etat) { const p = this.p; p.lieu = id; p.encours = { id, ...etat }; this.note(id, { cloches: [...new Set([...this.niveau(id).cloches, ...etat.kept])].sort() }); return this.ecris(); }
    fini(id, { cloches, temps, pieces, ami, gong }) { // renvoie ce qui est nouveau, pour l'écran de fin
      const p = this.p, n = this.niveau(id), nouveau = { premier: !n.fini, record: n.temps !== null && temps < n.temps, ami: !!ami && !p.amis.includes(ami) }; const plus = { fini: true, cloches: [...new Set([...n.cloches, ...cloches])].sort(), temps: n.temps === null ? temps : Math.min(n.temps, temps) }; if (gong !== null && gong !== undefined) plus.gong = Math.max(nombre(n.gong), gong); this.note(id, plus); p.pieces += pieces; if (nouveau.ami) p.amis.push(ami); nouveau.pipa = compte(p) >= PIPA && !p.amis.includes('pipa'); if (nouveau.pipa) p.amis.push('pipa'); if (p.encours && p.encours.id === id) p.encours = null; p.lieu = id; this.ecris(); return nouveau;
    }
    abandonne() { if (this.p.encours) { this.p.encours = null; this.ecris(); } } // recommencer un niveau depuis le début ; les Clochettes gardées le restent
    joue(s) { this.p.duree += s; }
    total(p = this.p) { return compte(p); }
    jouable(id, p = this.p) { return id === 'rouki' || (!!p && AMIS.includes(id) && p.amis.includes(id)); }
    get jouables() { return ['rouki', ...AMIS].filter((id) => this.jouable(id)); }
    choisit(id) { if (!this.jouable(id)) return false; this.p.heros = id; this.ecris(); return true; }
    vu() { this.p.vus = this.jouables.length; this.ecris(); }
  }
  return { Sauvegarde, MONDES, AMIS, PIPA, VERSION, CLE, PLACES, lire };
});
