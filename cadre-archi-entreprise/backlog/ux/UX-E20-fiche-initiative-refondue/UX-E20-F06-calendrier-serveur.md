# UX-E20-F06 · Calendrier calculé par le serveur

**Epic** : UX-E20 · **Périmètre** : domaine, application, API · **LLD** : `docs/lld/fiche-initiative-serveur.md` § 2.1, 2.2, 2.6 · **PNG** : 02, onglet-3

## Story

En tant que porteur, je saisis le calendrier une seule fois (début ou fin, durée, ou fin et budget) et Cadre calcule le reste.

## Règles

| RG-CAL-01 | Début + durée → fin = début + durée − 1. |
| RG-CAL-02 | Fin + durée → début = fin − durée + 1. |
| RG-CAL-03 | Fin sans durée → durée = ⌈ coût de build ÷ coût trimestriel de l'équipe ⌉ ; sans équipe, la durée est requise (coût trimestriel = coût ÷ durée). |
| RG-CAL-04 | Début introuvable : refus `calendrier_incomplet` avec ce qui manque (`duree`, `cout_build`, `cout_equipe`). |
| RG-CAL-05 | Durée calculée hors de 1 à 40 : refus `duree_hors_bornes`. |
| RG-CAL-06 | Écrit `demarrage` si l'initiative est datée, sinon `dateSouhaitee` ; et `dureeTrimestres`. L'échéance saisie disparaît. |

## Critères d'acceptation

- [ ] `PATCH /initiatives/{id}/calendrier` et `GET /initiatives/{id}/calendrier/apercu` au format cible, droits vérifiés par le serveur.
- [ ] Les trois cas donnent le bon résultat ; le cas sans début est refusé avec un message qui dit ce qui manque.
- [ ] Formulaire et onglet Planning et budget appellent la même opération ; le front ne calcule plus rien.
