# Zinzin Party : fiche du jeu

Jeu de plateau en 3D avec des mini-jeux, avec les 8 pilotes de Zinzin Kart. Ce fichier est la mémoire du projet : le lire avant chaque étape, le mettre à jour après. Les prompts de chaque étape sont dans `docs/zinzin-party-plan.pdf`.

**État : partie en solo jouable sur l'Île Mangue, avec Pluie de Mangues, Pile Dix, Dalles Fondantes et La Barre Folle (C9). Partie complète, sauvegardée, avec pause et aide (C10). Jeu en ligne : salons, plateau (C12) et les 4 mini-jeux (C13), réactions (C14). Cinquième mini-jeu, en solo et en ligne : Peinture Fraîche (C15). Les sept autres mini-jeux, en solo et en ligne : Suis le Tambour, Course de Baignoires, Ballon Géant, Tir à la Corde, Le Géant et les Trois, La Lampe et les Ombres (C16 à C22) ; pas encore mis en ligne sur le site ni essayés par des joueurs. Avis des amis (C11) pas encore reçus.**

Tout est original : aucun nom, personnage, plateau, objet, musique ou mini-jeu copié d'un jeu existant.

Les chiffres sont un point de départ. L'étape 3 les vérifie avec des milliers de parties simulées, l'étape 6 avec de vrais joueurs.

## Choix validés

