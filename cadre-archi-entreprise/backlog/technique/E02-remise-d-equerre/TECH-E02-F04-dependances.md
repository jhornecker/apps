# TECH-E02-F04 · Dépendances : Nuxt 4, css-what, minimatch

**Epic** : TECH-E02 · Remise d'équerre  
**Priorité** : P1 (le porteur demande la montée Nuxt 4, 12 déc.)  
**Chaîne d'agents** : refinement → architecte-lld (note de migration) → dev-front → audit  
**Source** : audit indépendant ; `pnpm audit` (aucun avis haut ni critique ; 11 modérés, 4 faibles)

## Story

En tant que responsable de la sécurité, je veux fermer les avis de dépendances ou les accepter explicitement, afin que `pnpm audit` soit propre ou que chaque avis restant soit justifié et daté.

## Constat et correction attendue

1. **Nuxt 3 → 4.** La fiche détaillée existe déjà : **TECH-E01-F04** (note de migration, BFF, en-têtes de sécurité, rendu comparé). Elle était prévue pour la semaine du 7 décembre et n'est pas faite ; l'acceptation de risque court jusqu'au 31 janvier 2027. Elle ferme les avis `nuxt`, `@nuxt/*`. À reprendre telle quelle, en premier dans ce lot.
2. **css-what (3 avis modérés, nouveaux).** Il vient en dépendance transitive (chaîne à confirmer : `pnpm why css-what`). Suivre l'amont : version corrigée disponible ? Si oui, laisser le parent la tirer, ou poser un override **mineur** testé. Pas d'override majeur sans tests de compatibilité (build de la maquette, tests front, rendu des captures).
3. **minimatch (1 avis faible, outillage).** Override `minimatch@11.0.12` si le parent l'accepte. Sinon, accepter l'avis (outillage de développement seulement).
4. Consigner chaque avis restant dans `docs/conventions/securite.md` § acceptations : paquet, raison, mesure compensatoire, date de revue.

## Avancement (12 déc.)

- css-what 8.1.0 et minimatch 11.0.12 par `overrides` (mineur côté outillage ; css-what est une montée majeure, mais seulement au build). Build, tests front et lint verts. `securite.md` mis à jour.
- Restent 11 alertes Nuxt 3. Selon `pnpm audit`, 7 n'ont pas encore de correctif, même en Nuxt 4. La montée Nuxt 4 (TECH-E01-F04) en ferme 4 ; c'est un chantier à part, qui commence par une note de migration (LLD).

## Test de fin

- [ ] Critères de TECH-E01-F04 tenus (BFF, CSRF, CSP, `docker compose up`, rendu comparé).
- [ ] `pnpm audit --audit-level low` : 0 avis non consigné.
- [ ] Build de la maquette et tests front verts.

## Avancement (12 décembre 2026)

- **Nuxt 4.7.1 fait** (note `docs/lld/montee-nuxt4.md`) : sources dans `app/`, types par références de projets (tests et BFF de nouveau vérifiés), carte d'import en ligne désactivée pour garder la CSP stricte. `pnpm audit --audit-level low` : aucun avis ; l'acceptation de risque de `securite.md` est soldée.
- Vérifié : types, lint, depcruise, 1 803 tests front, construction de production (CSP, en-têtes) et de la maquette, image Docker du front construite, **rendu identique Nuxt 3 / Nuxt 4 sur 17 écrans** (texte et pixels).
- Pas vérifié : connexion OIDC réelle, écriture avec jeton anti-CSRF et `docker compose up` sur la stack complète (prochain essai du porteur).
