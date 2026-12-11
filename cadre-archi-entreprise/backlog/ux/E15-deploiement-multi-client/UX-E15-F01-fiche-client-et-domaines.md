# UX-E15-F01 · Fiche client et domaines autorisés

**Epic** : UX-E15 · Déploiement multi-client  
**Périmètre** : `infrastructure/spawner` (descripteur)  
**LLD** : `docs/lld/deploiement-multi-client.md` § 2.1, § 2.4 bis  
**État** : développée (lot L1), non éprouvée sur une VM

## Story

En tant qu'opérateur, je veux décrire un client en une seule fiche, sans secret, pour que tout son déploiement en découle.

## Règles

| RG | Règle |
| --- | --- |
| RG-CLI-01 | Une fiche `client.yaml` par client, validée par un schéma : code (`^[a-z0-9-]{2,30}$`, unique), nom, version, URL, fuseau, langue, IdP, offre, données de départ, ressources, topologie Kubernetes, état. |
| RG-CLI-02 | La fiche ne contient **aucun secret** : les secrets sont à part, chiffrés (SOPS). |
| RG-CLI-03 | Au moins un **domaine de messagerie autorisé** ; un domaine (ou un de ses sous-domaines) n'appartient qu'à un client ; les messageries grand public sont refusées. |
| RG-CLI-04 | Les domaines se règlent **dans le hub, par l'opérateur seulement** (D-E15-6). |

## Critères d'acceptation

- [x] Une fiche valide est acceptée ; un code invalide, un domaine gmail.com, un domaine déjà pris sont refusés avec un code neutre.
- [x] Un domaine IDN est comparé en punycode, sans casse.
- [ ] Vérifié par le porteur sur sa VM.
