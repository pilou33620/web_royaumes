# Bibliothèque des jeux de web_engine_3D

Ce dossier est la bibliothèque graphique des jeux (web_royaumes, web_power…), assemblée par `npm run lib` dans web_engine_3D.
Chaque jeu en garde une copie dans son dossier `graphismes/` (`outils/maj-graphismes.sh` du jeu). **Ne pas la modifier dans un jeu :**
les graphismes se modifient dans web_engine_3D (`src/`), puis `npm run lib`, puis `outils/maj-graphismes.sh` dans le jeu.

- `rendu/` : l'interface de l'ancienne bibliothèque web_engine (`scene.js`, `plateau.js`, `monde.js`, `modernes.js`, `meteo.js`…),
  mêmes noms de fichiers et mêmes fonctions, mais branchée sur le moteur 3D : rendu et post-traitements, caméra et gestes,
  terrain en piliers hexagonaux, végétation, eau, ciel et heure du jour, douze météos, nuages, particules, brouillard de guerre.
  Les modules de contenu (bâtiments anciens et modernes, armées, vie, quartiers, marine, sièges, forts, espions…) sont ceux de
  web_engine, rendus avec les matériaux du moteur.
- `engine/` : les fichiers du moteur dont `rendu/` a besoin. `rendu/scene.js` exporte `moteur` (l'objet `Engine`) pour aller plus loin.
- `modeles/` : les modèles des quartiers modernes et de la nature (`installerModeles`, README du moteur, « Modèles des quartiers ») : chargés seulement par
  un jeu qui les importe ; `archipel/fleuves.js` : les fleuves et la mer dans les centres-villes de l'archipel.
- `ville/` : la simulation de ville, sans rendu (règles, spécialités, économie, saisons, IA : `simulation.js`, `donnees.js`, `specialites.js`…) ;
  ses valeurs sont le catalogue par défaut, qu'un jeu modifie ou complète avant `creerMonde` (README du moteur, « Simulation de ville »).
- `three/` : three.js et les modules d'exemples qu'utilise le moteur.

La page du jeu : `<canvas id="carte">`, `<div id="etiquettes">`, `<div id="eclair">` et la feuille `graphismes/rendu/rendu.css`.
Les modules importent three.js par des chemins relatifs : pas besoin d'importmap (un jeu qui en a un pour ses propres scripts le fait
pointer sur `graphismes/three/three.module.js`, le même fichier).

## Modèles du moteur servis aux jeux
Les appels de web_engine ne changent pas ; ils rendent les modèles redessinés pour le moteur (`engine/Empire.js`) :
- `rendu/modeles.js` : `maillageBatiment` → `{ mesh, anim, boites, rel }` de la Gaule à 1816 (quatre variantes par type, fixées par l'identifiant du
  bâtiment, l'hôtel de ville selon son niveau, pièces animées, fenêtres allumées la nuit, ruine noircie ; `rel` vaut `null`) ; `maillageArmee`,
  `maillageGarde`, `maillageTroupe` (composée selon `armes`, au pas quand `userData.avance` est vrai ; l'époque dessinée suit le palier militaire) ;
  `fantassin`, `canon` (soldats et pièces des sièges, de la marine, des bivouacs) ;
- `rendu/agents.js` : `maillageAgent` (niveau, `userData.marche`, `userData.cache`), `sceneMission`, `finirMissions`, `TYPES_MISSION` ;
- `rendu/antiques.js` : `ANT` (bâtiments, armées et camps gaulois et romains), toujours par `modele(ANT.cle, graine)` ;
- `rendu/quartiers.js` : `majQuartiers` (promeneurs, linge, jour de marché, réverbères et allumeur autour des bâtiments redessinés) ;
- `rendu/marine.js`, `rendu/forts.js` : navires, chaloupes et forts du moteur, sur la logique de web_engine.
- `rendu/modernes.js` : `BAT`, `QBAT`, `bFerme` (installations et quartiers modernes, quatre variantes qui tournent), supports de lignes ;
- `rendu/reseaux.js` : `cables(attaches, kv)`, `particules(n, couleur)`, `tuyau`, `coude`, `regard`, `matTuyau` — câbles des lignes,
  courant, conduites d'eau et de chaleur, aux matériaux du moteur (sans contours) ;
- `rendu/toon.js` : `translucide(opacité, couleur?)` pour les fantômes de construction et les chantiers ;
- `fige()` (toon.js) rend toujours le lot en unités de 10 par case, modèle du moteur compris (`modele()` le ramène à × 0,1) ;
- remparts, sièges, vie des campagnes, bivouacs, chantiers, espions, chroniques, rail, routes : pièces du moteur, sur la logique de web_engine.
