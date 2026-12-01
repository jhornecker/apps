# L4-E04-F01 · Écran de planification : blocs, bac, glisser-déposer, vue simplifiée et insights

**Epic** : L4-E04 · Planification  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur (F03 : extension Capacité)  
**Chaîne d'agents** : refinement → LLD (`docs/lld/L4-E04-F01.md`) → dev-back puis dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E08-F01  
**Référence spec** : `docs/spec-roadmap.md` › Écran : planification d'un portefeuille  
**Maquette** : `docs/maquettes/roadmap/01_planification_bac.png`, `docs/maquettes/roadmap/02_planification_simplifiee.png`

## Story

En tant que propriétaire de portefeuille, je veux placer les initiatives sur une timeline de 24 mois par glisser-déposer, afin de construire un scénario.

## Critères d'acceptation

- [x] Timeline mensuelle 24 mois ; blocs Lego dimensionnés en trimestres, colorés par origine, avec la priorité (pastille absente tant que L4-E05 n'a pas livré le champ)
- [x] Bac des initiatives à placer, trié par priorité et rang (date souhaitée tant que L4-E05 n'est pas livré) ; glisser, déplacer, étirer d'un trimestre ; dépendances recalculées en direct
- [x] En-tête : portefeuille, scénario et statut, actions Dupliquer, Comparer, Soumettre à l'instance
- [x] Vue simplifiée : une ligne par initiative (rangement automatique)
- [x] Bandeau d'insights calculé par le code : initiatives placées, dépendances non tenues, retard cumulé, pic en parallèle, mises en production par trimestre, adhérences (chaînes critiques et points de passage obligés : vue dépendances, F02)
- [x] Sans extension Capacité, aucune notion de capacité affichée
- [x] Seul écran où le glisser-déposer existe
- [x] Écran fidèle à la maquette (disposition, couleurs, densité, libellés) ; capture Chrome (page isolée sur l'API réelle) comparée à la maquette, écarts dans le bilan de l'epic

## Règles métier

Spec : `docs/spec-roadmap.md` › « Écran : planification d'un portefeuille », RG-SCN-02 (« la roadmap se lit, seul cet écran déplace des blocs ; on duplique pour modifier un élu »).

1. **Un écran travaille sur un scénario d'un portefeuille** ; son statut (brouillon, soumis, élu, archivé) et l'état de la roadmap (officielle, simulée, non arbitrée, RG-SCN-03) sont toujours affichés. Les placements d'un scénario élu ou archivé ne se modifient pas : le serveur annonce `modifiable`, l'écran propose « Dupliquer ».
2. **Timeline de 24 mois** (8 trimestres, mois en colonnes) ; un bloc a la largeur de sa durée en trimestres, la couleur de l'origine de son initiative, et sa priorité **quand elle existe** (L4-E05 n'est pas livré : pas de pastille de priorité).
3. **Bac** : lots du portefeuille non placés dans ce scénario (`lotsAPlacer`), triés par date souhaitée puis ID (priorité et rang : L4-E05). Poser un lot : durée par défaut 1 trimestre.
4. **Gestes** (écrits par `placerLot` et `retirerPlacement`, existants) : poser depuis le bac, déplacer (pas = 1 trimestre), étirer (durée ≥ 1), remettre au bac. Un bloc d'une initiative qui a plusieurs lots placés se déplace **en groupe** et ne s'étire pas (la durée d'un lot se règle dans la vue dépendances ou l'écran Scénarios). **Rien n'est refusé** : un placement hors fenêtre, hors horizon, hors portefeuille ou sur un lot abandonné lève une alerte de lecture, jamais un refus.
5. **Dépendances recalculées en direct** : après chaque geste, relecture de la planification ; le serveur recalcule alertes, tenons, insights sur la composition où ce scénario est celui de son portefeuille (les autres portefeuilles gardent leur choix par défaut : une dépendance vers un autre portefeuille se juge contre l'état réel de celui-ci).
6. **Vue simplifiée** : une ligne par initiative, rangée automatiquement (partition d'intervalles gloutonne, déterministe, nombre de lignes minimal).
7. **Insights calculés par le code** (jamais par un LLM) : bandeau (initiatives placées sur N, dépendances non tenues, retard cumulé face au souhaité, adhérences à qualifier ou qui se chevauchent, fin du plan) et lecture du scénario (pic de lots en parallèle, pic de mises en production, trou de planification, adhérences en chevauchement). Lignes « En parallèle » et « Mises en prod. » par trimestre.
8. **En-tête** : portefeuille, scénario, statut, année ; Dupliquer (`creerScenario` copie), Comparer (écran Scénarios, composition et clichés), Figer un cliché (architecte, `creerCliche`, motif obligatoire), Soumettre à décision (`changerStatutScenario` → soumis, puis `proposerElection` pour un architecte). « Proposer un placement » (lissage) est de l'extension Capacité : absent.
9. **Une extension Capacité inactive ne laisse aucune trace** : aucune vue, aucun onglet, aucun libellé de capacité ni de squad.
10. **Seul écran où le glisser-déposer existe**, avec une **alternative non-souris** complète : flèches (un trimestre), Maj + flèches (durée), Suppr (au bac), Entrée sur une carte du bac (pose à la date souhaitée si dans la fenêtre, sinon au premier trimestre), annonces `aria-live`.

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Critères d'acceptation (Étant donné / Quand / Alors)

- Étant donné un scénario brouillon aux blocs posés, quand j'appuie sur Flèche droite sur un bloc, alors son début avance d'un trimestre, la planification est relue et les insights sont recalculés.
- Étant donné un lot au bac, quand je le glisse sur le T3 de la timeline, alors `placerLot` est écrit pour ce lot, ce trimestre, 1 trimestre, et le lot sort du bac.
- Étant donné un scénario élu, quand je l'ouvre, alors aucun bloc ne bouge, le bandeau de lecture seule propose « Dupliquer ».
- Étant donné une dépendance non tenue sur un bloc, alors le bloc porte un marqueur rouge (orange si souhaitable), un nom accessible, et le bandeau compte la dépendance.
- Étant donné deux initiatives qui touchent la même application et se chevauchent, alors le bandeau et la lecture le disent avec le trimestre et l'application.
- Étant donné l'extension Capacité inactive, alors aucun texte ne parle de capacité ou de squad.
- Étant donné un lecteur, alors ni Dupliquer, ni Figer, ni Soumettre ; Comparer reste.

## Cas limites

- Scénario sans placement : timeline vide expliquée, bac plein, aucun pic ni fin de plan.
- Placement hors de la fenêtre de 24 mois : bloc non dessiné, message « N initiatives hors de la fenêtre » ; au bord, bloc tronqué (bord en tirets).
- Lot inconnu, d'un autre portefeuille, abandonné : alerte listée, pas de bloc pour un lot inconnu.
- Initiative sans lot : son lot implicite est le bloc ; initiative à plusieurs lots : bloc de groupe.
- Initiative sans date souhaitée : hors retard cumulé, « souh. » absent du bac.
- Écriture refusée (format) ou réseau en échec : message dit, état du serveur relu (le bloc revient).
- Deux gestes rapprochés : le second est ignoré tant que le premier n'est pas relu (`occupe`).
- Scénario archivé : lu avec ses propres placements, état de la roadmap absent (jamais composé).
- Aucun scénario : état vide avec création (vide, dates souhaitées, copie).
- Sans IA : aucune différence (aucun appel au LLM dans cet écran).

## Questions ouvertes (hypothèse prudente retenue, voir `docs/epics/L4-E04.md`)

1. Priorité et rang des blocs, « P1 toutes démarrées en 2027 » : attendent L4-E05 ; tri du bac par date souhaitée.
2. Taille macro d'un bloc posé : 1 trimestre (extension Capacité).
3. Comparer : mène à la comparaison à un cliché de L4-E08 ; pas de comparaison scénario à scénario (non spécifiée).
4. Soumettre à l'instance par un porteur : seulement « soumis » ; la décision de planification est créée par un architecte.
5. Déplacement d'une initiative à plusieurs lots : en groupe (même écart pour tous les lots), jamais d'étirement.
6. Couleurs d'origine : les teintes du thème suivent le rang paramétré ; le thème clair est réglé pour que l'ordre par défaut rende les couleurs de la maquette.

## Définition de terminé

- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
