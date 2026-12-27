# Zinzin Kart

Course de karts en 3D dans le navigateur : 8 pilotes, 10 circuits, 3 coupes, objets, dérapages. Indépendant de Super Buzzer.

**Lancer :** ouvrir `index.html` dans un navigateur, ou servir le dossier (`npx serve kart`, conseillé : ouvert directement, le navigateur bloque les images de `img/` et le jeu utilise des motifs simples). Rien à installer ni à compiler.

**Jouer en ligne (8 joueurs max) :** https://zinzin-kart.zinzins.workers.dev (Worker Cloudflare `zinzin-kart`, à mettre à jour à part : fusionner dans `main` ne suffit pas). L'ancienne adresse `/kart/` du serveur du quiz y renvoie. En local, `npm run start:kart` lance le jeu seul, sans le quiz. Créer un salon, partager le lien, chacun choisit son pilote et « Ma voiture », l'hôte lance une course ou un championnat de 3, 6 ou 9 courses (points comptés par le serveur). Chaque joueur calcule son kart, l'un d'eux calcule les robots ; en cas de coupure, un autre prend le relais et la place est gardée 25 s.

**Voitures :** le pilote ne change que l'apparence. La vitesse, la reprise, les virages, l'herbe et le poids viennent de la voiture (`AUTOS`) et des roues (`ROUES`), dans `js/models.js`. Le téléphone peut servir de volant (accueil ou pause, `incline()` dans `js/game.js`). Une balle part derrière avec le joystick tiré vers soi, ou avec Frein en mode volant, et arrête une abeille. Rester derrière un kart (`aspire()`) donne un turbo.

**Chemins en plus :** chaque circuit a un raccourci en terre (plus court, mais lent sans piment) et une route bis (aussi longue, avec des bonus). Ils sont décrits par `ways` dans `js/tracks.js`. Un robot les prend au hasard (`brain()`). `k.way` dit sur quel chemin roule un kart, et `k.u` reste son avancée sur la piste : le classement et le jeu en ligne n'ont pas à les connaître.

| Fichier | Rôle |
|---|---|
| `js/tracks.js` | circuits : tracé, couleurs, position des boîtes, pièces, tremplins, musique |
| `js/heads.js` | relief 3D des têtes, calculé à partir des dessins des pilotes (fichier généré, ne pas modifier à la main) |
| `js/models.js` | pilotes (et leurs statistiques), karts, objets, éléments de décor |
| `js/karts.js` | les six karts dessinés : volumes 3D et peinture (`img/kart-*.jpg`, tirées des dessins de côté) |
| `js/models.js` (suite) | garage : couleurs (`PAINTS`), chapeaux (`HATS`), modèles de kart (`BODIES`) et motifs (`MOTIFS`) |
| `js/fete.js` | remise de la coupe en 3D : podium, pilotes debout, trophée |
| `js/decors.js` | décors, obstacles mobiles et deltaplane des circuits 7 à 9 (manoir, désert, océan) |
| `js/nuages.js` | décor de la Cité des Nuages (circuit 10) |
| `js/world.js` | construction de la scène d'un circuit |
| `js/game.js` | physique, adversaires, objets, caméra, menus |
| `js/net.js` | connexion au serveur, horloge commune |
| `../server/kart.js` | salons et relais temps réel (testé par `test/kart.test.js`) |
| `js/audio.js` | sons et musique synthétisés |
| `js/three.min.js` | Three.js 0.160.0 (licence MIT) |
| `img/` | `decor7` à `decor9` : dessins découpés posés au bord des pistes (cases de 512 px, 4 par rangée, voir `PLANCHE` dans `js/decors.js`) ; textures : `sol`, `route` et `ciel` 1 à 10 (plage, glacier, foraine, volcan, jungle, bonbon, manoir, désert, océan, nuages), `affiche` (3 publicités), `herbe` (plage) ; `tete-*` (visage à gauche, arrière à droite) et `tete-*-pelage` (zones recolorées par le garage) ; `vue` et `mini` 1 à 6 (illustrations des circuits) |

Réglages courants en haut de `game.js` : nombre de tours, vitesse, niveaux de difficulté, points du Grand Prix.

**Serveur sur Cloudflare :** `node scripts/construire-kart-serveur.js sortie.js` le fabrique à partir de `server/kart.js`.
