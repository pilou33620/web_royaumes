# web_royaumes — Royaumes des Rives (1700-1850)

Fondez un hameau en avril 1700 et faites-en une cité, sur une carte d'hexagones que vous réglez vous-même
(océans, forêts, lacs, rivières, montagnes, gisements). Les rivaux bâtissent eux aussi ; à vous de commercer,
de vous allier ou de faire la guerre.

Jeu de gestion et de stratégie **au tour par tour, mois par mois** : vous donnez vos ordres, puis « Fin du mois »
et le mois se joue sous vos yeux (chantiers, récoltes, marches des armées, batailles). Le moteur, écrit en **Rust**,
tourne sur un petit serveur local ; l'interface est une page web (HTML, CSS, JavaScript, Three.js embarqué)
qui s'ouvre dans le navigateur, comme web_conquete.

## Ce qu'il y a dedans

- **Carte générée et réglable** : forme (classique, continent, deux continents, îles, archipel, mer intérieure,
  péninsule, côte, terres sans mer, ou au hasard), taille, graine, part d'océans, densité de forêt, nombre de lacs et de rivières,
  montagnes, richesse minière (pierre, fer, charbon, or), bancs de poissons, terres fertiles au bord de l'eau.
- **Carte « France en archipel »** : douze îles-villes (Paris, Lyon, Marseille, Bordeaux…), la Corse, leurs fleuves et
  leurs massifs ; vous choisissez votre ville, les rivaux prennent les autres, les îles restantes sont à coloniser.
  Une nouvelle partie se règle en questionnaire : la carte (aléatoire ou France en archipel), puis ses réglages ou la ville, puis les royaumes.
- **Rendu 3D du moteur web_engine_3D** (le même que web_power) : piliers hexagonaux à flancs blancs, eau animée
  (vagues, reflets, glace), lumière et ombres du jour, brume, post-traitements ; forêts et végétation au vent, montagnes
  enneigées, champs en parcellaire avec sillons, rivières bordées de sable et leurs cascades, liserés des territoires.
- **Une carte vivante** : marché, enfants sur la place, lavandières, forgeron, bûcheron, meunier, mineurs, pêcheurs,
  travaux des champs selon la saison, vignes et vendanges, bétail et faune des lisières, bateaux, oiseaux, nuages et
  leurs ombres ; cycle lent du jour et de la nuit (fenêtres allumées, lucioles) ; fête au village après une montée de
  rang, une paix, une alliance ou la victoire, et chaque septembre ; train entre la gare et les usines avec le chemin
  de fer.
- **Routes automatiques** : chaque bâtiment achevé est relié à l'hôtel de ville, les villes à leur capitale. Elles
  s'améliorent dans 📊 Royaume : chemins de terre → routes pavées → routes royales bordées d'arbres (production et
  marches plus rapides), et changent d'aspect.
- **Achat de terres** : une case libre qui touche le royaume s'achète en or (🗺️ dans sa fiche) ; 60 🪙, puis 20 🪙 de
  plus à chaque achat. Elle reste au royaume comme la case d'un fort.
- **Bâtiments qui changent avec l'époque**, chacun sur sa dalle : colombages et chaume, puis crépi, volets et tuiles,
  puis pierre, ardoise et étages, puis brique et ardoise ; la mairie passe du beffroi à l'horloge, à la coupole dorée,
  puis au campanile ; les usines sortent de terre à l'ère industrielle.
