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

1. Chaque epic démarre par sa **spec d'epic** (`docs/epics/<ID-EPIC>.md`, ou `backlog/ux/<EPIC>/EPIC.md` pour les epics UX) : périmètre, lotissement (2 à 3 features par lot), décisions techniques, critères de sortie.
2. Une branche de lot dérive de la branche d'epic **à jour** (après fusion du lot précédent).
3. Un lot est fusionné dans sa branche d'epic (`git merge --no-ff`) quand `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent et que l'audit du lot est « fusion possible ».
4. À la fin de l'epic, la branche d'epic est fusionnée dans `develop-cadre` (`--no-ff`), **uniquement après validation du porteur**. En attendant, plusieurs epics peuvent être réunis dans une branche d'epic pour une validation d'ensemble (exemple : UX-E04 fusionné dans `epic/UX-E05-refonte-adherences` le 4 décembre 2026).
5. **Les branches de lot et d'epic se poussent au fil de l'eau** (la CI tourne sur `epic/**` et `lot/**`). On ne pousse jamais ailleurs que sur les branches de l'epic concerné, jamais de force-push ni de rebase.
7. **Un seul agent écrit sur une branche à la fois** ; les lots d'un même epic s'enchaînent, ils ne se mènent pas en parallèle sur la même branche.
6. Les commits suivent `CLAUDE.md` : en français, au présent, préfixés par l'ID de feature quand il y en a une (`MVP-E01-F01 : Ajoute le monorepo pnpm`).

## Pourquoi `epic/` et `lot/` séparés

Git ne peut pas avoir à la fois une branche `epic/X` et une branche `epic/X/L1` (conflit de références). Les lots ont donc leur propre préfixe.
