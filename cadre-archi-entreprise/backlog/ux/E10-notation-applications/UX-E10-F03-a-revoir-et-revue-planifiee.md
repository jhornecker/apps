# UX-E10-F03 · « À revoir » : événements et revue planifiée

**Epic** : UX-E10 · Notation des applications  
**Périmètre** : cœur ; domaine, application, API, fichiers (aucun écran : F08, F09)  
**Sources** : décision N5 ; maquette validée le 6 décembre 2026, `06_saisie_criteres.html` (« À revoir »), `02_carte_time.html` (« À revoir 4 »), `01_fiche_qualification.html` (« Poids et état »), `07_referentiel_techno.html` (« Dernière synchronisation »)  
**Dépend de** : F02. Les événements « fin de support » et « référentiel techno » se branchent en F04 et F05, « revue d'architecture » en F07  
**LLD** : `docs/lld/UX-E10-F03.md` · **État** : développé (lot UX-E10-L1, sans écran ; signaux `fin_support`, `referentiel_techno`, `revue_architecture` calculés quand F04, F05, F07 fourniront leurs dates)

## Contexte

Une note vieillit. N5 : elle passe « à revoir » **sur événement** (livraison d'une initiative qui touche l'application, fin de support qui approche, revue d'architecture) et **sur planification** (revue périodique, par exemple annuelle). « À revoir » est un **signal, jamais un blocage** : rien n'est refusé, la note retenue reste en place jusqu'à ce qu'un humain la revoie.

## Story

En tant qu'architecte, je veux voir quelles applications ont une note à revoir et pourquoi, et marquer une application comme revue, pour tenir les notes du parc à jour sans tout renoter.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-REV-01 | Une application a une **date de dernière revue** de sa notation : posée par `retenirNotes` (F02) et par « Marquer comme revue ». Nulle : jamais notée. | maquette 06 (« dernière revue le 03/12/2026 ») |
| RG-REV-02 | **Revue planifiée** : une application notée dont la dernière revue date de plus que le **délai de revue** (12 mois par défaut) est « à revoir », motif `revue_planifiee` (« revue annuelle dépassée (14/09/2025) »). La prochaine revue = dernière revue + délai. Calcul dérivé, date du jour en paramètre. | N5, maquette 02 |
| RG-REV-03 | **Livraison** : un lot d'initiative qui passe `livre`, ou une initiative qui passe `cloturee`, et qui **touche** l'application (lien `touche`, de l'initiative ou du lot) pose un signal `livraison` (référence : l'initiative, date). | N5, maquette 01 (« INI-014 livrée le 28/11/2026 ») |
| RG-REV-04 | **Fin de support qui approche** : la fin de support de l'application (F04) tombe dans moins de **6 mois** : signal `fin_support` (référence : la technologie et sa version). Dérivé, recalculé à chaque lecture. | N5, maquette 06 (« fin de support qui approche (6 mois) ») |
| RG-REV-05 | **Référentiel techno** : une synchronisation ou une correction qui change une date de fin d'une version de la stack pose un signal `referentiel_techno` (F05). | maquette 07 |
| RG-REV-06 | **Revue d'architecture** : une évaluation d'architecture validée (F07) après la dernière revue pose un signal `revue_architecture`. | N5 |
| RG-REV-07 | Un signal n'a d'effet que s'il est **postérieur à la dernière revue** ; « Marquer comme revue » (commande `marquerNotationRevue`) efface les signaux et pose la date du jour, sans toucher aux notes. `retenirNotes` a le même effet. | maquette 06 (« Marquer comme revue ») |
| RG-REV-08 | Une application **non notée** n'est jamais « à revoir » : elle est « à noter » (non placée). | maquette 02 (« Non placée ») |
| RG-REV-09 | « À revoir » ne bloque **aucune** commande, aucune transition, aucun export. | N5 |
| RG-REV-10 | Quand un signal arrive, l'assistant peut préparer une nouvelle proposition (F12) ; sans assistant, la note proposée du moment (F01) tient lieu de proposition. | N5, maquette 06 |
| RG-REV-11 | Requête : pour chaque application, `aRevoir` (booléen) et la liste des motifs (code, référence, date), triés du plus récent ; un compteur pour le parc (« 4 à revoir »). | maquettes 02, 06 |

## Critères d'acceptation

- [ ] `revueNotationLe` (date, nullable) et `signauxRevue` (liste `{ motif, ref, le }`, bornée) dans `Application`, **omis tant que vides** ; `fin_support` et `revue_planifiee` ne sont jamais stockés (dérivés)
- [ ] Fonction pure `etatRevue(application, finDeSupport, aujourdhui, delai)` → `{ aRevoir, motifs, prochaineRevue }`
- [ ] Points d'accroche : changement de statut d'un lot en `livre` et d'une initiative en `cloturee` posent le signal `livraison` sur les applications touchées (dans la même commande, applications écrites avec historique et note d'écriture)
- [ ] Commande `marquerNotationRevue` (architecte) ; aucune commande ne refuse pour « à revoir »
- [ ] Délai de revue (12 mois) et horizon de fin de support (6 mois) : défauts du domaine, modifiables au paramétrage (`parametrage/`)

