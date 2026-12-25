# Zinzin Aventure : fiche du jeu

Jeu de plateforme en 3D vu de côté, avec les personnages de Zinzin Kart. Ce fichier est la mémoire du projet : le lire avant chaque étape, le mettre à jour après. Les prompts de chaque étape sont dans `docs/zinzin-aventure-plan.pdf`.

**État : règles et 24 niveaux écrits (C1, C2). Mouvement de Rouki (C3), image, commandes et terrain d'essai (C4) faits et testés. Étape 3 validée par l'utilisateur, sauts gardés tels quels. Pièces, caisses, Clochettes et page d'essai (C5) faits, testés et validés par l'utilisateur. Les 4 premiers ennemis (C6) faits, testés et validés par l'utilisateur. Niveau 1-1 (C7) fait, testé et validé par l'utilisateur. C8 et C9 sont déjà faits. Étape en cours : tester avec des amis (C10), un premier avis reçu (« bien aimé », sans détail), les autres attendus avant de construire les niveaux suivants. Piment et Miel (C11) faits, testés et validés par l'utilisateur : on garde les deux. Bulle et Balle rebond (C12) faits et testés.** C13 (niveaux 1-2 et 1-3), C14 (forteresse et combat) et C15 (carte, sauvegarde, accueil) faits, testés et validés par l'utilisateur (T2) : le monde 1 se joue en entier. Dessins de Gemini (G2 à G7) reçus, C16 fait, testé et validé par l'utilisateur (T2). Monde 2, Glacier Menthe (C17) fait, testé et validé par l'utilisateur (T2), avec les dessins G8 et G9. Monde 3, Nuit Foraine (C18) fait, testé et validé par l'utilisateur (T2), avec les dessins G10 et G11. Monde 4, Volcan Grenadine (C19) fait, testé et validé par l'utilisateur (T2), avec les dessins G12 et G13. Monde 5, Jungle Tambour (C20) fait, testé et validé par l'utilisateur (T2), avec les dessins G14 et G15. Monde 6, Planète Bonbon (C21) fait, testé et validé par l'utilisateur (T2), avec les dessins G16 et G17. Les 24 niveaux existent. Les 8 Zinzins jouables (C22) et le son (C23) sont faits et testés, pas encore en ligne : ils attendent la validation.

**En ligne sur Cloudflare : https://zinzin-aventure.zinzins.workers.dev** (Worker `zinzin-aventure`, fichiers statiques seulement, offre gratuite). Page d'essai : la même adresse avec `/#essai`. Mise à jour : `node scripts/construire-aventure.js`, puis envoi de `dist-aventure/` par Claude (connecteur Cloudflare) ou `npx wrangler deploy`. Rien d'autre que ce dossier ne part en ligne, `test/aventure-en-ligne.test.js` le vérifie. Pas de cache à vider. Adresse vérifiée le 25 décembre 2026 : jeu et page d’essai ouverts sans erreur, 93 fichiers, environ 2 Mo au premier chargement.

Copie privée de l'utilisateur : artifact « Zinzin Aventure » (slug `dc23a787-cf96-41d4-92fd-712d75dac5ab`). Mêmes fichiers que le dépôt ; seul `index.html` change (à la racine, chemins sans `../`). À mettre à jour après chaque étape visible.

Le genre est celui de New Super Mario Bros. : courir, sauter, explorer. Tout le reste est original : aucun personnage, ennemi, objet, niveau, son ou décor repris d'un jeu existant.

Les chiffres sont un point de départ. L'étape 3 les règle au toucher, l'étape 6 avec de vrais joueurs.

## Choix validés

- Le héros est Rouki le renard.
- Le jeu est hébergé sur Cloudflare, avec sa propre adresse. Le quiz, le kart et Zinzin Party restent sur leur serveur.
- Les images viennent de Gemini. Les musiques et bruitages sont fabriqués par calcul, comme dans Zinzin Party.
- Public : toute la famille. Facile à finir, difficile à terminer à 100 %.
- Sans cœur, on ne perd que le chemin depuis la dernière lanterne.
- Rouki court toujours ; pousser peu le joystick le fait marcher. Pas de bouton pour courir.
- Les niveaux finis se rejouent avec les amis libérés, chacun avec un petit avantage.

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

Le détail des 24 niveaux est au chapitre 11.

## 3. Le mouvement

1 case = 1 mètre. Le calcul avance par pas fixes de 1/60 de seconde, indépendants de l'affichage. Tous ces chiffres sont réunis en haut de `shared/aventure.js` (`CFG`).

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
| Baissé | 0,9 case de haut, sans avancer, sauf en glissant sur une pente ou dans un wagon |

Mesuré par les tests : 4 cases de haut en appuyant longtemps, 1,7 en appuyant à peine, 6,5 cases de long en pleine course et 8,7 avec la vrille.

Précisions décidées en programmant :

- On ne peut pas sauter deux fois de suite sur le même mur : un mur seul ne se grimpe pas, deux murs face à face oui.
- Si le sol est tout proche, un appui sur Saut est gardé pour l'atterrissage et ne lance pas la vrille.
- Le coin d'un bloc décale Rouki de 0,3 case au plus.
- Après un trou, Rouki ne bouge pas pendant 0,5 s, pour ne pas retomber avec le joystick poussé.
- Une plateforme mobile n'écrase jamais Rouki : sous un plafond, il passe à travers.
- Baissé sur une pente, il glisse jusqu'à 11 cases/s ; sous un plafond bas, il avance à 3 cases/s.
- Déjà prêts pour les mondes suivants : glace, tapis roulant, caramel, pesanteur faible et tête en bas. La nage viendra avec le niveau 1-2 (C13), la corde avec le 1-3.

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
| Se baisser | joystick vers le bas, au sol | flèche bas |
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

