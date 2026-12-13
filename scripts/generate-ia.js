#!/usr/bin/env node
// Génération de questions par IA avec double contrôle, sans jamais les rendre jouables directement.
//   1. un premier appel rédige des questions (JSON strict)
//   2. un second appel, indépendant, vérifie chaque question (réponse exacte, unique, non ambiguë, source)
//   3. on élimine les doublons de la base
//   4. tout part en « a_verifier » (ou « rejetee » si le vérificateur n'est pas d'accord) :
//      un humain valide dans /admin avant que la question devienne « valide ».
//
// Usage : ANTHROPIC_API_KEY=... node scripts/generate-ia.js --categorie="Football" --difficulte=3 --nombre=20 [--sous="Coupe du monde"]
// Non testé dans l'environnement de développement (pas d'accès réseau à l'API) : à essayer avec ta clé.
const { open, normaliser, categorieId } = require('../server/db');

const KEY = process.env.ANTHROPIC_API_KEY;
const MODEL = process.env.SB_IA_MODEL || 'claude-sonnet-5-5';
const NIVEAUX = ['Débutant (grand public, enfant de 12 ans)', 'Classique (culture générale moyenne)', 'Confirmé (bon joueur de quiz)', 'Expert (passionné)', 'All Stars (très pointu mais vérifiable)'];

async function claude(system, user) {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: MODEL, max_tokens: 8000, system, messages: [{ role: 'user', content: user }] }),
  });
  if (!r.ok) throw new Error('API ' + r.status + ' ' + (await r.text()));
  const d = await r.json();
  const txt = d.content.map((c) => c.text || '').join('');
  const m = txt.match(/\[[\s\S]*\]/);
  if (!m) throw new Error('Réponse sans JSON : ' + txt.slice(0, 200));
  return JSON.parse(m[0]);
}

async function main() {
  if (!KEY) { console.error('Définis ANTHROPIC_API_KEY'); process.exit(1); }
  const o = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, '').split('=')));
  const cat = o.categorie || 'Culture générale'; const diff = Math.min(5, Math.max(1, Number(o.difficulte) || 2));
  const n = Math.min(50, Number(o.nombre) || 20); const sous = o.sous || null;
  const db = open();
  const exemples = db.prepare(`SELECT intitule FROM questions q JOIN categories c ON c.id = q.categorie_id WHERE c.nom = ? ORDER BY random() LIMIT 40`).all(cat).map((r) => '- ' + r.intitule).join('\n');

  const questions = await claude(
    'Tu rédiges des questions de quiz télévisé en français de Belgique/France, pour un jeu de rapidité à 4 propositions. Exactitude factuelle absolue. Réponds uniquement par un tableau JSON.',
    `Écris ${n} questions originales.
Catégorie : ${cat}${sous ? ' — sous-catégorie : ' + sous : ''}. Niveau : ${NIVEAUX[diff - 1]}.
Règles : intitulé de 120 caractères maximum, lisible en 3 secondes ; une seule bonne réponse possible, sans ambiguïté ni débat ; pas de faits susceptibles de changer (records en cours, « actuel ») sauf si la date est précisée ; 3 mauvaises réponses plausibles du même type que la bonne, de 40 caractères maximum ; une source vérifiable (URL d'encyclopédie, site officiel).
N'écris PAS de questions proches de celles-ci, déjà dans la base :
${exemples}
Format : [{"intitule":"…","reponse":"…","mauvaises":["…","…","…"],"reponses_acceptees":[],"explication":"…","source":"https://…"}]`);

  const verif = await claude(
    'Tu es vérificateur de faits pour un jeu télévisé. Tu es sévère : au moindre doute, tu refuses. Réponds uniquement par un tableau JSON.',
    `Pour chaque question, vérifie : la bonne réponse est-elle exacte ? Est-elle la seule réponse correcte parmi les propositions ? L'intitulé est-il clair et sans ambiguïté ? Le niveau « ${NIVEAUX[diff - 1]} » est-il cohérent ?
Questions : ${JSON.stringify(questions)}
Format : [{"index":0,"ok":true|false,"probleme":"…","niveau_estime":1-5}]`);

  const existe = db.prepare('SELECT id FROM questions WHERE langue = ? AND hash_norm = ?');
  const ins = db.prepare(`INSERT INTO questions(langue, intitule, reponse, mauvaises, reponses_acceptees, categorie_id, sous_categorie_id,
    difficulte, difficulte_source, explication, source_verification, statut, motif_signalement, origine, hash_norm)
    VALUES ('fr', ?, ?, ?, ?, ?, ?, ?, 'estimee', ?, ?, ?, ?, 'ia', ?)`);
  const catId = categorieId(db, cat); const scatId = sous ? categorieId(db, sous, catId) : null;
  const bilan = { proposees: questions.length, a_verifier: 0, rejetees: 0, doublons: 0 };
  questions.forEach((q, i) => {
    const v = verif.find((x) => x.index === i) || { ok: false, probleme: 'non vérifiée' };
    const hash = normaliser(q.intitule) + '#' + normaliser(q.reponse);
    if (existe.get('fr', hash)) { bilan.doublons++; return; }
    const statut = v.ok ? 'a_verifier' : 'rejetee';
    const motif = v.ok ? 'générée par IA — contrôle humain requis' : 'refusée par le vérificateur IA : ' + (v.probleme || '?');
    ins.run(q.intitule, q.reponse, JSON.stringify((q.mauvaises || []).slice(0, 3)), JSON.stringify(q.reponses_acceptees || []), catId, scatId,
      Math.min(5, Math.max(1, Number(v.niveau_estime) || diff)), q.explication || null, q.source || null, statut, motif, hash);
    bilan[v.ok ? 'a_verifier' : 'rejetees']++;
  });
  console.log(bilan);
}

main().catch((e) => { console.error(e.message); process.exit(1); });