- **Armées en icône** (ligne d'infanterie, cavalerie, canons) dont l'allure suit la technologie militaire du royaume :
  piques et mousquets, baïonnettes et grenadiers, canons Gribeauval, bicornes et cuirassiers, shakos et pantalons
  garance, képis et fourgon ; exercice en garnison, tambour en marche, bivouac la nuit.
- **Saisons** : fleurs au printemps, blés dorés l'été, forêts rousses à l'automne, arbres nus et neige l'hiver.
  Le blé ne pousse pas l'hiver, les vendanges sont à l'automne, le froid consomme du bois de chauffage.
- **Vie des villes** (aussi pour les rivaux) : jour de marché tous les trois mois dans chaque halle (impôts et
  bonheur, sauf siège, blocus ou disette) ; écoles en vacances l'été, qui stimulent les ateliers de leur ville ;
  chauffage l'hiver (bois, puis charbon à l'ère industrielle), le froid tue faute de combustible ; éclairage public
  et veilleur de nuit au Siècle des Lumières (moins d'incendies) ; ignorance et délinquance des bourgs qui s'en passent.
- **Météo tirée chaque mois** (climat tempéré du petit âge glaciaire) : soleil, nuages, pluie, orage et grêle,
  brouillard, neige, grand froid, canicule, sécheresse, tempête — avec leurs effets (récoltes, marches ralenties,
  poudre mouillée, pêche impossible, incendies, épidémies) et des prévisions. Années célèbres : Grand Hiver de 1709,
  hiver de 1740, grêle de 1788, « année sans été » de 1816. À l'écran : pluie, neige, brume, éclairs, lacs gelés.
- **Époques** : Ancien Régime (1700), Lumières (1750), Révolution et Empire (1789), Révolution industrielle (1816).
  16 technologies (Vauban, fusil à silex, manufactures, Encyclopédie, Gribeauval, pomme de terre, levée en masse,
  coke, machine à vapeur, chemin de fer…) qui changent bâtiments, unités et aspect des villes et des uniformes.
- **Des villes en quartiers, à la Civilization VI** : pas de bâtiment seul en ville. Le centre-ville (la case de l'hôtel
  de ville) et 9 quartiers (résidentiel, zone industrielle, commerciale, port, culte, campus, théâtre, gouvernement, camp
  militaire), à 3 cases au plus d'un hôtel de ville, chacun avec 6 améliorations au plus (maisons, ateliers, marchés,
  écoles…) ; le premier fonde le quartier. Les exploitations (bûcheron, ferme, mine, pêcheur…) restent sur leur case.
  Chaque quartier est bâti par le moteur, à l'époque de la partie, avec toute sa vie : animations, fumées, fenêtres la nuit,
  passants et attelages aux heures de pointe, rues raccordées entre quartiers voisins et banlieue, chantier, niveau (selon ses
  améliorations, ou le rang de la ville pour le centre), ruine s'il est pillé, marché du samedi, cortège, vue « carte » de loin.
  Les anciennes sauvegardes sont converties.
- **55 améliorations et exploitations** en 7 familles (habitat, ressources, artisanat, commerce, services, militaire, expansion),
  **10 unités** (milice, mousquetaires, grenadiers, fusiliers, chasseurs, dragons, hussards, cuirassiers, canons),
  chaînes de production, ouvriers, bonheur détaillé, impôts, rangs de ville (Hameau → Cité), colonies.
