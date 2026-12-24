# Zinzin Aventure : fiche du jeu

Jeu de plateforme en 3D vu de côté, avec les personnages de Zinzin Kart. Ce fichier est la mémoire du projet : le lire avant chaque étape, le mettre à jour après. Les prompts de chaque étape sont dans `docs/zinzin-aventure-plan.pdf`.

**État : fiche du jeu écrite (C1). Rien n'est programmé. Prochaine étape : décrire les 24 niveaux (C2).**

Le genre est celui de New Super Mario Bros. : courir, sauter, explorer. Tout le reste est original : aucun personnage, ennemi, objet, niveau, son ou décor repris d'un jeu existant.

Les chiffres sont un point de départ. L'étape 3 les règle au toucher, l'étape 6 avec de vrais joueurs.

## Choix validés

- Le héros est Rouki le renard.
- Le jeu est hébergé sur Cloudflare, avec sa propre adresse. Le quiz, le kart et Zinzin Party restent sur leur serveur.
- Les images viennent de Gemini. Les musiques et bruitages sont fabriqués par calcul, comme dans Zinzin Party.

## Questions ouvertes

En attendant une réponse, la fiche suit la valeur proposée.

| Question | Valeur proposée |
|---|---|
| 1. Pour qui ? | toute la famille : facile à finir, difficile à terminer à 100 % |
| 2. Que perd-on en perdant ses 3 cœurs ? | rien d'autre que le chemin depuis la dernière lanterne |
| 3. Comment court-on ? | Rouki court toujours ; pousser peu le joystick le fait marcher |
| 4. Peut-on refaire un niveau fini avec un ami libéré ? | oui, avec un petit avantage par ami |

## 1. L'histoire

Les 8 Zinzins jouent de la musique sur la plage. Le baron Ronchon, un blaireau grincheux, ne supporte pas le bruit : il vole les Clochettes d'or et enferme 7 Zinzins. Rouki part les chercher. À la fin, le baron découvre qu'il aime la musique. Drôle, jamais triste ni effrayant.

## 2. La partie

| Réglage | Valeur |
|---|---|
| Mondes | 6, ouverts l'un après l'autre |
| Niveaux | 3 par monde et 1 forteresse avec un combat : 24 en tout |
| Durée d'un niveau | environ 2 minutes la première fois, 200 à 280 cases de long |
| Points de passage | 2 lanternes par niveau ; dans une forteresse, 1 juste avant le combat |
| Cœurs | 3 au départ de chaque niveau, 3 au maximum |
| Vies | aucune : sans cœur, on repart de la dernière lanterne avec 3 cœurs |
| Tomber dans un trou | perd 1 cœur, retour au dernier sol sûr |
| Temps limité | aucun ; le chrono sert aux records |
| Joueurs | 1 ; de 1 à 4 en ligne à l'étape 13 |

| Monde | Ami libéré |
|---|---|
| 1. Plage Mangue | Bulo |
| 2. Glacier Menthe | Momo |
| 3. Nuit Foraine | Lulu |
| 4. Volcan Grenadine | Grizou |
| 5. Jungle Tambour | Kiki |
| 6. Planète Bonbon | Zed |
| Avec 30 Clochettes d'or | Pipa |

Le détail des 24 niveaux sera ajouté ici à C2.

## 3. Le mouvement

1 case = 1 mètre. Le calcul avance par pas fixes de 1/60 de seconde, indépendants de l'affichage. Tous ces chiffres seront réunis en haut de `shared/aventure.js`.

| Réglage | Valeur |
|---|---|
| Place de Rouki | 0,8 case de large, 1,5 case de haut, la même pour les 8 personnages |
| Course | 8 cases/s, atteintes en 0,25 s ; arrêt en 0,12 s |
| Marche (joystick à moitié) | 4 cases/s |
| Départ du saut | 19,4 cases/s vers le haut |
| Pesanteur | 45 cases/s² en montant, 56 en tombant |
| Relâcher Saut en montant | la vitesse est ramenée à 11,5 cases/s au plus |
| Chute la plus rapide | 18 cases/s ; plongeon : 26 cases/s |
| Saut après le bord | encore possible 0,1 s |
| Saut demandé trop tôt | gardé 0,12 s avant le sol |
| Contre un mur | glisse à 3 cases/s ; le saut repart dans l'autre sens |
| Vrille | une par saut, 0,3 s de chute très lente |

Résultat calculé avec ces chiffres : environ 4 cases de haut en appuyant longtemps, 1,4 en appuyant à peine, 6,4 cases de long en pleine course et 8,4 avec la vrille.

