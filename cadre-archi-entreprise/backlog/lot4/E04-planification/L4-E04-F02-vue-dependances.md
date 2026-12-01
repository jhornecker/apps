# L4-E04-F02 · Vue dépendances (chaînes de lots, tenons, réorganiser)

**Epic** : L4-E04 · Planification  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (F03 : extension Capacité)  
**Chaîne d'agents** : refinement → LLD court (`docs/lld/L4-E04-F02.md`) → dev-back puis dev-front → audit  
**Parallélisable** : oui  
**Dépend de** : L4-E04-F01, L4-E02-F02  
**Référence spec** : `docs/spec-roadmap.md` › Écran : planification › Vue Dépendances  
**Maquette** : `docs/maquettes/roadmap/03_planification_dependances.png`

## Story

En tant que propriétaire de portefeuille, je veux voir les chaînes de lots reliés par des tenons, afin de repérer ce qui attend quoi.

## Critères d'acceptation

- [x] Une ligne = une chaîne de lots ; disposition figée pendant le travail, bouton « Réorganiser »
- [x] Tenon rouge si la dépendance n'est pas tenue ; dépendance vers un autre portefeuille = étiquette en bout de chaîne
- [x] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Chrome (page isolée sur l'API réelle) comparée à la maquette, écarts dans le bilan de l'epic

## Règles métier

Spec : `docs/spec-roadmap.md` › « Vue Dépendances » : « la disposition des lignes est figée pendant le travail, pour que rien ne saute sous les yeux ; un bouton « Réorganiser » la recalcule. Une dépendance non tenue rougit le tenon ; une dépendance vers un autre portefeuille est une étiquette en bout de chaîne ». Insights : chaînes critiques, points de passage obligés, lots en parallèle, adhérences.

1. **Une ligne = une suite de lots reliés par des dépendances** (chaîne). Les lots reliés entre eux forment une chaîne ; elle est répartie en lignes par couverture gloutonne : un lot continue la ligne d'un de ses prérequis tant que leurs périodes ne se recouvrent pas, sinon il ouvre une ligne. Les lots sans dépendance sont rangés côte à côte en fin de liste (« Sans dépendance, posées librement »). Calcul **pur et déterministe** (`chainesDeLots`).
2. **Tenon** : carré à la jonction fin du prérequis → début du lot qui attend ; **rouge** (dépendance bloquante non tenue ou en retard, non classée par une dérogation) ou **orange** (souhaitable) ; sinon neutre. D'une ligne à l'autre, un coude relie les deux tenons. L'évaluation (tenue, non tenue, en retard) est celle de L4-E02, sur la composition où ce scénario est celui de son portefeuille.
3. **Dépendance vers un autre portefeuille** : étiquette « → Finance : INI-012 » en bout de ligne du lot source, rouge si non tenue ; jamais un trait.
4. **Disposition figée** : l'écran mémorise les lignes (ordre et rang des lots) ; un lot déplacé dans la vue simplifiée garde sa ligne, sauf si sa période recouvrirait un voisin ; un lot nouveau rejoint la ligne de son voisin de chaîne ou ouvre une ligne en fin. **« Réorganiser »** repart de la disposition calculée par le serveur.
5. **Insights** (code, jamais LLM) : dépendances non tenues, adhérences à qualifier, « N lots rangés sur M lignes au lieu de K » (K = initiatives posées), fin du plan ; lecture : chaînes critiques (au moins deux lots, avec leur taille), point de passage obligé (lot visé directement par au moins deux autres, avec le nombre de lots en aval), pic de lots en parallèle, adhérences qui se chevauchent. Lignes « Lots en parallèle » et « Lots livrés » par trimestre.
6. **Lecture seule** : on déplace les blocs dans la vue simplifiée (seul écran du glisser-déposer). Bascule Compacte / Détaillée (maquette 03) : la détaillée ajoute la période et la durée sur chaque bloc.
7. **Extension Capacité inactive : aucune trace** (la vue Capacitaire n'est pas offerte ; F03 est reportée).

## Critères d'acceptation (Étant donné / Quand / Alors)

- Étant donné deux lots reliés dont le prérequis finit avant, quand j'ouvre la vue Dépendances, alors ils sont sur la même ligne, avec un tenon neutre à la jonction.
- Étant donné une dépendance non tenue, alors le tenon est rouge (nom accessible « Dépendance bloquante non tenue : A attend B ») et le bloc source a la bordure rouge.
- Étant donné une dépendance vers une initiative d'un autre portefeuille, alors une étiquette « → <portefeuille> : <ID> » termine la ligne.
- Étant donné la vue ouverte, quand je déplace un bloc dans la vue simplifiée puis reviens, alors les lignes n'ont pas changé d'ordre ; quand j'appuie sur « Réorganiser », elles sont recalculées.
- Étant donné un scénario sans lot posé, alors un état vide explique comment obtenir des chaînes.

## Cas limites

- Cycle de dépendances : la dépendance en cycle est exclue du calcul de dates (L4-E02) ; les lots restent dans la même chaîne (composante connexe), sans plantage.
- Dépendance vers un lot non posé dans ce scénario, ou source non posée : pas de tenon ; l'alerte reste dans la fiche (L4-E02).
- Dépendance portée par l'initiative agrégée : appliquée à son premier lot posé.
- Prérequis qui finit après le début du lot suivant : lignes distinctes, tenon rouge si non tenu.
- Bloc hors de la fenêtre : non dessiné, tenon non dessiné.
- Dépendance vers une décision : sans effet sur les chaînes (aucune période).

## Questions ouvertes (hypothèse prudente retenue)

1. Tracé « même application » (étiquette violette de la maquette entre deux lignes) : non dessiné, dit en insight (hypothèse 8 de l'epic).
2. Définition d'une chaîne critique : composante d'au moins deux lots (la spec ne la définit pas).
3. Une chaîne répartie en plusieurs lignes porte le même titre (initiative de son premier lot) ; chaque ligne montre ses propres initiatives (« INI-012 → INI-009 »).
4. « Lignes figées » : mémorisées côté écran (session), pas côté serveur ; rechargement de la page = nouvelle disposition.
5. Compacte / Détaillée : la spec la décrit pour la vue capacitaire, la maquette 03 la montre ici : offerte ici comme densité d'affichage.

## Définition de terminé

- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
