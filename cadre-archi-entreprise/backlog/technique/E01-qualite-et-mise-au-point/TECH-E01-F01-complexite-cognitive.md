# TECH-E01-F01 · Réduction de la complexité cognitive (Sonar S3776)

**Epic** : TECH-E01 · Qualité, dette technique et mise au point  
**Périmètre** : Cœur  
**Chaîne d'agents** : architecte-lld (plan de découpage par fichier) → dev-back / dev-front → audit  
**Parallélisable** : oui, un fichier par agent (worktrees), jamais deux agents sur le même fichier  
**Dépend de** : MVP, lots 4 à 6  
**Référence** : `docs/bilan-global-lots-4-6.md` § 7 (écarté « par prudence »)

## Story

En tant que mainteneur, je veux des fonctions dont la complexité cognitive reste sous le seuil de 15, afin de relire, tester et faire évoluer les règles de gestion sans régression.

## Contexte

Une centaine d'issues S3776 restent ouvertes (scan du 1ᵉʳ décembre 2026). Elles ne sont pas des bugs : ce sont de gros use cases et calculs écrits d'un bloc. Les corriger est un remaniement, donc à faire fonction par fonction, sous filet de tests.

Plus gros foyers relevés (score Sonar) :

| Fichier | Score | | Fichier | Score |
| --- | --- | --- | --- | --- |
| `application/src/commandes/decisions.ts` | 98 | | `domaine/src/capacite-lissage.ts` | 52 |
| `adaptateurs/documents/src/pdf.ts` | 82 | | `domaine/src/capacite-transverse.ts` | 52 |
| `application/src/chat/creation.ts` | 81 | | `adaptateurs/xlsx/src/xml.ts` | 57 |
| `application/src/import/interpreter.ts` | 75 | | `application/src/requetes/references.ts` | 55 |
| `application/src/commandes/gerer-lien.ts` | 72 | | `application/src/commandes/chat.ts` | 62 |
| `application/src/import/analyse.ts` | 64 | | `domaine/src/graphe-dependances.ts` | 53 |
| `adaptateurs/fichiers/src/migration.ts` | 63 | | `application/src/commandes/capacite-echanges.ts` | 42 |
| `application/src/commandes/notifications.ts` | 41 | | `adaptateurs/xlsx/src/lecture.ts` | 48 |

Le reste (scores 16 à 40) se traite par lots d'un même dossier.

## Critères d'acceptation

- [ ] Plan de découpage écrit avant tout code : pour chaque fonction, étapes extraites (fonctions pures nommées), sans changer les signatures publiques ni les codes d'erreur neutres
- [ ] Chaque fonction traitée passe sous 15 ; aucune règle Sonar ni lint n'est neutralisée
- [ ] Aucun test existant modifié pour s'adapter ; des tests de caractérisation sont **ajoutés avant** le remaniement pour les branches non couvertes (cas limites, erreurs)
- [ ] Le comportement est identique : mêmes sorties sur les jeux de tests, mêmes journaux, même ordre d'évaluation quand il est observable
- [ ] Gate complet vert à chaque commit ; le scan Sonar suivant montre la baisse
- [ ] Hexagonal respecté (les fonctions extraites restent dans leur couche ; `depcruise` 0 violation)

## Règles de conduite

- Ordre : d'abord le domaine (calculs déterministes, mieux testés), puis l'application, puis les adaptateurs, puis le front.
- Une fonction extraite doit avoir un nom métier (français), pas `etape1`.
- Si la complexité vient d'une table de règles, préférer une table de données testée à une cascade de `if`.

## Hypothèses

- Le seuil reste 15 (réglage Sonar par défaut) ; relever le seuil n'est pas envisagé.
- Un fichier de plus de 600 lignes pourra être découpé en modules, sans changer son API publique.

## Questions ouvertes

- Faut-il traiter l'ensemble ou seulement les scores supérieurs à 30 (retour sur effort) ? Proposition : tout ce qui dépasse 30 d'abord, le reste au fil des modifications fonctionnelles.
