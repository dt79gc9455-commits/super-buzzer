# Zinzin Party : fiche du jeu

Jeu de plateau en 3D avec des mini-jeux, avec les 8 pilotes de Zinzin Kart. Ce fichier est la mémoire du projet : le lire avant chaque étape, le mettre à jour après. Les prompts de chaque étape sont dans `docs/zinzin-party-plan.pdf`.

**État : étape 2 en cours. Règles écrites et choix validés, rien n'est programmé. Ensuite : détail des 12 mini-jeux (C2), puis moteur (C3).**

Tout est original : aucun nom, personnage, plateau, objet, musique ou mini-jeu copié d'un jeu existant.

Les chiffres sont un point de départ. L'étape 3 les vérifie avec des milliers de parties simulées, l'étape 6 avec de vrais joueurs.

## Choix validés

- Chacun joue à son tour sur le plateau.
- On peut voler des pièces, jamais une Couronne.
- Les 2 Couronnes bonus sont une surprise révélée à la fin.
- Public : toute la famille. Règles simples, mini-jeux compris en 10 secondes, questions faciles à moyennes.

## 1. La partie

| Réglage | Valeur |
|---|---|
| Joueurs | 4, chacun sur son téléphone, pilotes tous différents |
| Places vides | robots, niveau Tranquille, Sport ou Zinzin |
| Durée | 6, 10 ou 15 tours (10 par défaut) |
| Départ | 10 pièces, 0 Couronne, 0 objet, tous sur la case Départ |
| Ordre de jeu | chacun lance un dé au début ; égalité : on relance. L'ordre reste le même toute la partie |

Un tour : les 4 joueurs jouent l'un après l'autre, puis tout le monde fait un mini-jeu.

## 2. Le tour d'un joueur

1. Il peut utiliser un objet (un seul par tour).
2. Il lance le dé, de 1 à 6, chaque face ayant la même chance.
3. Il avance d'autant de cases. À un carrefour, il choisit son chemin.
4. S'il passe devant la Couronne ou s'arrête dessus, il peut l'acheter. S'il passe devant une boutique, il peut y entrer. Ces arrêts ne coûtent aucun pas.
5. La case où il s'arrête fait son effet. Les cases traversées ne font rien.

Plusieurs pilotes peuvent être sur la même case. Si un joueur ne répond pas en 20 secondes, le jeu choisit pour lui : il lance le dé, prend le chemin le plus court vers la Couronne, l'achète s'il le peut et n'achète pas d'objet.

## 3. Pièces et Couronnes

- La Couronne coûte 20 pièces. Une seule à la fois sur le plateau, visible par tous.
- On en achète une seule par passage. Elle part aussitôt vers une autre de ses 5 places, au hasard, à 8 cases au moins de l'acheteur.
- On n'a jamais moins de 0 pièce : si on doit perdre 3 pièces et qu'on en a 2, on en perd 2.
- Rien ne vole une Couronne.

## 4. Les cases

Un plateau a environ 36 cases, plus le Départ.

| Case | Nombre | Effet |
|---|---|---|
| Bleue | 15 | +3 pièces |
| Rouge | 6 | -3 pièces |
| Surprise | 6 | un événement tiré au hasard |
| Boutique | 3 | acheter un objet, en passant ou en s'arrêtant |
| Duel | 3 | défier un joueur |
| Tremplin | 3 | saute à une case fixe, 5 cases plus loin |

- **Tremplin :** la case d'arrivée fait son effet, mais n'est jamais un autre tremplin. On n'achète rien pendant le saut.
- **Duel :** le joueur choisit un adversaire et une mise de 5 ou 10 pièces, limitée à ce que possède le plus pauvre des deux. Le gagnant prend la mise de l'autre. Égalité : chacun garde ses pièces. Si l'un des deux n'a rien, le gagnant reçoit 3 pièces de la banque.
- **Surprise :** 10 événements courts, détaillés à l'étape 9. En attendant, trois suffisent : +5 pièces, -5 pièces, ou la Couronne déménage.

## 5. Mini-jeux

Un après chaque tour, 60 secondes au maximum, un joystick et un seul bouton. Tirés au hasard, jamais deux fois de suite, avec une carte de règles et un essai libre avant.

| Type | Mini-jeux | Pièces |
|---|---|---|
| Chacun pour soi | Pluie de Mangues, Pile Dix, Dalles Fondantes, La Barre Folle, Peinture Fraîche, Suis le Tambour, Quiz Éclair, Course de Baignoires | 10, 6, 3, 1 |
| 2 contre 2 | Ballon Géant, Tir à la Corde | 8 par gagnant, 2 par perdant |
| 1 contre 3 | Le Géant et les Trois, La Lampe et les Ombres | 10 au joueur seul, ou 6 à chacun des trois |

- Ex aequo : chacun reçoit les pièces de la meilleure place partagée (deux premiers : 10 et 10, puis 3 et 1).
- Match nul en équipe : 5 pièces chacun.
- Les équipes sont tirées au hasard. À 1 contre 3, le joueur seul est celui qui l'a été le moins souvent, au hasard en cas d'égalité.
- Duels : Pile Dix, Suis le Tambour ou Quiz Éclair.
- Les quatre premiers à construire : Pluie de Mangues, Pile Dix, Dalles Fondantes, La Barre Folle.

Le détail de chacun (commandes, durée, robots) sera ajouté avec C2.

