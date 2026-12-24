# Zinzin Party : fiche du jeu

Jeu de plateau en 3D avec des mini-jeux, avec les 8 pilotes de Zinzin Kart. Ce fichier est la mémoire du projet : le lire avant chaque étape, le mettre à jour après. Les prompts de chaque étape sont dans `docs/zinzin-party-plan.pdf`.

**État : plan gardé, rien n'est encore programmé. Prochaine étape : 2, valider et compléter les règles (prompts C1 et C2).**

Tout doit être original : aucun nom, personnage, plateau, objet, musique ou mini-jeu copié d'un jeu existant.

## Règles (proposition, à valider à l'étape 2)

- 4 joueurs, chacun sur son téléphone. Des robots prennent les places vides (niveaux Tranquille, Sport, Zinzin).
- Partie de 6, 10 ou 15 tours. Chacun commence avec 10 pièces.
- À son tour, on lance un dé de 1 à 6, on avance, et on choisit son chemin aux carrefours.
- En passant devant la Couronne, on peut l'acheter pour 20 pièces. Elle change alors de place. Une seule Couronne à vendre à la fois.
- Après chaque tour, tout le monde joue à un mini-jeu qui rapporte des pièces.
- À la fin, 2 Couronnes bonus. Le plus de Couronnes gagne ; en cas d'égalité, le plus de pièces.

| Case | Effet |
|---|---|
| Bleue | +3 pièces |
| Rouge | -3 pièces, sans descendre sous 0 |
| Surprise | un événement court |
| Boutique | acheter un objet |
| Duel | mini-jeu à 2 avec une mise en pièces |
| Tremplin | saute plus loin |

## Mini-jeux

60 secondes au maximum, un joystick et un seul bouton. En solo et en ligne, avec robots.

| Type | Mini-jeux | Pièces |
|---|---|---|
| Chacun pour soi | Pluie de Mangues, Pile Dix, Dalles Fondantes, La Barre Folle, Peinture Fraîche, Suis le Tambour, Quiz Éclair, Course de Baignoires | 10, 6, 3, 1 |
| 2 contre 2 | Ballon Géant, Tir à la Corde | 8 par gagnant, 2 par perdant |
| 1 contre 3 | Le Géant et les Trois, La Lampe et les Ombres | 10 au joueur seul, ou 6 à chacun des trois |

Duels : Pile Dix, Suis le Tambour ou Quiz Éclair.
Les quatre premiers à construire : Pluie de Mangues, Pile Dix, Dalles Fondantes, La Barre Folle.

## Technique

- JavaScript simple et Three.js, sans compilation, comme `kart/`. Téléphone en paysage et ordinateur.
- Le quiz et le kart doivent continuer à marcher.
- Pas de lien vers Zinzin Party dans les autres jeux avant le lancement (étape 15).
- Piège connu : `kart/js/models.js` cherche ses images dans `img/` par rapport à la page. À régler à l'étape 4 sans casser le kart.

| Fichier prévu | Rôle |
|---|---|
| `shared/party.js` | toutes les règles, sans affichage ; même fichier pour le solo et le serveur |
| `server/party.js` | salons en ligne, dés, pièces et Couronnes ; sert le jeu à `/party/` |
| `party/` | affichage, plateaux décrits en données, un fichier par mini-jeu |
| `test/party.test.js` | parties simulées, puis salons ; ajouté à `npm test` |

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
