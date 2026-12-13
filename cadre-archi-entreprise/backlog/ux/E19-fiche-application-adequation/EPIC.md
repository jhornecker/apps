# UX-E19 · Fiche application : adéquation fonctionnelle et technique

> **Demandé par le porteur le 13 décembre 2026**, à partir d'un bug de navigation entre les onglets de la fiche application (on ne revenait plus sur « Notation », les autres onglets n'apparaissaient pas dans l'URL). Étape actuelle : **PNG validés** (dossier projet `fiche-adequation/`, fichiers `01-synthese-v2.png`, `02-adequation-fonctionnelle-v2.png`, `03-adequation-technique-v2.png`), **maquette Vue en cours** (fil à part), **LLD écrite** (`docs/lld/UX-E19.md`, questions ouvertes au § 8).

**Méthode** : pas d'ADR ; décisions écrites ici et dans la LLD. Changement de fond (fin des évaluations datées de l'epic UX-E10, cascade de la conformité, avis obligatoire) : LLD Opus avant le développement serveur ; la maquette simule ce qui manque et le signale.

**Données** : tous les noms, règles et valeurs des PNG et de ce document sont fictifs.

## Décisions du porteur (13 décembre 2026)

| N° | Sujet | Décision |
| --- | --- | --- |
| D1 | Évaluations datées | **On n'historise plus** les évaluations d'une application : on la **remet à jour en place**. L'onglet « Évaluations » et la notion d'évaluation datée (`EVA-NNN`) disparaissent. |
| D2 | Arrivée sur la fiche | On arrive sur la **Synthèse**. |
| D3 | Onglets | Synthèse · **Adéquation fonctionnelle** · **Adéquation technique** · Commentaires · Documents · Historique. « Notation » et « Évaluations » disparaissent. Chaque adéquation sort sa note, affichée dans l'onglet. |
| D4 | Adéquation fonctionnelle | Reprend l'existant : les 3 critères (complétude, satisfaction, contournements), le barème 5 / 3 / 1, la note proposée (moyenne arrondie, plafond à 2), retenue ou forcée avec motif, les propositions de l'assistant, et le bloc **Criticité et poids** (criticité, nombre d'utilisateurs ; hors note). |
| D5 | Date de mise à jour | On trace la date de mise à jour de la notation et on **préconise une mise à jour annuelle** (délai réglable, déjà en place : 12 mois). |
| D6 | Avis général | **Un avis général obligatoire par onglet** d'adéquation, saisi à l'enregistrement. Daté et signé. |
| D7 | Adéquation technique | Santé technique **simplifiée** (fin de support calculée depuis les technologies, dette et vulnérabilités, stabilité en production) + conformité à l'architecture + schémas C1 / C2. |
| D8 | Verdicts | Une règle se note en **trois niveaux plus N/A** : Conforme, Moyennement conforme, Non conforme, N/A (« de 1 à 5, c'est trop violent »). Les règles sont celles de l'écran Règles. |
| D9 | Conformité à l'architecture | **Une seule liste en accordéon** : chaque famille se déplie sur ses règles. La saisie la plus fine alimente la suivante : règles → famille → note globale. On peut **toujours forcer** un niveau. Pas de lien « Forcer » (« c'est moche ») : un **stylo** ouvre un panneau sur place (Suivre le calcul, un niveau, N/A, motif facultatif). |
| D10 | Schémas | Deux sous-onglets **C1 · Contexte** et **C2 · Conteneurs**, un schéma à la fois, **« Ouvrir en grand »**, et le bouton d'export de la charte (**« Exporter en slide »**, turquoise). |
| D11 | Synthèse | **Trois cartes alignées** : Poids et état, Adéquation fonctionnelle, Adéquation technique ; **un bouton « Noter » par adéquation** vers le bon onglet. Bloc « Classement TIME » **retiré** (le TIME est déjà dans l'en-tête). Avis général : **3 lignes au plus**, le reste au survol. |
| D12 | URL propres | Chaque onglet a son URL (`?onglet=xxx`) ; retour arrière, rechargement et lien direct marchent. |

## Hypothèses du fil (à confirmer)

- « · écart » sur la pastille TIME de l'en-tête quand le TIME décidé diffère du classement issu des notes (l'information était dans le bloc retiré).
- Un enregistrement par onglet (« Enregistrer » enregistre l'onglet ouvert seulement).
- Les familles se notent dans le même vocabulaire que les règles (trois niveaux plus N/A) ; la note globale d'architecture reste sur 5, parce qu'elle entre dans la note technique.

## Features

| Feature | Titre | Couche |
| --- | --- | --- |
| [UX-E19-F01](UX-E19-F01-modele-et-calculs.md) | Modèle et calculs : verdicts en trois niveaux sur l'application, cascade règles → familles → note globale, forçage, avis par onglet, dates de revue | domaine |
| [UX-E19-F02](UX-E19-F02-ecritures-et-lectures.md) | Écritures et lectures : un enregistrement par onglet, avis obligatoire, lecture de chaque onglet et de la synthèse | application, API |
| [UX-E19-F03](UX-E19-F03-schemas-de-l-application.md) | Schémas C1 / C2 portés par l'application, import markdown, export en slide | domaine, application, rendu |
| [UX-E19-F04](UX-E19-F04-suppression-des-evaluations.md) | Suppression des évaluations datées, réécriture des jeux de démo et des fixtures | données |
| [UX-E19-F05](UX-E19-F05-ecrans-de-la-fiche.md) | Écrans : Synthèse, deux onglets d'adéquation, URL propres des onglets | front |
| [UX-E19-F06](UX-E19-F06-retrait-des-evaluations-datees.md) | Retrait du type `evaluation`, de ses routes et de ses écrans ; conventions à jour | tous |

## Lotissement

| Lot | Features | Contenu |
| --- | --- | --- |
| L0 | maquette | Maquette Vue sur les PNG validés (fil à part), logique manquante simulée et signalée. |
| L1 | F01 | Domaine seul, fonctions pures et schémas ; aucun écran ne change. |
| L2 | F02, F03 | Commandes et lectures ; les routes des évaluations datées restent en place jusqu'à L4. |
| L3 | F04 | Suppression des évaluations datées et réécriture des jeux de démo (pas de conversion : pas de production). |
| L4 | F05, F06 | Écrans branchés sur le vrai serveur, puis retrait de l'ancien. |

Un seul travail serveur à la fois ; L1 à L4 en séquence sur une même branche de lot.

## Ce que l'epic ne prend pas

- Grille de qualification de 22 critères, TCO, risque (UX-E07).
- Familles de règles paramétrables (UX-E09).
- Préremplissage des N/A selon le type d'application (Q8 : pas en V1, noté pour après).
- Matrice TIME (fil « Rendre lisible la matrice TIME »).
