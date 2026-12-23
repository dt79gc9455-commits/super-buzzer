# Zinzin Kart

Course de karts en 3D dans le navigateur : 8 pilotes, 6 circuits, 2 coupes, objets, dérapages. Indépendant de Super Buzzer.

**Lancer :** ouvrir `index.html` dans un navigateur, ou servir le dossier (`npx serve kart`, conseillé : ouvert directement, le navigateur bloque les images de `img/` et le jeu utilise des motifs simples). Rien à installer ni à compiler.

**Jouer en ligne (6 joueurs max) :** le serveur du quiz sert aussi le jeu sur `/kart/`, sans réglage de plus (`npm start`, puis `http://localhost:8080/kart/`). `npm run start:kart` lance le jeu seul, sans le quiz. Créer un salon, partager le lien, l'hôte lance la course. Chaque joueur calcule son kart, l'un d'eux calcule les robots ; en cas de coupure, un autre prend le relais et la place est gardée 25 s.

| Fichier | Rôle |
|---|---|
| `js/tracks.js` | circuits : tracé, couleurs, position des boîtes, pièces, tremplins, musique |
| `js/models.js` | pilotes (et leurs statistiques), karts, objets, éléments de décor |
| (même fichier) | garage : couleurs (`PAINTS`) et chapeaux (`HATS`) |
| `js/world.js` | construction de la scène d'un circuit |
| `js/game.js` | physique, adversaires, objets, caméra, menus |
| `js/net.js` | connexion au serveur, horloge commune |
| `../server/kart.js` | salons et relais temps réel (testé par `test/kart.test.js`) |
| `js/audio.js` | sons et musique synthétisés |
| `js/three.min.js` | Three.js 0.160.0 (licence MIT) |
| `img/` | textures : `sol`, `route` et `ciel` 1 à 6 (plage, glacier, foraine, volcan, jungle, bonbon), `affiche` (3 publicités), `herbe` (plage) |

Réglages courants en haut de `game.js` : nombre de tours, vitesse, niveaux de difficulté, points du Grand Prix.
