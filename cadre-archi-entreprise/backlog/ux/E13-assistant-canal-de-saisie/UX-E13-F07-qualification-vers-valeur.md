# UX-E13-F07 · Qualification vers Valeur

**Epic** : UX-E13 · L'assistant, canal de saisie de données  
**Périmètre** : application (usage du modèle, outil du chat), front (fiche initiative)  
**Sources** : capacité C3 ; règles RG-ASS-01, 05 à 08 ; `domaine/src/objets/initiative.ts` (`QUESTIONS_QUALIFICATION`, `Valeur`) ; `domaine/src/priorisation.ts` (axes de valeur, taille) ; `front/locales/fr/valeur.json` ; `docs/spec.md` (Initiatives : qualification en 10 questions)  
**Dépend de** : F06  
**LLD** : à écrire (avec F06, lot L3)

## Contexte

La fiche d'une initiative a un onglet **Qualification** (dix questions : enjeu, sponsor, nature, périmètre, données, utilisateurs, réalisation, intégrations, contraintes, durée de vie) et un onglet **Valeur** (quatre notes sur 5 : valeur métier, urgence, réduction de risque, effet de levier ; la **taille** du WSJF ; la nature et la description de la valeur attendue). Les deux sont saisis séparément, alors que les réponses de la Qualification disent déjà beaucoup de la valeur. Le porteur veut que le premier alimente le second.

## Story

En tant que porteur ou architecte, je veux que l'assistant lise les réponses de la Qualification et me propose les notes de l'onglet Valeur, pour ne pas ressaisir ce que j'ai déjà dit.

## Règles

| RG | Règle | Source |
| --- | --- | --- |
| RG-Q2V-01 | La **source** est la fiche elle-même : les réponses de la Qualification de l'initiative (celles **validées** par un humain ; les non validées sont lues mais signalées). Aucun document n'est nécessaire. | `initiative.ts`, `Reponse.valide` |
| RG-Q2V-02 | Cible : les champs de l'onglet Valeur modifiables par l'utilisateur (`noterValeur`, `noterWsjf` ; nature et description de la valeur attendue). La **priorité** n'en fait pas partie : elle reste un geste d'arbitrage. | RG-ASS-01 |
| RG-Q2V-03 | Chaque note proposée est **justifiée** par la ou les réponses de la Qualification qui la fondent (citées dans la carte). Une note sans appui dans les réponses n'est pas proposée. | F06 RG-SRC-04, RG-SRC-05 |
| RG-Q2V-04 | Les notes déjà saisies **ne sont jamais écrasées sans que la carte l'affiche** (avant → après) ; une note effacée n'est pas proposée. | F06 RG-SRC-06 |
| RG-Q2V-05 | Même circuit que F02 : reformulation (« Je renseigne la valeur de INI-001 : métier 4, urgence 3… »), « oui », droits (`noterValeur` : architecte et porteur, initiative non finale), trace « via l'assistant » avec la mention de la source « réponses de la Qualification ». | RG-ASS-06, 08 |
| RG-Q2V-06 | Les **notes proposées sont des propositions** : le score WSJF reste calculé par le code, jamais saisi ni proposé par le modèle. | `priorisation.ts` |
| RG-Q2V-07 | Le geste est proposé **sur la fiche** (bouton « Remplir la valeur avec l'assistant », qui ouvre le panneau avec la demande prête) **et** disponible par une phrase (« remplis la valeur d'après la qualification »). | RG-ASS-03 |
| RG-Q2V-08 | **Niveau de modèle** : `analyse`, comme `qualification`. | EPIC, choix du modèle |
| RG-Q2V-09 | Le sens inverse (la Valeur alimente la Qualification) n'existe pas. | — |

## Critères d'acceptation

- [ ] Étant donné INI-001 avec neuf réponses validées sur dix, quand l'utilisateur demande « remplis la valeur d'après la qualification », alors la carte propose des notes avec les réponses qui les justifient, et signale la réponse non validée si elle a servi.
- [ ] Étant donné cette carte, quand l'utilisateur dit « oui », alors `noterValeur` est appelée et l'onglet Valeur affiche les notes.
- [ ] Étant donné une urgence déjà notée 5 et une proposition à 3, quand la carte s'affiche, alors « Urgence : 5 → 3 » est visible et la différence est mise en évidence.
- [ ] Étant donné une Qualification vide, quand l'utilisateur fait la demande, alors l'assistant répond qu'il n'a rien à partir de quoi remplir et propose de répondre à la Qualification.
- [ ] Étant donné un porteur sur sa propre initiative en instruction, quand il fait la demande, alors elle aboutit ; sur une initiative close, elle est refusée (statut final).
- [ ] Étant donné la demande, quand le modèle propose un score WSJF ou une priorité, alors ce champ est rejeté par le code.

## Cas limites

- Réponses contradictoires : le modèle ne tranche pas ; question à l'utilisateur.
- Réponses en texte très court (« oui », « n/a ») : pas d'appui, aucune note proposée.
- Extension absente : sans taille WSJF ni capacité, seuls les champs existants sont proposés.
- Mode dégradé : le bouton de la fiche est grisé avec la raison `assistant_inactif`.

## Questions ouvertes

1. Les notes sont-elles proposées sur 5 d'après une grille écrite (ex. « utilisateurs > 1 000 » donne 4), ou d'après le jugement du modèle ? Proposition : jugement du modèle, **toujours justifié par une citation**, sans grille.
2. Faut-il aussi proposer la nature de la valeur (`gain_financier`, `risque_reduit`…) ? Proposition : oui, liste fixe, F04 s'applique.

## Fichiers touchés (indicatif)

`packages/application/src/ports/assistant.ts`, prompt versionné, `chat/outils-source.ts` ; `packages/front/components/fiches/OngletQualification.vue`, `CarteValeur.vue` ; `docs/conventions/ia.md`.

## Tests

Application : appui obligatoire pour chaque note, notes non écrasées sans affichage, champ interdit (score, priorité). Front : bouton, carte, état grisé.
