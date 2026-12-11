# UX-E15-F02 · Gabarit compose d'un client et cohérence des variables

**Epic** : UX-E15 · **Périmètre** : `infrastructure/spawner` (rendu compose, proxy) · **LLD** : § 1, § 2.2, § 3 · **État** : développée (L1), non éprouvée

## Story

En tant qu'opérateur, je veux que la stack d'un client soit isolée des autres sur la même VM, avec le même durcissement qu'aujourd'hui.

## Règles

| RG | Règle |
| --- | --- |
| RG-CMP-01 | Projet compose `cadre-<code>` ; volumes et réseaux **sans nom fixe** (préfixés par le projet) : deux clients ne partagent jamais un référentiel. |
| RG-CMP-02 | Durcissement repris à l'identique (`read_only`, `cap_drop: ALL`, `no-new-privileges`, `/tmp` en tmpfs) ; rendu sur le réseau interne seul ; API sans port publié. |
| RG-CMP-03 | Images versionnées `ghcr.io/jhornecker/cadre-<brique>:<version>` ; aucune construction sur place. |
| RG-CMP-04 | Seul le proxy partagé (Traefik, TLS Let's Encrypt) publie des ports ; le front d'un client lui est relié par son nom d'hôte. |
| RG-CMP-05 | Les secrets ne vont que dans le `.env` du client (0600), jamais dans `compose.yml`. |
| RG-CMP-06 | Un test échoue si une variable lue par l'application est oubliée par le gabarit. |

## Critères d'acceptation

- [x] `docker compose config` accepte le rendu de l'exemple et d'une fiche maximale.
- [ ] Deux clients fictifs tournent sur la même VM, référentiels distincts (essai du porteur).
