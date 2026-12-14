# UX-E22-F04 · Mise en page proposée par l'IA

**Epic** : UX-E22 · **Périmètre** : application, API, prompt · **LLD** : § 2.5 · **PNG** : 05

## Story

En tant qu'architecte, je demande à l'assistant de ranger mon schéma, je vois sa proposition et je l'applique ou la refuse.

## Règles

| RG-GRA-30 | `POST …/propose-layout` (`proposerMiseEnPageSchema`), architecte, n'écrit rien, limité à 10 par minute. |
| RG-GRA-31 | Le modèle reçoit boîtes (clé, type, nom), flux (départ, arrivée) et la consigne libre (500 caractères), et rend seulement des positions et une explication (400). |
| RG-GRA-32 | Sortie refusée entière si une clé manque ou est en trop, si une position sort des bornes ou si deux boîtes se chevauchent. |
| RG-GRA-33 | Sans assistant : mise en page classique, `degrade: true`. « Autre proposition » renvoie la précédente pour en obtenir une différente. |

## Critères d'acceptation

- [ ] Tests avec assistant factice : sortie valide, clé en trop, chevauchement, indisponible.
- [ ] Appliquer puis Enregistrer écrit par `enregistrerSchema` ; Refuser ne laisse aucune trace.