Règles pour construire les niveaux, afin de garder de la marge :

- marche obligatoire : 3 cases de haut au maximum ;
- trou obligatoire : 5 cases au maximum ;
- plus grand seulement pour un secret, et jamais sans l'avoir montré avant.

## 4. Les commandes

| Action | Au doigt | Au clavier |
|---|---|---|
| Aller à gauche ou à droite | joystick, à gauche de l'écran | flèches |
| Sauter, plus haut si on reste appuyé | gros bouton Saut, à droite | espace |
| Vrille | Saut encore, en l'air | espace encore |
| Plongeon | joystick vers le bas, en l'air | flèche bas |
| Pouvoir | bouton Pouvoir, à droite | Maj |
| Pause | en haut à droite | Échap |

Téléphone en paysage. La caméra montre environ 16 cases de large, regarde un peu en avant et ne suit pas chaque petit saut.

## 5. Ce qu'on trouve

| Élément | Effet |
|---|---|
| Pièce mangue | 50 pièces ramassées rendent 1 cœur ; le total du voyage est gardé |
| Clochette d'or | 3 par niveau, 72 en tout ; gardée dès la lanterne suivante ou la fin |
| Caisse de fruits | se casse par-dessous ou au plongeon : pièces |
| Coffre | montre toujours ce qu'il contient : pièces ou pouvoir |
| Tambour à ressort | rebond de 5 cases, 7 en appuyant au bon moment |
| Lanterne | point de passage, rend les 3 cœurs |
| Toboggan en bois | passage vers une salle secrète |
| Grand gong | fin du niveau : 5 à 50 pièces selon la hauteur où on le frappe |

Les 3 Clochettes : une visible, une cachée, une difficile. Elles sont toutes possibles avec Rouki sans pouvoir. Si l'une demande un pouvoir, le coffre est juste avant et se remplit à nouveau.

## 6. Les pouvoirs (étape 7)

Un seul à la fois. Être touché fait perdre le pouvoir à la place d'un cœur.

| Pouvoir | Effet |
|---|---|
| Piment | ruée de 5 cases, au sol ou en l'air ; casse et bat ce qu'elle touche ; recharge 1 s |
| Miel | marche sur les murs et les plafonds ; une goutte ralentit les ennemis 3 s |
| Bulle | monte doucement 2 s, se dirige et s'éclate ; flotte sur l'eau |
| Balle rebond | 4 rebonds, 2 balles à l'écran au maximum ; active les boutons éloignés |

## 7. Les dangers

- Quatre premiers ennemis (étape 4) : Pinçou le crabe, Boudin le ballon fâché, Cocopic la noix de coco à piquants, Bzzou le moustique. Puis 2 nouveaux par monde.
- On les bat en sautant dessus, avec un petit rebond, ou avec un pouvoir. On ne saute pas sur ce qui a des piquants.
- Plusieurs d'affilée sans toucher le sol : 1, 2, 4, 8, puis 10 pièces chacun.
- Touché : 2 secondes sans danger, le temps de repartir.
- Rien n'attaque depuis l'extérieur de l'écran sans prévenir.
- Forteresse : le baron Ronchon dans une machine différente par monde. 3 coups réussis pour gagner ; chaque attaque est annoncée par un geste et un son.
- Dangereux, à ramasser ou solide : cela se reconnaît par la forme, pas seulement par la couleur.

## 8. La carte et la sauvegarde (étape 8)

- Une île par monde. Finir un niveau ouvre le suivant ; finir la forteresse ouvre le monde suivant.
- 3 parties, gardées sur le téléphone : niveaux ouverts, Clochettes, pièces, records, amis libérés, réglages.
- La sauvegarde porte un numéro de version. Une version récente du jeu sait toujours lire une ancienne sauvegarde ; un test le vérifie.
- Vider les données du navigateur efface la partie. Il n'y a pas de compte.

## 9. En ligne (étape 13)

- Salon avec un code de 4 lettres, de 1 à 4 joueurs, personnages tous différents. Les 8 y sont ouverts.
- Chaque téléphone calcule son personnage. Un seul calcule les ennemis et les plateformes ; s'il part, un autre prend le relais.
- Pas de coups entre joueurs. Celui qui perd ses cœurs revient dans une bulle, qu'un ami éclate.
- Un salon = un Durable Object Cloudflare, de la sorte compatible avec l'offre gratuite. Le nombre de messages est limité pour tenir dans la limite quotidienne.

