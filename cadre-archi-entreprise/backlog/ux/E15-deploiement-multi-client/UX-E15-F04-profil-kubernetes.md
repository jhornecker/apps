# UX-E15-F04 · Profil Kubernetes (chart Helm, un pod ou trois)

**Epic** : UX-E15 · **Périmètre** : `infrastructure/k8s/cadre`, pilote `kubernetes` du spawner · **LLD** : § 2.3 · **État** : développée (L2), non éprouvée sur un cluster

## Story

En tant qu'opérateur, je veux déployer un client sur Kubernetes avec Helm, en choisissant par client un pod unique ou un pod par brique.

## Règles

| RG | Règle |
| --- | --- |
| RG-K8S-01 | `topologie: separee` (défaut, front, api, rendu dans des pods distincts) ou `groupee` (un pod, appels par localhost). |
| RG-K8S-02 | API à un réplica, `Recreate`, PVC ReadWriteOnce : un seul écrivain du référentiel. |
| RG-K8S-03 | Un namespace par client ; NetworkPolicy en refus par défaut ; le rendu n'a aucune sortie en `separee` (il la perd en `groupee`, signalé). |
| RG-K8S-04 | Durcissement de chaque conteneur (non root, système de fichiers en lecture seule, aucune capacité, seccomp). |
| RG-K8S-05 | Secrets dans un Secret Kubernetes, envoyé par l'entrée standard, jamais écrits en clair sur disque. |

## Critères d'acceptation

- [x] `helm lint --strict` et `kubeconform -strict` verts dans les deux topologies.
- [ ] Essai sur kind avec un CNI qui applique les NetworkPolicy (Calico).
