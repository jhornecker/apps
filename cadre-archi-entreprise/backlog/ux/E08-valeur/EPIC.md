# UX-E08 · Valeur

> **Lancé par le porteur le 6 décembre 2026**, intégré à la branche commune `epic/UX-E05-refonte-adherences` (validation d'ensemble avec UX-E04 et UX-E10). Questions à trancher une par une, puis maquette, features et lots.

**Méthode** : pas d'ADR ; maquette HTML validée par le porteur avant tout écran ; une idée nouvelle se note en une ligne.
**Source** : `backlog/ux/vision-pilotage-portefeuille.md`, § 4 (valeur) et § 6 question 7.

## Décisions du porteur (6 décembre 2026)

| N° | Sujet | Décision |
| --- | --- | --- |
| V1 | Nature | Valeur **simple et déclarative** |
| V2 | Axes | **Quatre axes**, chacun noté **sur 5** (niveau de valeur) |
| V3 | Valeur métier | Se qualifie de plusieurs façons (image, k€…), pas forcément en euros ; la note sur 5 suffit à comparer |
| V4 | Porte B | La valeur est **présente à la porte B**, **jamais obligatoire** |
| V5 | Portefeuille | Reliée à l'**analyse de la valeur** du pilotage de portefeuille (lue à côté du coût pour arbitrer) |

## Existant (à réutiliser, pas à doubler)

- `initiative.valeur` (`objets/initiative.ts`) : `nature` (gain financier, coût évité, risque réduit, réglementaire, productivité, croissance, qualitatif), `valeurAttendue` (texte libre), `horizonMois`, `cout`.
- `initiative.wsjf` (`priorisation.ts`, L4-E05) : notes **valeur métier, urgence, réduction de risque** et **taille**, sur l'échelle 1, 2, 3, 5, 8 ; score WSJF proposé, jamais décisif.
- Portes A et B de l'initiative (`validation.ts`) avec leurs attendus, jamais bloquants (RG-GAT-04).

## Questions ouvertes

1. **Les quatre axes et le WSJF** : la vision propose valeur métier, urgence, réduction de risque, effet de levier. Trois existent déjà dans le WSJF (échelle 1 à 8). Mêmes notes (passées sur 5) ou notes distinctes ?
2. **Nom et contenu exact des quatre axes.**
3. **Porte B** : la valeur comme attendu de la porte (compte dans le score, jamais bloquant), ou simplement affichée ?
4. **Analyse de portefeuille** : où se lit la valeur (grille d'arbitrage, Roadmap, page Budget, vue dédiée coût × valeur) ?
5. **Mix d'investissement** (catégorie de chaque initiative face à une cible, vision § 4.3) : dans cet epic ou plus tard ?
