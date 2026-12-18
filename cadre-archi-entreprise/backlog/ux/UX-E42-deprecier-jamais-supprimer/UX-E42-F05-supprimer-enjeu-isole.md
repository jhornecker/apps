# UX-E42-F05 · Supprimer un enjeu rattaché à rien

**Epic** : UX-E42 · Déprécier un enjeu, jamais le supprimer
**LLD** : `docs/lld/depreciation.md` (§ 2.3 bis, étape D2)

## Story

En tant qu'architecte, je veux supprimer un enjeu créé par erreur et lié à rien, sans casser l'arbre des enjeux.

## Règles

| RG | Règle |
|---|---|
| RG-DEP-11 | Permis seulement sans lien entrant (gap, initiative, opérationnel, décision) ni lien sortant, hors le `repond_a` d'un opérationnel vers son stratégique. Sinon `enjeu_rattache` avec la liste des liens. |
| RG-DEP-12 | Un stratégique qui a un opérationnel (actif ou déprécié) ne se supprime jamais. Une feuille opérationnelle part avec ses résultats clés. |
| RG-DEP-13 | Motif obligatoire ; architecte seulement ; dernière version gardée dans l'historique ; place libérée sous le plafond. |

## Critères d'acceptation

- [ ] « Supprimer » n'apparaît que si le serveur le permet ; sinon « Déprécier » seul, avec la raison.
- [ ] La fenêtre demande le motif et rappelle que les résultats clés partent avec l'enjeu.

## Tests

Supprimé sans lien ; refusé avec un gap, une initiative, un opérationnel ; refusé pour un stratégique avec opérationnels ; feuille supprimée avec ses résultats clés ; lecteur refusé.
