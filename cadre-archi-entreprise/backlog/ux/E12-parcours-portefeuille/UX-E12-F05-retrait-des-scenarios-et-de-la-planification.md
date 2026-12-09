# UX-E12-F05 · Retrait des scénarios, de la Planification et de la page Capacité

**Epic** : UX-E12 · Parcours portefeuille simplifié  
**Périmètre** : domaine, application, API, front, fichiers  
**Sources** : décisions D4, D5 ; questions Q9, Q10, Q12, Q16  
**Dépend de** : F02 et F03 (plus rien ne lit le scénario élu)  
**LLD** : [UX-E12-L3-LLD.md](UX-E12-L3-LLD.md) (lot L3, fait ; il corrige et complète la liste de retrait de l'EPIC)

## Story

En tant que mainteneur, je veux retirer les scénarios, la Planification, la capacité calculée sur un scénario et le vote d'un scénario, pour qu'il ne reste qu'une date et qu'un endroit où découper.

## Règles

| RG | Règle | Source |
| --- | --- | --- |
| RG-RSC-01 | Supprimés : pages `planification.vue`, `scenarios.vue`, `capacite.vue` et leurs composants ; commandes `creerScenario`, `placerLot`, `retirerPlacement`, `changerStatutScenario`, `proposerElection`, `enregistrerComposition` ; requêtes `lirePlanification`, `listerScenarios`, `lireScenario`, `lireRoadmap`, `listerCompositions` ; leurs routes et droits (`permissions.ts:77-85, 91-94`). | D4 |
| RG-RSC-02 | Supprimés du domaine : type `scenario` (`objets/scenario.ts`, `ScnId`), `scenarios.ts`, `compositions.ts`, lien `elit` (`liens.ts:47`, `couples.ts:33`), type de décision `planification` (`decisions.ts:23, 52, 126-127`, `objets/decision.ts:14`). | D4, Q10 (par défaut, à confirmer) |
| RG-RSC-03 | Capacité sur scénario supprimée : `capacite-moteur.ts`, `capacite-squads.ts`, `CLES_CAPACITE_SCENARIO`, requêtes `capacitaire.ts`, `capacite-contexte.ts`, `capacite.ts`, commandes `capacite.ts`, `capacite-echanges.ts`, `lissage.ts` (lissage de scénario ; le lissage de campagne reste). L'extension Capacité ne sert plus qu'à la vue en ETP de Planifier et au Capacitaire de la Roadmap ; ses champs restent lisibles dans les fichiers. | D5, Q9 (par défaut, à confirmer) |
| RG-RSC-04 | Chat : le type `scenario` sort de la création (`application/src/chat/creation.ts:133`). MCP : le type disparaît, aucun outil propre. | constat de l'EPIC |
| RG-RSC-05 | Stockage : dossiers `scenarios/` et `compositions/` plus lus ni exportés ; étape de migration `scenarios_reference` retirée (`adaptateurs/fichiers/src/migration.ts:240-242, 528`). **Aucune migration** : les seeds sont régénérés (F08). | D2, Q16 |
| RG-RSC-06 | Anciennes adresses `/planification`, `/scenarios`, `/capacite` : **supprimées, sans redirection** (404 de l'application). | R6 |

## Critères d'acceptation

- [x] `grep -rn "scenario\|placerLot\|elit" packages --include=*.ts` ne trouve plus que des mentions historiques documentées (aucune exportée).
- [x] Les 4 contrôles passent ; les tests des écrans et commandes retirés sont supprimés, ceux de F02 et F03 restent verts.
- [x] La vue en ETP de Planifier et le Capacitaire de la Roadmap fonctionnent avec et sans l'extension Capacité.