### Ce que C11 a mis en place

- Règles : `Player.power` (donné par la partie), `rush`, `hot`, `cling` (-1 ou 1 : mur, 2 : plafond), réglages dans `CFG` ; gouttes dans `Partie.drops`, réglages dans `REGLES.drop` ; un ennemi englué a `slow` (secondes restantes) et vit 3 fois moins vite. Commandes en plus : `power` et `up`.
- Piment : la ruée traverse et casse les caisses, s'arrête aux murs et bat tous les ennemis, même à piquants. Bouton tenu : une seule ruée.
- Miel : sauter contre un mur en poussant vers lui. Vers le mur ou vers le haut : monter ; vers le bas : descendre ; sans rien toucher : tenir. Saut : quitter le mur. Plafond : garder Saut appuyé en le touchant ; bas ou Saut : lâcher. Il s'arrête au bout d'un plafond. Une caisse frappée se casse toujours.
- Image : `TENUES` (`perso.js`), un héros par tenue ; recharge dessinée sur le bouton Pouvoir ; caméra qui suit quand on grimpe.
- Terrains `piment` et `miel` : finissables sans pouvoir ; leurs Clochettes demandent le pouvoir.
- Tests : `test/aventure-pouvoirs.test.js` ; étapes `fais`, `attends`, `pose` du robot pour les gestes de pouvoir.

### Ce que C12 a mis en place

