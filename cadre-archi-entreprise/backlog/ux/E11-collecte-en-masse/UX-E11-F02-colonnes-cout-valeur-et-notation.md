# UX-E11-F02 · Colonnes du cas réel : coût, durée, valeur des initiatives ; utilisateurs et critères des applications

**Epic** : UX-E11 · Collecte en masse
**Périmètre** : application (gabarits, interprétation, intégration), adaptateur `xlsx` (libellés), front (libellés de la revue) ; aucun écran nouveau
**Sources** : besoin du porteur du 7 décembre 2026 ; UX-E04-F02 (montants), UX-E08-F01 (axes de valeur), UX-E10-F01 et F14 (critères, classeur du parc)
**Dépend de** : F01 (même lot) ; extension Budget pour les montants
**LLD** : tenu par l'EPIC · **État** : développée en L1

## Contexte

Les feuilles `initiatives` et `applications` ne portent ni le coût, ni la valeur, ni les critères de notation. Pour un cas réel, on veut tout charger d'un coup puis arbitrer et noter sans ressaisie. Chaque colonne nouvelle écrit un champ **qui existe déjà** dans le modèle.

## Story

En tant qu'architecte, je veux préparer dans le tableur le coût, la durée et la valeur de chaque initiative et les critères de chaque application, pour arriver dans Cadre avec un portefeuille déjà chiffré et un parc déjà noté.

## Règles de gestion

| RG | Règle |
| --- | --- |
| RG-COL-10 | Feuille `initiatives`, colonnes ajoutées (toutes facultatives) et champ écrit : `dureeTrimestres` → `dureeTrimestres` (1 à 40) ; `coutBuild` → une sous-enveloppe `{ libelle: null, montant, nature: capex, source: interne }` (Q4) ; `runAnnuel` → `run { annuel, debut: livraison, nature: autre }` (négatif : économie) ; `valeurMetier`, `urgence`, `reductionRisque`, `effetLevier` → `wsjf` (1 à 5) ; `taille` → `wsjf.taille` (1, 2, 3, 5, 8) ; `natureValeur` → `valeur.nature` (codes séparés par `;`) ; `valeurAttendue` → `valeur.valeurAttendue` ; `applicationsDecommissionnees` → liens `touche` avec `nature: decommissionne`. |
| RG-COL-11 | Le coût s'écrit dans les **champs budget** (sous-enveloppes, run), ceux que lisent l'arbitrage et la vue coût × valeur ; l'ancien `valeur.cout` du MVP n'est pas écrit. |
| RG-COL-12 | Extension Budget inactive : `coutBuild` et `runAnnuel` sont ignorés, avec un avertissement sur la ligne (jamais une erreur) (Q5). |
| RG-COL-13 | Feuille `applications`, colonnes ajoutées : `utilisateurs`, `dette`, `stabilite`, `completude`, `satisfaction`, `contournements` (mêmes clés et codes que la feuille `notation`, UX-E10-F14). Écrits avec la provenance `importe`, l'auteur et la date de la validation. |
| RG-COL-14 | `santeTechnique` et `adequationFonctionnelle` saisies : retenues comme dans le classeur du parc (RG-XLS-04) : mode `manuelle` sans critère, `forcee` si différentes de la note proposée par les critères de la ligne. |
| RG-COL-15 | Nouveau genre de cellule `montant` (entier signé, en euros, borné par `MontantSigne`), utilisé aussi pour `utilisateurs` : le genre `entier` (4 chiffres) ne suffit pas. Une valeur à décimales ou avec un séparateur est une erreur de cellule (`nombre_invalide`). |
| RG-COL-16 | Décision du porteur du 7 décembre 2026 (Q6) : pas de colonne de priorité ; les initiatives entrent en P3 ; une mise à jour ne touche jamais la priorité. |
| RG-COL-18 | Mise à jour (décision du porteur, Q9) : seules les colonnes remplies comptent. Notes : les seules fournies remplacent les leurs (`fusionnerWsjf`) ; `coutBuild` remplace le montant de la seule enveloppe (refusé, `cout_decoupe`, si l'enveloppe est découpée et le total diffère) ; `runAnnuel` garde le début et la nature du run ; critères : provenance `importe` sur les seules valeurs changées. Chiffrage et durée passent par les règles Budget (`chiffrageImporte`) : exercice clos → `etat_incompatible` ; rechiffrage sous l'alloué → alloué remis à nul (RG-AJU-09) ; durée changée → étalement recalculé ou annulé (`calendrierApres`) ; durée jamais sous la somme des lots (`tailleApresChangementDeLots`). Un lot reconnu se met à jour par `modifierLotsSousVerrou` (transition, cibles, scénarios resynchronisés). |
| RG-COL-17 | Une ligne de l'assistant (extraction IA) ne remplit pas ces colonnes dans cet epic : la consigne envoyée au modèle les exclut. |

## Critères d'acceptation

- [x] Colonnes ajoutées dans `gabarits.ts`, libellés et aides dans `langues/fr.ts`, listes déroulantes des codes et des notes.
- [x] Interprétation par les règles du domaine (`lireSaisieValeur`, `NoteTaille`, `appliquerCriteres`, `retenueImportee`) ; erreurs par cellule (taille 4, montant « 850 000 »).
- [x] Écriture des champs budget, `wsjf`, `valeur`, liens `decommissionne`, critères et notes retenues dans la même version.
- [x] Budget inactif : colonnes ignorées, avertissement par ligne (chat et écran Import), aucune trace budget.
- [x] `exemple-collecte.xlsx` s'importe sans erreur, par le chat et par l'écran Import.

## Étant donné / Quand / Alors

- Étant donné `INI-101` avec `coutBuild` 850000, `runAnnuel` 60000 et `dureeTrimestres` 4, quand je la valide, alors elle a une sous-enveloppe capex interne de 850 000 €, un run de 60 000 €/an et une durée de 4 trimestres.
- Étant donné `INI-101` notée 5, 4, 3, 4, alors sa valeur déclarée est fournie et son niveau vaut 4,0.
- Étant donné `INI-102` avec `applicationsDecommissionnees` = `APP-102`, alors elle porte un lien `touche` `decommissionne` vers `APP-102`.
- Étant donné `APP-102` avec dette `forte`, stabilité `moyenne` et santé 2, alors les critères sont « importé » et la santé 2 est retenue (manuelle ou forcée selon la proposée).
- Étant donné `INI-107` avec `runAnnuel` −40000, alors le run est une économie de 40 000 €/an.

## Impacts modèle et stockage

- Aucun champ ajouté au modèle ; **aucune migration**. Le genre `montant` est un genre de cellule de l'import, pas un type du domaine.

## Décisions du porteur du 7 décembre 2026

1. Q4 : `coutBuild` (une enveloppe capex interne) et `runAnnuel`, validés.
2. Q7 : critères « importé » et notes retenues comme le classeur du parc (proposition reprise sans objection).
3. Pas de durée sur les lots : un lot prend la durée de son initiative.
