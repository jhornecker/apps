# UX-E04-F12 · Retenue par campagne, projection et initiatives sans budget

**Epic** : UX-E04 · Campagne budgétaire, campagnes de période (revue du 6 décembre 2026)  
**Périmètre** : extension Budget ; domaine, application, API, fichiers (écrans : F17, F20)  
**Sources** : prérequis C3, C11, C12 ; RV5, RV21 (option B), RV27 (1b) ; maquette `donnees.js` (`retenues`, `dans`, `projetees`, `changer`, `sansBudget`), `grille.html` (groupes de lignes), `fiche.js` (cases « Retenue dans la campagne de période », « Projetée dans l'annuelle »)  
**Dépend de** : F11 ; F02 (RG-BUD-19), F05 (grille)  
**LLD** : exigé, `docs/lld/UX-E04-F12.md` (champ de l'initiative, commandes, périmètre de la grille)  
**État** : réalisée, lot L7, en attente d'audit (décisions et écarts : `docs/lld/UX-E04-F12.md`)  

## Contexte

Aujourd'hui, « retenue » veut dire `statutBudget ≠ non_retenue` (commandes `retenirInitiative` et inverse) : ce n'est rattaché à aucune campagne (RV27, 1b). La maquette distingue deux gestes : **projeter** une initiative dans l'annuelle (on la compte dans la projection de l'année sans la retenir) et la **retenir** dans une campagne de période (son build qui tombe dans la période consomme la base).

**Réponse à C11** : aucun état de `statutBudget` ne porte « projetée sans être retenue » à côté d'un état « retenue ». Les trois états `entrant_roadmap`, `qualifiee`, `engagee` valent tous, aujourd'hui, « dans la campagne et compté » ; ils décrivent le **cycle de vie** de la demande (porte A, porte B : `statutBudgetCoherent`), pas l'arbitrage d'une période. Proposition : la « projetée » de la maquette **est** l'actuelle « retenue » (aucun changement de `statutBudget`) ; la **retenue dans une campagne** est un **ajout** (C3).

## Story

En tant qu'architecte, je veux retenir une initiative dans la campagne de son trimestre ou de son semestre, et seulement projeter les autres dans l'annuelle, pour savoir ce qui est arbitré pour la période et ce qui n'est qu'une intention de l'année.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-RET-01 | **Projetée** = dans la campagne au sens de RG-BUD-19 (statut budget non nul et au moins une sous-enveloppe) et `statutBudget ≠ non_retenue`. C'est la règle actuelle de `estRetenue` (F08, RG-CAD-01), renommée à l'écran ; les commandes existantes `retenirInitiative` et son inverse deviennent « projeter » et « ne plus projeter » (libellés). | C11, `grille.html` (annuelle) |
| RG-RET-02 | **Retenue** = rattachée à **une** campagne de période de l'exercice (`campagneRetenue`). Ne peut être retenue que dans une campagne **en cours** dont les portefeuilles contiennent celui de l'initiative. Refus `campagne_incompatible`. | C3, RV27 (1b) |
| RG-RET-03 | **Retenue ⇒ projetée** : retenir une initiative non projetée la projette aussi (même effet que `retenirInitiative` : `entrant_roadmap`) ; tant qu'elle est retenue, « ne plus projeter » est refusé (`retenue_dans_une_campagne`). | `fiche.js` (case projetée cochée et grisée quand retenue) |
| RG-RET-04 | Retenir est un geste de la **grille** ou de la **fiche** ; dater une initiative (Roadmap) ne la retient pas. | `roadmap.html` (« Dater une initiative ne la retient pas ») |
| RG-RET-05 | Une initiative retenue dans une campagne reste rattachée à **celle-ci** ; dans les campagnes suivantes de son portefeuille, elle apparaît « engagée dans une campagne précédente » tant qu'elle consomme sur leur période (RG-PER-04), sans case à cocher. | RV27 (1b), `grille.html` |
| RG-RET-06 | **Retirer** une retenue : permis à tout moment (« rien n'est figé », RV21), y compris pour une campagne clôturée ; le bilan figé de celle-ci ne change pas (F15, RG-CLO-04), seul l'atterrissage bouge. L'initiative reste projetée (voir Q1). | RV21, RV27 |
| RG-RET-07 | Une initiative `non_retenue` **peut être retenue** : le geste la remet projetée et la retient en une fois, tracé (porteur, 6 décembre 2026 ; maquette « Autres non retenues »). Une initiative sortie de la campagne (RG-BUD-19 non satisfaite) ne peut pas être retenue. | F02 |
| RG-RET-08 | **Périmètre d'une campagne de période** (fonction pure, rendue par F17), sur les initiatives de ses portefeuilles : (a) **engagées avant** : retenues dans une autre campagne et qui consomment sur la période ; (b) **retenues dans cette campagne** ; (c) **à arbitrer d'abord** : projetées non retenues dont le démarrage (ou, à défaut, la date souhaitée) tombe au plus tard au dernier trimestre de la campagne, ce qui couvre les « restées des campagnes précédentes » ; jamais cochées d'office ; (d) **autres non retenues**. | RV21 (option B), RV27, `grille.html` (`avant`, `ret`, `tete`, `reste`) |
| RG-RET-09 | **Périmètre de l'annuelle** : (a) retenues (dans n'importe quelle campagne, montrées « retenue T1 ») et projetées ; (b) ni retenues ni projetées. | `grille.html` (annuelle) |
| RG-RET-10 | **Sans budget** (C12, RV5) : pour une campagne, les initiatives de ses portefeuilles qui ne sont pas dans la campagne au sens de RG-BUD-19 (aucun statut budget ou aucune sous-enveloppe), hors initiatives closes ou abandonnées (voir Q4) : nombre et liste (ID, titre). Elles n'entrent dans aucune campagne tant qu'elles ne sont pas chiffrées. | C12, RV5, `sansBudget` |
| RG-RET-11 | Retenir et retirer : exercice ouvert, mode édition (F03) ou modification d'une seule initiative (stylo de la fiche, F20) ; tracé dans l'historique de l'initiative (notes d'écriture `retenirDansCampagne`, `retirerDeCampagne`). | F03, RV8 |