- **Rivaux qui jouent avec les mêmes règles que vous** : stocks, production, ouvriers, population, bonheur, famine,
  froid et recherche ; ils construisent selon leurs besoins et au bon endroit. Au combat, ils jugent les forces avant
  d'attaquer, rassemblent leurs armées, défendent et secourent leurs villes, se replient, débarquent escortés et
  bloquent les ports. Leurs souverains (conquérant, marchand, bâtisseur, prudent, opportuniste, fourbe) meurent ou
  sont renversés ; les rivaux se font la guerre entre eux, s'allient, se prennent des villes et se liguent contre le
  royaume trop puissant ; ils négocient (contre-propositions, paix contre une ville, demandes d'aide) et gardent
  rancune. La difficulté les rend plus malins, pas plus riches. Brigands en prime.
- **Brouillard de guerre** : terres inconnues sous la brume, terres connues mais hors de vue voilées (dernier état
  connu) ; la brume se lève au passage des armées, flottes, espions et forts.
- **Marine** : flûtes, corvettes, frégates, vaisseaux de ligne et navires à vapeur, recrutés au port. Les armées ne
  marchent pas sur l'eau : elles embarquent sur des flûtes. Batailles navales, blocus des ports, commerce par mer.
- **Espionnage** : espions recrutés à la taverne (l'académie les rend meilleurs) ; renseignement, vol de technologie,
  sabotage, au risque d'être démasqué.
- **Sièges en plusieurs mois** : tranchées, batteries et brèche, faubourgs hors les murs arrêtés et pillés chaque mois,
  reddition par la faim ou assaut. Les villes se fortifient sur 4 niveaux (palissade, murailles, bastions à la Vauban,
  citadelle), dont l'enceinte s'agrandit et change d'allure avec l'époque.
- **Retranchements et forts** : une armée se retranche en un mois, ou bâtit un fort améliorable (redoute, fort
  bastionné, fort à batteries) qui protège, voit loin et peut être pris.
- **Événements à choix** tous les trois ou quatre mois (inventeur, philosophe, disette, déserteur…).
- Les rivaux utilisent tout cela : flottes, espions, fortifications, forts, sièges et pillages. Ils vivent la même
  économie que vous (réserves, ouvriers, population, bonheur, famine, froid, recherche) et jouent avec les mêmes ordres ;
  la difficulté règle la qualité de leurs décisions (erreurs, lenteur, prévoyance), sans leur donner de ressources
  (seul le niveau Difficile garde +10 % de production).
- **Victoires** : conquête, prospérité (Cité + Palais royal + 4 000 habitants), diplomatie (alliance avec tous),
  ou meilleur royaume en décembre 1850.

## Installer et lancer le jeu

**Pour jouer : l'archive de production.** Sans git ni Rust : télécharger l'archive de son système dans la
publication GitHub « binaires » (https://github.com/pilou33620/web_royaumes/releases/tag/binaires) —
`web_royaumes-prod-windows-x86_64.zip`, `web_royaumes-prod-linux-x86_64.tar.gz`,
`web_royaumes-prod-linux-aarch64.tar.gz` (Raspberry Pi OS 64 bits) ou `web_royaumes-prod-macos-aarch64.tar.gz`
(Mac à puce Apple) —, la décompresser où l'on veut, puis lancer `demarrer_WEB_ROYAUMES` dans le dossier
`web_royaumes/` obtenu. Elle contient l'exécutable (`bin/`), la page (`web/`), les scripts de démarrage et ce README ;
ni sources ni historique.

**Pour développer : git.** `git clone https://github.com/pilou33620/web_royaumes.git`, puis `demarrer_WEB_ROYAUMES`.
Le script prend l'exécutable du jeu (`bin/royaumes`, `bin\royaumes.exe` sous Windows) par `scripts/binaires.sh`
(`scripts\binaires.cmd` sous Windows). Si Rust (`cargo`) est installé, il le compile sur place (la première
fois prend quelques minutes ; la compilation récupère aussi la caisse commune `web_tools_commun`, du dépôt web_suite).
Sinon il le télécharge, une fois par version, depuis la publication GitHub « binaires » (Linux x86_64 et aarch64,
macOS sur puce Apple, Windows x86_64), recompilée à chaque envoi sur main, et refuse l'archive si son empreinte
SHA-256 n'est pas celle publiée avec elle.

| Système | Commande |
|---|---|
| Windows | double-clic sur `demarrer_WEB_ROYAUMES.cmd` (`lancer-reseau.bat` pour y jouer depuis l'iPad) |
| Linux, macOS | `./demarrer_WEB_ROYAUMES.sh` |
| Raspberry Pi | `./demarrer_WEB_ROYAUMES.sh` (sans écran : ouvert au réseau local, adresse affichée), ou `sh raspberry/installer.sh` pour un démarrage automatique |
| Android (Termux) | `pkg install rust git`, puis `./demarrer_WEB_ROYAUMES.sh --no-browser` et ouvrir `http://127.0.0.1:8800` |
| iPad | joue par le réseau sur le jeu lancé sur un Raspberry Pi ou un PC (Safari, puis « Sur l'écran d'accueil ») |

En cas d'erreur au démarrage, la fenêtre (ou le terminal) reste ouverte avec la raison. Les anciens noms `lancer.sh`,
`lancer.bat` et `lancer-reseau.bat` restent, en relais vers `demarrer_WEB_ROYAUMES`.

Options : `--lan` (ouvert au réseau local), `--local` (cette machine seulement), `--port 8800`, `--no-browser`,
`--browser`, `--no-update`. En mode réseau, un code d'appairage (commun aux web tools) est demandé la première fois.

Le jeu cherche une mise à jour à chaque démarrage et se relance tout seul : copie de production, par l'archive publiée
(empreinte SHA-256 vérifiée, seuls les fichiers de l'archive sont remplacés) ; clone git, par `git pull` en avance
rapide seulement. Les sauvegardes ne sont jamais touchées. La partie est sauvegardée à chaque mois dans `saves/` ; on peut aussi la sauvegarder sous un nom.

## Comment jouer

- **Construire** (🏗️) : choisissez un bâtiment, les cases possibles s'éclairent : un quartier du bon genre qui a de la
  place, ou une case libre près d'une ville pour en fonder un. Les travaux durent quelques mois.
- **Fin du mois** : tout se joue, puis le bilan du mois s'affiche (événements, stocks, population, météo à venir).
- **Armées** (⚔️) : recrutez à la caserne, au haras ou à l'arsenal ; touchez une armée puis « Donner une destination »,
  ou faites un clic droit sur la case visée. Les marches durent plusieurs mois ; neige et boue les ralentissent.
  Depuis la fiche de l'armée : se retrancher, construire un fort, embarquer sur une flotte, diviser (en une ou
  plusieurs armées) ou fusionner avec une autre armée arrêtée sur la même case ; assaut depuis le panneau de siège.
  On recrute par régiments de 10 soldats (bouton ×5 pour cinq d'un coup) ; les habitants se comptent à la même
  échelle (le moteur compte en régiments et en foyers : `HOMMES` dans regles.rs).
- **Stylet et roulette** (comme web_cao) : la paume et les doigts posés sont ignorés tant que le stylet touche
  l'écran (et 0,4 s après). Un appui long (0,45 s, un anneau se remplit) au stylet ou au doigt, le bouton latéral du
  stylet, ou un clic droit sans armée choisie ouvre la **roulette de commandes** de la case : marcher ici, destination
  et ordres de l'armée (fiche, diviser, fusionner, se retrancher, fort, halte), construction par catégorie (seulement
  ce qui peut se bâtir sur la case, coût affiché, grisé s'il manque des ressources), achat des terres, démolir, fiche,
  centrer. Toucher une icône la lance ; ou, sans lever la pointe, glisser jusqu'à elle et lever. Avec une armée
  choisie, le clic droit l'envoie toujours sur la case.
- **Marine et espions** : recrutez au port et à la taverne, puis touchez la flotte ou l'espion pour naviguer,
  débarquer, commercer ou lancer une mission.
- **Villes** : touchez la mairie pour monter de rang ou fortifier la ville.
- **Royaume** (📊) : bonheur, finances et impôts, **sciences**, stocks, conditions de victoire, journal.
- Gestes : glisser = déplacer, pincer = zoom, deux doigts = tourner, toucher une case pour l'inspecter.
  Clavier : ZQSD ou flèches, E / R pour tourner, Entrée = fin du mois, Échap = annuler.

## Organisation

```
demarrer_WEB_ROYAUMES.sh, .cmd   lancement ; relance après une mise à jour (code 75), fenêtre ouverte en cas d'erreur
                      (lancer.sh, lancer.bat, lancer-reseau.bat : anciens noms, en relais)
scripts/binaires.sh, .cmd   l'exécutable dans bin/ : compilé si cargo est là, sinon téléchargé (publication
                      « binaires ») ; rien à faire dans une copie de production
rust/royaumes/        le moteur et le serveur (Rust)
  data/regles.json    bâtiments, unités, technologies, époques, prix (envoyé tel quel à l'interface)
  src/carte.rs        génération de la carte
  src/france.rs       la carte « France en archipel » (îles-villes, fleuves, massifs)
  src/meteo.rs        calendrier, saisons, météo et ses effets
  src/partie.rs       état de la partie, territoire, construction, armées, chemins
  src/tour.rs         la fin du mois (économie, marches, batailles, événements, victoire)
  src/cite.rs         la vie des villes : jour de marché, écoles, chauffage, éclairage public
  src/ia/             les royaumes de l'ordinateur : mod.rs (le mois, la difficulté), economie.rs (besoins et
                      décisions économiques), militaire.rs (défense, campagnes, sièges, marine, espions, forts),
                      diplomatie.rs (relations entre tous les royaumes, souverains, coalitions, guerres et paix)
  src/commandes.rs    les ordres du joueur (vérifiés par le moteur)
  src/marine.rs, espions.rs, sieges.rs, forts.rs, choix.rs   flottes, espionnage, sièges et fortifications,
                      retranchements et forts, événements à choix
  src/vue.rs          ce que reçoit l'interface
  src/serveur.rs      serveur HTTP (web_tools_commun), sauvegardes, options, mise à jour
web/                  l'interface (index.html, css/, js/) ; images, icônes et rendu : graphismes/
  graphismes/         la bibliothèque graphique de web_engine_3D (son dossier lib/) : le moteur 3D (rendu, caméra, terrain en piliers,
                      végétation, eau, ciel et heure du jour, météo, nuages, brouillard de guerre) sous l'interface de web_engine
                      (rendu/ : scène, plateau, modèles, vie de la carte, routes, étiquettes, marine, espions, remparts, sièges, forts ;
                      engine/ : le moteur ; three/ : three.js r187).
                      NE PAS MODIFIER ICI : les graphismes se modifient dans web_engine_3D (src/, puis npm run lib), puis
                      `bash outils/maj-graphismes.sh` ; la CI vérifie que ce dossier est identique à lib/ de web_engine_3D
outils/maj-graphismes.sh   met à jour web/graphismes depuis web_engine_3D (aussi chaque lundi par l'action « graphismes »)
maquettes/            maquettes 3D validées avant intégration (rendu, armées, guerre)
                      assemblées par `cargo run -p royaumes --features outils --bin maquette_guerre`
rust/navigateur/       banc d'essai de l'interface dans Chromium (outil de développement, hors bin/ et archives)
```

Bancs d'essai : `cargo test --locked -p royaumes` (dont une campagne de dix ans jouée par un robot, dix ans de rivaux laissés
seuls aux trois difficultés et la relecture d'une sauvegarde). Interface : serveur lancé, puis
`cargo run -p navigateur -- [url]` (par défaut `http://127.0.0.1:8800/`). Il pilote Chromium par le protocole DevTools
(`headless_chrome`) au format téléphone, joue une partie (construction, fins de mois, saisons, météo, quartiers la nuit) et
dépose ses captures dans `/tmp/royaumes-*.png`. `CHROME=/chemin/vers/chrome` pour un navigateur précis ; sinon le Chromium
de Playwright (`/opt/pw-browsers`) s'il existe, puis `chrome` ou `chromium` du PATH. Outil de développement : ni dans
`bin/`, ni dans les archives publiées, et `cargo build` à la racine ne compile que le jeu. La CI le compile.
