# UX-E15 · Déploiement multi-client : hub et spawner

> **Demande du porteur du 11 décembre 2026** : « un hub et une logique de spawner multi-tenant : je renseigne un client, quelques infos, et
> hop ça crée un compose spécifique pour mon client avec les bonnes variables ». Au départ tous les clients sur la même VM ; profil
> Kubernetes avec Helm. Epic à part (décision du porteur, 11 décembre 2026) : branche `lot/infrastructure-multi-client`, testée par le porteur
> chez lui avant toute réintégration dans `epic/UX-E05-refonte-adherences` ou `develop-cadre`.

**Conception** : `docs/lld/deploiement-multi-client.md` (fait foi ; pas d'ADR).
**Code** : `infrastructure/` (spawner, chart Helm, exemples fictifs). Les features F07 et F08 touchent l'application (`packages/*`).
**Méthode** : un écran = une maquette validée par le porteur avant le développement (hub et Paramétrage > Utilisateurs) ; tests ciblés
seulement ; aucune donnée client ni secret dans le dépôt.

## Vision

Un opérateur crée un client dans le hub (nom, code, URL, domaines de messagerie autorisés, offre, données de départ). Le spawner rend et lance
une stack Cadre **dédiée** à ce client : ses conteneurs, ses volumes, ses réseaux, ses secrets, son sous-domaine. Rien n'est partagé entre
clients sauf le proxy et les images. Les personnes et leurs rôles vivent dans le CIAM (Entra External ID) ; l'architecte du client les gère
depuis Cadre (Paramétrage > Utilisateurs), dans les domaines que l'opérateur a autorisés.

## Décisions du porteur (11 décembre 2026)

| N° | Décision |
| --- | --- |
| D-E15-1 | Au départ, tous les clients sur une même VM (Docker Compose) ; profil Kubernetes prévu, **avec Helm**. |
| D-E15-2 | Kubernetes : **un pod ou trois, au choix par client** (`topologie: groupee | separee`, défaut `separee`). |
| D-E15-3 | **Vrai SSO** : l'IdP du client est fédéré par un **CIAM** (OIDC). Fournisseur retenu : **Entra External ID** (Cognito possible si hébergement AWS, Keycloak écarté). |
| D-E15-4 | **Aucun utilisateur stocké dans Cadre** : comptes et rôles dans le CIAM ; Cadre lit le rôle du jeton. |
| D-E15-5 | Administration des personnes : **écran Paramétrage > Utilisateurs de Cadre** (architecte du client), qui écrit dans le CIAM via le hub. |
| D-E15-6 | **Domaines de messagerie autorisés par client** (adresses professionnelles seulement, pas de messagerie grand public), réglés **dans le hub par l'opérateur**, jamais par le client. |
| D-E15-7 | « On avance, on testera après » : Q2 à Q5 de la LLD prises par défaut (SOPS + age ; ligne de commande avant le hub web ; un sous-domaine par client ; registre GHCR privé). |
| D-E15-8 | Epic à part, sur sa propre branche, testé par le porteur avant réintégration. |

## Features

| Feature | Titre | Lot | État |
| --- | --- | --- | --- |
| UX-E15-F01 | Fiche client et domaines autorisés | L1 | Développée (tests verts), non éprouvée sur une VM |
| UX-E15-F02 | Gabarit compose d'un client et cohérence des variables | L1 | Développée (tests verts), non éprouvée sur une VM |
| UX-E15-F03 | Spawner en ligne de commande : cycle de vie d'un client | L1 | Développée (tests verts), non éprouvée sur une VM |
| UX-E15-F04 | Profil Kubernetes (chart Helm, un pod ou trois) | L2 | Développée (lint et kubeconform verts), non éprouvée sur un cluster |
| UX-E15-F05 | Hub web : clients, formulaire, actions, journal | L3 | Développée (maquettes validées le 11 déc., 39 tests hub verts), non éprouvée sur une VM |
| UX-E15-F06 | Annuaire des personnes dans le hub (relais vers le CIAM) | L3 | Développée, Graph jamais appelé sur un vrai tenant |
| UX-E15-F07 | Écran Paramétrage > Utilisateurs de Cadre | L4 | Développée (maquettes validées le 11 déc.), annuaire hub non éprouvé en vrai |
| UX-E15-F08 | Contrôle des domaines autorisés à la connexion | L4 | Développée (API ; MCP refuse en 401) |
| UX-E15-F09 | Publication des images versionnées par la CI | L5 | À faire (`.github/workflows`, PR séparée) |
| UX-E15-F10 | Le hub crée l'application Entra d'un client | L6 | Développée (tests verts), Graph réel non éprouvé |

## Ordonnancement

L1 (F01 à F03) → L2 (F04) → L3 (F05, F06 ; maquette du hub validée d'abord) → L4 (F07, F08 ; maquette validée, feu vert du coordinateur)
→ L5 (F09). Essai du porteur sur sa VM à tout moment après L1.

## Critères de sortie de l'epic

- Deux clients fictifs tournent sur une même VM, chacun sur son sous-domaine, avec des référentiels distincts ; un jeton de l'un est refusé
  par l'autre.
- Un client se crée, s'arrête, se met à jour, se sauvegarde et se supprime (avec sauvegarde forcée) par le hub.
- Une personne invitée depuis Paramétrage > Utilisateurs se connecte avec son rôle ; une adresse hors domaine est refusée à l'invitation et
  à la connexion.
- Le même client tourne sur un cluster local (kind) dans les deux topologies.