## Critères d'acceptation

- [ ] Champ budget de l'initiative `campagneRetenue` (ID de campagne de F11, nullable), omis tant qu'il est nul ; ajouté à `CLES_BUDGET_INITIATIVE` et à `CHAMPS_SUIVIS`
- [ ] Commandes `retenirDansCampagne(initiative, campagne)` et `retirerDeCampagne(initiative)`, avec les refus de RG-RET-02, 03, 07 ; architecte et décideur
- [ ] `estProjetee` (RG-RET-01) et `estRetenueDans(campagne)` dans le domaine ; `estRetenue` actuel renommé ou documenté pour lever l'ambiguïté (voir LLD)
- [ ] Fonctions pures `perimetreCampagnePeriode` (RG-RET-08), `perimetreAnnuelle` (RG-RET-09), `sansBudget` (RG-RET-10)
- [ ] La grille de F05, les vues de F09 et le snapshot de F04 lisent les deux notions sans régression sur un exercice sans campagne
- [ ] Extension inactive : `campagneRetenue` masqué ; aucun texte en dur

## Critères Étant donné / Quand / Alors

Exemple fictif de la maquette (K€) : T1 (Digital, Data) en cours, S1 (Finance) en cours.

- Étant donné INI-006 (Data) projetée, quand je la retiens dans T1, alors `campagneRetenue = T1` et elle est comptée dans le retenu de T1 (F13).
- Étant donné INI-009 (Finance), quand je tente de la retenir dans T1, alors refus `campagne_incompatible` (Finance n'est pas dans T1).
- Étant donné INI-020 (Data, à placer, souhait T2) projetée, quand T2 s'ouvre, alors elle est dans « à arbitrer d'abord » de T2, non cochée.
- Étant donné INI-015 retenue dans T1, démarrage T2, quand T2 s'ouvre, alors elle est dans « engagées dans une campagne précédente » de T2, sans case.
- Étant donné INI-031 et INI-033 créées sans montant, alors T1 annonce « 2 initiatives sans budget ».
- Étant donné INI-001 retenue, quand je demande « ne plus projeter », alors refus `retenue_dans_une_campagne`.

## Impacts modèle et stockage

- `budget.ts` : `champsBudgetInitiative.campagneRetenue: CampagneId.nullable().default(null)` ; YAML `campagne_retenue`, omis tant que nul ; `CLES_BUDGET_INITIATIVE` passe à neuf clés (dix avec F14).
- `budget-snapshots.ts` : `InitiativeSnapshot` gagne `campagneRetenue` (défaut nul : un cliché d'avant reste valide). Une restauration (F04) remet-elle la retenue ? Voir Q3.
- **Aucune migration** : les initiatives existantes « retenues » au sens actuel deviennent « projetées », sans rattachement (voir Q2).
- Conventions à mettre à jour : `typage.md` (§ « Champs budget de l'initiative » : nombre de clés, `campagneRetenue`) ; `stockage.md` (clé `campagne_retenue`, notes d'écriture).

## Écrans

Grille (F17) et fiche latérale (F20). Aucun écran ici.

## Tests

- Domaine : RG-RET-01 à 10, en particulier les quatre groupes de RG-RET-08 sur les données de l'exemple, le cas « souhait seulement », le cas « démarrage après la fin de la campagne » (dans « autres »).
- Application : retenir, retirer, refus, notes d'écriture, relecture d'un fichier sans `campagne_retenue`.
- Garde `extensions-aucune-trace` étendue à la nouvelle clé.

## Questions ouvertes

1. ~~**Retirer une retenue**~~ **Tranché (porteur, 6 décembre 2026)** : l'initiative retirée reste projetée dans l'annuelle (RG-RET-06) ; la maquette est corrigée.
2. ~~**Existant**~~ **Tranché (porteur, 6 décembre 2026)** : « pas de blocage, juste du bon sens ». À la première ouverture de l'annuelle, Cadre **propose** de retenir dans l'annuelle les initiatives au statut budget `engagee` (liste décochable, un geste, tracé) ; rien n'est imposé, on peut refuser et retenir plus tard. (Le statut budget `engagee` n'a pas de lien avec la porte B, Q5.)
3. ~~**Snapshot et restauration**~~ **Sans objet (RV33, 6 décembre 2026)** : la restauration est retirée ; `campagneRetenue` est figé dans le snapshot pour la lecture et la comparaison, jamais restauré.
4. ~~**Sans budget**~~ **Tranché (porteur, 6 décembre 2026)** : toute initiative **vivante** (ni close ni abandonnée) **sans coût chiffré** ; une initiative avec sous-enveloppes mais sans statut budget compte comme chiffrée.
5. ~~**Lien entre retenue et `engagee`**~~ **Tranché (porteur, 6 décembre 2026)** : « on est planifié avant la gate B » : la planification et la retenue budgétaire précèdent la porte B ; retenir n'exige ni ne propose la porte B, les deux notions restent indépendantes.
6. ~~**Retenir depuis l'annuelle**~~ **Tranché (porteur, 6 décembre 2026)** : l'initiative est rattachée à la campagne de période de son portefeuille où tombe son build (à défaut, celle en cours ; sans campagne de période, à l'annuelle, F11 Q2) ; la maquette est corrigée.
