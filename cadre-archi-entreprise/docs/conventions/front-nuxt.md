# Front Nuxt / Vue

## Principes

- **Fidèle aux maquettes** (`docs/maquettes/`) : c'est une exigence du MVP. Soigner aussi les états vides, les chargements et les erreurs.
- Nuxt 3, Vue 3, Composition API, `<script setup lang="ts">`, TypeScript strict.
- Le front est un **client de l'API via le BFF** (routes serveur Nuxt). Aucun appel direct du navigateur à l'API.
- Pas de logique métier dans le front : il affiche et appelle des use cases.

## Structure

```
packages/front/
  server/              BFF : session, OIDC, proxy vers l'API, CSRF
  components/
    socle/             AppMenu, AppTopbar, Pill, IdLink, Onglets, Carte, Tableau, EtatVide, Historique
    fiches/            sections de fiche génériques (liens, commentaires, pièces jointes)
    <rubrique>/        composants propres à une rubrique
  pages/               une page par écran de la spec (flash, revues, initiatives…)
  composables/         useApi, useObjet, useListe, useI18nStatut
  locales/fr/          fichiers de langue (un par rubrique)
  assets/themes/       clair.css (défaut), ardoise.css, sombre.css, chaud.css
```

## Règles

- **Aucun texte en dur** : tout passe par vue-i18n (`t('initiative.statut.en_instruction')`). Les statuts et énumérations sont traduits à l'affichage à partir des codes neutres.
- Dates et nombres formatés par `Intl` selon la langue.
- **Composants partagés d'abord** : une pastille de statut, un lien d'ID, un tableau, une fiche s'écrivent une fois dans `components/socle/`.
- Toute mention d'un ID (`INI-009`) est rendue par `<IdLink>` et mène à sa fiche.
- **Thèmes par variables CSS** (`--couleur-accent`, `--fond`, `--texte`…). Aucune couleur en dur dans les composants. Les couleurs de statut sont identiques dans tous les thèmes.
- **Configuration d'affichage par type** : les sections de fiche (quels liens, quel ordre, quels attributs) viennent d'une configuration, pas d'un écran codé à la main par relation.
- Formulaires générés ou guidés par les schémas JSON dérivés de zod ; validation côté serveur dans tous les cas.
- Contenu markdown : rendu assaini uniquement (voir `securite.md`), jamais de `v-html` brut.
- Accessibilité : contrastes AA, navigation au clavier, libellés sur les contrôles.

## Tests front

- Composants du socle : tests unitaires (Vitest + Vue Test Utils).
- Parcours clés en Playwright : se connecter, ouvrir une initiative, rédiger un ADR, l'inscrire en revue, saisir l'issue.
- Capture d'écran Playwright des écrans principaux, comparée aux maquettes lors de l'audit.
