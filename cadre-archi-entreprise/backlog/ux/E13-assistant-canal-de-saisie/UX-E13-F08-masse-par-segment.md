# UX-E13-F08 · Mise à jour en masse par segment

**Epic** : UX-E13 · L'assistant, canal de saisie de données  
**Périmètre** : application (segment, aperçu, application), API, front (tableau avant / après)  
**Sources** : capacité C4 ; règles RG-ASS-01, 03, 05 à 11 ; `application/src/commandes/importer-collecte.ts` (aperçu, application par paquets, compte rendu par ligne) ; `chat/collecte.ts`  
**Dépend de** : F01, F02, F03, F04  
**LLD** : [UX-E13-L4-LLD](UX-E13-L4-LLD.md)

## Contexte

Aujourd'hui, changer une valeur sur plusieurs objets se fait un par un, ou par un classeur de collecte (gabarit imposé, identifiants exacts, priorité exclue, architecte seulement). Le porteur veut dire : « mets la priorité P2 à toutes les initiatives de ce portefeuille », « les budgets de toutes les initiatives du portefeuille Dépôts : +10 % ». Le **segment** vient de ce qui est affiché (F01) ou de ce que l'utilisateur décrit.

## Story

En tant qu'architecte ou porteur, je veux appliquer une même modification à tous les objets d'un filtre ou d'une liste, après avoir vu **objet par objet** ce qui change.

## Règles

| RG | Règle | Source |
| --- | --- | --- |
| RG-SEG-01 | Un **segment** = un type d'objet et un filtre (statut, colonnes, portefeuille, recherche), ou la liste affichée avec ses filtres (F01), ou une liste d'identifiants donnée par l'utilisateur. Le code **résout le segment** et en donne le nombre ; le modèle ne liste jamais les objets. | RG-ASS-03, RG-ASS-11 |
| RG-SEG-02 | La consigne est **une modification type** appliquée à chaque objet : une valeur fixe (« priorité P2 »), ou une règle simple calculée par le code (« +10 % sur le capex », « décale d'un trimestre »). Une règle de calcul est **dite en clair** dans la reformulation. | RG-ASS-06 |
| RG-SEG-03 | **Reformulation en tableau** avant / après, **objet par objet**, avec un **total** (« 12 initiatives, 9 modifiées, 2 inchangées, 1 refusée »). Les lignes inchangées et refusées sont **visibles** (avec la raison), pas seulement comptées. | RG-ASS-10 |
| RG-SEG-04 | **Droits ligne par ligne** : une ligne que l'utilisateur ne pourrait pas modifier à la main (rôle sur l'objet, statut final, exercice clos) est **refusée** avec la raison. Le segment n'élargit aucun droit. | RG-ASS-01 |
| RG-SEG-05 | **Décision par défaut** : on applique les lignes valides et on liste les refusées. Un « oui » unique pour tout le tableau ; pas de « oui » par ligne. | RG-ASS-10, P4 |
| RG-SEG-06 | **Alertes** : celles de l'écran, **agrégées** (« le plafond de P1 est dépassé de 3 pour Digital après cette mise à jour »), calculées sur l'état **après** application complète, pas ligne à ligne. Sans blocage. | RG-ASS-07 |
| RG-SEG-07 | **Application** : chaque ligne passe par **la même commande** que la saisie à la main, sous le verrou habituel, et laisse sa propre version d'historique avec le canal « via l'assistant » et un **repère de saisie** commun (F03). L'application est **réentrante** : relancer la même saisie ne fait rien de plus (lignes déjà à la valeur : « inchangé »). | `importer-collecte.ts` |
| RG-SEG-08 | **Plafond** : 2 000 lignes par défaut (celui de la collecte) ; au-delà, refus avec le nombre et invitation à affiner le filtre. L'application enregistre le compte rendu **par paquets** pour qu'une relecture le montre en cours. | `importer-collecte.ts` |
| RG-SEG-09 | **Ambiguïté** : « les budgets » ne veut pas dire un seul champ (capex, opex, run) ; l'assistant pose la question (RG-ASS-05, ambiguïtés du catalogue F02). | RG-ASS-05 |
| RG-SEG-10 | **Valeur sans correspondance** : F04, **regroupée par valeur** pour tout le segment. | RG-ASS-09 |
| RG-SEG-11 | **Segment qui bouge** : si la liste change entre l'aperçu et le « oui » (objet ajouté, filtre modifié), le « oui » s'applique **à la liste de l'aperçu** (identifiants figés dans la proposition), jamais à une liste recalculée. Un objet modifié entre-temps par un tiers est refusé (empreinte). | RG-MOD-12 |
| RG-SEG-12 | **Niveau de modèle** : `orchestration` pour comprendre la demande ; aucune ligne n'est lue par le modèle. | EPIC, choix du modèle |

