# Workflow agentique

## La chaîne

```
backlog/<lot>/<EPIC>/<FEATURE>.md
  → refinement      (feature raffinée : règles métier, critères d'acceptation, questions ouvertes)
  → architecte-lld  (docs/lld/<FEATURE>.md : types, ports, use cases, fichiers touchés, tests)
  → dev-back | dev-front  (implémentation selon le LLD, en worktree si parallèle)
  → audit           (lecture seule : conformité LLD, règles, sécurité, maquettes)
```

## Quand utiliser la chaîne complète

| Travail | Chaîne |
| --- | --- |
| Domaine, ports, règles de cohérence, sécurité | complète : refinement → LLD → dev-back → audit |
| Adaptateurs | LLD court → dev-back → audit |
| Écrans | maquette HTML **validée par le porteur** + schéma = LLD ; dev-front → audit |
| Correctif simple | dev → audit |

## Séquence et parallélisme

1. **En séquence** : socle, domaine, ports. C'est le contrat commun ; il est figé avant le reste.
2. **En parallèle, en worktrees** : adaptateurs, puis écrans (une rubrique par agent). Ils ne touchent pas les mêmes fichiers.
3. **Audit par branche** avant fusion.

Avec un abonnement plafonné, ne pas dépasser 2 ou 3 agents en parallèle : le parallélisme raccourcit le calendrier mais consomme le quota plus vite.

## Lancer une feature

```
/plan Pour la feature MVP-E02-F02 :
1) @agent-refinement raffine la feature
2) @agent-architecte-lld produit docs/lld/MVP-E02-F02.md
3) @agent-dev-back implémente selon le LLD
4) @agent-audit vérifie la conformité
Propose le plan d'exécution avec les livrables de chaque étape.
```

## Bonnes pratiques de session

- Sessions courtes, une feature à la fois, avec le CLAUDE.md et le LLD comme contexte.
- Demander des rapports concis aux agents (le contexte principal reste léger).
- Modèle puissant pour le domaine et les LLD, modèle standard pour les écrans et adaptateurs.
- Mesurer la consommation après le premier epic et ajuster le parallélisme.