- Chacun joue à son tour sur le plateau.
- On peut voler des pièces, jamais une Couronne.
- Le dé va de 1 à 10 (avec 1 à 6, on n'atteignait presque jamais la Couronne).
- Les 2 Couronnes bonus sont une surprise révélée à la fin.
- Public : toute la famille. Règles simples, mini-jeux compris en 10 secondes, questions faciles à moyennes.

## 1. La partie

| Réglage | Valeur |
|---|---|
| Joueurs | 4, chacun sur son téléphone, pilotes tous différents |
| Places vides | robots, niveau Tranquille, Sport ou Zinzin |
| Durée | 8, 12 ou 15 tours (8 par défaut) : environ 11, 16 et 20 minutes |
| Départ | 10 pièces, 0 Couronne, 0 objet, tous sur la case Départ |
| Ordre de jeu | un mini-jeu « chacun pour soi », sans pièces à gagner, ouvre la partie : le classement donne l'ordre, et deux joueurs à égalité sont départagés au hasard (à la première place : mort subite). Il s'ajoute aux mini-jeux des tours. L'ordre reste le même toute la partie |

Un tour : les 4 joueurs jouent l'un après l'autre, puis tout le monde fait un mini-jeu.

## 2. Le tour d'un joueur

1. Il peut utiliser un objet (un seul par tour).
2. Il lance le dé, de 1 à 10, chaque face ayant la même chance.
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
- **Surprise :** 10 événements courts, à parts égales parmi ceux qui changeraient quelque chose. Aucun ne touche aux Couronnes déjà gagnées :
  pluie (4 pièces pour chacun), la Couronne déménage, cadeau au dernier (8 pièces), échange de tous ses objets avec un joueur au hasard, grand vent (tout le monde avance de 2 cases, sans achat ni effet de case), trésor (+8), mouette (-5), objet gratuit, partage (le plus riche donne 5 pièces au plus pauvre), toucan (emporté à 4 cases de la Couronne).

## 5. Mini-jeux

Un après chaque tour, 60 secondes au maximum, un joystick et un seul bouton. Tirés au hasard, jamais deux fois de suite, avec une carte de règles et un essai libre avant.

| Type | Mini-jeux | Pièces |
|---|---|---|
| Chacun pour soi | Pluie de Mangues, Pile Dix, Dalles Fondantes, La Barre Folle, Peinture Fraîche, Suis le Tambour, Course de Baignoires | 10, 6, 3, 1 |
| 2 contre 2 | Ballon Géant, Tir à la Corde | 8 par gagnant, 2 par perdant |
| 1 contre 3 | Le Géant et les Trois, La Lampe et les Ombres | 10 au joueur seul s'il gagne, sinon 6 à chacun des trois ; 0 pour le camp perdant |

- Ex aequo : chacun reçoit les pièces de la meilleure place partagée (deux premiers : 10 et 10, puis 3 et 1).
- Match nul en équipe : 5 pièces chacun.
- Les équipes sont tirées au hasard. À 1 contre 3, le joueur seul est celui qui l'a été le moins souvent, au hasard en cas d'égalité.
- Duels : les mini-jeux marqués `duel` dans `shared/party.js`.
- Tirage : les mini-jeux jamais vus et les plus anciens d'abord, dans le désordre ; les derniers joués attendent. La liste des jeux déjà vus est gardée sur le téléphone d'une partie à l'autre (`zinzin-party-vus`) et sert aussi aux duels ; en ligne, le serveur réunit les listes de tous les joueurs du salon (`together` dans `shared/party.js`). Mesuré : au moins 23 mini-jeux avant de revoir le même. Jamais deux fois de suite, duels compris. Si le seul jeu de duel disponible vient de sortir, le duel se joue sur un autre mini-jeu « chacun pour soi », à deux.
- Mesuré sur 3 parties réelles de 6 tours : environ 8 minutes (jugé trop court, d'où 8 tours au minimum), dont 55 % de mini-jeux ; les 3 robots prennent 12 s par tour, et l'attente la plus longue est de 15 à 22 s.
- Les quatre premiers à construire : Pluie de Mangues, Pile Dix, Dalles Fondantes, La Barre Folle.

### Règles communes

- **Commandes :** joystick à gauche, un gros bouton à droite. Au clavier : flèches et Espace. Quand il faut choisir (tambours, réponses), on pousse le joystick vers son choix puis on appuie, ou on touche directement le choix.
- **Déroulé :** carte de règles, essai libre, compte à rebours de 3 secondes, jeu, résultat. La durée indiquée est celle du jeu seul, manches et pauses comprises.
- **Mon pilote :** en solo, contour, cercle et flèche rose fluo, sur le plateau et dans les mini-jeux.
- **Lisible par tous :** jamais la couleur seule (toujours une forme ou un motif en plus), jamais le son seul (toujours un signal visuel).
- **Éliminé :** on regarde la fin et on peut envoyer des réactions. Plus on tient longtemps, meilleure est la place.
- **Équilibre :** le pilote choisi ne change que l'apparence. Ses qualités du kart ne comptent pas ici.
- **Robots :** ils ne trichent pas. Ils voient ce qu'un joueur verrait, avec un temps de réaction : Tranquille 0,7 s, Sport 0,4 s, Zinzin 0,25 s. Les chiffres « T / S / Z » ci-dessous sont dans cet ordre.
- **En ligne :** même départ et même hasard pour tous. Chaque téléphone calcule son pilote ; ce qui est partagé (ballon, corde) est calculé à un seul endroit.

### Chacun pour soi

**1. Pluie de Mangues** (45 s)
- But : attraper le plus de mangues qui tombent dans une arène ronde.
- Commandes : joystick pour courir, bouton pour bousculer (recharge 2 s).
- Détail : l'ombre au sol montre où ça tombe. Mangue 1 point, mangue dorée 3 points. Piment : -2 mangues et étourdi 1 s. De plus en plus vite.
- Gagner : le plus de points. Égalité : le plus de mangues dorées, sinon ex aequo.
- Robots : visent la mangue la plus proche (T) ou la plus rentable (S, Z). Ne voient pas le piment 40 / 20 / 8 % du temps.

**2. Pile Dix** (45 s, 2 manches)
- But : arrêter un chrono caché le plus près possible de 10 secondes.
- Commandes : bouton.
- Détail : le chrono se cache après 3 s. Sans réponse à 15 s, l'écart compté est de 5 s. Choix secrets jusqu'à la révélation.
- Gagner : le plus petit total des 2 écarts, au centième. Égalité : la meilleure manche, sinon ex aequo.
- Robots : écart moyen de 1,2 / 0,6 / 0,3 s, au-dessus ou au-dessous.
- Duel : oui.

**3. Dalles Fondantes** (60 s)
- But : rester sur des dalles de glace qui cèdent.
- Commandes : joystick pour courir, bouton pour sauter.
- Détail : la glace tient 2,5 s au départ. Ensuite, une dalle touchée se fissure, tombe après 0,8 s, puis regèle au bout de 3 à 7 s (sinon les 91 dalles disparaîtraient en 10 s). À partir de 40 s, plus rien ne regèle et les dalles du bord tombent aussi toutes seules, avec un signal 1 s avant. À 60 s, tout est tombé.
- Gagner : le dernier debout. Tombés à 3 centièmes près : ex aequo.
- Robots : prévoient 1 / 2 / 4 dalles d'avance et ratent un saut 15 / 7 / 3 % du temps.

**4. La Barre Folle** (60 s)
- But : sauter par-dessus une barre qui tourne.
- Commandes : un seul bouton, sauter.
- Détail : la barre démarre doucement (premier passage après 1,5 s au moins), puis accélère. À partir de 20 s, elle peut changer de sens, annoncé 1 s avant. À 35 s arrive une seconde barre, plus haute : il faut alors rester au sol quand elle passe. Le changement de sens ne se fait que loin des pilotes, et un test vérifie qu'on peut toujours s'en sortir.
- Gagner : le dernier sur la plateforme. S'ils sont plusieurs à 60 s : ex aequo.
- Robots : ratent un saut 8 / 4 / 1,5 % du temps, deux fois plus juste après un changement de sens.

**5. Peinture Fraîche** (45 s)
- But : avoir le plus de carreaux à sa couleur.
- Commandes : joystick pour courir, bouton pour foncer (recharge 3 s).
- Détail : on peint où l'on passe, même sur les autres. Un pot apparaît toutes les 10 s et peint un carré de 3 sur 3. Chaque joueur a une couleur et un motif. Sol de 15 sur 9 carreaux. Scores cachés à partir de 35 s, puis décompte de 5 s après la fin : tout le monde monte ensemble, le dernier qui monte encore gagne.
- Mesuré sur 200 parties : un robot Zinzin gagne 64 % du temps contre deux Sport et un Tranquille ; quatre robots Sport gagnent chacun environ une fois sur quatre.
- Gagner : le plus de carreaux à la fin. Même nombre : ex aequo.
- Robots : au hasard (T), vers les zones libres (S), vers les zones du premier et les pots (Z).

**6. Suis le Tambour** (60 s)
- But : refaire une suite de sons et de couleurs.
- Commandes : joystick vers un des 4 tambours puis bouton, ou toucher le tambour.
- Détail : 4 manches avec des suites de 3, 4, 5 puis 6 notes. Tout le monde joue en même temps, 8 s au maximum pour répondre. Une erreur : éliminé. Chaque tambour a sa couleur, sa forme et son son.
- Gagner : le plus de manches réussies, puis le temps total de réponse le plus court.
- Robots : se trompent sur une note 8 / 4 / 1,5 % du temps.
- Duel : oui.

**7. Quiz Éclair** : retiré à la demande de l'utilisateur (27 décembre 2026).

**8. Course de Baignoires** (50 s au maximum)
- But : arriver le premier au bout d'une rivière.
- Commandes : joystick pour aller à gauche ou à droite, bouton pour sauter. La baignoire avance toute seule.
- Détail : bouées et canards géants ralentissent 1 s, les vagues donnent un coup de vitesse, les sauts passent par-dessus les petits obstacles. Environ 40 s de course.
- Gagner : ordre d'arrivée, puis distance parcourue si le temps est fini.
- Robots : évitent 60 / 78 / 90 % des obstacles et prennent 30 / 55 / 80 % des vagues. Aucun ne va plus vite pour rattraper un joueur.

### 2 contre 2

**9. Ballon Géant** (60 s)
- But : pousser un ballon énorme dans le but adverse.
- Commandes : joystick pour courir et pousser, bouton pour foncer (recharge 2 s).
- Détail : après un but, tout le monde se replace en 2 s. Terrain fermé, le ballon ne sort jamais.
- Gagner : le plus de buts. Égalité à 60 s : l'équipe dont le but est le plus loin du ballon gagne ; au centre exact, match nul.
- Robots : suivent le ballon (T), gardent aussi leur but (S), se répartissent attaque et défense (Z).

**10. Tir à la Corde** (40 s)
- But : tirer l'autre équipe dans une mare de miel.
- Commandes : bouton, en rythme avec un cercle qui se referme.
- Détail : un temps toutes les 1,2 s, puis 0,8 s à la fin. Bon moment : 1 force, parfait : 2, raté : 0. Deux « parfaits » ensemble : +1.
- Gagner : équipe adverse dans le miel, ou corde de son côté à la fin. Au centre exact : match nul.
- Robots : réussissent 55 / 72 / 88 % des temps, dont 10 / 25 / 45 % de parfaits.

### 1 contre 3

**11. Le Géant et les Trois** (45 s)
- But : le géant garde le haut d'une pente ; les trois veulent sonner la cloche.
- Commandes : géant : joystick pour se déplacer en haut, bouton pour lancer une pastèque (recharge 1,2 s). Les trois : joystick pour monter, bouton pour sauter.
- Détail : touché par une pastèque, on glisse vers le bas et on est étourdi 1 s. Personne n'est éliminé.
- Gagner : les trois, si l'un d'eux touche la cloche avant la fin. Sinon, le géant.
- Robots : le géant vise au hasard (T), le plus haut (S) ou anticipe (Z). Les trois évitent 50 / 68 / 82 % des pastèques.

**12. La Lampe et les Ombres** (50 s)
- But : dans un grenier sombre, les trois ombres ramassent 5 clochettes ; le porteur de lampe les en empêche.
- Commandes : porteur : joystick pour marcher et éclairer, bouton pour élargir la lumière 1 s (recharge 6 s). Ombres : joystick pour se déplacer, bouton pour filer (recharge 4 s).
- Fait en C22 : deux clochettes à la fois (6 en tout), et il faut rester 2,5 s dessus pour la décrocher ; sinon les ombres gagnaient en 4 secondes. Des coffres arrêtent la lumière.
- Détail : une ombre éclairée 1 s sans interruption est renvoyée au départ pour 3 s. Une clochette ramassée sonne et montre une direction au porteur. Le grenier reste assez clair pour se repérer. Ambiance drôle, jamais effrayante.
- Gagner : les ombres, avec 5 clochettes avant la fin. Sinon, le porteur.
- Robots : le porteur ne sait que ce qu'il éclaire et entend ; il cherche au hasard (T), va vers le dernier son (S), garde les clochettes restantes (Z). Les ombres fuient la lumière avec le temps de réaction de leur niveau.

Dans les deux jeux à 1 contre 3, chaque camp doit gagner entre 45 et 55 % des parties entre robots de même niveau. Mesuré sur 300 parties par niveau (T / S / Z) : le Géant gagne 50 / 49 / 48 %, le porteur de lampe 52 / 55 / 51 %. `test/party.test.js` refuse de sortir de 40 à 60 %.

Le Ballon Géant en ligne (C19) : le serveur calcule le seul ballon qui compte, chaque téléphone le calcule aussi puis se recale (`world`, `setWorld`). Avec 300 ms de retard, l'écart moyen est de 0,7 m pour un ballon de 2,9 m de large ; il peut sauter au moment d'un gros choc. À juger avec de vrais téléphones.

### Risques et ordre de construction

| Risque | Mini-jeu | Pourquoi | Parade |
|---|---|---|---|
| Fort | Ballon Géant | 4 joueurs poussent le même ballon avec des connexions différentes : il peut sauter ou réagir en retard | un seul calcul du ballon, ballon lourd et lent ; essai en ligne avec 300 ms de retard avant de soigner le décor |
| Fort | La Lampe et les Ombres | équilibre difficile, peu visible au soleil, lumière lourde pour un téléphone, et les positions cachées circulent en ligne | pénombre et non noir, une fausse lumière légère, positions cachées envoyées seulement quand c'est utile |
| Moyen | Le Géant et les Trois | peut devenir impossible ou trop facile pour un camp | régler largeur de pente et recharge avec des parties de robots |
| Moyen | Tir à la Corde | le rythme demande de la précision ; les écouteurs sans fil retardent le son | juger l'appui sur le téléphone du joueur, se fier au cercle et pas au son |
| Moyen | Peinture Fraîche | deux joueurs peignent le même carreau au même instant | un seul endroit décide de chaque carreau |
| Faible | les 7 autres | chacun joue surtout sa propre partie | base commune de l'étape 5 |

Ordre conseillé à l'étape 8 : Suis le Tambour, Course de Baignoires, Peinture Fraîche, Tir à la Corde, Le Géant et les Trois, Ballon Géant, La Lampe et les Ombres. Si les deux derniers ne sont pas amusants dès le premier essai, on les remplace.

## 6. Objets (étape 9)

3 au maximum par joueur, un seul achat par visite.

Prix réglés avec `node test/party-objets.js` : un robot n'achète que cet objet, les trois autres rien ; 25 % de victoires veut dire que l'objet vaut son prix. Mesure en 8 / 12 / 15 tours, robots Zinzin, 2 000 parties.

| Objet | Prix | Prix prévu | Effet | Victoires |
|---|---|---|---|---|
| Flaque de miel | 3 | 4 | posée sur ma case, arrête le prochain adversaire qui passe, puis disparaît | 23 / 24 / 22 % |
| Bulle bouclier | 3 | 4 | annule le prochain objet qui me vise, miel compris | 28 / 31 / 31 %, contre 26 / 24 / 21 % sans elle, face à trois robots qui attaquent |
| Piment | 5 | 3 | +3 au dé | 26 / 26 / 30 % |
| Balle rebond | 5 | 8 | échange ma place avec un joueur au hasard | 25 / 27 / 28 % |
| Orage | 7 | 7 | les adversaires avancent de 3 cases au maximum à leur prochain tour | 25 / 27 / 28 % |
| Abeille | 7 | 6 | vole 6 pièces au joueur choisi | 25 / 26 / 26 % |
| Trio de piments | 12 | 10 | lance 3 dés | 33 / 30 / 30 % |

Avec ou sans objets, on achète autant de Couronnes et l'ordre de jeu ne compte pas. Les objets creusent l'écart entre bons et mauvais joueurs : le cadeau au dernier et les surprises aident ensuite les retardataires : à niveau égal, le dernier à mi-partie gagne 15 à 17 % des parties, contre 9 à 13 % avant.

## 7. La fin

- **Zinzin finale :** pendant les 3 derniers tours, les cases bleues et rouges comptent double. À son début, le dernier au classement choisit un cadeau : 10 pièces, un Trio de piments ou une Bulle bouclier.
- **2 Couronnes bonus :** deux titres différents, tirés au hasard et révélés à la fin. Chaque titre est expliqué à l'écran avec le compte du gagnant, puis rappelé sous le classement.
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

- Salon avec un code de 4 chiffres et un lien. L'hôte choisit la durée, le plateau et le niveau des robots, puis lance la partie.
- Le serveur lance les dés, déplace les pions et compte tout. Les téléphones envoient seulement leurs choix.
- Coupure : un robot remplace le joueur, qui peut revenir jusqu'à la fin de la partie.
- Fin d'un mini-jeu : on attend au maximum 10 secondes un résultat en retard.
- Fait en C12 (`server/party.js`, `party/js/salon.js`, liaison `kart/js/net.js`) : le serveur envoie des paquets numérotés `ev` (événements et état, sans le hasard à venir) ; chaque téléphone les montre puis répond `ok`. La suite part quand tous ont vu, ou après la durée normale des animations plus 4 s.
- Les 20 secondes de réponse partent quand le joueur voit sa question. Après deux oublis de suite : 5 secondes. Un téléphone en retard deux fois de suite n'est plus attendu tant qu'il ne répond pas.
- Plus personne de connecté : la partie s'arrête et attend 10 minutes. Une mise à jour du site efface les salons : regarder `kart` et `party` dans `/api/sante` avant.
- On ne rejoint pas une partie déjà commencée.
- Fait en C13 : le serveur arbitre chaque mini-jeu (`miniStart`, `miniTick` dans `server/party.js`). Messages : `mini` (graine, pilotes), `rdy`, `mgo` (heure de départ commune), `mp` (événements et position d'un téléphone), `ms` (événements et positions de tous), `mfin`, `msync` (longue absence : tout renvoyer).
- Chaque téléphone calcule son pilote et date ses gestes : une connexion lente ne retarde rien pour lui. Les pilotes des autres sont prolongés jusqu'à l'instant présent.
- Un nouveau mini-jeu fournit `legal` (événement possible ou non) et, s'il y a élimination, `cheat` et `grav`. L'ordre des pilotes est celui du serveur : il décide des places de départ.
- Attentes : règles 20 s au plus, téléphone muet 3 s puis un robot joue, résultat en retard 10 s au plus, tableau 6 s.
- Fait en C14 (`party/js/reactions.js`) : 6 visages du pilote (content, fâché, mort de rire, bravo, surpris, pleure), repeints sur sa vraie tête ; repères des yeux et de la bouche dans `HEAD`, à remplir pour tout nouveau pilote. Message `react` (k de 0 à 5), une toutes les 2 secondes, refusée au-delà par le serveur. Visible sur le plateau, au tableau de fin d'un mini-jeu et en fin de partie. « Ne plus les voir » est gardé sur le téléphone.
- Un duel se regarde sur les autres téléphones ; un duel entre robots se calcule sans l'afficher.

## 10. Technique

- JavaScript simple et Three.js, sans compilation, comme `kart/`. Même serveur, à l'adresse `/party/`.
- Téléphone en paysage au doigt, ordinateur au clavier.
- Le quiz et le kart doivent continuer à marcher : `npm test` avant chaque fusion.
- Pas de lien vers Zinzin Party dans les autres jeux avant le lancement (étape 15).
- `kart/js/models.js` cherche ses images à côté de lui-même : une autre page peut donc charger les modèles du kart sans rien copier.
- Voir le plateau : `npm start`, puis `/party/`. `?vitesse=20&graine=5` accélère la partie et fixe le hasard, pour les essais.
- `main.js` montre les événements du moteur un par un (`SHOW`). Un nouvel événement du moteur doit y être ajouté : un test le vérifie.
- Ajouter un mini-jeu : créer `party/minis/<id>.js` sur le modèle de `mangues.js`, puis l'ajouter aux deux pages. Le plateau ne tire que les mini-jeux présents.
- En ligne, un mini-jeu envoie ses événements (`step` les renvoie, `apply` les rejoue) et ses positions (`pose`, `setPose`). Le score se recalcule depuis le journal, donc tous les appareils trouvent le même.
- Un duel entre deux robots se calcule sans s'afficher ; si le joueur en fait partie, il se joue à deux (`essai.html?duel=1`).
- Pile Dix : pendant l'attente, rien ne doit bouger en rythme ni montrer qui a appuyé.
- Robots de Pluie de Mangues, 150 parties : un Zinzin gagne 49 % du temps contre trois Sport ; un Sport, 95 % contre trois Tranquilles.
- Mesuré : 6 tours prennent environ 3 minutes d'animations, sans compter la réflexion ni les mini-jeux.

| Fichier prévu | Rôle | Étape |
|---|---|---|
| `shared/party.js` | toutes les règles, sans affichage, hasard fixable ; même fichier en solo et sur le serveur | 3 |
| `test/party.test.js` | parties simulées, plateaux, puis salons ; ajouté à `npm test` | 3 |
| `server/party.js` | d'abord les fichiers de `/party/`, puis les salons sur `/party/ws` | 4 et 7 |
| `party/index.html`, `party/style.css` | page et écrans | 4 |
| `party/js/boards.js` | plateaux décrits en données : cases, chemins, places de la Couronne | 4 |
| `party/js/board.js` | plateau en 3D, dé, pions, caméra | 4 |
| `party/js/decor.js` | décors des trois plateaux, animaux, train et volcan en 3D | 11 |
| `server/statique.js` | envoi des fichiers d'un jeu, commun au kart et à Zinzin Party | 4 |
| `party/js/scene.js` | scène 3D : caméra, pilotes, dé, effets ; ne connaît pas les règles | 4 |
| `party/js/minis.js` | base des mini-jeux : règles, essai libre, compte à rebours, commandes, résultat | 5 |
| `party/minis/*.js` | un fichier par mini-jeu : règles testables dans Node et image | 5 |
| `party/essai.html` | lance directement un mini-jeu (`?jeu=mangues&robots=zinzin`) | 5 |
| `party/js/main.js` | menus, déroulement de la partie, sauvegarde | 4 |
| `party/js/mini.js` | base commune des mini-jeux | 5 |
| `party/js/mini/*.js` | un fichier par mini-jeu | 5 et 8 |
| `party/js/net.js` | connexion, sur le modèle de `kart/js/net.js` | 7 |
| `party/js/airs.js` | les partitions, les instruments et les bruitages, fabriqués par calcul | 12 |
| `party/js/audio.js` | lecture : fondus, réglages, démarrage au premier toucher | 12 |
| `test/party-son.test.js` | musiques et bruitages : justesse, boucles, volume ; ajouté à `npm test` | 12 |
| `party/img/` | dessins propres à Zinzin Party | 10 |

Réutilisés depuis le kart, sans copie : pilotes, têtes, objets, podium, Three.js, sols et ciels.

- Rythme : les robots jouent 2,3 fois plus vite que le joueur ; dans une partie, les règles d'un mini-jeu ne s'affichent que la première fois (toujours lisibles dans la pause).

## 11. Résultats des parties simulées (étape 3)

`node test/party-simu.js 3000` refait ces mesures sur l'Île Mangue, avec le dé de 1 à 10 ; le tableau ci-dessous vient d'un plateau d'essai de 36 cases et l'Île Mangue donne presque les mêmes chiffres. Plateau d'essai, 4 robots Sport sauf mention contraire. Les mini-jeux n'existent pas encore : leur résultat est tiré au sort selon une adresse supposée par niveau, donc à remesurer à l'étape 5.

Durées retenues ensuite, sur l'Île Mangue : 3,5 / 6,2 / 8,3 Couronnes achetées en 8 / 12 / 15 tours.

| | 6 tours | 10 tours | 15 tours |
|---|---|---|---|
| Couronnes achetées par partie, dé de 1 à 6 | 1,3 | 2,7 | 4,5 |
| Couronnes achetées par partie, dé de 1 à 10 | 2,3 | 4,8 | 8,1 |
| Pièces restantes par joueur, dé de 1 à 6 | 39 | 55 | 73 |
| Pièces restantes par joueur, dé de 1 à 10 | 35 | 44 | 55 |

- Avec un dé de 1 à 6, on fait 21 cases en 6 tours : pas même un tour de plateau. Les Couronnes bonus pèsent alors plus que les Couronnes achetées.
- Baisser le prix à 15 pièces n'aide presque pas : ce ne sont pas les pièces qui manquent, c'est la distance.
- Les choix sur le plateau changent peu le résultat : à surveiller avec les vrais plateaux et les objets.

Les 10 surprises et le cadeau du dernier (C24) sont dans le moteur.

## 12. Dix mini-jeux de plus

`party/js/commun.js` porte ce qu'ils partagent : `Rounds` (regarder puis choisir 1 réponse sur 4), `Walk` (courir, foncer, se bousculer) et de quoi monter un décor.

| Fichier | Jeu | Qui | Règle |
|---|---|---|---|
| `coussins` | Coussins Musicaux | chacun pour soi | la musique s'arrête, un coussin de moins que de joueurs |
| `coffres` | Chacun Son Coffre | chacun pour soi | choix secret ; seul sur un coffre : ses points, à plusieurs : rien |
| `cocos` | Passe-Passe Coco | chacun pour soi, duel | suivre la mangue sous 4 noix qui échangent leurs places |
| `crabes` | Combien de Crabes ? | chacun pour soi, duel | compter les rouges, pas les bleus |
| `dodo` | Chut, Il Dort ! | chacun pour soi | ramener des mangues, ne plus bouger quand le paresseux ouvre les yeux |
| `gonfle` | Gonfle, Pas Trop ! | chacun pour soi, duel | 1 point par coup de pompe, zéro si le ballon éclate |
| `grimpette` | La Grimpette | chacun pour soi, duel | grimper 60 m, changer de côté quand une noix tombe |
| `piment` | Piment Brûlant | chacun pour soi | passer le piment en touchant quelqu'un, 5 explosions |
| `paniers` | Tous aux Paniers | 2 contre 2 | 3 fruits au plus dans les bras, foncer pour voler |
| `boule` | Gare à la Boule | 1 contre 3 | la boule pousse les trois hors de la banquise en 40 s |

Mesuré entre robots de même niveau (Tranquille / Sport / Zinzin) : la Boule gagne 49 / 48 / 49 % des parties, l'équipe de gauche des Paniers 53 / 53 / 51 %. Pas encore joués sur de vrais téléphones.

## 13. Les plateaux (étape 11)

Chacun a 37 cases, le même nombre de cases de chaque sorte, 2 carrefours et 5 places de Couronne. Le joueur choisit en solo, l'hôte en ligne.

- **Île Mangue** : une île ronde, un manguier géant, une rivière. Pas de surprise de plateau.
- **Nuit Foraine** : un grand 8 couché, la nuit. Un train s'arrête à 5 gares, une par tour. Ceux qui sont sur la case où il s'arrête vont à la gare suivante. Le prochain arrêt porte toujours la pancarte « Train bientôt ici ».
- **Volcan Grenadine** : un zigzag à étages au milieu d'une mer de sirop. Tous les 4 tours, une des 3 coulées déborde : 5 cases, entourées de rouge dès l'annonce. Ceux qui y sont glissent plus bas et perdent 3 pièces. Le compteur est sous le numéro du tour.

1 000 parties simulées par durée (8 / 12 / 15 tours) :

| Plateau | Le dernier à mi-partie gagne | Zinzin contre 3 Tranquille | dont plateau seul |
|---|---|---|---|
| Nuit Foraine | 15 / 14 / 15 % | 85 / 91 / 95 % | 36 / 36 / 39 % |
| Volcan Grenadine | 18 / 15 / 16 % | 79 / 91 / 93 % | 38 / 41 / 42 % |

Les robots tiennent compte du train et du sirop. Les mêmes règles servent en solo et en ligne. Si l'image descend sous 34 par seconde, l'affichage devient un peu moins fin. Pas encore mesuré sur un vrai téléphone.

### Trois plateaux de plus (29 décembre 2026)

Mêmes nombres de cases, de sortes et de carrefours que les autres. La règle du plateau s'affiche au début de la partie.

- **Banquise Givrée** : quatre glaçons en trèfle et un petit au milieu. Un pingouin avance de 3 cases par tour. Passer sur sa case, ou y tomber avec un tremplin, rapporte 8 pièces ; il repart alors au moins 8 cases plus loin.
- **Gâteau Géant** : un tour en bas, un tour en haut dans l'autre sens. Deux raccourcis payants, 5 et 3 pièces. Sans assez de pièces, le chemin reste fermé.
- **Manoir Minuit** : le plateau change à la moitié de la partie (tour 5, 7 ou 8). On marche dans l'autre sens, des cases changent de sorte et un passage secret traverse le manoir. Mêmes cases aux mêmes places : personne n'est déplacé. Le décompte est sous le numéro du tour, et le jeu prévient un tour avant.

400 parties simulées par durée (8 / 12 / 15 tours) :

| Plateau | Le dernier à mi-partie gagne | Zinzin contre 3 Tranquille | dont plateau seul |
|---|---|---|---|
| Banquise Givrée | 16 / 14 / 13 % | 85 / 92 / 93 % | 42 / 46 / 45 % |
| Gâteau Géant | 18 / 11 / 14 % | 83 / 92 / 95 % | 35 / 43 / 43 % |
| Manoir Minuit | 18 / 12 / 13 % | 83 / 94 / 95 % | 38 / 43 / 47 % |

Dans le code : `nuit` dans boards.js décrit ce qui change ; le moteur passe de l'un à l'autre avec `s.nuit`. Le manoir est habillé par `party/img/manoir.webp` (façade de jour et de nuit).

## 14. Musiques et bruitages (étape 12)

Suno est payant : tout est composé pour le jeu et fabriqué par calcul sur le téléphone, sans fichier audio ni frais.

| Air | Quand |
|---|---|
| `menu` | accueil, réglages, salon en ligne |
| `ile-mangue`, `nuit-foraine`, `volcan-grenadine` | sur chaque plateau |
| `folie` | mini-jeux d'action |
| `suspense` | mini-jeux où l'on réfléchit |
| `finale` | les 3 derniers tours |
| `fanfare` | le vainqueur, une seule fois |

- Pas de musique pendant Suis le Tambour et Tir à la Corde : le rythme s'y joue à l'oreille. Dans Coussins Musicaux, c'est la vraie musique qui s'arrête.
- 41 bruitages : dé, pas, pièces, Couronne, bonne et mauvaise case, compte à rebours, victoire, objets, train, volcan…
- Deux réglages séparés, Musique et Bruitages (Coupé, Doux, Fort), à l'accueil et dans la pause.
- Le son démarre au premier toucher, comme l'iPhone l'exige, et se tait quand on change d'application. Pas encore essayé sur un vrai iPhone.

## 15. Six mini-jeux de bagarre

Idées de genre prises dans les jeux de fête entre amis ; règles, noms, décors et images sont à nous.

| Fichier | Jeu | Règle |
|---|---|---|
| `puree` | Bataille de Purée (aussi en duel) | lancer sur les autres, 1 point par touché, marmites pour se cacher, 45 s |
| `toque` | Rends-moi Ma Toque | porter la toque le plus longtemps, foncer pour la voler, 45 s |
| `rubans` | Rubans Fous (aussi en duel) | on avance sans arrêt en laissant un ruban ; le toucher, ou le bord, élimine ; un saut toutes les 4 s |
| `pasteques` | Gare aux Pastèques | quitter les bandes rouges, 3 cœurs, 42 s |
| `pont` | Le Pont Caché | retenir le chemin vert puis traverser, 3 manches, 3, 2 et 1 points |
| `taupes` | Toc la Taupe (aussi en duel) | toucher en premier ; dorée 3 points, hérisson -2, 35 s |

Mesuré entre 4 robots Sport sur 60 parties : chaque place gagne entre 16 et 34 % des fois. Rubans Fous dure environ 28 s. Avec un Tranquille, deux Sport et un Zinzin, le Zinzin gagne le plus souvent, surtout aux taupes. Pas encore joués sur de vrais téléphones.

### Cinq mini-jeux repris du dépôt « zinzin » (27 décembre 2026)

| Jeu | Nom | Type | Règle |
|---|---|---|---|
| `radeau` | Tous à l'Eau ! | chacun pour soi | pousser les autres d'un radeau qui perd ses planches ; tomates pour les éliminés |
| `cocodor` | Le Coco d'Or | chacun pour soi | garder la noix d'or ; foncer la vole ; les 10 dernières secondes comptent double |
| `tresor` | Cherche, Creuse ! | chacun pour soi | le rond chauffe près d'un trésor ; pièce 1 point, coffre 3 |
| `neige` | Bataille de Neige | 2 contre 2 | 1 point par adversaire touché, visée aidée, murs de neige |
| `canon` | Feu sur le Pont ! | 1 contre 3 | un canonnier vise le pont ; 2 cœurs chacun, tenir 45 s ; tomates pour les éliminés |

### Dix mini-jeux de plus (42 en tout)

| Fichier | Nom | Joueurs | Règle |
|---|---|---|---|
| `pirogue` | La Pirogue | 2 contre 2 | chacun rame d'un côté ; ensemble on va droit, seul on tourne ; ramasser les fruits du lagon |
| `plateau` | Le Grand Plateau | 2 contre 2 | porter à deux un plateau de fruits jusqu'au panier ; trop loin l'un de l'autre, tout tombe |
| `crepes` | Tour de Crêpes | 2 contre 2 | l'un lâche les crêpes, l'autre les empile ; brûlée : 2 de moins ; on échange à la moitié |
| `totem` | Le Faux Totem | 1 contre 3 | trois joueurs cachés parmi 12 totems qui glissent au tambour ; 7 coups pour les trouver |
| `pieuvre` | La Pieuvre | 1 contre 3 | la pieuvre tape avec ses tentacules ; les trois autres doivent rapporter 19 perles |
| `chef` | Le Chef d'Orchestre | 1 contre 3 | refaire vite le geste choisi par le Chef ; 4 cœurs chacun, tenir 45 s |
| `patate` | La Patate Fantôme | chacun pour soi | un fantôme caché passe de joueur en joueur ; ne pas l'avoir au chant du coq ; 5 nuits |
| `photo` | Photo de Groupe | chacun pour soi | poser dans le cadre au moment du flash ; la pose pousse les voisins ; 7 photos |
| `pingouin` | Glisse Pingouin | chacun pour soi, duel | lancer son pingouin près du centre et cogner les autres ; 2 manches de 3 lancers |
| `voleur` | Le Voleur de Dodo | chacun pour soi | ramasser des gâteaux dans le noir ; un joueur éteint vole un joueur allumé |

### Encore dix mini-jeux (52 en tout)

| Fichier | Nom | Joueurs | Règle |
|---|---|---|---|
| `ombre` | À Qui l'Ombre ? | chacun pour soi, duel | une ombre tourne sur un drap ; toucher l'objet à qui elle est ; 6 manches |
| `foule` | Trouve-Moi ! | chacun pour soi, duel | retrouver un petit monstre dans une foule de sosies ; un seul essai ; 5 manches |
| `symbole` | Le Bon Symbole | chacun pour soi | courir sur une case qui porte le symbole appelé ; les autres tombent, de plus en plus vite |
| `tri` | Le Tri Fou | chacun pour soi, duel | fruit d'un côté, chaussure de l'autre ; les bacs s'échangent à la moitié ; 32 s |
| `sacs` | Course en Sac | chacun pour soi, duel | appuyer au moment de retomber fait un grand saut, trop tôt fait trébucher ; 90 m |
| `peche` | Ça Mord ! | chacun pour soi, duel | lâcher l'hameçon sur les poissons ; 1, 2 ou 5 points, botte : -1 ; 45 s |
| `fil` | Sur le Fil | chacun pour soi, duel | garder l'équilibre au joystick, coups de vent annoncés ; 55 m |
| `filet` | Balle au Filet | 2 contre 2 | courir sous la balle pour la renvoyer, appuyer au bon moment pour un smash ; 45 s |
| `camp` | Pas Chez Nous ! | 2 contre 2 | jeter les noix de coco dans l'autre camp ; en avoir le moins à la fin ; 40 s |
| `chat` | Chat Glacé | 1 contre 3 | le chat gèle, les amis libèrent en restant à côté ; geler les trois à la fois, ou tenir 45 s |

### Vingt-cinq mini-jeux de plus (77 en tout)

Des façons de jouer absentes des 52 premiers, qui n'ont pas bougé.

| Fichier | Nom | Joueurs | Règle |
|---|---|---|---|
| `chiffres` | Dans l'Ordre ! | chacun pour soi, duel | 9 ballons numérotés, on les éclate du plus petit au plus grand, trois fois de suite. Une erreur fait attendre. Chacun a les mêmes ballons |
| `frein` | Freine ! | chacun pour soi, duel | un chariot file vers le vide. Un seul appui pour freiner, le plus près possible du bord. 5 essais, de plus en plus rapides, parfois sur la glace |
| `cible` | En Plein Mille | chacun pour soi, duel | le viseur se promène tout seul sur la cible. Un appui tire la flèche. 6 flèches, et la cible finit par bouger aussi |
| `feuilles` | De Feuille en Feuille | chacun pour soi, duel | traverser la mare en sautant. Les nénuphars vont et viennent : on saute quand le suivant est bien en face. Raté : plouf, on perd du temps. 24 sauts |
| `balance` | Le Plus Lourd | chacun pour soi, duel | trois balances comparent quatre objets. Il faut trouver le plus lourd des quatre (ou le plus léger). 5 manches |
| `labyrinthe` | Le Labyrinthe | chacun pour soi | cinq fruits cachés dans les couloirs. Le premier qui a touché les cinq gagne. Tout le monde part du milieu et a les mêmes fruits |
| `couleurs` | Piège à Couleurs | chacun pour soi, duel | un nom de couleur, écrit avec une autre couleur. Parfois il faut suivre le mot, parfois la peinture. 9 manches très rapides |
| `chute` | Chute Libre | chacun pour soi, duel | on tombe du ciel et on vise les anneaux. Violet : 1 point. Doré, plus petit : 3. 45 s. Chacun peut passer dans chaque anneau |
| `tuyaux` | Tuyaux Tordus | chacun pour soi, duel | neuf morceaux de tuyau. On touche un morceau pour le tourner, jusqu'à ce que l'eau arrive à la fleur. 5 jardins à arroser, les mêmes pour tous |
| `tour` | La Tour de Blocs | chacun pour soi, duel | un bloc va et vient, on appuie pour le lâcher. Ce qui dépasse est coupé, et la tour devient fine ! Bien pile : 2 points et un peu de largeur en plus. 42 s |
| `paires` | Les Jumeaux | chacun pour soi, duel | des cartes à l'envers, on en retourne deux à la fois pour trouver les paires. Une petite table, puis une grande. Chacun a les mêmes cartes |
| `ailes` | Bats des Ailes ! | chacun pour soi, duel | chaque appui donne un coup d'ailes, sinon on tombe. On passe dans les trous des murs : 1 point, 2 bien au milieu. Cogné : étourdi un instant. 45 s |
| `scie` | La Grande Scie | 2 contre 2 | une scie à deux poignées. Chacun tire quand elle arrive de son côté. Plus c'est juste, plus on coupe. 38 s |
| `drapeau` | Prends le Drapeau | 2 contre 2 | aller chercher le drapeau d'en face et le ramener chez soi. Chez l'adversaire, s'il te touche, tu es sonné et le drapeau rentre. 50 s |
| `char` | Le Char à Deux | 2 contre 2 | l'un conduit le char, l'autre tourne le canon et tire des boules de glace. À la moitié, on échange. 50 s |
| `pompiers` | Au Feu ! | 2 contre 2 | en bas, on remplit le seau au puits ; on le donne par-dessus la barrière ; en haut, on éteint la fenêtre qui brûle. Le seau fuit : il faut faire vite. On échange à la moitié. 46 s |
| `quatre` | Quatre à la Suite | 2 contre 2 | chacun son tour, on lâche un jeton dans une colonne. La première équipe qui en aligne quatre gagne. Plateau plein ou temps fini : on compte les lignes de trois |
| `bille` | La Bille Têtue | 2 contre 2 | une bille roule sur une barre. Chacun monte ou descend un bout de la barre. Il faut amener la bille dans le trou allumé, sans tomber dans les autres. 50 s |
| `passe` | À Toi, à Moi ! | 2 contre 2 | se passer le ballon entre copains. Chaque passe réussie, d'assez loin : 1 point. Les autres essaient de l'intercepter. On ne peut pas garder le ballon plus de 3 s. 46 s |
| `gardien` | Arrêt Magique | 1 contre 3 | le gardien est seul dans son grand but ; les trois tirent chacun leur tour. 12 tirs : il faut assez de buts pour gagner |
| `mur` | Le Mur Troué | 1 contre 3 | un mur avance, avec un seul trou. Le maître du mur choisit où est le trou, le plus tard possible. Les trois doivent passer dedans. 3 cœurs, 45 s |
| `piege` | Coupe le Fil ! | 1 contre 3 | quatre fils, qui valent 1 à 4 étincelles. Le piégeur en piège un en secret ; les trois en coupent chacun un, en même temps. Le fil piégé ne rapporte rien. Il faut assez d'étincelles en 6 manches |
| `sousmarin` | Le Sous-Marin | 1 contre 3 | un sous-marin est caché sous 12 cases. À chaque manche il avance d'une case, et les trois lâchent chacun une bouée. Une bouée tout près fait des bulles orange. 3 touches en 7 manches : trouvé ! |
| `pinata` | La Piñata | 1 contre 3 | la piñata pend au milieu. Les trois tapent avec leur bâton ; elle saute pour esquiver, mais doit souffler entre deux sauts. Assez de coups : elle craque ! 36 s |
| `fuites` | Ça Fuit ! | 1 contre 3 | le farceur perce des trous dans le bateau ; les trois restent dessus pour les boucher. Trop d'eau : le bateau coule ! 45 s |

- Testés par `test/party-25.test.js` : règles, énigmes toujours possibles, faux messages refusés, équipes à égalité de chances, et joueur seul entre 35 et 65 % de victoires sur 200 parties de robots par niveau.
- Les 77 jeux sont joués en ligne par 4 faux téléphones, dont un à 300 ms de retard (`test/party-minis.test.js`, en trois tiers avec `LOT=1/3`, `2/3`, `3/3`).
- Pas encore joués sur de vrais téléphones.

La liste des mini-jeux du menu est rangée en trois onglets : chacun pour soi, 2 contre 2, 1 contre 3. Elle défile au doigt depuis qu'il y a 47 jeux « chacun pour soi ».

Changé par rapport à l'original : poussée du radeau plus faible et plus de répit (la partie finissait en 20 s environ), caméras reculées pour que les têtes ne passent plus sous les scores. La mort subite départage les ex aequo comme ailleurs. Essayés à 4 navigateurs, dont un à 300 ms et un coupé en route. Pas encore joués sur de vrais téléphones.

## 16. Sur Cloudflare
Le jeu a sa propre adresse, https://zinzin-party.zinzins.workers.dev, avec tous les mini-jeux, seul ou en ligne. Détails et mise à jour : `cloudflare/README.md`.
- `server/party.js` est coupé en deux : `server/party-salons.js` (les salons, sans Node) sert à Render et à Cloudflare ; `server/party.js` garde les fichiers et les connexions de Render.
- Mesuré depuis les États-Unis (50 envois) : aller-retour médian 119 ms chez Cloudflare, 112 ms chez Render ; les deux arbitres sont en Europe. Pas mesuré depuis la France. Render peut s'endormir : 12,6 s pour la première réponse ce jour-là.

## 17. Moins de lag en ligne
Retour après une partie à trois : « ça a lagué un peu », surtout au Ballon Géant et à Gonfle, Pas Trop ! Côté Cloudflare, aucune coupure en 27 minutes et un serveur presque au repos : c'était dans le jeu.
- Ballon Géant : la correction du serveur se rattrape en glissant (`slip`), se compare à l'instant exact, et le serveur avance chaque pilote du temps de voyage du message.
- Tous les mini-jeux en ligne : l'heure avance au rythme des images et rejoint celle du serveur petit à petit (`steady`) ; positions envoyées 30 fois par seconde au lieu de 20.
- Gonfle et Grimpette : deux appuis très rapprochés comptent tous les deux. Les étiquettes au-dessus des pilotes ne sont réécrites que si elles changent.
- Téléphone sous 48 images par seconde (34 avant) : image un peu moins fine, pour rester fluide.
- Mesuré avec 2 navigateurs et un réseau irrégulier : pilote de l'ami à 28-29 cm de sa vraie place au lieu de 30-35.

## 18. Mini-jeux corrigés après mesure
| Jeu | Avant | Après | Changement |
|---|---|---|---|
| Glisse Pingouin | robot Zinzin contre trois Tranquille : 27 % | environ 70 % | les bons robots essaient plusieurs tirs dans leur tête ; règles inchangées |
| Rubans Fous | 37 % | environ 65 % | robots qui regardent après le virage ; rubans plus longs après 16 s |
| Le Bon Symbole | égalités 44 à 60 % | 13 à 24 % | quatre derniers tours très rapides, joués seulement s'il reste au moins deux joueurs |
| Prends le Drapeau | égalités 32 % | 1 % au plus | prolongation de 10 s : le prochain drapeau gagne |
| La Grimpette, Sur le Fil | pilote sous le joystick | toujours visible | caméra recadrée sur son pilote |
| tous | message jaune parfois sur le pilote | il change de bord | `clear()` dans `party/js/minis.js` |

Affichage mesuré à 568 × 285, sur ordinateur ; à confirmer sur de vrais téléphones.

## 19. Cinq départages
En cas d'égalité pour la première place, un des cinq est tiré : Tape ! (`party/js/mort.js`), La Mèche, Pile au Vert, La Fusée, Le Dernier Debout (`party/js/departages.js`). Le sac est vidé avant d'être rempli, et jamais deux fois de suite (`ZPMort.draw`) ; en ligne, chaque salon a le sien (`r.ties`). Un bouton, environ 10 s (15 pour Le Dernier Debout). Entre robots seulement : calculé d'un coup avec Tape !

## Étapes

- [ ] 1. Finir Zinzin Kart (test sur de vrais téléphones)
- [x] 2. Fixer les règles (C1, C2)
- [x] 3. Moteur des règles (C3)
- [x] 4. Premier plateau, Île Mangue (C4, C5)
- [x] 5. Quatre premiers mini-jeux et partie solo complète (C6 à C10)
- [ ] 6. Tester avec des amis (C11)
- [x] 7. Jeu en ligne (C12 à C14)
- [x] 8. Huit autres mini-jeux (C15 à C22)
- [x] 8 bis. Dix mini-jeux de plus, 22 en tout
- [x] 8 ter. Six mini-jeux de bagarre, 28 en tout
- [x] 8 quater. Quiz Éclair retiré : 27 mini-jeux
- [x] 8 quinquies. Cinq mini-jeux repris du dépôt « zinzin » : 32 mini-jeux
- [x] 8 sexies. Dix mini-jeux de plus : 42 mini-jeux
- [x] 8 septies. Encore dix mini-jeux : 52 mini-jeux, et un tirage qui se souvient des parties d'avant
- [x] 8 octies. Vingt-cinq mini-jeux de plus : 77 mini-jeux
- [x] 9. Objets et surprises (C23, C24)
- [x] 10. Dessins (G1 à G5, C25) : affiche à l'accueil et dans l'aperçu du lien, cases, icône et installation ; Couronne, pièce, dé et boutique refaits en 3D dans `party/js/board.js`
- [x] 11. Île Mangue redécorée, Nuit Foraine et Volcan Grenadine (G6 à G8, C26 à C28)
- [x] 12. Musiques et bruitages (M1 à M8, C29)
- [ ] 12 bis. Voix (C30)
- [ ] 13. Remise des Couronnes et récompenses (C31, C32)
- [ ] 14. Bonus au choix (C33 à C38)
- [ ] 15. Vérification et lancement (C39, C40, G9)

## 18. Retours des 10 testeurs simulés, mort subite, pilote toujours visible

- **Testeurs** : 10 IA avec des profils différents (pas de vraies personnes) ont joué aux 28 mini-jeux et au début du plateau. Note moyenne de plaisir : 6,5/10. L'avis de vrais amis (C11) reste à recueillir.
- **Mort subite** (`party/js/mort.js`, hors du tirage des mini-jeux) : jouée quand des joueurs lisent le même score **à la première place** (solo et duel) ou quand un match par équipes est nul. « Attends… », parfois « Pas encore ! » (piège), puis « TAPE ! » : le plus rapide gagne, trop tôt fait perdre, et on recommence si personne n'a tapé au bon moment (3 essais au plus). En équipe, le plus rapide fait gagner son équipe.
- Plus bas dans le classement, même score affiché : même place et mêmes pièces.
- Si seuls des robots sont à égalité, elle est calculée sans être montrée. En ligne, le serveur la lance (`settle` dans `server/party-salons.js`), chaque téléphone mesure sa propre réaction, et les autres joueurs regardent.
- **Pilote toujours visible** : silhouette rose en pointillé à travers ce qui le cache (`ghost` dans `scene.js`), vues du Géant et de la Grimpette recadrées, bouton, joystick ou message transparents quand il passe dessous (`.voile`).
- **Joystick** plus gros : 156 px au lieu de 116.
- Ensuite corrigés :
  - Éliminé : on lance des tomates (bouton, ou toucher un joueur). Un robot touché s'arrête 0,7 s ; un joueur a de la tomate sur l'écran (au plus une fois toutes les 4 s). 3,5 s d'attente entre deux lancers. Les robots éliminés en lancent aussi. Seul : bouton « Passer ». En ligne, le serveur contrôle tout (`tom` dans `server/party-salons.js`). Pas de tomates en mort subite. Marche pour tout jeu qui a `out`.
  - Textes « +8 », « Zut ! » : posés à l'arrivée du pilote (Coffre), l'un sous l'autre s'ils se touchent, jamais sur les scores.
  - « Prêt » devient ✔ ou disparaît (Quiz) ; Coco : cercle rose sur mon choix, « Bravo » ou « Raté », aide en bas.
  - Pastèques : bandes rouge vif avec flèches ; Crabes : les bleus ont une coquille ; Piment : compte à rebours des 3 dernières secondes ; Gonfle : « DANGER ! ».
  - Plateau : la caméra monte avec les étages et passe au-dessus du volcan, dé entier, titres sur fond sombre, sirop expliqué dans l'aide.
- Pas encore testé : un vrai iPhone.

## 19. Mode observateur

- Bouton **Regarder** à côté de « Rejoindre » : on entre avec le code, même si le salon est plein ou la partie commencée (8 observateurs au plus). Au salon, « Jouer » et « Regarder » changent de rôle.
- Le serveur garde les observateurs à part (`viewers` dans `server/party-salons.js`) : ils reçoivent tout, ne peuvent rien changer, et la partie ne les attend jamais.
- L'observateur voit aussi les pilotes cachés (Lampe, Voleur).
- Glisse Pingouin : un lancer fait un peu en avance n'est plus refusé, et la fin de manche ne fige plus l'écran. Un effet raté ne peut plus figer aucun mini-jeu (`tell` dans `minis.js`).
