# L6-E01-F01 · Comptage des contributeurs et palier

**Epic** : L6-E01 · Licence  
**Lot** : Lot 6 · Licence  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : MVP  
**Référence spec** : `docs/spec-roadmap.md` › Fonctions transverses › Comptage des contributeurs  
**Maquette** : `docs/maquettes/12_parametrage.png` (MVP)

## Story

En tant qu'administrateur, je veux connaître le nombre de contributeurs actifs et le palier de licence.

## Critères d'acceptation

- [x] Contributeur actif : a créé ou modifié au moins un objet sur 90 jours glissants ; commentaires et lecture exclus
- [x] Paramétrage : nombre courant, palier, historique mensuel
- [x] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Playwright comparée à la maquette à l'audit : **partiel**, voir « Écarts » dans `docs/epics/L6-E01.md` (la maquette 12 ne montre aucun bloc Licence ; la carte réutilise le socle de la page Paramétrage ; capture Chrome headless, pas Playwright)

## Règles métier

Source : `docs/spec-roadmap.md` › Fonctions transverses › Comptage des contributeurs (lot 6, cœur) et RG-TRV-01. La spec ne donne ni les bornes des paliers, ni la maquette du bloc ; les règles locales `RG-LIC-xx` précisent le minimum nécessaire, les choix sont listés en « Hypothèses ».

