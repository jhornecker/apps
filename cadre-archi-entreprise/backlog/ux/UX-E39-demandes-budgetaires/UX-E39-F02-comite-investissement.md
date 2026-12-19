# UX-E39-F02 · Comité d'investissement : sujets admis et liste des demandes

**Epic** : UX-E39
**LLD** : `docs/lld/demandes-budgetaires.md` (§ 2.6, 2.7, étapes D1, D3, D4)

## Story

En tant qu'architecte, je veux inscrire à une séance du comité d'investissement des demandes budgétaires et des portes A ou B, et seulement elles, pour que la séance ne traite que ses sujets.

## Règles

| RG | Règle |
| --- | --- |
| RG-DBU-10 | Sujets admis : comité d'investissement = demandes et portes A/B ; revue d'architecture = avis et ADR ; refus `sujet_non_admis`. |
| RG-DBU-11 | Catégorie de point `demande_budgetaire`, calculée. |
| RG-DBU-12 | « Retirer » un point : `desinscrireDecision` (séance ni tenue ni close, point sans issue). |
| RG-DBU-13 | Lecture de la séance servie : lignes, total, enveloppe restante par portefeuille et par nature, gestes. Rien n'est sommé par le front. |
| RG-DBU-14 | Seules les demandes dont l'utilisateur voit l'initiative sont listées et comptées. |

## Critères d'acceptation

- [ ] Séance et fenêtre d'inscription conformes aux PNG `invest-01` et `invest-02`.
- [ ] Un arbitrage ordinaire ne peut pas être inscrit au comité d'investissement.

## Tests

Use case : inscription admise et refusée, retrait, filtre de visibilité. Requête : total et enveloppe restante.
