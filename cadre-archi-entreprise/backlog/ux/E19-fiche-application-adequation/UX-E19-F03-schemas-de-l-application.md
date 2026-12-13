# UX-E19-F03-schemas-de-l-application · Schémas C1 / C2 portés par l'application

**Epic** : UX-E19 · Fiche application : adéquation fonctionnelle et technique  
**Périmètre** : domaine, application, rendu  
**Sources** : demande du porteur du 13 décembre 2026 (fil « Corriger les onglets de la fiche »)  
**PNG** : 03  
**LLD** : `docs/lld/UX-E19.md`

## Story

En tant qu'architecte, je veux voir et modifier les schémas C1 et C2 directement sur l'application, les ouvrir en grand et les exporter en slide, sans passer par une évaluation datée.

## Règles

| RG-ADQ-020 | Le graphe (éléments, échanges, preuve, confiance) est porté par l'application et mis à jour en place. |
| RG-ADQ-021 | C1 et C2 se calculent depuis le graphe par le code (fonction existante `schemasEvaluation`, renommée). |
| RG-ADQ-022 | L'import d'un graphe en markdown reste possible. Les contradictions et la validation du graphe sont gardées (Q5) ; modifier un graphe validé le repasse en brouillon. |
| RG-ADQ-023 | « Exporter en slide » suit la charte des exports (bouton turquoise, picto commun) et exporte le schéma affiché. |

## Critères d'acceptation

- [ ] C1 et C2 s'affichent dans deux sous-onglets, un à la fois ; « Ouvrir en grand » affiche le schéma en plein écran.
- [ ] L'export produit un pptx du schéma affiché, rien n'est stocké.