## Critères d'acceptation

- [ ] Étant donné la liste Initiatives filtrée sur le portefeuille Digital (12 lignes) et la demande « passe toutes les priorités à P2 », quand l'assistant répond, alors il montre un tableau avec les 12 initiatives (avant → après), un total, et rien n'est écrit.
- [ ] Étant donné ce tableau, quand l'utilisateur dit « oui », alors les lignes valides sont écrites, chacune par `definirPriorite`, et un résumé liste ce qui a été fait et ce qui a été refusé.
- [ ] Étant donné une initiative close dans le segment, quand le tableau se prépare, alors elle apparaît « refusée : statut final », et les autres sont appliquées.
- [ ] Étant donné un porteur dont deux initiatives sur douze sont à lui, quand il demande une modification de masse, alors seules ces deux lignes sont valides, les dix autres refusées avec la raison « rôle ».
- [ ] Étant donné « les budgets de toutes les initiatives du portefeuille Dépôts », quand le champ est ambigu, alors l'assistant demande lequel (capex, opex, run) avant de calculer.
- [ ] Étant donné une modification qui fait dépasser le plafond de P1, quand le tableau est montré, alors l'alerte agrégée figure en tête, et le « oui » reste possible.
- [ ] Étant donné un segment de 2 500 lignes, quand l'utilisateur demande la mise à jour, alors elle est refusée avec le nombre et l'invitation à filtrer.
- [ ] Étant donné la même demande confirmée deux fois, quand la seconde est appliquée, alors aucune ligne n'est réécrite (« inchangé »).
- [ ] Étant donné un segment dont une ligne a été modifiée par un collègue entre l'aperçu et le « oui », quand la saisie est appliquée, alors cette ligne est refusée (conflit) et listée.

## Cas limites

- Segment vide : l'assistant le dit, aucune carte.
- Une seule ligne : le cas devient celui de F02 (une carte simple).
- Application interrompue au milieu (panne) : les lignes déjà écrites sont dites, la proposition passe en échec avec le compte des lignes traitées ; relancer est sans risque (RG-SEG-07).
- Segment de plus de 100 lignes : le tableau est paginé à l'écran ; le total et les refus restent en tête.
- Extension Budget inactive : les champs de budget n'existent pas dans la consigne.
- Changement de statut en masse : mention en clair (P1 de l'EPIC), même confirmation.
- Mode dégradé : outil non offert ; la saisie à la main reste entière.

## Questions ouvertes

1. Plafond par type d'opération : 2 000 lignes partout, ou moins pour la création ? (question 7 de l'EPIC)
2. Peut-on appliquer **en deux temps** (« applique d'abord les 9 valides ») ? Proposition : non, un seul « oui » ; l'utilisateur affine le filtre sinon.
3. Annuler la saisie en bloc : idée notée, question 8 de l'EPIC.

## Fichiers touchés (indicatif)

`packages/application/src/chat/outils-masse.ts`, `commandes/chat-proposition.ts` (exécution par lignes, paquets), `commandes/importer-collecte.ts` (modèle de compte rendu à réutiliser, sans le modifier) ; `packages/front/components/chat/` (tableau avant / après, pagination) ; `docs/conventions/ia.md`.

## Tests

Application : segment résolu par le code, droits ligne par ligne, réentrance, plafond, empreintes, alerte agrégée. Front : tableau, totaux, refusées visibles, accessibilité du tableau.
