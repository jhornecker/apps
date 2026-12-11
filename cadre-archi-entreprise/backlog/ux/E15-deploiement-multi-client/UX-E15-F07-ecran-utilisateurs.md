# UX-E15-F07 · Écran Paramétrage > Utilisateurs de Cadre

**Epic** : UX-E15 · **Périmètre** : front, API, application (port `AnnuairePersonnes`, use cases), adaptateurs `hub`, `ciam`, `aucun` · **LLD** : § 2.4 bis · **État** : à faire (L4), **maquette d'abord**, attend le feu vert du coordinateur (fichiers communs avec l'écriture MCP)

## Story

En tant qu'architecte du client, je veux inviter mes collègues et leur donner un rôle depuis Cadre, sans ouvrir le portail du CIAM.

## Règles

| RG | Règle |
| --- | --- |
| RG-USR-01 | Réservé au rôle architecte, contrôlé dans les use cases `listerPersonnes`, `inviterPersonne`, `changerRole`, `retirerAcces`. |
| RG-USR-02 | Les personnes « sans rôle » (arrivées par le SSO) sont signalées en tête. |
| RG-USR-03 | Les domaines autorisés sont affichés en **lecture seule** ; aucune route de Cadre ne les écrit. |
| RG-USR-04 | Aucun utilisateur stocké dans Cadre (D-E15-4). Sans configuration (adaptateur `aucun`), l'écran est masqué. |
| RG-USR-05 | Rôles proposés : architecte, décideur, responsable de la production, porteur, lecteur. « Responsable de la production » (`responsable_production`) : « Décide au comité de mise en production ; consulte tout le reste sans le modifier. » Seul « architecte » compte pour le dernier architecte. |

## Critères d'acceptation

- [ ] Maquette validée par le porteur.
- [ ] Inviter une personne, lui donner un rôle, se connecter avec ce rôle.
