# UX-E17-F06-menage-et-duree-de-vie · Ménage des idées et durée de vie

**Epic** : UX-E17 · Idéation  
**Périmètre** : domaine, application, API, front, paramétrage  
**Sources** : demande du porteur du 11 décembre 2026 (« il faut pouvoir nettoyer aussi par un admin », « une idée a une durée de vie réglable »)  
**PNG** : à dessiner  
**LLD** : `docs/lld/ideation.md` (§ 6 bis)

## Story

En tant qu'administrateur, je veux archiver, fusionner ou supprimer des idées, et qu'une idée oubliée s'archive seule après une durée réglable, pour garder un pot commun lisible.

## Règles

| RG-IDE-061 | Archiver, supprimer, restaurer, régler la durée de vie : architecte (l'administration de Cadre). Fusionner : architecte et gouvernance. |
| RG-IDE-062 | Archiver est réversible ; supprimer passe par la corbeille, avec un motif, et est refusé pour une idée incorporée. |
| RG-IDE-063 | Fusionner reporte soutiens et contributeurs sur l'idée gardée, sans doublon ; l'autre est écartée « fusionnée ». |
| RG-IDE-064 | Durée de vie réglable (180 jours par défaut, 0 = sans limite), rappel au demandeur avant l'échéance (14 jours par défaut) ; à l'échéance, l'idée à l'étude est archivée (Q6). |

## Critères d'acceptation

- [ ] Un non-architecte ne peut ni archiver ni supprimer (refus serveur).
- [ ] Une idée à l'étude sans activité est archivée après son rappel, jamais avant.
- [ ] Un soutien ou un commentaire repousse l'échéance.
