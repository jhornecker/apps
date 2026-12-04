# UX-E05-F03 · Suggestion complète de l'assistant

**Epic** : UX-E05 · Refonte des adhérences  
**Périmètre** : application (`commandes/qualifier-adherence.ts`), adaptateur assistant (prompt, schéma de sortie), API, front (popup)  
**Maquette** : `docs/maquettes/refonte/16_adherence_popup.html`, bloc « Assistant »

## Story

En tant qu'architecte, je veux que l'assistant me propose une dépendance complète (sens, nature, criticité) que je confirme en un clic, pour ne pas ressaisir ce qu'il a déjà déduit.

## Critères d'acceptation

- [ ] La sortie de `proposerQualificationAdherence` porte, pour une qualification « dépendance », `sens`, `nature` (ex. fin → début) et `criticite` (bloquante ou non), en plus de la justification ; schéma de sortie validé (règles IA : sortie structurée, rejetée si invalide, jamais réparée)
- [ ] Le bloc affiche « Suggestion : dépendance. … » puis « Sens : INI-006 dépend de INI-002 · Fin → début · Bloquante »
- [ ] « Créer la dépendance (à confirmer) » crée la dépendance avec le sens, la nature et la criticité suggérés (plus de sens codé en dur dans le front), en statut proposé
- [ ] « Autre suggestion » (si le porteur la garde) relance en excluant la proposition précédente
- [ ] Mode dégradé sans assistant : bloc absent, rien ne casse ; traces de l'appel comme les autres usages
- [ ] Tests : use case avec `AssistantFactice` (sortie valide, invalide), jeu de calibrage mis à jour