- Bulle : `Player.bubble` (secondes restantes), `wet` (posée sur l'eau), `aired` (déjà servie depuis le dernier sol), `fly` et `burst`. Monte de 4 cases en 2 s, se dirige dans tous les sens. Pouvoir ou Saut l'éclate, avec un petit saut. Une par saut, sauf au ras de l'eau, où elle marche toujours. Lancée juste au-dessus de l'eau, elle s'y pose et flotte sans limite de temps ; vers le haut, elle repart.
- Balle : `Partie.balls`, `roll`, réglages dans `REGLES.ball`. 4 rebonds, puis elle éclate au choc suivant ; un tambour la renvoie plus haut sans compter de rebond. Bat les 4 ennemis, même à piquants. Deux au plus.
- Boutons et portes : `i` ouvre les portes `H` (rouges), `j` les portes `J` (bleues), dans la même salle. Une balle ou Rouki les enfonce ; une porte ouverte le reste, même après avoir perdu tous ses cœurs. Le vérificateur signale un bouton sans porte ou une porte sans bouton.
- Les quatre coffres sont dans le 1-1 : Balle (58), Bulle (124), Miel (163), Piment (191). Aucun n'est obligatoire. L'objet flotte au-dessus du coffre ; un pouvoir perdu le remplit dès qu'on s'éloigne de 5 cases.
- Terrains `bulle` et `balle` : finissables sans pouvoir ; leurs Clochettes demandent le pouvoir.

### Ce que C13 a mis en place

- Marée : `maree` dans un niveau (`bas`, `haut`, `time`, et `crue` pour l'eau qui monte sans redescendre). Nage : un appui sur Saut = une brasse, on coule doucement. Radeaux (`flot`), vannes `&` fermées à marée haute ; une vanne ne coince jamais Rouki.
- Bateau : `cordes` (on s'y accroche tout seul, haut et bas pour grimper, Saut pour lâcher), mâts `|`, planches fragiles `=` (tombent après 0,6 s, reviennent), `ponts` qui penchent, bois `+`.
- Tout suit l'horloge du niveau. Ce qui dépend du joueur (planches, crue) est dans `Player`, pour que le robot de test puisse chercher son chemin.
- Robot : buts `{ eau: 'haute' }` et `{ corde: n }`. Tests : `test/aventure-monde1.test.js`.

### Ce que C14 a mis en place

- `shared/aventure-boss.js` : base commune `Combat` (salle fermée, 3 coups, une méthode par coup, réveil, fuite, retour au début après une défaite) et `MACHINES`. Une machine = `cockpit`, `places`, 3 `phases` (suites de gestes), `gestes`, `ponts` (où marcher), `dangers` (ce qui fait mal).
- Pour ajouter un combat : une machine dans `MACHINES`, son image dans `MACHINES` de `aventure/js/baron.js`, ses sons dans `aventure/js/sons.js`, son robot dans `test/aventure-lutteur.js`. Les tests communs vérifient seuls que chaque attaque est annoncée au moins 0,8 s avant.
- Caractères : `h` cœur, `V` grille du baron, `Q` cage. `boss: { machine, x0, x1, y }` et `ami` dans le niveau.
- Pince-Tout : la pince suit Rouki, s'arrête 0,35 s, tape et reste coincée ; pince, bras, cockpit. Deuxième coup : deux frappes. Troisième : la pince balaie le sol, il faut sauter.
- Les sons des combats sont faits par calcul.

### Ce que C15 a mis en place

- `shared/aventure-sauvegarde.js` : `MONDES`, 3 parties, réglages, dans `localStorage` (`zinzin-aventure`). Une copie de l'écriture d'avant sert de secours ; ce qui est inconnu ou illisible n'est jamais effacé. Changer le format : augmenter `VERSION`, ajouter une étape dans `ETAPES` et un exemple dans `test/aventure-sauvegarde.test.js`, sans toucher aux anciens.
- Gardé à chaque lanterne et à chaque fin de niveau. Une Clochette est acquise dès la lanterne suivante. « Continuer » repart de la dernière lanterne ; si elle n'existe plus dans une nouvelle version, on repart du début du niveau.
- `aventure/js/carte.js` : une île par monde dans `ILES`. `aventure/js/menus.js` : accueil, choix de la partie, réglages (bruitages, grands boutons), aide.
- La page d'essai ne garde rien : elle ne touche pas aux parties.

### Ce que C16 a mis en place

- Fond du monde 1 : `scripts/dessins-aventure.py` découpe le dessin en morceaux (nuages, îles, phare, dunes) dans une seule planche, `aventure/img/fond1.webp`. `aventure/js/fond.js` les pose sur 5 plans, plus ou moins loin : ils défilent à des vitesses différentes, sans bord visible. Un autre monde = un autre dessin, sa planche et ses plans.
- Reconnaître sans les couleurs (`aventure/js/contour.js`) : trait sombre = danger (ennemis, machine), trait blanc = à ramasser, aucun trait = sol, caisses et décor. À garder pour tout nouvel élément. Vérifié en gris et en simulation de daltonisme.
- Ennemis, objets et baron refaits d'après les dessins ; les règles et les zones de contact n'ont pas changé.
- Affiche sur l'accueil et l'écran d'attente (`affiche.webp`). Tant que l'accueil est ouvert, la carte n'est pas dessinée.
- Aperçu du lien : `aventure/img/apercu.jpg` (1200 x 630). L'adresse complète du jeu est écrite dans `aventure/index.html` : la changer si le jeu déménage.
- Installation : `aventure/aventure.webmanifest` et trois icônes. Le script de construction corrige l'adresse de départ, car en ligne le jeu est à la racine.
- Dossier en ligne : 1,97 Mo (1,62 Mo avant).

### Ce que C17 a mis en place

- Glace (`*`, et toutes les pentes si `glace: true`) : on démarre et on s'arrête lentement ; baissé, on garde sa vitesse, et les pentes en donnent.
- `blocs` : on les pousse en marchant. Sur la glace ils glissent jusqu'au mur, sur la neige ils s'arrêtent tout de suite. Un bloc bouche un trou de sa largeur et casse le sol fissuré `:`. Le Piment les fait fondre ; le bouton vert `y` les remet en place. Un Glagla battu devient un petit bloc.
- `vents` : calme, puis un sifflement, puis le souffle ; la manche à air montre où on en est. `luges` : la dernière cabine se décroche. `glacons` : ils tremblent 0,75 s, puis tombent. `boule` : la boule de neige qui poursuit ; elle ne rattrape que celui qui s'arrête, et la caméra recule pour la montrer.
- `~` : eau glacée, on repart du dernier endroit sûr. Thèmes d'image : `neige`, `crevasse` (salles secrètes), `palais`.
- Pelle-Mêle : boule blanche, on saute dessus pour la renvoyer (une flèche verte le montre au début) ; boule bleue à piquants, on l'évite ; vague de neige annoncée. Une machine peut avoir `cockpit: null` et `frappe` ; `cadre: true` dans `baron.js` garde toute la machine dans l'image.
- Image : `aventure/js/glace.js` (blocs, vent, luge, glaçons...), planches `fond2.webp` et `fond2b.webp`, chargées à l'ouverture de la carte. `Fond.monde(1 ou 2)` change le fond.
- Carte : on passe le pont à pied d'une île à l'autre. Pour ouvrir une île, remplir `places` dans `ILES`.
- Tests : `test/aventure-monde2.test.js`, et le robot finit chaque niveau sans pouvoir, avec et sans les 3 Clochettes.

### Ce que C18 a mis en place

- `roues` : grandes roues, leurs nacelles sont des plateformes mobiles (`W.angle` donne l'angle à chaque pas). `canards: true` : des canards de bois à la place des nacelles. Une luge avec `roule` et `belt` est la roue qui se détache.
- `luges` avec `wagon: true` : le train fantôme. On y reste assis tant qu'il roule ; `libre` : la seconde où l'on peut sauter dans l'autre wagon ; `avec` : le wagon qui donne l'heure du départ.
- `barres` : obstacle bas (citrouille, on saute) ou haut (fantôme, on se baisse). Une flèche au-dessus de Rouki prévient 1,6 s avant : jaune vers le haut, bleue vers le bas, verte pour changer de wagon.
- `pannes` : 1,2 s de clignotement, puis 2 s de noir. Rien ne change dans les mouvements. Le bord des plateformes, les pièces et les yeux des ennemis restent visibles, et une petite lumière suit Rouki.
- Ennemis : Boing tremble 0,65 s dans sa boîte, puis bondit ; Toutou-Tamponne gronde, fonce tout droit, puis reste sonné.
- Ronde-Folle : 4 canards, puis 3, tournent autour du manège. Le capot rouge est fermé (on rebondit sans mal) ; quand il s'ouvre, une flèche verte montre le moteur. Des balles de jongleur tombent là où est le rond rouge. Au troisième tour, la lumière s'éteint.
- Image : `aventure/js/foire.js`, planches `fond3.webp` et `fond3b.webp`. Thèmes `foraine`, `tunnel` (train fantôme et salles secrètes), `chapiteau`. `Vue.nuit(0 à 1)` règle la lumière. Stands, chapiteaux, carrousel et arches de néon viennent du kart.
- Tests : `test/aventure-monde3.test.js`, et le robot finit chaque niveau sans pouvoir, avec et sans les 3 Clochettes. `node test/aventure-partie.test.js 3-` ne lance que les niveaux du monde 3.

### Ce que C19 a mis en place

- `sirops` : le sirop brûlant. Il peut monter à son rythme (4-1) ; on est touché, puis on repart du dernier sol sûr ou de la lanterne.
- `pierres` : elles s'enfoncent quand on est dessus et remontent quand on part. Un bouchon géant sert de monte-charge.
- `pistons` : ils tremblent et leur lampe s'allume avant de taper ; des rayures jaunes et noires montrent où. Bouchons qui sautent : des luges avec `bouchon`, `saute` et `retour`. Tapis roulants : `belt`, avec des flèches qui avancent dans le bon sens.
- Ennemis : Flamèche (`f`) laisse une trace qui brûle un court moment ; Théo (`v`) siffle, puis crache une colonne de vapeur qui porte Rouki vers le haut.
- Pince-Pelle : dalles fêlées (`$`). La pelle tape là où est le rond rouge et casse la dalle ; la machine fonce, tombe dans le trou et trempe dans le sirop. Au troisième tour, elle balaie le sol avec son long bras. Les dalles sont réparées entre deux tours. La caméra montre toute la salle.
- Image : `aventure/js/volcan.js`, planches `fond4.webp` et `fond4b.webp`. Thèmes `volcan`, `cuve` (salles secrètes), `usine` (4-3 et forteresse).
- Tests : `test/aventure-monde4.test.js`, et le robot finit chaque niveau sans pouvoir, avec et sans les 3 Clochettes. `node test/aventure-partie.test.js 4-` ne lance que les niveaux du monde 4.

### Ce que C20 a mis en place

- `rythmes` : les plateformes-tambours sautent d'une place à l'autre tous les 4 temps. Quatre lampes comptent les temps et un cadre en pointillés montre la place suivante : on peut jouer sans le son. Une couleur par groupe (orange, turquoise, rose).
- `fils` : les lianes où on glisse. On s'accroche tout seul, on saute pour lâcher. Des flèches montrent le sens.
- `cascades` : un rideau d'eau à traverser, sans danger. `voiles` : un passage secret caché derrière la terre, qui s'efface quand Rouki entre.
- `tournants` et `leviers` : marcher sur la dalle d'un levier fait pivoter les salles de la même couleur d'un quart de tour. Tout s'arrête pendant ce temps et la caméra recule (`Vue.regard`). Les ronds colorés montrent quelle salle tourne et dans quel sens.
- Ennemis : Croque-Fleur (`e`) dort, tremble, puis ouvre la gueule en mesure ; Bobanane (`w`) lève le bras, puis lance une banane en cloche.
- Totem-Tournis : 4 étages, un de moins à chaque coup réussi. Les étages s'allument un par temps (3 ou 4 temps), puis l'attaque part. La couleur la dit d'avance : orange et flèches vers le haut (vague au sol, on saute), bleu et flèches vers le bas (maillet volant, on se baisse), rose (tambours qui tombent dans les ronds). Puis le totem tourne et un tambour rouge arrive : on rebondit dessus pour sauter sur le baron.
- Image : `aventure/js/jungle.js`, planche `fond5.webp`. Thèmes `jungle`, `souche` (salles secrètes), `temple` (5-3), `totem` (forteresse).
- Tests : `test/aventure-monde5.test.js`, et le robot finit chaque niveau sans pouvoir, avec et sans les 3 Clochettes. `node test/aventure-partie.test.js 5-` ne lance que les niveaux du monde 5.

### Ce que C21 a mis en place

- `pesanteur` : la pesanteur du niveau (0,5 en 6-1 : on saute deux fois plus haut). `planetes` : des planètes rondes et un donut géant ; on marche dessus, et dans le donut.
- `envers` : des zones où la pesanteur se renverse. Rouki marche au plafond, ses commandes gauche et droite ne changent pas. Voile violet et flèches turquoise vers le haut dedans, flèches jaunes vers le bas juste à côté.
- Caramel (`%`) : on marche lentement et on saute moins haut. Gelée (`U`) : elle renvoie, plus haut si on garde Saut appuyé ; elle marche aussi au plafond. Des chevrons blancs montrent le sens.
- Ennemis : Gélatou (`u`) se coupe en deux petits quand on lui saute dessus ; Tournicotte (`l`) tourne, s'arrête avec des étoiles autour de la tête (on peut alors sauter dessus), tremble et repart.
- Cuillère-Fusée, le dernier combat : 1. des bonbons à renvoyer en sautant dessus (monde 1) ; 2. le sol chauffe d'un côté, quatre lampes comptent, et des biscuits sautent en rythme pour monter (mondes 4 et 5) ; 3. la pesanteur se renverse, toujours annoncée par de grandes flèches, et on retombe sur le baron.
- La forteresse 6-F reprend une idée de chaque monde, dans l'ordre : cordes, glace, grande roue, sirop et pierres, rythme, puis tête en bas.
- Image : `aventure/js/bonbon.js`, planche `fond6.webp`. Thèmes `bonbon`, `gelee` (6-2), `sucre` (salles secrètes), `gateau` (forteresse).
- Tests : `test/aventure-monde6.test.js`, et le robot finit chaque niveau sans pouvoir, avec et sans les 3 Clochettes. `node test/aventure-partie.test.js 6-` ne lance que les niveaux du monde 6.
- Reste à faire : la vraie fin de l'histoire avec C26.

### Ce que C22 a mis en place

- `DONS` dans `shared/aventure.js` : le petit avantage de chacun. Les niveaux restent faits pour un Zinzin sans avantage : aucune Clochette n'en demande un.
- Rouki : vrille plus longue. Bulo : une demi-case plus haut. Momo : son plongeon bat aussi les ennemis tout près. Lulu : reste accrochée aux murs 1,6 s. Grizou : casse les caisses de fer (`N`, 1 ou 2 par niveau, 15 pièces). Kiki : plane en gardant Saut appuyé après la vrille. Zed : double saut. Pipa : court plus vite, libre à 30 Clochettes.
- Choix sur la carte (`zinzins` dans `carte.js`), gardé dans la partie (`heros`). Démarches et danses : `ALLURES` et `DANSES` dans `perso.js`. Portraits : `scripts/portraits-aventure.js`.
- Dans une forteresse, si on joue avec l'ami prisonnier, c'est Rouki qui est dans la cage.
- Test : `test/aventure-amis.test.js`, les 24 niveaux avec les 8 Zinzins et les 3 Clochettes. `node test/aventure-amis.test.js momo 3-` n'en lance qu'une partie.

### Ce que C23 a mis en place

- `aventure/js/airs.js` : 14 musiques originales et les bruitages, sur le système de Zinzin Party, dans un fichier à part. Tout est fabriqué sur le téléphone, à côté du jeu (« worker ») ; sans worker, par petits bouts.
- `aventure/js/sons.js` : le son lui-même (réveil au premier toucher, boucles, étouffé sous l'eau, réglages). `aventure/js/ambiance.js` : quel air à quel moment, quel bruitage pour quel événement.
- Monde 5 et forteresses : 100 temps par minute. La musique suit le calcul du jeu (`Sons.cale`), pas l'inverse. `jungle@120` : le même air à un autre rythme.
- Dernier combat : 144 temps par minute, un demi-ton plus vite à chaque coup reçu. La musique s'efface pendant le compte des quatre lampes.
- Réglages : Musique et Bruitages séparés.
- `aventure/ecoute.html` : la page pour tout écouter. Elle n'est pas mise en ligne avec le jeu.
- Test : `test/aventure-son.test.js`.

## 7. Les dangers

- Quatre premiers ennemis (étape 4) : Pinçou le crabe, Boudin le ballon fâché, Cocopic la noix de coco à piquants, Bzzou le moustique. Puis 2 nouveaux par monde (chapitre 11).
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
- Un niveau est un fichier où un caractère représente une case ; les sols sont déjà définis dans `TILES` (`shared/aventure.js`). Un robot de test, avec le vrai mouvement, prouve que chaque niveau peut être fini avec ses 3 Clochettes.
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
| `test/aventure-partie.test.js` | le robot finit chaque niveau ; ajouté à `npm test` | 4 |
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
| `aventure/dessins/` | dessins d'origine de l'utilisateur, jamais mis en ligne | 9 |
| `aventure/img/` | images prêtes pour le jeu, faites par `scripts/dessins-aventure.py` | 9 |
| `aventure/js/glace.js` | objets du Glacier Menthe | 10 |
| `aventure/js/fond.js`, `aventure/js/contour.js` | décor lointain ; traits autour des choses | 9 |
| `aventure/js/airs.js` | airs et bruitages | 12 |
| `aventure/js/net.js`, `server/aventure-salon.js` | jeu en ligne | 13 |

Réutilisés sans copie : personnages, objets, éléments de décor et textures du kart ; instruments et lecture du son de Zinzin Party.

### Ce que C4 a mis en place

- **Personnage :** `makePilot(r, medal, true)` (`kart/js/fete.js`) donne en plus `legs` et `tail`, séparés du corps. Sans ce `true`, le pilote est exactement celui d'avant : le kart et Zinzin Party ne changent pas.
- **Animations :** `makePerso(racer).update(dt, état, x)` choisit l'attitude d'après `p.state` ; `land(v)` écrase un peu à l'atterrissage.
- **Image :** `Vue.build(niveau, world)` fabrique le terrain à partir des caractères du niveau ; `Vue.draw(...)` place la caméra. Elle garde la hauteur du sol quitté pendant un petit saut, et ne laisse jamais Rouki sortir de l'image. Environ 16 cases de large. Si l'image devient lente, elle passe d'elle-même en moins fin.
- **Niveau :** `aventure/niveaux/*.js` donne `{ id, name, start, end, rows, movers, signs }`, lisible par le jeu et par les tests.
- **Téléphone droit :** un écran invite à le tourner. « Jouer comme ça » couche le jeu dans la page, pour les téléphones dont la rotation est bloquée.
- **Robot :** `test/aventure-robot.js` cherche tout seul un chemin du départ à la fin avec le vrai mouvement. Chaque niveau doit passer ce test ; `goals` donne des étapes pour aller plus vite.

### Ce que C5 a mis en place

- `shared/aventure-partie.js` : les règles des objets (`REGLES`), le sens de chaque caractère (`LEGENDE`), `verifier(niveau)` et la classe `Partie`. Mouvement seul dans `shared/aventure.js`.
- `aventure/js/objets.js` (objets en 3D), `grille.js` (grille), `essai.js` (page d'essai), `aventure/niveaux/objets.js` (terrain des objets, avec une grotte secrète). Un nouveau niveau s'ajoute dans `aventure/niveaux/`, dans `index.html` et dans `ORDRE` (`main.js`).
- Salles secrètes : `salles: { nom: { theme: 'grotte', rows } }` ; un toboggan est une lettre de A à F, présente exactement deux fois, et marche dans les deux sens.
- Règles fixées : tambour 5 cases, 7 en appuyant juste avant ou juste après, ou en plongeant ; caisse 3 pièces ; coffre 10 pièces ou un pouvoir ; gong 5, 10, 20, 30 ou 50 pièces. Une chute coûte un cœur ; à 0, retour à la dernière lanterne avec 3 cœurs, sans les Clochettes non gardées.
- Les pouvoirs trouvés s'affichent mais ne servent qu'à l'étape 7. Rien n'est sauvegardé avant l'étape 8.
- `test/aventure-partie.test.js` : le robot finit chaque niveau et atteint ses 3 Clochettes (il remplace `aventure-niveaux.test.js`).

### Ce que C6 a mis en place

- `shared/aventure-ennemis.js` : `ESPECES` (taille, vitesse, zone), `GAINS`, et la classe `Troupe` (une par salle). Caractères : `c` Pinçou, `d` Boudin, `n` Cocopic, `z` Bzzou. `aventure/js/ennemis.js` les dessine, `aventure/niveaux/ennemis.js` est leur terrain d'essai.
- Sauter dessus : rebond de 1,6 case, 3,7 en tenant Saut. Cocopic pique toujours ; une caisse cassée sous lui le bat. `Partie.battre(e, ev)` servira aux pouvoirs (étape 7).
- Touché : le pouvoir d'abord, sinon un cœur ; recul, puis 2 s sans danger, aussi après un trou. Les ennemis battus reviennent seulement quand on perd tous ses cœurs.
- Rien n'attaque sans prévenir : un ennemi dort loin du joueur (`REVEIL`), reste dans sa zone (`range`), et ne peut blesser qu'après 0,35 s dans la zone toujours visible (`VU`). Un « ! » s'affiche au-dessus de lui, et un « ! » rouge au bord de l'écran quand il arrive de l'extérieur.
- `verifier` refuse un ennemi trop près du départ, d'une lanterne ou d'un toboggan. Le robot tient compte des ennemis et ne doit jamais être touché.

### Ce que C7 a mis en place

- `aventure/niveaux/1-1.js` : 232 cases et une grotte entre deux toboggans (A et B), donc un vrai passage, facultatif. Aucun texte dans le niveau. Un niveau de l'aventure a `monde` ; un terrain d'essai n'en a pas et garde ses panneaux et ses messages d'aide.
- L'adresse du jeu ouvre le 1-1. `ORDRE` (`main.js`) contient seulement les niveaux de l'aventure ; les terrains d'essai s'ouvrent par `/essai`.
- Début (nom du niveau, Rouki salue), fin (feu d'artifice au gong, Rouki saute de joie), carte de résultat (Clochettes, pièces, temps, gong), Recommencer dans la pause.
- Robot : `parcours(niveau, plan)` joue une vraie partie du départ au gong. `PLANS` (`test/aventure-partie.test.js`) donne pour chaque niveau le chemin direct et le parcours avec les 3 Clochettes ; un niveau sans plan fait échouer les tests. Un niveau de l'aventure doit aussi avoir 2 lanternes, une salle secrète, 200 à 280 cases, aucun texte et le gong à 50 pièces possible.
- Le robot met 29 s par le chemin direct et 42 s avec tout. Les 2 minutes prévues pour une première partie restent à mesurer avec de vrais joueurs (C10).

## 11. Les 24 niveaux

Chaque niveau apprend son idée en trois temps : **sans danger**, **plus dur**, puis **la surprise**. Il a 3 Clochettes, 2 lanternes (dans une forteresse, 1 juste avant le combat) et au moins une salle secrète hors forteresse. Tout peut être fini par Rouki sans pouvoir ; un pouvoir ou un ami offre un raccourci, jamais le seul chemin.

### Monde 1 : Plage Mangue

- **Ambiance :** plage ensoleillée, palmiers, cabanes, épaves.
- **Idée du monde :** les marées : l'eau monte et descend.
- **Les 4 premiers ennemis :** Pinçou (marche, demi-tour au bord), Boudin (rebondit), Cocopic (piquants dessus), Bzzou (vole en vagues).
- **Machine du baron :** le Pince-Tout, un crabe mécanique géant.
- **Ami libéré :** Bulo, saute une demi-case plus haut.

| Niveau | Idée | Sans danger | Plus dur | La surprise |
|---|---|---|---|---|
| 1-1 « Premiers sauts » | courir, sauter, plonger, sans aucun texte | marches et pièces, puis un Pinçou seul sur du plat | trous de 3 puis 4 cases avec des Boudins | un toboggan mène à une grotte pleine de pièces |
| 1-2 « La grotte aux marées » | l'eau monte et descend toutes les 6 secondes ; à marée haute, on nage plus haut | un bassin sans ennemi, avec une Clochette visible seulement à marée haute | passages à prendre à marée basse, entre des Cocopics | la dernière marée continue de monter et fait sortir par le toit |
| 1-3 « Le vieux bateau » | cordes où se balancer, planches qui s'écroulent | une corde au-dessus d'un sol sans danger | deux cordes de suite, puis des planches qui tombent après 0,6 s | le bateau penche et les pentes changent de sens |
| 1-F « Le fort de sable » | tout le monde 1 en plus court | marée et planches ensemble, au-dessus du sable | petites tours qui s'effritent, avec des Bzzous | combat : ses pinces restent coincées dans le sable, on monte dessus jusqu'au cockpit |

### Monde 2 : Glacier Menthe

- **Ambiance :** glace vert menthe, sapins, aurore.
- **Idée du monde :** le sol qui glisse et la glace à pousser.
- **Un copain :** Glissou, le pingouin dodu. L'utilisateur le trouve trop mignon pour être un méchant : il ne fait jamais mal, et sauter sur son dos envoie très haut.
- **1 nouvel ennemi :** Glagla (glaçon à pattes, devient un bloc quand on saute dessus).
- **Machine du baron :** le Pelle-Mêle, un chasse-neige qui lance des boules de neige.
- **Ami libéré :** Momo, plongeon plus puissant.

| Niveau | Idée | Sans danger | Plus dur | La surprise |
|---|---|---|---|---|
| 2-1 « Première glissade » | la glace garde l'élan, les pentes donnent de la vitesse | longue pente sans trou, bordée de neige | glace, trous, et Glissou qui sert de tremplin | grande descente baissé, poursuivi par une boule de neige qui n'atteint jamais un joueur qui avance |
| 2-2 « Les blocs gelés » | pousser des blocs ou des Glaglas pour faire une marche | un bloc, une marche trop haute, rien d'autre | un bloc à faire glisser dans un trou pour le boucher | le sol fissuré : le bloc ouvre un étage caché. Un bouton remet les blocs en place |
| 2-3 « Le téléphérique » | cabines qui montent et descendent, avec du vent | une cabine lente, sans vent | le vent souffle après un sifflement et pousse les sauts | la dernière cabine se décroche et devient une luge |
| 2-F « Le palais givré » | glace et blocs ensemble | blocs à pousser sur une glace plate | cabines entre des glaçons qui tombent après avoir tremblé | combat : on saute sur les boules de neige pour les renvoyer |

### Monde 3 : Nuit Foraine

- **Ambiance :** fête foraine la nuit, guirlandes, ciel violet.
- **Idée du monde :** les manèges et les lumières.
- **2 nouveaux ennemis :** Boing (boîte à surprise, bondit après avoir tremblé), Toutou-Tamponne (auto tamponneuse, fonce en ligne droite).
- **Machine du baron :** la Ronde-Folle, un carrousel volant avec des canards.
- **Ami libéré :** Lulu, reste accrochée aux murs.

| Niveau | Idée | Sans danger | Plus dur | La surprise |
|---|---|---|---|---|
| 3-1 « La grande roue » | nacelles qui tournent et servent de plateformes | une petite roue lente au ras du sol | deux roues de sens contraires, avec des Boings | une roue se détache et roule : on court dessus |
| 3-2 « Le train fantôme » | le wagon avance seul ; on saute et on se baisse | un seul obstacle à la fois, annoncé par un panneau | obstacles hauts et bas mélangés, pièces en l'air | le rail se coupe : on change de wagon en plein saut |
| 3-3 « Panne de courant » | la lumière s'éteint 2 secondes après un clignotement ; le bord des plateformes reste visible | une panne sur un sol plat | plateformes et Toutou-Tamponnes pendant les pannes | tout s'éteint : seules les pièces brillent et montrent le chemin |
| 3-F « Le grand chapiteau » | manèges et lumières ensemble | petite roue éclairée par un projecteur | canards qui tournent au-dessus du vide | combat : sauter de canard en canard jusqu'au moteur |

### Monde 4 : Volcan Grenadine

- **Ambiance :** roche violette, sirop rouge, fumée rose.
- **Idée du monde :** le sirop qui monte.
- **2 nouveaux ennemis :** Flamèche (petite flamme rose, laisse une trace chaude 1 s), Théo-Tortue (tortue-théière, souffle de la vapeur vers le haut : on s'en sert pour monter).
- **Machine du baron :** la Pince-Pelle, une pelleteuse à pattes de homard.
- **Ami libéré :** Grizou, casse les caisses solides.

| Niveau | Idée | Sans danger | Plus dur | La surprise |
|---|---|---|---|---|
| 4-1 « Ça déborde » | grimper pendant que le sirop monte | il monte très lentement, avec une grande réserve | il accélère un peu, avec des choix de chemin | la vapeur d'une Théo-Tortue propulse jusqu'en haut |
| 4-2 « Les pierres flottantes » | les pierres s'enfoncent sous le poids et remontent | une pierre entre deux sols sûrs | suites de pierres, avec des Flamèches | une pierre géante descend une rivière de sirop |
| 4-3 « L'usine à sirop » | tapis roulants, pistons, bouchons qui sautent | un tapis lent, sans danger | tapis contraires et pistons en rythme régulier | un bouchon géant saute et emporte Rouki au toit |
| 4-F « La marmite » | sirop et machines ensemble | pierres et un seul piston | tapis au-dessus du sirop | combat : elle casse le sol ; on l'attire au bord pour la faire basculer |

### Monde 5 : Jungle Tambour

- **Ambiance :** arbres géants, temples ronds, brume.
- **Idée du monde :** le rythme.
- **2 nouveaux ennemis :** Croque-Fleur (plante déguisée, ouvre la bouche en mesure), Bobanane (singe en bois, lance des bananes en cloche).
- **Machine du baron :** le Totem-Tournis, un totem à quatre étages.
- **Ami libéré :** Kiki, plane plus longtemps.

| Niveau | Idée | Sans danger | Plus dur | La surprise |
|---|---|---|---|---|
| 5-1 « En rythme » | les plateformes changent de place tous les 4 temps, à 100 temps par minute | deux plateformes seulement ; une lumière montre les temps | trois groupes qui alternent, avec des Croque-Fleurs | le rythme passe à 120 pour la dernière partie |
| 5-2 « De liane en liane » | se balancer et glisser au-dessus du vide | une liane au-dessus d'un sol sûr | lianes et longues glissades, avec des Bobananes | on glisse à travers une cascade vers un chemin caché |
| 5-3 « Le temple qui tourne » | un bouton fait tourner une salle d'un quart de tour, avec Rouki à l'abri | une salle vide, une seule sortie | deux salles à tourner dans le bon ordre | le temple entier tourne et la porte d'entrée devient la sortie |
| 5-F « Le grand tambour » | rythme et lianes ensemble | plateformes lentes | lianes en mesure | combat : chaque coup réussi enlève un étage ; il annonce ses attaques en musique et en lumière |

### Monde 6 : Planète Bonbon

- **Ambiance :** espace rose et violet, donuts, barbe à papa.
- **Idée du monde :** la gravité.
- **2 nouveaux ennemis :** Gélatou (ourson en gelée, se coupe en deux petits), Tournicotte (sucette qui tourne, on saute dessus quand elle s'arrête).
- **Machine du baron :** la Cuillère-Fusée, une fusée en forme de cuillère.
- **Ami libéré :** Zed, double saut.

| Niveau | Idée | Sans danger | Plus dur | La surprise |
|---|---|---|---|---|
| 6-1 « Un bond de géant » | pesanteur divisée par deux dans tout le niveau | grands espaces sans danger | planètes rondes espacées, avec des Tournicottes | un anneau de donut à parcourir en l'air |
| 6-2 « Tout colle, tout rebondit » | le caramel ralentit et colle, la gelée fait rebondir | une flaque de chaque, bien séparées | il faut quitter le caramel pour atteindre la gelée | la gelée au plafond : on rebondit entre les deux |
| 6-3 « Tête en bas » | la pesanteur s'inverse dans des zones marquées par de grandes flèches | un couloir fermé : on marche au plafond sans risque | zones qui alternent, avec des Gélatous des deux côtés | une chute à travers trois zones, à diriger |
| 6-F « Le gâteau du baron » | une idée de chaque monde, dans l'ordre | chaque idée revient d'abord seule | puis deux par deux | dernier combat en 3 parties : boules à renvoyer, plateformes en rythme, pesanteur inversée |

### Risques et ordre de construction

| Niveau | Pourquoi c'est risqué | Comment le réduire | Solution de repli |
|---|---|---|---|
| 5-3 | la salle tourne : collisions, caméra et ennemis changent ensemble | seulement des quarts de tour, Rouki enfermé dans une cabine et rien ne bouge pendant la rotation | remplacer par des salles qui glissent |
| 6-3 | tout le mouvement doit marcher à l'envers | prévoir le sens de la pesanteur dans le mouvement dès l'étape 3 | des ventilateurs qui portent vers le haut |
| 5-1 | son en retard sur certains téléphones, et décalage en ligne | le calcul du jeu donne le rythme, la musique le suit ; tout se voit aussi | plateformes régulières, sans lien avec la musique |
| 1-3, 5-2 | une corde agréable est longue à régler | une seule corde commune aux deux niveaux ; on s'y accroche tout seul, Saut pour lâcher | des plateformes qui se balancent |
| 3-2 | facile de perdre sans comprendre | panneaux 1,5 s avant chaque obstacle, lanterne dans le wagon | un wagon plus lent |
| 1-2 | nager demande un deuxième mouvement | nage très simple : Saut pour monter, on coule doucement | de l'eau peu profonde qui porte des radeaux |

Le robot de test est un risque général : il doit tenir compte de ce qui bouge (marée, roues, sirop, rythme). Tout suit donc une horloge du niveau, sans hasard, pour rejouer exactement la même situation.

À prévoir dès le mouvement de l'étape 3, même si cela sert plus tard : sens et force de la pesanteur, sol qui glisse, sol qui pousse, sol qui colle, eau.

Ordre : le monde 1 en entier (étape 8), puis les mondes dans l'ordre (étape 10). Dans les mondes 5 et 6, faire d'abord un petit essai de 5-3 et de 6-3 avant de construire le reste.

## Étapes

- [ ] 1. Finir Zinzin Party (amis, remise des Couronnes, lancement) : ne bloque pas la suite
- [x] 2. Fixer les règles (C1, C2)
- [x] 3. Rouki court et saute (C3, C4)
- [x] 4. Le premier niveau (C5 à C7)
- [x] 5. Mettre le jeu sur Cloudflare (C8, C9)
- [ ] 6. Tester avec des amis (C10)
- [ ] 7. Les 4 pouvoirs (C11, C12)
- [x] 8. Le premier monde complet (C13 à C15)
- [x] 9. Les dessins (G1 à G7, C16)
- [x] 10. Les 5 autres mondes (G8 à G17, C17 à C21)
- [ ] 11. Jouer avec les 8 Zinzins (C22) : fait et testé, à valider
- [ ] 12. Musiques et bruitages (C23) : fait et testé, à écouter et à valider
- [ ] 13. De 1 à 4 joueurs en ligne (C24, C25)
- [ ] 14. L'histoire et la fin (G18, G19, C26)
- [ ] 15. Bonus au choix (C27 à C31)
- [ ] 16. Vérification et lancement (C32, C33, G20)
