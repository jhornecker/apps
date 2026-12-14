# UX-E20-F01 · Sept onglets

**Epic** : UX-E20 · **Périmètre** : front · **PNG** : 03, onglet-1 à onglet-7

## Story

En tant qu'architecte ou porteur, je veux sept onglets au lieu de treize, pour trouver une information sans chercher dans une longue barre.

## Règles

| RG-INI-001 | Onglets : Synthèse · Qualification et valeur · Planning et budget · Réalisation · Gouvernance · Architecture · Échanges. |
| RG-INI-002 | Anciens onglets regroupés : qualification+valeur ; planning+budget ; lots+mises en production (Réalisation) ; gouvernance+décisions ; schémas (Architecture) ; commentaires+documents (Échanges). |
| RG-INI-003 | L'Historique devient un lien en bas de la Synthèse (`?onglet=historique`, non listé). |
| RG-INI-004 | Anciens liens (`?onglet=planning`, `budget`, `lots`…) redirigés vers l'onglet qui les regroupe. |

## Critères d'acceptation

- [ ] Sept onglets sur une fiche initiative ; les autres types gardent les leurs.
- [ ] Un ancien lien ouvre l'onglet regroupé.
- [ ] Le lien « Historique » ouvre l'historique et un lien permet de revenir à la synthèse.
