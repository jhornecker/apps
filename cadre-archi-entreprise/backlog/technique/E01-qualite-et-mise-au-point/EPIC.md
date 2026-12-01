# TECH-E01 · Qualité, dette technique et mise au point

Regrouper ce qui a été volontairement écarté des lots 4 à 6 et des passes Sonar (refactorings structurels, accessibilité, montée Nuxt 4), la recette sur la stack complète, et le journal des anomalies relevées à l'écran.

**Périmètre** : Cœur (technique, sans effet métier)  
**Ordonnancement** : Après la validation du lot 6. F04 (Nuxt 4) en premier, car elle ferme les 11 alertes `pnpm audit` restantes ; F05 (recette) dès que l'IHM est accessible, car elle conditionne F03 et nourrit F06.  
**État** : **à faire** (définition posée le 1ᵉʳ décembre 2026, après l'audit indépendant et deux passes Sonar sur `chore/bilan-global-audit-pnpm`).  
**Sources** : `docs/bilan-global-lots-4-6.md` (§ 2 non vérifié, § 4 dette, § 5 audit de dépendances, § 7 Sonar), `docs/audit-independant-lots-4-6.md`, `docs/conventions/securite.md` (acceptation de risque Nuxt 3).

## Règle de cet epic

Zéro changement de comportement métier : tout refactoring est couvert par les tests existants (aucun test n'est réécrit pour « faire passer »), et la comparaison d'écran se fait sur la stack réelle. Une fiche n'est fermée que si `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent et que le nombre d'issues Sonar ciblées baisse au scan suivant.

| Feature | Titre | Dépend de | Parallélisable |
| --- | --- | --- | --- |
| TECH-E01-F01 | Réduction de la complexité cognitive (Sonar S3776) | MVP, lots 4 à 6 | oui, par fichier |
| TECH-E01-F02 | Imbrication de fonctions (Sonar S2004) | — | oui |
| TECH-E01-F03 | Sémantique ARIA du front (Sonar S6819 et voisines) | F05 | non (revue visuelle) |
| TECH-E01-F04 | Montée de Nuxt 3 à Nuxt 4 | — | non |
| TECH-E01-F05 | Recette sur la stack complète | accès à l'IHM, F04 conseillée | non |
| TECH-E01-F06 | Journal des anomalies et corrections à l'écran | F05 | oui |
| TECH-E01-F07 | Sonar : pilotage des passes suivantes (passe 4 et au-delà) | F01, F02, F03 | non |
| TECH-E01-F08 | Dette identifiée par l'audit et alignements documentaires | décisions métier | oui |

Ordre conseillé : F04 → F05 → F06 (en continu) → F03 → F01 et F02 (en parallèle, fichier par fichier) → F07 après chaque série → F08 au fil des arbitrages.
