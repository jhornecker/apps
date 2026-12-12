# Sonar Web:S6819 : rôles ARIA à la place d'éléments natifs (TECH-E02-F07)

Scan Sonar du 12 déc. 2026 : 143 signalements. La règle conseille d'utiliser l'élément natif qui porte déjà le rôle. Ce document dit ce qui a été changé et pourquoi le reste est gardé, pour marquer les signalements restants dans Sonar.

## Changé (12 déc.)

| Avant | Après | Composants |
|---|---|---|
| `div` ou `aside` + `role="region"` + `aria-label` | `section` + `aria-label` (région implicite) | BandeauMaquette, BarresEmpileesDetail, TableauMasse, CarteTimeSvg, ChargeEquipes |

## Gardé, à marquer « accepté » dans Sonar

| Rôle (nombre) | Équivalent natif proposé | Pourquoi on garde le rôle |
|---|---|---|
| `status` (86), `alert` (37) | `output` | `output` est le résultat d'un calcul de formulaire, pas une région d'annonce. `role="status"` / `role="alert"` sur un conteneur est le motif recommandé par WAI-ARIA pour les messages (enregistré, erreur, chargement). |
| `img` (22) | `img` | Posé sur des `svg` dessinés en ligne (graphes, cartes) avec un `title` : c'est le motif recommandé pour un SVG porteur de sens. Un `img src` ferait perdre le dessin dynamique. |
| `group` (25) | `fieldset` | Barres d'outils et paires de boutons (bascule édition, vues, filtres) hors formulaire. `fieldset` impose une `legend` et une mise en forme navigateur sans apport ici. |
| `radio` (4), `switch` (1) | `input type="radio"` / `checkbox` | Interrupteurs segmentés (InterrupteurChoix, InterrupteurVue, InterrupteurNiveau, SeuilsNotation) : des `button` avec `aria-checked`, clavier testé. Passer en `input` = refonte visuelle, reportée à F10 (composants communs). |
| `listbox` / `option` (3 + 3) | `select` / `option` | Listes de suggestions des recherches (RechercheGlobale, ReferenceRecherche, CarteTags) : motif combobox ARIA, un `select` ne permet pas la saisie libre. |
| `menu`, `menuitem`, `menuitemradio`, `none` | aucun natif équivalent | Menus d'action (pastille de statut de l'annuelle, etc.) ; navigation flèches/Début/Fin et retour du focus en place. |
| `tab`, `tablist`, `tabpanel` | aucun natif équivalent | Onglets ARIA classiques. |
| `tooltip` (5), `note` (5) | aucun natif équivalent | Infobulle accessible (survol et focus) et notes d'aide. |
| `meter` (1), `progressbar` (1) | `meter` / `progress` | Barres colorées par niveau (reserve, dépassement) : le rendu natif ne se stylise pas de façon fiable entre navigateurs. ArbreEnjeux garde déjà un `progress` caché sous le rôle. |
| `dialog` (1) | `dialog` | PanneauAdherence est un panneau latéral non modal ; le passage à `dialog` natif est à faire avec F10 (composant panneau commun). |
| `button` (1) | `button` | Carte de l'arbre d'ordre de construction : un `g` SVG ne peut pas être remplacé par un `button` HTML. |
| `search` (1) | `search` | Élément récent ; le rôle est gardé tant que le support des lecteurs d'écran n'est pas vérifié. |

## Règles voisines (S6842, S6821, S6845, S6807, S6853)

- Corrigé : menu de la pastille (plus de `ul`/`li` avec rôle de menu, plus de `role="none"`), suggestions des tags (`div` au lieu de `ul`/`li` pour la listbox), interrupteur EOL de SeuilsNotation (`aria-checked` explicite), libellé du nouveau coût dans AjusterCout (le champ porte déjà son nom, le `label` englobant est retiré).
- Gardé : `tabindex="0"` sur les zones qui défilent (TableauMasse, CarteTimeSvg, ChargeEquipes). WCAG demande qu'une zone qui défile soit atteignable au clavier (règle axe `scrollable-region-focusable`). Le `label` du motif d'AjusterCout englobe bien une `textarea` une fois rendu : faux positif.
