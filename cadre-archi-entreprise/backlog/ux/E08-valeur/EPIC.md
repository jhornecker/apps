# UX-E08 · Valeur

> **Lancé par le porteur le 6 décembre 2026**, intégré à la branche commune `epic/UX-E05-refonte-adherences` (validation d'ensemble avec UX-E04 et UX-E10). Questions tranchées, maquette validée ; features et lots écrits le 7 décembre 2026. **Les 4 features sont développées, aucune n'est fusionnée dans `develop-cadre`** : L1 (F01, F02 : domaine, migration `valeur_sur_5`, application, API, échelle de l'écran de priorisation) le 7 décembre 2026 sur `lot/UX-E08-L1` ; L2 (F03 onglet Valeur, F04 vue Coût × valeur de l'étape Arbitrer, ligne « Valeur déclarée » de la porte B et son lien « Compléter », RG-VPB-05) le 7 décembre 2026 sur `lot/UX-E08-L2`, non poussé, audité, corrections d'audit faites (teinte et forme d'un portefeuille au rang de l'exercice, stables d'une campagne à l'autre, RG-CXV-08). **L3** (révision du 7 décembre 2026 : valeur requise pour franchir la porte B, valeur déclarée à quatre notes, valeur au dixième) sur `lot/UX-E08-L3`.

**Méthode** : pas d'ADR ; maquette HTML validée par le porteur avant tout écran ; une idée nouvelle se note en une ligne.
**Maquette** : `docs/maquettes/valeur/index.html`, **validée par le porteur le 6 décembre 2026** (écrans 1 à 3, quadrants, passage des notes WSJF sur 5 : 8 → 5, 5 → 4, valeur attendu de la porte B jamais bloquant (révisé le 7 décembre 2026 (V4 révisée : valeur requise pour franchir la porte B))). Écran 4 ajouté le 7 décembre 2026 (`docs/maquettes/valeur/arbitrer.html`) : l'interrupteur « Grille / Coût × valeur » dans l'étape Arbitrer, sur l'en-tête livré en L10 ; **validé par le porteur le 7 décembre 2026**.
**Source** : `backlog/ux/vision-pilotage-portefeuille.md`, § 4 (valeur) et § 6 question 7.

## Décisions du porteur (6 décembre 2026)

| N° | Sujet | Décision |
| --- | --- | --- |
| V1 | Nature | Valeur **simple et déclarative** |
| V2 | Axes | **Quatre axes**, chacun noté **sur 5** (niveau de valeur) |
| V3 | Valeur métier | Se qualifie de plusieurs façons (image, k€…), pas forcément en euros ; la note sur 5 suffit à comparer |
| V4 | Porte B | La valeur est **présente à la porte B**, ~~jamais obligatoire~~ : **révisée le 7 décembre 2026** (ci-dessous) |
| V5 | Portefeuille | Reliée à l'**analyse de la valeur** du pilotage de portefeuille (lue à côté du coût pour arbitrer) |

## Décisions du porteur (7 décembre 2026, lot L3)

| N° | Sujet | Décision |
| --- | --- | --- |
| V4 révisée | Porte B | **« On n'engage pas sans valeur »** : la porte B ne peut pas être **franchie** (go, go avec réserves) sans valeur déclarée. Exception explicite à RG-GAT-04, limitée à l'issue franchie de la porte B ; ajournée, refusée et la porte A restent libres. Règle métier, appliquée même si le paramétrage de la porte B ne liste pas `valeur_declaree`. La campagne budgétaire n'est pas touchée. Les initiatives qui ont déjà franchi la porte B ne changent pas (aucune migration). F02 RG-VPB-06. |
| V6 | Valeur déclarée | **Les quatre notes suffisent** : fournie dès que les quatre axes sont notés, que la valeur attendue soit décrite ou non (la description reste affichée et conseillée). F02 RG-VPB-02. |
| V7 | Score | **Oui**, la valeur déclarée compte dans le pourcentage de complétude de la porte B (attendu `valeur_declaree`, inchangé) : un dossier à 100 % passe à 86 % (6 / 7) tant que la valeur manque. Porteur : « la valeur doit être évaluée, c'est clé ». |
| V8 | Affichage | La valeur sur 5 (niveau, moyenne des axes) s'affiche **toujours au dixième** (« 3,0 », jamais « 3 ») : onglet Valeur, synthèse, ligne de la porte B, vue Coût × valeur, fiche latérale. Les notes d'un axe (1 à 5) restent des entiers. |

## Existant (à réutiliser, pas à doubler)

- `initiative.valeur` (`objets/initiative.ts`) : `nature` (gain financier, coût évité, risque réduit, réglementaire, productivité, croissance, qualitatif), `valeurAttendue` (texte libre), `horizonMois`, `cout`.
- `initiative.wsjf` (`priorisation.ts`, L4-E05) : notes **valeur métier, urgence, réduction de risque** et **taille**, sur l'échelle 1, 2, 3, 5, 8 ; score WSJF proposé, jamais décisif.
- Portes A et B de l'initiative (`validation.ts`) avec leurs attendus, jamais bloquants (RG-GAT-04), sauf la valeur pour franchir la porte B depuis le 7 décembre 2026 (V4 révisée).

## Questions tranchées

Le porteur (6 décembre 2026) : « c'est simple, je te laisse juge, on ajustera après ». Q1 tranchée par lui ; Q2 à Q5 proposées et retenues par défaut, à ajuster à la revue de la maquette.

1. **Les quatre axes et le WSJF** (porteur : A) : on **réutilise** les trois notes du WSJF (valeur métier, urgence, réduction de risque) et on ajoute **effet de levier** ; les quatre notes passent **sur 5** ; le WSJF se calcule à partir d'elles (taille inchangée), rien n'est saisi deux fois. Passage de l'échelle 1, 2, 3, 5, 8 à 1 à 5 : correspondance des notes existantes (8 → 5, 5 → 4) au LLD, par une étape de migration idempotente.
2. **Les quatre axes** (par défaut) : valeur métier (qualifiée librement : image, k€… dans `valeur.valeurAttendue` et `valeur.nature`), urgence, réduction de risque, effet de levier. Chaque note est facultative.
3. **Porte B** (par défaut) : la valeur est un **attendu de la porte B** (compte dans le score de préparation). ~~Jamais bloquant~~ : révisé le 7 décembre 2026, la porte B ne se franchit pas sans elle (V4 révisée).
4. **Analyse de portefeuille** (porteur, 6 décembre 2026 : « j'aime bien la vue valeur × initiatives, on doit la rajouter dans les phases d'arbitrage ») : la vue coût × valeur entre dans l'**étape 1 · Arbitrer** de la campagne (UX-E04-F17), sur les initiatives de la campagne choisie ; elle s'appuie sur L10 d'UX-E04. **Forme tranchée (porteur, 6 décembre 2026)** : un **interrupteur « Grille / Coût × valeur »** en haut de l'étape Arbitrer ; même campagne, mêmes filtres, même fiche latérale ; un clic sur un point ouvre la fiche ; retenues en plein, autres en creux. **Quadrants** (porteur, 6 décembre 2026, noms et seuils validés) : Quick wins, Projets majeurs, Petits gains, À questionner ; valeur au seuil de 3 sur 5, coût au coût médian des initiatives affichées. Proposition initiale : une colonne « Valeur » (moyenne des quatre axes sur 5) dans la grille d'arbitrage et sa fiche latérale, et une vue coût × valeur par portefeuille. Écrans après maquette validée.
5. **Mix d'investissement** (par défaut) : plus tard, noté en une ligne ; hors de cet epic.

## Features et lots

**État** : **Les 4 features sont développées, aucune n'est fusionnée dans `develop-cadre`** : L1 (F01, F02 : domaine, migration `valeur_sur_5`, application, API, échelle de l'écran de priorisation) le 7 décembre 2026 sur `lot/UX-E08-L1` ; L2 (F03 onglet Valeur, F04 vue Coût × valeur de l'étape Arbitrer, ligne « Valeur déclarée » de la porte B et son lien « Compléter », RG-VPB-05) le 7 décembre 2026 sur `lot/UX-E08-L2`, non poussé, audité, corrections d'audit faites (teinte et forme d'un portefeuille au rang de l'exercice, stables d'une campagne à l'autre, RG-CXV-08). LLD : `docs/lld/UX-E08-F01.md`. Les décisions de schéma sont écrites dans les features (pas d'ADR). Une seule migration : l'échelle des notes WSJF (F01).

- Enregistrer / Annuler : écart validé par RG-OVA-05.

| Feature | Titre | Couche |
| --- | --- | --- |
| [UX-E08-F01](UX-E08-F01-axes-de-valeur-et-echelle-sur-5.md) | Axes de valeur sur 5 (effet de levier ajouté), valeur moyenne, commande `noterValeur`, migration de l'échelle WSJF (5 → 4, 8 → 5) | domaine, application, API, fichiers ; échelle de l'écran de priorisation |
| [UX-E08-F02](UX-E08-F02-valeur-attendu-de-la-porte-b.md) | La valeur, attendu calculé de la porte B (`valeur_declaree`), requise pour franchir la porte B depuis L3 | domaine, application, API, front (ligne et proposition de la porte) |
| [UX-E08-F03](UX-E08-F03-onglet-valeur-de-l-initiative.md) | Écran : onglet Valeur de la fiche initiative (quatre notes, nature, description, calculé) | front |
| [UX-E08-F04](UX-E08-F04-vue-cout-valeur-dans-arbitrer.md) | Vue « Coût × valeur » dans l'étape Arbitrer (interrupteur, quadrants, plein / creux, fiche latérale) | application, API, front |

### Lotissement

| Lot | Features | LLD | Contenu et pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | F01, F02 | **oui** : `docs/lld/UX-E08-F01.md` (schéma `Wsjf`, échelles, `niveauValeur`, `noterValeur`, aperçu, étape `valeur_sur_5` et son marqueur d'idempotence) ; F02 y tient en une section | Le domaine et la migration d'abord : le contrat commun, en séquence. L'échelle de l'écran de priorisation suit dans le même lot, sinon il proposerait 8, refusé par le domaine |
| L2 | F03, F04 | **court pour F04** : `docs/lld/UX-E08-F04.md` (requête `lireCoutValeurCampagne`, sortie zod, périmètre partagé avec la grille) ; F03 : non (maquette validée) | Les deux écrans, sur le contrat de L1 ; parallélisables en worktrees (fiche initiative d'un côté, étape Arbitrer de l'autre), un seul agent par branche |
| L3 | F02 (révision), F03, F04 (affichage) | non : décisions du 7 décembre 2026, ci-dessus ; règle pure dans le domaine | Ajustement validé par le porteur, sans nouvel écran : valeur déclarée à quatre notes, porte B non franchissable sans valeur (domaine, `proposerPorte`, acceptation de la décision, geste annoncé par le serveur), valeur au dixième partout. Branche `lot/UX-E08-L3` |

L2 attend la fusion de L1 dans la branche d'epic (écran 4 validé le 7 décembre 2026). Avant de lancer L1 : faire tourner `pnpm migrer --a-blanc` sur un référentiel de démonstration pour vérifier le journal de l'étape.

### Ce que l'epic ne prend pas

- Mix d'investissement (catégories, part face à une cible, bandeau) : plus tard (Q5).
- Valeur engagée à la porte A puis vérifiée après livraison, taux de bénéfices tenus (vision § 4, niveau 2) : plus tard.
- Urgence et risque nourris par la fiche application, levier par le graphe des dépendances (vision § 4) : idée notée, hors epic.
- Colonne « Valeur » dans la grille d'arbitrage (F04 Q4, défaut).

### Conventions à mettre à jour au fil des lots

- L1 : `typage.md` (axes, échelles, `effet_levier`, attendu `valeur_declaree`), `stockage.md` (étape `valeur_sur_5`, note d'écriture `noterValeur`).
- L2 : `front-nuxt.md` (onglet Valeur, vue Coût × valeur, variables de thème), `typage.md` (sortie de la vue).

### Questions tranchées le 7 décembre 2026

- **« 3 » ou « 3,0 »** : « 3,0 », la valeur sur 5 toujours au dixième (V8).
- **Pourcentage** (« la valeur déclarée compte-t-elle dans le pourcentage de complétude de la porte B ? un dossier à 100 % passe à 86 % tant que la valeur manque ») : **oui** (porteur, 7 décembre 2026 : « la valeur doit être évaluée, c'est clé »). L'attendu `valeur_declaree` compte dans le score de préparation de la porte B (V7, F02 RG-VPB-04).

### Questions nouvelles (défauts proposés, à confirmer)

Le détail est dans chaque feature. Aucune ne bloque L1.

1. **Effet de levier rangé dans `wsjf`** (défaut retenu en L1) (`effet_levier`), hors du calcul du WSJF, et marqueur de migration (F01 Q3).
2. **Valeur arrondie au dixième** (défaut retenu en L1) par le domaine, et c'est elle qui sert au quadrant (F01 Q4).
3. **Paramétrage déjà enregistré** (défaut retenu en L1) : pas d'ajout automatique de `valeur_declaree` à une porte B paramétrée à la main (F02 Q2).
4. **Score de préparation** (défaut retenu en L1) : seuls les attendus fournis comptent, « partiel pour moitié » de la maquette non repris (F02 Q3).
5. **Onglet Valeur** : horizon et coût hors de l'onglet, taille en lecture seule (F03 Q2, Q3).
6. **Filtre portefeuille** propre à la vue Coût × valeur, dans l'URL (F04 RG-CXV-04) ; **médiane basse** (RG-CXV-07) ; **coût total** en abscisse (F04 Q3) ; **pas de colonne Valeur** dans la grille (F04 Q4).