| ID | Règle | Source |
| --- | --- | --- |
| RG-TRV-01 | Un contributeur actif a créé ou modifié au moins un objet sur 90 jours glissants. | spec-roadmap, règles consolidées |
| RG-LIC-01 | Une **écriture qualifiante** est la création d'un objet (créateur, jour de création) ou une modification dont l'état d'après diffère de l'état d'avant par un champ **autre que `commentaires`** (et la trace `modifieLe` / `modifiePar`). Commenter ne compte pas ; lire ne laisse aucune trace donc ne compte pas. Joindre une pièce, changer un lien, un statut ou le corps comptent. | « les commentaires et la lecture ne comptent pas » |
| RG-LIC-02 | La fenêtre est de 90 jours **jour courant compris** : du jour J-89 au jour J, bornes incluses, calendrier UTC. | « 90 jours glissants » |
| RG-LIC-03 | Un contributeur est compté **une fois**, quels que soient le nombre d'écritures et d'objets. L'identité de comptage normalise l'identifiant (l'historique de fichiers range un nom assaini : `a.durand@x.fr` et `a.durand_x.fr` sont la même personne). | `stockage.md` (historique `<date>-<utilisateur>.md`) |
| RG-LIC-04 | Les écritures de l'outil ne sont pas celles d'un contributeur : auteur technique `migration`, modification faite **hors application** (observateur de fichiers), auteur vide. | `stockage.md`, migration |
| RG-LIC-05 | L'**historique mensuel** couvre les 12 derniers mois, mois courant compris : chaque mois clos se lit à son dernier jour (fenêtre de 90 jours qui s'y termine), le mois courant au jour courant. Il est **reconstruit** de l'historique des objets, jamais stocké. | « historique mensuel » |
| RG-LIC-06 | Le **palier** est le premier dont le plafond (inclus) contient le nombre courant ; au-delà du dernier plafond : « hors paliers ». Les plafonds sont paramétrables (`CADRE_LICENCE_PALIERS`, entiers strictement croissants, 1 à 100 000, 10 au plus) ; défaut 25, 50, 100, 250, 500. | « palier de licence » ; question ouverte « bornes » |
| RG-LIC-07 | **Rien ne bloque** : un écart lève une alerte (`palier_proche` dès 90 % du plafond, `hors_paliers`, `donnees_partielles` quand un historique n'a pas pu être relu). | Mise en œuvre : « rien ne bloque une saisie » |
| RG-LIC-08 | **Minimisation** : la sortie (API, écran, journaux) ne porte que des **agrégats** (nombre, palier, mois, codes) : aucun identifiant, aucun nom de contributeur. Les identifiants ne vivent que le temps du calcul. | `securite.md` › Données personnelles |
| RG-LIC-09 | Une **extension inactive ne laisse aucune trace** : les objets qu'une extension inactive masque (décisions ADR et instances de revue d'architecture avec l'extension Architecture inactive) ne sont pas examinés. | Mise en œuvre : « une extension inactive ne laisse aucune trace à l'écran » |
| RG-LIC-10 | Tout chiffre est **calculé par du code**, déterministe et testé ; aucune IA. | Mise en œuvre |
| RG-LIC-11 | La lecture est **réservée à l'administrateur** (le projet n'a pas de rôle distinct : l'architecte, comme RG-TRV-02). Le contrôle est dans le use case ; tout autre rôle reçoit `non_autorise`, journalisé. | `securite.md` › Autorisations |

## Critères d'acceptation détaillés

- [x] Étant donné une personne qui a créé un objet il y a 20 jours, quand l'administrateur ouvre le paramétrage, alors elle est comptée dans le nombre courant.
- [x] Étant donné une personne dont la seule écriture est un commentaire, alors elle n'est pas comptée ; si elle modifie ensuite un titre, alors elle l'est.
- [x] Étant donné une écriture le 3 septembre et une autre le 2 septembre, quand on compte au 1er décembre, alors seule la première est dans la fenêtre.
- [x] Étant donné une même personne qui écrit dix fois sur trois objets, alors elle compte pour un.
- [x] Étant donné une écriture de la migration ou une modification hors application, alors elle ne compte pas.
- [x] Étant donné douze mois d'activité, quand l'administrateur ouvre l'écran, alors il voit douze points, le dernier au jour courant.
- [x] Étant donné des plafonds 25, 50 et 100 et 26 contributeurs, alors le palier est 2 (26 à 50) ; à 101 : « au-delà du dernier palier ».
- [x] Étant donné 90 % du plafond atteint, alors une alerte « palier proche » s'affiche ; rien n'est bloqué.
- [x] Étant donné la réponse de l'API, alors aucun identifiant de personne n'y figure (testé sur l'API, le use case et le dépôt de fichiers réel).
- [x] Étant donné un lecteur, un décideur ou un porteur, quand il appelle `GET /licence`, alors il reçoit 403 et le refus est journalisé ; la carte n'est pas montrée du tout aux autres rôles dans la page Paramétrage.
- [x] Étant donné l'extension Architecture inactive, alors l'activité sur un ADR n'est pas comptée.

## Cas limites

- **Référentiel vide** : 0 contributeur, palier 1, historique de 12 points à 0, aucune alerte.
- **Plafond exactement atteint** : le nombre égal au plafond reste dans son palier (inclus).
- **Premier écrit d'un objet** : n'a pas d'entrée d'historique ; le créateur est lu sur l'objet (`creePar`, `creeLe`).
- **Version illisible** (fichier d'historique invalide) : l'écriture est comptée (prudence), l'objet est signalé `donnees_partielles`.
- **Objet supprimé** : n'est plus listé, ses écritures ne sont plus comptées (limite assumée, voir hypothèses).
- **Identifiant à caractères spéciaux** (`@`, espace) : normalisé avant comptage.
- **Mois de 28 à 31 jours, année bissextile** : calcul sur le calendrier UTC (testé).
- **Paramètre `CADRE_LICENCE_PALIERS` invalide** : refus de démarrer avec un message clair.
- **Droits insuffisants** : 403 ; **non authentifié** : 401.

## Dépendances

MVP (dépôt d'objets et historique, rôles, page Paramétrage). Aucune dépendance vers une autre feature.

## Questions ouvertes

Toutes tranchées par hypothèse, à confirmer par le métier (voir `docs/epics/L6-E01.md`) :
1. **Bornes des paliers** : fournies nulle part ; défaut 25, 50, 100, 250, 500, paramétrable sans code.
2. Les **pièces jointes**, les **liens** et les **changements de statut** comptent comme modifications (seuls les commentaires sont exclus, comme la spec).
3. Un objet **supprimé** n'est plus compté ; les compositions et clichés (documents écrits par l'outil, hors dépôt d'objets) ne comptent pas.
4. Un **historique mensuel reconstruit** (et non figé) peut changer rétroactivement si un objet est supprimé ; un cliché mensuel figé n'est pas demandé par la spec.
5. Les contributeurs actifs ne sont pas listés nominativement (minimisation) : si le contrat de licence exige une liste, ce sera une décision explicite.

## Définition de terminé

- [x] LLD validé (`docs/lld/L6-E01-F01.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible (`docs/epics/L6-E01.md`)
