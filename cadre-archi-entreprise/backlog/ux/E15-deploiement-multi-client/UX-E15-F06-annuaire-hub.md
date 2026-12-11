# UX-E15-F06 · Annuaire des personnes dans le hub (relais vers le CIAM)

**Epic** : UX-E15 · **Périmètre** : `infrastructure/hub` (route `/clients/<code>/personnes`, connecteur Entra External ID) · **LLD** : § 2.4 bis · **État** : à faire (L3)

## Story

En tant qu'architecte d'un client, je veux que Cadre puisse gérer mes personnes dans le CIAM sans qu'aucune stack ne détienne les droits d'administration de l'annuaire.

## Règles

| RG | Règle |
| --- | --- |
| RG-ANN-01 | Seul le hub détient l'identité d'administration du CIAM ; chaque stack l'appelle avec un jeton propre au client. |
| RG-ANN-02 | Le hub n'agit que sur l'application CIAM du client appelant (jeton → code → application). |
| RG-ANN-03 | Liste : seulement les comptes dont l'adresse est dans les domaines du client (avec ou sans rôle). |
| RG-ANN-04 | Invitation refusée hors domaines (`domaine_non_autorise`) ; ni son propre rôle d'architecte ni le dernier architecte ne se retirent. |
| RG-ANN-05 | Chaque action journalisée (qui, quel client, quelle personne, quel rôle). |

## Critères d'acceptation

- [ ] Une stack ne peut ni lister ni modifier les personnes d'un autre client.