## 10. Technique

- JavaScript simple et Three.js, sans compilation, comme `kart/` et `party/`.
- `shared/aventure.js` contient toutes les règles, sans aucun affichage : le navigateur et les tests utilisent le même fichier.
- Tout le solo marche sans serveur : ce ne sont que des fichiers.
- Un niveau est un fichier où un caractère représente une case. Un robot de test, avec le vrai mouvement, prouve que chaque niveau peut être fini avec ses 3 Clochettes.
- Le quiz, le kart et Zinzin Party doivent continuer à marcher : `npm test` avant chaque fusion.
- Pas de lien vers Zinzin Aventure dans les autres jeux avant le lancement (étape 16).
- Buts : premier chargement sous 5 Mo, image fluide sur un téléphone moyen.

À savoir sur ce qui existe déjà :

- `makePilot` (`kart/js/fete.js`) donne un personnage debout. Il mesure entre 2,4 et 3,2 unités de haut (oreilles de Pipa comprises) : l'échelle 0,7 met Rouki à 1,7 case.
- Dans `makePilot`, les jambes sont soudées au corps. Pour courir, il faut les séparer sans changer le podium du kart ni les personnages de Zinzin Party (étape 3).
- Un personnage compte 7 000 à 13 000 triangles : 4 à l'écran ne posent pas de problème, mais les ennemis doivent rester plus simples.
- `kart/js/models.js` trouve ses images à côté de lui-même. En ligne, garder `kart/` et `aventure/` côte à côte évite de le modifier.
- Three.js pèse 670 Ko avant compression.

| Fichier prévu | Rôle | Étape |
|---|---|---|
| `shared/aventure.js` | mouvement, puis éléments, ennemis et pouvoirs ; sans affichage | 3, 4, 7 |
| `test/aventure.test.js` | mouvement, règles, sauvegarde ; ajouté à `npm test` | 3 |
| `test/aventure-niveaux.test.js` | le robot finit chaque niveau ; ajouté à `npm test` | 4 |
| `aventure/index.html`, `aventure/style.css` | page et écrans | 3 |
| `aventure/js/scene.js` | décor 3D, caméra, effets ; ne connaît pas les règles | 3 |
| `aventure/js/perso.js` | animations des 8 personnages | 3 |
| `aventure/js/commandes.js` | doigt et clavier | 3 |
| `aventure/js/main.js` | menus, déroulement d'un niveau | 3 |
| `aventure/niveaux/*.js` | un fichier par niveau | 4 |
| `aventure/essai.html` | lance n'importe quel niveau, avec la grille | 4 |
| `scripts/construire-aventure.js` | réunit dans `dist-aventure/` seulement les fichiers à mettre en ligne | 5 |
| `wrangler.jsonc` | réglages Cloudflare | 5 |
| `aventure/js/boss.js` | base commune des combats | 8 |
| `aventure/js/carte.js`, `aventure/js/sauvegarde.js` | carte et parties gardées | 8 |
| `aventure/img/` | dessins propres à Zinzin Aventure | 9 |
| `aventure/js/airs.js` | airs et bruitages | 12 |
| `aventure/js/net.js`, `server/aventure-salon.js` | jeu en ligne | 13 |

Réutilisés sans copie : personnages, objets, éléments de décor et textures du kart ; instruments et lecture du son de Zinzin Party.

## Étapes

- [ ] 1. Finir Zinzin Party (amis, remise des Couronnes, lancement) : ne bloque pas la suite
- [ ] 2. Fixer les règles : C1 fait, C2 à faire
- [ ] 3. Rouki court et saute (C3, C4)
- [ ] 4. Le premier niveau (C5 à C7)
- [ ] 5. Mettre le jeu sur Cloudflare (C8, C9)
- [ ] 6. Tester avec des amis (C10)
- [ ] 7. Les 4 pouvoirs (C11, C12)
- [ ] 8. Le premier monde complet (C13 à C15)
- [ ] 9. Les dessins (G1 à G7, C16)
- [ ] 10. Les 5 autres mondes (G8 à G17, C17 à C21)
- [ ] 11. Jouer avec les 8 Zinzins (C22)
- [ ] 12. Musiques et bruitages (C23)
- [ ] 13. De 1 à 4 joueurs en ligne (C24, C25)
- [ ] 14. L'histoire et la fin (G18, G19, C26)
- [ ] 15. Bonus au choix (C27 à C31)
- [ ] 16. Vérification et lancement (C32, C33, G20)
