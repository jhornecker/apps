# TECH-E01-F07 · Sonar : pilotage des passes suivantes (passe 4 et au-delà)

**Epic** : TECH-E01 · Qualité, dette technique et mise au point  
**Périmètre** : Cœur (qualité)  
**Chaîne d'agents** : dev-back / dev-front → audit  
**Parallélisable** : non (une passe à la fois, sur la même branche)  
**Dépend de** : F01, F02, F03 (chaque série de corrections appelle un nouveau scan)  
**Référence** : `docs/bilan-global-lots-4-6.md` § 7 (passes 1 à 3 : 811 issues puis 565 puis passe 2 en cours)

## Story

En tant que responsable de la qualité, je veux piloter les scans Sonar par passes bornées, afin de ramener le projet sous un seuil acceptable et de ne plus laisser d'issue sans décision.

## Historique des passes

| Passe | Entrée | Sortie | Contenu |
| --- | --- | --- | --- |
| 1 | 811 issues (export fourni) | 565 | bloquants, bugs (`S2871`, `S6959`, `S3923`, `S2699`), mécaniques (`S7781`, `S4325`…) |
| 2 | 565 | à mesurer | mécaniques restantes, ternaires imbriqués (`S3358`), gabarits imbriqués (`S4624`) |
| 3 | — | — | rattrapage des régressions de la passe 2 (par ex. `replaceAll` avec motif) si le scan en révèle |
| 4 | scan suivant | cible : zéro bloquant, zéro bug, zéro critique non justifiée | traitement par F01/F02/F03 ; décision pour chaque issue restante |

## Critères d'acceptation

- [ ] Chaque passe : export des issues **complet** (toutes les pages), avec couverture et duplication, daté et rangé dans `docs/qualite/` (compte par règle et par fichier ; pas de contenu d'objet)
- [ ] Chaque issue reçoit une décision : corrigée, **faux positif** (justification écrite), **accepté** (risque assumé, justification et échéance) ou **reporté** (fiche F01/F02/F03)
- [ ] Les faux positifs déjà établis sont marqués dans Sonar, pas seulement dans le bilan : `S2187` (suites de contrat appelées par d'autres fichiers), balises `dl`/`ul` fournies par le parent, `S4782` exigé par `exactOptionalPropertyTypes`, `S1128`/`S1854`/`S2681` revérifiés, motifs ARIA légitimes (F03)
- [ ] **Objectif : la note A** sur les trois axes Sonar : fiabilité (aucun bug ouvert), sécurité (aucune vulnérabilité ni point sensible ouvert, ou revu) et maintenabilité (ratio de dette technique d'au plus 5 %). La fiabilité et la sécurité se jouent sur peu d'issues et se ferment vite ; la maintenabilité dépend surtout de F01, F02 et F03 : la mesurer au premier export complet de la passe 4 avant de promettre une date
- [x] **Duplication** : sous 1 % au scan du 1ᵉʳ décembre 2026 (constat du responsable) ; rien à traiter, à surveiller seulement
- [ ] **Couverture** : reportée. Le responsable relancera Sonar avec le rapport de couverture plus tard ; en attendant, l'effort porte sur le code (F01, F02, F03). Seuil proposé quand elle sera publiée : au moins 80 % sur le code nouveau
- [ ] (Plus tard) La couverture de tests est publiée à Sonar (rapport `vitest` au format lcov) ; sans elle, l'indicateur reste vide
- [ ] Le décalage de numéros de ligne entre un export et le code courant est géré en comparant sur le **contenu**, jamais sur le numéro
- [ ] Aucune règle Sonar ni lint n'est désactivée pour faire baisser le compteur ; aucun `NOSONAR`

## Questions ouvertes

- Seuil de couverture à confirmer quand le rapport sera publié (proposition ci-dessus).
- Pas de CI pour l'instant : les scans et les exports restent manuels, entre nous, sur la branche de travail. L'intégration à une CI est repoussée sans échéance.
- « Sonar 4 » est interprété ici comme la quatrième passe de scan ; à corriger si une autre acception était visée.
