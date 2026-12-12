# UX-E15-F05 · Hub web : clients, formulaire, actions, journal

**Epic** : UX-E15 · **Périmètre** : `infrastructure/hub` · **LLD** : § 2.4 · **État** : à faire (L3), **maquette d'abord**

## Story

En tant qu'opérateur, je veux créer et piloter mes clients dans une interface web plutôt qu'en ligne de commande.

## Règles

| RG | Règle |
| --- | --- |
| RG-HUB-01 | Liste des clients (état, version, URL, santé), formulaire de création et de modification de la fiche, saisie des secrets (jamais réaffichés), domaines autorisés. |
| RG-HUB-02 | Actions : arrêter, démarrer, mettre à jour, sauvegarder, supprimer (sauvegarde forcée, code à retaper). |
| RG-HUB-03 | Le hub **n'a pas accès à Docker ni au cluster** : il écrit l'état voulu, le spawner l'applique et remonte l'état. |
| RG-HUB-04 | Accès réservé aux opérateurs (OIDC), chaque action journalisée sans valeur de secret. |

## Critères d'acceptation

- [ ] Maquette validée par le porteur.
- [ ] Parcours création → client joignable sur son sous-domaine.
