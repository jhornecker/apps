# UX-E08 · Valeur

> **Lancé par le porteur le 6 décembre 2026**, intégré à la branche commune `epic/UX-E05-refonte-adherences` (validation d'ensemble avec UX-E04 et UX-E10). Questions à trancher une par une, puis maquette, features et lots.

**Méthode** : pas d'ADR ; maquette HTML validée par le porteur avant tout écran ; une idée nouvelle se note en une ligne.
**Maquette** : `docs/maquettes/valeur/index.html`, **validée par le porteur le 6 décembre 2026** (écrans 1 à 3, quadrants, passage des notes WSJF sur 5 : 8 → 5, 5 → 4, valeur attendu de la porte B jamais bloquant). L'interrupteur « Grille / Coût × valeur » de l'étape Arbitrer reste à ajouter à la maquette avec les lots.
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

## Questions tranchées

Le porteur (6 décembre 2026) : « c'est simple, je te laisse juge, on ajustera après ». Q1 tranchée par lui ; Q2 à Q5 proposées et retenues par défaut, à ajuster à la revue de la maquette.

1. **Les quatre axes et le WSJF** (porteur : A) : on **réutilise** les trois notes du WSJF (valeur métier, urgence, réduction de risque) et on ajoute **effet de levier** ; les quatre notes passent **sur 5** ; le WSJF se calcule à partir d'elles (taille inchangée), rien n'est saisi deux fois. Passage de l'échelle 1, 2, 3, 5, 8 à 1 à 5 : correspondance des notes existantes (8 → 5, 5 → 4) au LLD, par une étape de migration idempotente.
2. **Les quatre axes** (par défaut) : valeur métier (qualifiée librement : image, k€… dans `valeur.valeurAttendue` et `valeur.nature`), urgence, réduction de risque, effet de levier. Chaque note est facultative.
3. **Porte B** (par défaut) : la valeur est un **attendu de la porte B** (compte dans le score de préparation, jamais bloquant, RG-GAT-04).
4. **Analyse de portefeuille** (porteur, 6 décembre 2026 : « j'aime bien la vue valeur × initiatives, on doit la rajouter dans les phases d'arbitrage ») : la vue coût × valeur entre dans l'**étape 1 · Arbitrer** de la campagne (UX-E04-F17), sur les initiatives de la campagne choisie ; elle s'appuie sur L10 d'UX-E04. **Forme tranchée (porteur, 6 décembre 2026)** : un **interrupteur « Grille / Coût × valeur »** en haut de l'étape Arbitrer ; même campagne, mêmes filtres, même fiche latérale ; un clic sur un point ouvre la fiche ; retenues en plein, autres en creux. **Quadrants** (porteur, 6 décembre 2026, noms et seuils validés) : Quick wins, Projets majeurs, Petits gains, À questionner ; valeur au seuil de 3 sur 5, coût au coût médian des initiatives affichées. Proposition initiale : une colonne « Valeur » (moyenne des quatre axes sur 5) dans la grille d'arbitrage et sa fiche latérale, et une vue coût × valeur par portefeuille. Écrans après maquette validée.
5. **Mix d'investissement** (par défaut) : plus tard, noté en une ligne ; hors de cet epic.
