# Branches et livraison

## Modèle

```
develop-cadre                         branche de développement de Cadre
  └─ epic/<ID-EPIC>-<slug>            une branche par epic, dérivée de develop-cadre
       ├─ lot/<ID-EPIC>-L1            un lot = 2 à 3 features regroupées
       ├─ lot/<ID-EPIC>-L2
       └─ …
```

Exemple : `epic/MVP-E01-socle-technique`, `lot/MVP-E01-L1`.

## Règles

1. Chaque epic démarre par sa **spec d'epic** (`docs/epics/<ID-EPIC>.md`) : périmètre, lotissement (2 à 3 features par lot), décisions techniques, critères de sortie.
2. Une branche de lot dérive de la branche d'epic **à jour** (après fusion du lot précédent).
3. Un lot est fusionné dans sa branche d'epic (`git merge --no-ff`) quand `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent et que l'audit du lot est « fusion possible ».
4. À la fin de l'epic, la branche d'epic est fusionnée dans `develop-cadre` (`--no-ff`).
5. **On ne pousse qu'à la fin de l'epic** : `develop-cadre`, la branche d'epic et ses branches de lot partent ensemble.
6. Les commits suivent `CLAUDE.md` : en français, au présent, préfixés par l'ID de feature quand il y en a une (`MVP-E01-F01 : Ajoute le monorepo pnpm`).

## Pourquoi `epic/` et `lot/` séparés

Git ne peut pas avoir à la fois une branche `epic/X` et une branche `epic/X/L1` (conflit de références). Les lots ont donc leur propre préfixe.