## Critères Étant donné / Quand / Alors

Données fictives de la maquette ; date du jour 6 décembre 2026.

- Étant donné APP-001 revue le 14/09/2025, alors à revoir, motif « revue planifiée dépassée ».
- Étant donné APP-002 revue le 03/12/2026, quand INI-014 (qui touche APP-002) passe `cloturee` le 28/11/2026, alors aucun effet (antérieur à la revue) ; si elle passe le 08/12/2026, APP-002 est à revoir, motif `livraison`, INI-014.
- Étant donné APP-007 avec Java 11, fin de sécurité octobre 2027 (10 mois), alors pas de signal `fin_support` ; à moins de 6 mois, oui.
- Étant donné APP-002 à revoir, quand je marque comme revue, alors plus de signal, notes inchangées, prochaine revue le 06/12/2027.
- Étant donné APP-010 sans note, alors « à noter », jamais « à revoir ».

## Impacts modèle et stockage (existant → cible)

- `objets/application.ts` : `revueNotationLe`, `signauxRevue` ; YAML `revue_notation_le`, `signaux_revue`, omis tant que vides.
- Commandes existantes modifiées : changement de statut de lot (`lots.ts`) et d'initiative (`changer-statut.ts`) : écriture supplémentaire des applications touchées. Point d'attention : une commande qui écrit plusieurs objets (voir Q2).
- **Aucune migration** : une application d'avant n'a ni date de revue ni signal ; avec des notes, elle est « à revoir » (revue planifiée, date inconnue) : voir Q3.
- Conventions à mettre à jour : `typage.md` (motifs de signal en codes neutres), `stockage.md` (clés, notes d'écriture `marquerNotationRevue` et signal posé par une autre commande).

## Maquette de référence

`06_saisie_criteres.html` (bloc « À revoir », « Marquer comme revue ») ; `02_carte_time.html` (pastille sur la bulle, liste « À revoir ») ; `01_fiche_qualification.html` (« Poids et état », bandeau « À revoir : INI-014 »).

## Tests

- Domaine : `etatRevue` aux bornes (12 mois pile, 6 mois pile), signaux antérieurs à la revue ignorés, application non notée.
- Application : lot `livre` et initiative `cloturee` posent le signal sur les seules applications touchées ; `marquerNotationRevue` efface ; aucune commande ne refuse.

## Questions ouvertes

1. ~~**Signaux stockés ou dérivés**~~ **Tranché au LLD (N3-1)** : tout dérivé ; on stocke le fait daté sur son objet (`livree_le` de l'initiative, `livre_le` du lot), pas de `signaux_revue` sur l'application. Critère d'acceptation « `signauxRevue` » remplacé par ce choix. Texte d'origine : : la proposition stocke les signaux d'événements (livraison, référentiel, revue d'architecture) et dérive les autres. Alternative : tout dériver de l'historique (plus coûteux, aucune écriture croisée). À trancher au LLD.
2. ~~**Écriture croisée**~~ **Sans objet (N3-1)**. Texte d'origine : : changer le statut d'un lot écrit aussi les applications touchées. Acceptable (comme la clôture de campagne en UX-E04-F15), ou passer par une file de signaux lue à l'affichage ?
3. ~~**Applications notées avant l'epic**~~ **Tranché (porteur, 6 décembre 2026)** : date de dernière modification de la fiche, **d'avant l'epic** : elle est figée dans `revueNotationLe` à la première écriture qui n'est pas une écriture de notation (audit L1).  (date de revue inconnue) : « à revoir » d'office, ou date de revue = date de dernière modification de la fiche ? Proposition : date de modification, pour ne pas tout marquer d'un coup.
4. ~~**Délai de revue**~~ **Tranché (porteur, 6 décembre 2026)** : 12 mois pour toutes, valeur modifiable au paramétrage (EPIC Q12).
5. ~~**Lot livré**~~ **Tranché au LLD (N3-4)** : les deux ; un lot sans `touche` vaut pour les applications de son initiative. Texte d'origine : : faut-il un lot `livre` ou l'initiative `cloturee` seulement ? Proposition : les deux (maquette : « INI-014 livrée »).
