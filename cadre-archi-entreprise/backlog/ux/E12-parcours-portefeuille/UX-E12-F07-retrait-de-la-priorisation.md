# UX-E12-F07 · Retrait de la Priorisation, du rang et du classement des P1

**Epic** : UX-E12 · Parcours portefeuille simplifié  
**Périmètre** : domaine, application, API, front  
**Sources** : décisions D1, D2 ; réponse R5 ; questions Q10, Q11, Q13, Q14  
**Dépend de** : F03 (Roadmap par priorité sans Budget)  
**LLD** : non

## Story

En tant que porteur ou architecte, je veux régler la priorité là où l'on arbitre (campagne, ou fiche sans Budget) et noter tout le WSJF dans l'onglet Valeur, sans écran de priorisation à part.

## Règles

| RG | Règle | Source |
| --- | --- | --- |
| RG-RPR-01 | Supprimés : page `priorisation.vue` ; `lirePriorisation`, `enregistrerBrouillonPriorisation`, `validerBrouillonPriorisation`, `proposerClassement`, `redigerPriorisation` (`permissions.ts:64-68`) et leurs commandes, requêtes, routes, prompts d'assistant (`commandes/priorisation.ts`, `priorisation-effet.ts`, `requetes/priorisation.ts`). | D1 |
| RG-RPR-02 | Supprimés du domaine : champ `rang` (`objets/initiative.ts:117`), `Rang`, lien `priorise` (`liens.ts:62`, `couples.ts:34`), type de décision `priorisation` (`decisions.ts:23, 49, 157-159`, `objets/decision.ts:14`). **Aucune migration** (aucun historique) : seeds régénérés. | D2, Q10 (par défaut, à confirmer) |
| RG-RPR-03 | `definirPriorite` reste, sans la règle « une P1 classée ne descend que par décision » (`commandes/priorite.ts:57-59`). La grille n'ordonne plus les P1 par rang (`budget-arbitrage.ts:181-182`) : ordre par priorité puis par ID. | D2 |
| RG-RPR-04 | Sans Budget, la priorité se change dans l'**en-tête de la fiche** initiative (`PastilleEditable`, geste annoncé par le serveur). | D1, Q13 (par défaut, à confirmer) |
| RG-RPR-05 | La **taille du WSJF** se saisit dans l'onglet Valeur (`noterValeur` accepte `taille`, échelle 1, 2, 3, 5, 8 inchangée) ; la carte « Calculé » la rend modifiable. `noterWsjf` reste pour l'import et l'assistant. | R5, Q14 |
| RG-RPR-06 | L'alerte du Flash sur le nombre de P1 reste ; son lien mène à l'Arbitrage (Budget actif) ou à la liste des initiatives filtrée sur P1 (sans Budget). | Q11 (par défaut, à confirmer) |
| RG-RPR-07 | Ancienne adresse `/priorisation` : **supprimée, sans redirection**. | R6 |

## Critères d'acceptation

- [ ] Aucune trace de `rang`, `priorise`, `classement` dans le code exporté, les locales et l'API.
- [ ] La taille se note dans l'onglet Valeur, le score WSJF suit (aperçu serveur).
- [ ] Sans Budget, la priorité se change dans la fiche et la Roadmap se range par priorité.
