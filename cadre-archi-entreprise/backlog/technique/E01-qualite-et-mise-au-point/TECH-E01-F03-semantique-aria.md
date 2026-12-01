# TECH-E01-F03 · Sémantique ARIA du front (Sonar S6819 et voisines)

**Epic** : TECH-E01 · Qualité, dette technique et mise au point  
**Périmètre** : Cœur (front)  
**Chaîne d'agents** : dev-front → audit (avec comparaison d'écran sur la stack réelle)  
**Parallélisable** : non (revue visuelle composant par composant)  
**Dépend de** : TECH-E01-F05 (recette : pouvoir comparer avant/après dans un vrai navigateur, avec axe et un lecteur d'écran)  
**Référence** : `docs/bilan-global-lots-4-6.md` § 7 ; `docs/conventions/front-nuxt.md` (accessibilité AA)

## Story

En tant qu'utilisateur de technologies d'assistance, je veux que les zones de statut, de groupe, de liste et de choix utilisent les éléments HTML natifs quand ils rendent le même service, afin que la navigation clavier et la lecture d'écran soient fiables sur tous les appareils.

## Contexte

Une centaine d'issues front ouvertes, en familles :

| Règle | Motif relevé | Traitement envisagé |
| --- | --- | --- |
| S6819 `status` | `role="status"` sur les messages de retour (une trentaine de composants et pages) | `<output>` : même rôle implicite ; vérifier le style par défaut et l'annonce par les lecteurs d'écran |
| S6819 `group` | `role="group"` sur des blocs d'actions ou de champs | `<fieldset>` + `<legend>` quand c'est un vrai groupe de champs ; sinon conserver le rôle et marquer l'issue comme acceptée |
| S6819 `img` | `role="img"` sur des pastilles et barres dessinées en CSS (priorité, Gantt, capacité) | Conserver : un `<div>` avec `role="img"` et `aria-label` est correct pour un graphique dessiné ; `<img>`/`<svg>` ne s'applique pas. Marquer « faux positif » avec justification |
| S6819 + S6842 `listbox` / `option` / `radio` | liste de suggestions (`ReferenceRecherche`, `RechercheGlobale`), interrupteurs de niveau et de vue | Conserver : c'est le motif WAI-ARIA « combobox » et « radiogroup » personnalisé ; `<datalist>`/`<select>` ne permettent ni le rendu riche (ID · libellé · statut) ni le style. Marquer « faux positif » |
| S6845 `tabIndex` | `tabindex` sur un conteneur défilant ou un bloc de timeline | Ajouter le rôle ou l'interaction qui justifie le focus (région nommée défilable), ou retirer le `tabindex` si le conteneur n'est pas défilable au clavier |
| S6822 | `role="list"` sur `<ul>`, `role="region"` sur `<section>` | Retirer le rôle redondant (sans risque) |
| S6821 | `role="none"` jugé invalide par la règle | Remplacer par `role="presentation"` (équivalent) |

## Critères d'acceptation

- [ ] Décision par famille (changer ou accepter) consignée dans une courte note d'epic, avec la justification de chaque famille acceptée ; les issues acceptées sont marquées dans Sonar (« faux positif » ou « accepté ») avec le même texte
- [ ] Chaque composant modifié est comparé avant/après dans la stack réelle : rendu identique aux maquettes (`docs/maquettes/`), à 1 440 et 390 px, dans les thèmes clair, ardoise, sombre et chaud
- [ ] Audit automatique `axe` sans nouvelle violation ; navigation clavier vérifiée sur les écrans touchés ; un lecteur d'écran annonce encore les messages de statut
- [ ] Les tests front existants passent sans modification ; les sélecteurs de test fondés sur `role` sont mis à jour seulement quand le rôle implicite change réellement
- [ ] Aucun texte en dur ajouté, aucune couleur en dur (conventions front)

## Hypothèses

- `<output>` est retenu pour les messages de statut tant que le rendu par défaut (inline, `aria-live` polite implicite) ne casse aucune mise en page.

## Questions ouvertes

- Accepter plutôt que changer les familles `img`, `listbox` et `radio` ? Proposition : oui (patterns ARIA légitimes), en le consignant dans Sonar.