## 6. Objets (étape 9)

3 au maximum par joueur, un seul achat par visite.

| Objet | Prix | Effet |
|---|---|---|
| Piment | 3 | +3 au dé |
| Flaque de miel | 4 | posée sur ma case, arrête le prochain adversaire qui passe, puis disparaît |
| Bulle bouclier | 4 | annule le prochain objet qui me vise |
| Abeille | 6 | vole 6 pièces au joueur choisi |
| Orage | 7 | les adversaires avancent de 3 cases au maximum à leur prochain tour |
| Balle rebond | 8 | échange ma place avec un joueur au hasard |
| Trio de piments | 10 | lance 3 dés |

## 7. La fin

- **Zinzin finale :** pendant les 3 derniers tours, les cases bleues et rouges comptent double. À son début, le dernier au classement choisit un cadeau : 10 pièces, un Trio de piments ou une Bulle bouclier.
- **2 Couronnes bonus :** deux titres différents, tirés au hasard et révélés à la fin.
  - Roi des mini-jeux : le plus de pièces gagnées en mini-jeu.
  - Grand marcheur : le plus de cases parcourues.
  - Dépensier : le plus de pièces dépensées en boutique.
  - Malchanceux : le plus d'arrêts sur une case rouge.
  - Ex aequo : chacun reçoit la Couronne. Si personne n'a marqué dans un titre, on en tire un autre.
- **Classement :** Couronnes, puis pièces, puis pièces gagnées en mini-jeu. Si tout est égal, victoire partagée.

## 8. Robots

| Niveau | Plateau | Mini-jeux |
|---|---|---|
| Tranquille | chemins au hasard une fois sur deux, peu d'objets | lent, se trompe souvent |
| Sport | va vers la Couronne s'il a 20 pièces ou presque | niveau d'un joueur moyen |
| Zinzin | compare les chemins, garde ses pièces, utilise bien ses objets | rapide, mais se trompe parfois |

Un robot ne connaît jamais le résultat du dé à l'avance.

## 9. En ligne (étape 7)

- Salon avec un code de 4 lettres et un lien. L'hôte choisit la durée, le plateau et le niveau des robots, puis lance la partie.
- Le serveur lance les dés, déplace les pions et compte tout. Les téléphones envoient seulement leurs choix.
- Coupure : un robot remplace le joueur, qui peut revenir jusqu'à la fin de la partie.
- Fin d'un mini-jeu : on attend au maximum 10 secondes un résultat en retard.

## 10. Technique

- JavaScript simple et Three.js, sans compilation, comme `kart/`. Même serveur, à l'adresse `/party/`.
- Téléphone en paysage au doigt, ordinateur au clavier.
- Le quiz et le kart doivent continuer à marcher : `npm test` avant chaque fusion.
- Pas de lien vers Zinzin Party dans les autres jeux avant le lancement (étape 15).
- Piège connu : `kart/js/models.js` cherche ses images dans `img/` par rapport à la page. À régler à l'étape 4 sans casser le kart.

| Fichier prévu | Rôle | Étape |
|---|---|---|
| `shared/party.js` | toutes les règles, sans affichage, hasard fixable ; même fichier en solo et sur le serveur | 3 |
| `test/party.test.js` | parties simulées, plateaux, puis salons ; ajouté à `npm test` | 3 |
| `server/party.js` | d'abord les fichiers de `/party/`, puis les salons sur `/party/ws` | 4 et 7 |
| `party/index.html`, `party/style.css` | page et écrans | 4 |
| `party/js/boards.js` | plateaux décrits en données : cases, chemins, places de la Couronne | 4 |
| `party/js/board.js` | plateau en 3D, dé, pions, caméra | 4 |
| `party/js/main.js` | menus, déroulement de la partie, sauvegarde | 4 |
| `party/js/mini.js` | base commune des mini-jeux | 5 |
| `party/js/mini/*.js` | un fichier par mini-jeu | 5 et 8 |
| `party/js/net.js` | connexion, sur le modèle de `kart/js/net.js` | 7 |
| `party/js/audio.js` | musiques et bruitages | 12 |
| `party/img/` | dessins propres à Zinzin Party | 10 |

Réutilisés depuis le kart, sans copie : pilotes, têtes, objets, podium, Three.js, sols et ciels.

## Étapes

- [ ] 1. Finir Zinzin Kart (test sur de vrais téléphones)
- [ ] 2. Fixer les règles (C1, C2)
- [ ] 3. Moteur des règles (C3)
- [ ] 4. Premier plateau, Île Mangue (C4, C5)
- [ ] 5. Quatre premiers mini-jeux et partie solo complète (C6 à C10)
- [ ] 6. Tester avec des amis (C11)
- [ ] 7. Jeu en ligne (C12 à C14)
- [ ] 8. Huit autres mini-jeux (C15 à C22)
- [ ] 9. Objets et surprises (C23, C24)
- [ ] 10. Dessins (G1 à G5, C25)
- [ ] 11. Nuit Foraine et Volcan Grenadine (G6 à G8, C26 à C28)
- [ ] 12. Musiques et voix (M1 à M8, C29, C30)
- [ ] 13. Remise des Couronnes et récompenses (C31, C32)
- [ ] 14. Bonus au choix (C33 à C38)
- [ ] 15. Vérification et lancement (C39, C40, G9)
