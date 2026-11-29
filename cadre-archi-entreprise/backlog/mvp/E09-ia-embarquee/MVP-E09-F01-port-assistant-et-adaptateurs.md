# MVP-E09-F01 · Port Assistant et adaptateurs

**Epic** : MVP-E09 · IA embarquée  
**Lot** : MVP  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E05-F01, MVP-E04-F04  
**Référence spec** : conventions/ia.md

## Story

En tant qu'administrateur, je veux brancher le LLM du client (compatible OpenAI ou Anthropic), afin que les données restent dans son tenant.

## Critères d'acceptation

- [ ] Adaptateurs compatible OpenAI (Azure OpenAI, Ollama…) et Anthropic, en TypeScript
- [ ] Clé lue par le port Configuration
- [ ] Sorties validées par schéma
- [ ] Trace de chaque appel : modèle, version de prompt, objet, durée, jetons
- [ ] Mode dégradé sans clé ou quota atteint

## Règles métier

_À compléter par l'agent refinement (avec la section de spec citée)._

## Cas limites

_À compléter par l'agent refinement._

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] LLD validé (`docs/lld/MVP-E09-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
