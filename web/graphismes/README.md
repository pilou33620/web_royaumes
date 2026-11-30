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
- `three/` : three.js et les modules d'exemples qu'utilise le moteur.

La page du jeu : `<canvas id="carte">`, `<div id="etiquettes">`, `<div id="eclair">` et la feuille `graphismes/rendu/rendu.css`.
Les modules importent three.js par des chemins relatifs : pas besoin d'importmap (un jeu qui en a un pour ses propres scripts le fait
pointer sur `graphismes/three/three.module.js`, le même fichier).
