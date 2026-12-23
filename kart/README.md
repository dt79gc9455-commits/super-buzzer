# Zinzin Kart

Course de karts en 3D dans le navigateur : 8 pilotes, 3 circuits, Grand Prix, objets, dérapages. Indépendant de Super Buzzer.

**Lancer :** ouvrir `index.html` dans un navigateur, ou servir le dossier (`npx serve kart`). Rien à installer ni à compiler.

| Fichier | Rôle |
|---|---|
| `js/tracks.js` | circuits : tracé, couleurs, position des boîtes, pièces, tremplins, musique |
| `js/models.js` | pilotes (et leurs statistiques), karts, objets, éléments de décor |
| `js/world.js` | construction de la scène d'un circuit |
| `js/game.js` | physique, adversaires, objets, caméra, menus |
| `js/audio.js` | sons et musique synthétisés |
| `js/three.min.js` | Three.js 0.160.0 (licence MIT) |

Réglages courants en haut de `game.js` : nombre de tours, vitesse, niveaux de difficulté, points du Grand Prix.
