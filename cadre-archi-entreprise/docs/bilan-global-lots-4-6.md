# Bilan global — lots 4, 5 et 6

Branche de travail : `chore/bilan-global-audit-pnpm` (issue de `develop-cadre`). Ce document consolide les bilans d'epics (`docs/epics/`), il ne les remplace pas.

## 1. Ce qui est livré

| Lot | Epic | Contenu | Réserves principales |
|---|---|---|---|
| 4 | L4-E01 à L4-E10 | Portefeuilles et lots, dépendances, adhérences, planification, priorisation, réversibilité, décisions et instances, scénarios, roadmap, validation (portes A/B) | Vues capacitaires reportées puis livrées en L5-E01b |
| 5 | L5-E01 | Capacité (extension) : gabarits, besoin, verdict, lissage, export/import xlsx, équipes transverses | Export pptx du scénario retenu reporté ; signal d'adhérence « même squad » non fait |
| 5 | L5-E01b | Vues capacitaires : onglet par squad (`/planification`), onglet agrégé et export pptx (`/roadmap`), bande transverse | Vue par projet de la roadmap reportée ; écarts aux maquettes (plafond, occupation moyennée) |
| 5 | L5-E02 | Observabilité : journaux JSON, mesures, `GET /observabilite/sante`, page `/sante` | Mesures non persistées ; pas d'export Prometheus/OTel ; quelques journaux hors format |
| 6 | L6-E01 | Licence : comptage des contributeurs actifs (90 jours), palier, historique 12 mois, carte dans Paramétrage | Paliers « à fournir » ; pas de cache ; historique recalculé |

État du gate à la fin du lot 6 : lint, typecheck, depcruise (0 violation) et 4 304 tests (209 fichiers) passent.

## 2. Qualité : ce qui est vérifié et ce qui ne l'est pas

Les « audits » des lots 4 à 6 sont des **relectures par l'auteur** : les agents n'ont pas pu lancer de sous-agents. Ils ne remplacent pas un audit indépendant.

Vérifié en réel (Chrome headless, 1 440 et 390 px, API réelle en mémoire ou sur fichiers) : les nouveaux écrans de chaque epic, l'absence de trace des extensions inactives, les 403 par rôle sur les endpoints.

**Jamais vérifié sur les lots 4 à 6** :
- stack complète (Nuxt, BFF, CSRF, OIDC) et Docker ; le filtrage de menu et les contrôles de rôle des pages ne sont testés qu'en unitaire ;
- Playwright (non installé) et comparaison pixel aux maquettes (faite à l'œil) ; thèmes autres que clair ;
- lecteur d'écran / axe ;
- vrai LLM (`rediger_lissage`, assistant) ;
- pptx ouvert dans PowerPoint (rendu LibreOffice seulement) ; dépôt d'un vrai .xlsx depuis le navigateur ; classeur issu d'Excel ;
- migration d'un vrai référentiel ; performances sur gros volume (la licence, la vue par squad et le lissage n'ont pas de cache ni de mesure).

## 3. Décisions et hypothèses à confirmer par le métier

1. « Administrateur » = rôle architecte (page de santé, licence, export de réversibilité).
2. Seuils d'alerte de la santé (la spec n'en donne aucun) : p95 requêtes > 2 s ; 5xx > 5 % (avertissement) puis > 20 % (critique) ; appels IA en échec > 25 % ; au moins un rendu en échec ; reconstruction d'index > 30 s.
3. Paliers de licence 25, 50, 100, 250, 500 (la spec les marque « à fournir ») ; seuls les commentaires sont exclus des modifications comptées ; pas de liste nominative.
4. Capacité : charge répartie uniformément sur la durée du lot ; gabarit principal = le premier du portefeuille ; un lot porté par une seule squad (la fragmentation peut classer « hors capacité » un lot que le verdict agrégé ferait rentrer) ; édition du paramétrage des gabarits en lecture seule (le YAML fait foi).
5. Export pptx du scénario retenu : à planifier.

## 4. Dette technique connue

- Journaux ad hoc restant hors format structuré : `commande_refusee`, `sortie_invalide` (`routes-aide.ts`), `assistant_echec`, `diagnostic_jeton`.
- MCP et chat n'ont pas de filtre de sortie dédié pour l'extension Capacité inactive (ils reposent sur `extension_inactive` des use cases).
- Mesures d'observabilité en mémoire, non partagées entre instances.
- Pas de cache sur le comptage de licence, la vue capacitaire par squad (rejoue `lirePlanification`) ni l'historique mensuel.
- Tests front : `happy-dom` est recréé 50 fois (8 s) ; piste de gain : `pool: 'vmThreads'` ou `isolate: false`.

## 5. Audit de dépendances (`pnpm audit`)

Avant : 44 alertes (5 faibles, 33 modérées, 6 hautes, 0 critique). Après cette branche : **11 alertes (3 faibles, 8 modérées, 0 haute, 0 critique)**.

Corrigé :
- `nodemailer` 7 → 10.6.2 (adaptateur notification ; l'API `createTransport` est inchangée, `@types/node` et `types: ["node"]` ajoutés au paquet car l'ancienne version apportait les types globaux par transitivité) ;
- `markdown-it` 14.1.0 → 14.3.3, `sanitize-html` 2.17.0 → 2.18.2 (front) ;
- `glob` et `minimatch` (dépendances de développement transitives de `@vue/test-utils`), via `overrides` dans `pnpm-workspace.yaml`.

**Reste ouvert : toutes les 11 alertes restantes viennent de Nuxt 3** (`nuxt`, `@nuxt/nitro-server`, `@nuxt/schema`, `@nuxt/vite-builder`). Les correctifs n'existent qu'en Nuxt 4 (ou n'ont pas de version corrigée pour la branche 3). C'est une montée de version majeure du front à traiter dans une epic dédiée, avec test sur la stack complète.

## 6. À préparer pour le bilan final

- **Audit complet du code** : à confier à un agent indépendant des auteurs (sécurité : authentification, contrôle d'accès, CSRF, entrées zod, journaux sans donnée personnelle ; architecture : depcruise, ports/adaptateurs ; conventions).
- **Sonar** : aucun connecteur ici ; fournir l'export des retours (ou l'accès) pour intégrer les anomalies, la couverture et la duplication.
- **Vérifications bout en bout** de la section 2 sur un environnement avec la stack complète.
