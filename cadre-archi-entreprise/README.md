# Cadre — kit de démarrage

Kit pour lancer la construction de Cadre avec Claude Code et une chaîne d'agents adaptée à TypeScript / Vue / Nuxt.

## Contenu

| Chemin | Contenu |
| --- | --- |
| `SYNTHESE.md` | Synthèse des décisions et bonnes pratiques |
| `CLAUDE.md` | Règles du projet, lues à chaque session |
| `.claude/agents/` | refinement, architecte-lld, dev-back, dev-front, audit |
| `.claude/settings.json` | Plan mode par défaut, refus de lecture des secrets, commandes autorisées |
| `docs/spec.md` | Spécification complète (export du doc de travail) |
| `docs/conventions/` | Architecture, typage, sécurité, front Nuxt, IA, stockage, tests, workflow |
| `docs/maquettes/` | Les 12 écrans de référence, en thème clair |
| `docs/lld/`, `docs/adr/` | LLD produits par l'architecte, ADR du projet lui-même |
| `backlog/mvp/`, `backlog/lot2/` | Epics et features |

## Démarrer

1. Copier ce kit à la racine d'un nouveau dépôt Git (à ton nom, sur ton poste).
2. Ouvrir Claude Code à la racine : `CLAUDE.md` et les agents sont chargés automatiquement.
3. Lancer la première feature en plan mode :

```
/plan Pour la feature MVP-E01-F01 : @agent-architecte-lld produit le LLD,
puis @agent-dev-back implémente, puis @agent-audit vérifie.
```

4. Suivre les vagues de `backlog/README.md`. Mesurer la consommation après l'epic E02 et ajuster le parallélisme.

`defaultMode: plan` impose de valider chaque plan avant exécution. Une fois la chaîne rodée, tu peux le retirer de `.claude/settings.json`.
