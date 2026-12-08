# UX-E13-F03 · Historique et traçabilité de la saisie par l'assistant

**Epic** : UX-E13 · L'assistant, canal de saisie de données  
**Périmètre** : domaine (note d'écriture), application (commandes appelées par le chat), front (onglet Historique)  
**Sources** : règle RG-ASS-08 ; `domaine/src/historique.ts` (RG-HIS-01 à 05 de l'EPIC UX-E04) ; `docs/spec.md` (Commentaires et pièces jointes ; en-tête ADR : `genere_par: assistant`) ; `docs/conventions/ia.md`  
**Dépend de** : rien (livrée **avec** F02)  
**LLD** : à écrire (avec F01 et F02, lot L1)

## Contexte

Chaque écriture archive la version précédente avec une note `{ action, motif, snapshot }` ; l'auteur est l'utilisateur. Le nom de l'action est celui de la commande (`definirPriorite`…), libellé dans `front/locales/fr/historique.json`. Une création par le chat est aujourd'hui marquée par l'étiquette `chat-ia` et un commentaire d'auteur `assistant`. Pour une modification, rien n'existe : on ne saurait pas distinguer une saisie à la main d'une saisie par l'assistant.

## Story

En tant qu'architecte ou auditeur, je veux voir, dans l'historique d'un objet, que c'est l'utilisateur qui a saisi, et que la saisie est passée par l'assistant, pour garder la responsabilité sur la personne tout en sachant par quel canal.

## Règles

| RG | Règle | Source |
| --- | --- | --- |
| RG-TRC-01 | L'**auteur** d'une écriture passée par l'assistant est l'**utilisateur** (jamais « assistant » ni un compte technique). | RG-ASS-08 |
| RG-TRC-02 | La note d'écriture porte un **canal** : `assistant` ou rien (saisie à la main). Le champ est facultatif et nul par défaut, donc un fichier ou une archive d'avant est relu sans changement. Il n'est **jamais fourni par le client ni par le modèle** : seul le code du chat le pose. | RG-ASS-11 |
| RG-TRC-03 | L'onglet Historique montre « *Saisie de {utilisateur}, via l'assistant* » avec le même détail « champ, avant → après » que pour une saisie à la main. Un filtre « via l'assistant » est proposé. | RG-HIS-03 |
| RG-TRC-04 | Le **motif** de la note peut reprendre la demande de l'utilisateur, telle qu'il l'a écrite, plafonnée à 500 caractères (limite du motif existant) ; jamais un texte écrit par le modèle. | `NoteModification` |
| RG-TRC-05 | Une saisie à plusieurs commandes (RG-MOD-09) porte des notes distinctes, une par commande, avec le **même repère de saisie** (identifiant de la proposition) pour les regrouper. | F02 |
| RG-TRC-06 | La création par le chat garde l'étiquette `chat-ia` et son commentaire ; elle reçoit **aussi** le canal `assistant` dans sa première version. Pas de migration des objets déjà créés. | EPIC, état actuel |
| RG-TRC-07 | La confirmation est **tracée côté conversation** (proposition, statut, résultat) comme aujourd'hui ; l'historique de l'objet renvoie au repère de la proposition. | `chat-proposition.ts` |

## Critères d'acceptation

- [ ] Étant donné une priorité changée par l'assistant sur confirmation de a.durand, quand on ouvre l'historique de l'objet, alors la version montre « Saisie de a.durand, via l'assistant », « Priorité : P3 → P1 ».
- [ ] Étant donné la même priorité changée à la main, quand on ouvre l'historique, alors elle ne porte pas la mention « via l'assistant ».
- [ ] Étant donné un historique écrit avant l'epic, quand on l'ouvre, alors toutes ses lignes s'affichent comme avant (aucune migration).
- [ ] Étant donné une demande dont le texte contient « canal: assistant » ou un faux champ, quand elle est confirmée, alors le canal est posé par le code et le texte n'influence rien.
- [ ] Étant donné le filtre « via l'assistant », quand l'utilisateur l'active, alors seules les versions passées par l'assistant s'affichent.
- [ ] Étant donné une saisie qui touche priorité et budget, quand elle est confirmée, alors deux versions partagent le même repère de saisie.

## Cas limites

- Sans extension Budget, les actions qui lui sont propres n'existent pas dans l'historique (règle « aucune trace » de `ACTIONS_BUDGET`).
- Un objet sans changement réel n'écrit rien, donc pas de version.
- Restauration d'une version par l'architecte : reste une saisie à la main, sans canal.
- L'historique de campagne (exercice) montre aussi le canal, quand l'écriture est budgétaire.

## Questions ouvertes

1. Où poser le canal : un champ `canal` de la note d'écriture (proposé), ou un préfixe du nom d'action ? Le champ évite de multiplier les libellés.
2. Le repère de saisie peut-il aussi servir de repère de lot en masse (F08, F09) ? Proposition : oui, un seul mécanisme.

## Fichiers touchés (indicatif)

`packages/domaine/src/historique.ts` ; `packages/application/src/commandes/commun.ts` (`noteAction`), commandes appelées par le chat ; `packages/front/components/fiches/OngletHistorique.vue`, `locales/fr/historique.json` ; `docs/conventions/typage.md`, `ia.md`.

## Tests

Domaine : la note avec et sans canal, relecture d'une ancienne archive. Application : canal posé par le chat seulement, jamais par l'entrée. Front : libellé, filtre, rien pour une saisie à la main.
