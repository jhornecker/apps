# UX-E38 · Structure des données maîtres : agrégat, Value objects, références

> **Demandé par le porteur le 17 décembre 2026.** PNG « Structure » v5 validés (dossier projet `donnees-maitres/structure/`), vue d'ensemble « cœur, pétales en détail, dépendances autour » confirmée à 16 h 36, vues Structure et Ensemble codées en maquette (commit 1e247f17, branche `claude/project-thread-h2jbpv`, structure simulée côté front). « Go » du porteur pour le serveur (18 h 44). Conception détaillée : `docs/lld/donnees-maitres-structure.md`. Suite d'UX-E23 (données maîtres et leur circulation).

**Termes figés par le porteur** : « Agrégat » et « Value object ».

**Principe** : la structure est un champ de la donnée maître (comme sa circulation), écrite par une seule commande avec contrôle de version, servie par la fiche. Les références visent une autre donnée maître par son ID. Rien n'est saisi en double : « référencée par » se calcule (Q1 tranchée oui). Données fictives seulement.

## Features

| Feature | Objet | Étape LLD |
| --- | --- | --- |
| F01 | Enregistrer la structure d'une donnée (attributs, Value objects, références) | T1, T2, T3 |
| F02 | Vues Structure et Ensemble servies par le serveur (plus de simulation) | T3, T4 |
| F03 | Jeux fictifs et concordance de la maquette | T5 |

## Lotissement

| Lot | Features | Contenu | État |
| --- | --- | --- | --- |
| L1 | F01, F02 (maquette) | Vues Structure et Ensemble, structure simulée côté front | codé (h2jbpv), écarts aux PNG en cours de correction |
| L2 | F01 | Domaine, commande, lecture, route | après validation de la maquette et feu vert du coordinateur |
| L3 | F02, F03 | Front sur l'API, scénario Distrinova, seeds Hélianthe, concordance, relecture Opus | après le versement du fil maquette dans `lot/mobile-pwa` |

## Simulé dans la maquette (à remonter côté serveur)

- Attributs, Value objects et références : données fixes du front (`utils/donnees-maitres-structure.ts`), gardées dans la page, perdues au rechargement.
- Références par titre (le serveur les fera par ID).
- Structure de départ tirée d'un catalogue fictif par titre.

## Questions au porteur (une à la fois, LLD § 8)

Q1 « référencée par » dans la vue Ensemble : **tranchée le 17 décembre, oui, calculé par le serveur**. **LLD close.** Q2 (attribut « clé » à part) et Q3 (brouillon de départ) : à poser seulement si le porteur veut aller plus loin, sinon les choix proposés s'appliquent.

## Règles de travail

Développement après validation de la maquette et feu vert du coordinateur ; un seul travail serveur à la fois ; tests ciblés seulement ; branche poussée sans PR (le coordinateur réunit). Ne pas toucher aux fichiers front du fil maquette (`StructureDonnee.vue`, `VueEnsemble.vue`, `[id].vue`, `utils/donnees-maitres-structure.ts`) avant son versement.
