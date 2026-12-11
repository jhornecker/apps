# UX-E15-F03 · Spawner en ligne de commande : cycle de vie d'un client

**Epic** : UX-E15 · **Périmètre** : `infrastructure/spawner` (CLI `cadre-spawn`) · **LLD** : § 2.2, § 5 (D2, D3) · **État** : développée (L1), non éprouvée

## Story

En tant qu'opérateur, je veux créer, arrêter, mettre à jour, sauvegarder et supprimer un client par une commande, avant d'avoir le hub.

## Règles

| RG | Règle |
| --- | --- |
| RG-SPN-01 | Commandes : `creer`, `appliquer`, `arreter`, `demarrer`, `etat`, `mettre-a-jour`, `sauvegarder`, `supprimer`, `proxy` ; option `--pilote compose|kubernetes`. |
| RG-SPN-02 | `creer` génère les secrets manquants (clé de session) et refuse d'écrire si un secret requis manque ; aucune valeur de secret dans les journaux ni les erreurs. |
| RG-SPN-03 | `supprimer` fait **toujours** une sauvegarde d'abord, puis demande de retaper le code du client. |
| RG-SPN-04 | `mettre-a-jour` revient à l'ancienne version si le démarrage échoue. |
| RG-SPN-05 | Registre sur la VM (`/srv/cadre` par défaut), jamais dans le dépôt ; le code client validé est le seul fragment de chemin venu d'une saisie. |

## Critères d'acceptation

- [x] Tests avec un exécuteur factice (séquence des appels docker et sops, refus sans confirmation).
- [ ] Restauration d'une sauvegarde dans un client neuf (essai du porteur).

## Écarts connus

- La sauvegarde est une archive brute du référentiel, pas le format de `exporterReferentiel`.
- Un seul jeu de démo dans le dépôt alors que la fiche en propose deux.
