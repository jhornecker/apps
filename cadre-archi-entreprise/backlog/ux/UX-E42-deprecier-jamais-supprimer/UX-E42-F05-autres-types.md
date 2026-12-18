# UX-E42-F05 · Alignement des autres types et des suppressions existantes

**Epic** : UX-E42 · Déprécier, jamais supprimer
**LLD** : `docs/lld/depreciation.md` (§ 1.1, 1.2, étape D5)

## Story

En tant qu'utilisateur, je veux le même geste « Déprécier » sur tous les objets du référentiel, pour ne plus avoir de suppressions qui se comportent chacune différemment.

## Règles

- Champ, gestes, listes, alertes et conversion pour les types retenus par Q1 et Q2.
- `supprimerCapacite`, `supprimerLot`, `supprimerIdee` remplacés par Déprécier (ou exception justifiée, Q3) ; capacité : les enfants restent rattachés et reçoivent l'alerte « parent déprécié ».
- Route `DELETE stakes/{enjeu}/key-results/{resultat}` et commande `retirerResultatCle` retirées.
- Déprécier et rétablir proposables par l'assistant (carte puis clic) et par le serveur MCP, mêmes droits.

## Tests

Par type touché : déprécier, rétablir, alerte sur un objet lié, nouveau lien refusé ; lot : cascade depuis l'initiative.
