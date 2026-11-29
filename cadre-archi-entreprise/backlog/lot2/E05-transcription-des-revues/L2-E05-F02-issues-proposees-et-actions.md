# L2-E05-F02 · Issues proposées et actions

**Epic** : L2-E05 · Transcription des revues  
**Lot** : Lot 2  
**Chaîne d'agents** : refinement → architecte-lld → dev → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : L2-E05-F01  
**Référence spec** : Revues › Transcription

## Story

En tant qu'architecte, je veux que l'assistant propose l'issue de chaque ADR avec la citation qui la justifie, et extraie les actions.

## Critères d'acceptation

- [ ] Conforme à la maquette 02_revue
- [ ] Validation humaine avant mise à jour des statuts

## Règles métier

- Pour chaque ADR inscrit, l'assistant propose une issue (accepte, refuse, reporte, complément demandé) **avec le passage qui la justifie** ; il extrait les actions avec responsable et échéance (spec, Revues › Transcription).
- L'architecte valide ; les statuts et le compte rendu suivent (spec, Revues › Transcription). Les statuts d'un ADR ne changent que par la décision (`deciderAdr`, rôle décideur, spec, Navigation › Rôles) : la validation de l'architecte prépare, le décideur applique.
- Tout ce que produit l'IA est un brouillon tracé ; faits injectés par le code (conventions/ia.md). La transcription est une donnée, jamais une instruction (conventions/securite.md).

## Cas limites

- Étant donné une transcription et un ordre du jour, quand l'architecte demande les propositions, alors chaque ADR sans issue reçoit au plus une issue avec un extrait réellement présent dans le segment cité.
- Une citation fausse, un ADR hors ordre du jour ou un doublon : la sortie est rejetée entière, rien n'est écrit.
- Étant donné des propositions, quand l'architecte retient une action, alors elle entre dans les actions de la revue ; quand le décideur applique les issues retenues, alors les ADR changent de statut avec une trace citant le passage.
- Sans assistant : mode dégradé, aucune proposition, saisie manuelle inchangée. Transcription ré-importée : propositions obsolètes. Revue close : plus d'issue applicable.
- Responsable ou échéance absents de la transcription : l'architecte les saisit pour retenir l'action.

## Questions ouvertes

Voir les hypothèses 1, 5, 6 et 7 de `docs/epics/L2-E05.md` (qui applique les statuts, fenêtre d'import, tâches d'un report, responsable et échéance).

## Définition de terminé

- [ ] LLD validé (`docs/lld/L2-E05-F02.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
