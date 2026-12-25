# Super Buzzer — prototype jouable

Jeu télévisé multijoueur de 6 à 8 joueurs, en 3 manches (course aux points, sprint, Fight), inspiré de Super Buzzer 2.
Fonctionne dans le navigateur du téléphone, de la tablette et de l'ordinateur (une appli iOS/Android pourra emballer ce même client plus tard, avec Capacitor par exemple).

## Lancer en local

```bash
npm install
ADMIN_PASSWORD=monMotDePasse npm start   # la base se crée seule au premier lancement                          # http://localhost:8080  ·  admin : /admin
```

Pour tester seul : **Créer un salon privé → Lancer la partie**.

**Nombre de joueurs.** Partie rapide en file « 6 joueurs » ou « 8 joueurs » ; salon privé jusqu'à 8. S'il y a moins de 6 vrais joueurs au départ, des bots complètent jusqu'à 6 ; à partir de 6 vrais joueurs, aucun bot. Les 4 meilleurs passent en manche 2 quel que soit le nombre de départ (donc 2 à 4 éliminés en manche 1).

**Questions.** La banque jouable est `questions_quiz_fr.csv` (3 054 questions OpenQuizzDB CC BY-SA 4.0 et Wikidata CC0, avec anecdotes affichées après chaque réponse). L'ancienne banque traduite automatiquement est retirée du jeu mais conservée dans /admin ; `node scripts/archiver-banque.js --origine-texte --restaurer` la remet en jeu. La licence CC BY-SA demande de créditer OpenQuizzDB dans le jeu (écran « Règles » ou crédits).
Pour tester à plusieurs : ouvrez l'adresse sur plusieurs téléphones du même Wi-Fi (`http://IP-de-l-ordi:8080`) et rejoignez avec le code ou le lien « Inviter ».

Variables utiles :

| Variable | Rôle | Défaut |
|---|---|---|
| `PORT` | port HTTP | 8080 |
| `ADMIN_PASSWORD` | mot de passe de /admin (sans lui, l'administration est désactivée) | — |
| `FILL_BOTS_AFTER_MS` | partie publique : délai avant de compléter avec des bots (0 = jamais) | 20000 |
| `SB_STATUTS` | statuts de questions jouables | `valide,importee` |
| `SB_DB` | fichier de base | `data/superbuzzer.db` |

Quand toutes les questions auront été relues, passez `SB_STATUTS=valide` pour ne jouer qu'avec des questions validées.

**Zinzin Kart.** Le jeu de kart est sur https://zinzin-kart.zinzins.workers.dev ; ici, `/kart/` y renvoie (voir `kart/README.md`). Le dossier `kart/` reste servi, car Zinzin Party utilise ses images et ses scripts.

## Tests

```bash
npm test                                   # 12 tests de règles + 700 parties simulées (6, 7 et 8 joueurs)
SB_TIME_SCALE=0.25 FILL_BOTS_AFTER_MS=0 npm start &   # puis :
N=8 SIZE=8 node test/sim6.js               # 8 vrais clients WebSocket jouent une partie complète
```

## Organisation du code

| Fichier | Rôle |
|---|---|
| `shared/engine.js` | **toutes les règles** : manches, points, dégâts, KO, mort subite, départages, bots. Utilisé par le serveur et par la démo hors ligne. |
| `server/index.js` | serveur temps réel (WebSocket) : salons publics/privés, recherche de joueurs, synchro d'horloge, compensation de latence, anti-triche, profils, classement, API admin |
| `server/questions.js` | tirage des questions (sans répétition, catégories alternées, moins utilisées d'abord, déjà vues évitées) et calibrage automatique de la difficulté |
| `server/db.js` | schéma de la base (questions, catégories/sous-catégories, langues, joueurs, parties, questions vues) |
| `public/` | client du jeu (`index.html`, `app.js`, `style.css`) et `admin.html` |
| `scripts/import-csv.js` | import CSV sans toucher au code (aussi disponible dans /admin) |
| `scripts/generate-ia.js` | génération IA + vérification IA → toujours « à vérifier » par un humain |
| `scripts/build-demo.js` | fabrique `dist/super-buzzer-demo.html`, version solo hors ligne |

## Équité du buzzer

- Le serveur fixe l'heure d'ouverture des réponses ; les propositions partent un peu avant pour arriver à temps sur tous les téléphones.
- Chaque téléphone synchronise son horloge avec le serveur et mesure le temps de réaction depuis l'affichage des propositions : un joueur avec une connexion lente n'est pas pénalisé.
- Le serveur n'accepte jamais un temps plus rapide que « temps écoulé côté serveur − latence mesurée du joueur » (plafonné à 600 ms) : tricher ne peut rien rapporter au-delà de sa propre latence.
- Une seule réponse par question, rien avant l'ouverture, rien après le chrono (+250 ms de tolérance), plancher humain à 250 ms. La bonne réponse n'est jamais envoyée au téléphone avant la révélation.

## Jouer à distance (Wi-Fi ou 4G)

**Le plus simple, ce soir : un tunnel gratuit depuis ton ordinateur.**
Installe `cloudflared` (macOS : `brew install cloudflared` · Windows : `winget install cloudflare.cloudflared`), puis lance `./lancer-en-ligne.sh`.
Il affiche une adresse `https://….trycloudflare.com` : à ouvrir sur tous les téléphones, en 4G comme en Wi-Fi. L'ordinateur doit rester allumé pendant les parties.

**Pour une adresse permanente** (un hébergeur qui garde les connexions temps réel ouvertes) :
- *Render* : dépose le projet sur GitHub, puis New → Blueprint (`render.yaml` est prêt). La formule gratuite s'endort après 15 min d'inactivité (premier chargement ~1 min) ; la formule payante reste réveillée.
- *Fly.io, Railway, VPS* : le `Dockerfile` fonctionne tel quel (port 8080, variable `PORT` respectée).
- Hugging Face : un Space Docker demande l'abonnement PRO.

Sur un hébergeur sans disque persistant, la base se reconstruit au démarrage depuis `seed/questions_quiz_fr.csv` : la banque de questions est toujours là, mais les profils et le classement repartent de zéro à chaque redémarrage. Avec un disque persistant, pointe `SB_DB` dessus.
L'administration (`/admin`) n'est active que si `ADMIN_PASSWORD` est défini.

## Pour la mise en ligne (détails)

Le serveur garde les parties en mémoire : un seul processus Node tient plusieurs centaines de parties simultanées.
Pour aller au-delà : plusieurs processus derrière un répartiteur avec affinité par salon, Redis pour la recherche de joueurs, et PostgreSQL à la place de SQLite (le schéma se reporte tel quel).
Hébergement : il faut un service qui garde les WebSockets ouverts (Railway, Render, Fly.io, un VPS…) — Netlify seul ne suffit pas pour le serveur.
