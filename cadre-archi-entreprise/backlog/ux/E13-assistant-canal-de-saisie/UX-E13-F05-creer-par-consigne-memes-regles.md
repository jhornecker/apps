# UX-E13-F05 · Créer par consigne avec les mêmes règles

**Epic** : UX-E13 · L'assistant, canal de saisie de données  
**Périmètre** : application (création du chat), front (carte de création)  
**Sources** : capacité C1 ; règles RG-ASS-01, 03, 05, 06, 07, 08, 09 ; `application/src/chat/creation.ts`, `outils-creation.ts`, `commandes/chat-proposition.ts`  
**Dépend de** : F01, F02, F04  
**LLD** : à écrire (avec F04, lot L2)

## Contexte

La création par le chat existe et marche : 9 types, proposition (`proposer_creation`), carte de synthèse (`CarteSynthese.vue`), confirmation par l'humain, statut posé par le code, étiquette `chat-ia`. Elle ne suit pourtant pas les règles de la modification : pas de contexte (une capacité ne se rattache pas d'elle-même à la capacité affichée), une carte qui liste tous les champs avec un bouton « Modifier » (un formulaire), pas de phrase de reformulation, pas d'alerte propre à l'écran, pas de correspondance des valeurs inconnues. Le porteur veut **une seule façon de faire** pour créer, modifier et remplir.

## Story

En tant qu'architecte ou porteur, je veux créer un objet par une phrase (« crée une NC grave sur INI-004 contre REG-INT-03 »), vérifier la reformulation, répondre « oui », avec la même expérience que pour une modification.

## Règles

| RG | Règle | Source |
| --- | --- | --- |
| RG-CRE-01 | Les **neuf types** actuels restent créables (règle, enjeu, capacité, gap, application, initiative, décision, revue, non-conformité), avec leurs champs en liste blanche et leur statut posé par le code. Exercice, technologie et évaluation restent refusés. | EPIC, état actuel |
| RG-CRE-02 | Le **contexte** (F01) sert de défaut : sur la fiche d'une initiative, « crée une NC » rattache la NC à cette initiative (`concerne`) ; sur la fiche d'une capacité, « ajoute une sous-capacité » la met sous elle ; sur une liste filtrée par portefeuille, la nouvelle initiative reçoit ce portefeuille. Un objet nommé dans la phrase l'emporte. | RG-ASS-03 |
| RG-CRE-03 | **Reformulation en phrase** avant la carte : « Je crée l'initiative *Portail revendeurs* (évolution), portefeuille Digital, porteur m.martin. Je confirme ? ». La carte garde le détail (champs, liens, valeurs posées par le système, avertissements). | RG-ASS-06 |
| RG-CRE-04 | **Après le « oui », c'est fini** : pas de formulaire. Le geste « Modifier » de la carte de création est **retiré** de la voie principale ; pour changer un champ, l'utilisateur le dit au chat (« Corriger »). *(Décision par défaut ; question 1.)* | RG-ASS-06 |
| RG-CRE-05 | **Alertes comme l'écran** : titre déjà existant (avertissement existant `titre_existant`, avec l'identifiant du doublon probable), valeur à valider, et, pour une initiative, l'alerte de plafond de P1 si une priorité est donnée. | RG-ASS-07 |
| RG-CRE-06 | **Valeurs sans correspondance** : même règle que F04 (créer la valeur ou choisir une existante ; la plus proche pour une liste fixe). | RG-ASS-09 |
| RG-CRE-07 | **Droits** : le rôle de la commande de création est vérifié à la proposition et à la confirmation (inchangé) ; le porteur ne crée que des initiatives (spec : « Porteur : créer une initiative »). | RG-ASS-01, spec Rôles |
| RG-CRE-08 | **Trace** : création marquée `chat-ia` et commentaire (inchangé) **plus** le canal de F03 dans la première version. | RG-ASS-08 |
| RG-CRE-09 | Les **liens** et **pièces jointes** gardent leur fonctionnement actuel (liens validés par `lienGerable` ; documents du chat joints à la confirmation). | `creation.ts` |
| RG-CRE-10 | Plusieurs objets liés dans une même demande (`#o1`, `#o2`) : une seule reformulation, un seul « oui », 10 objets au plus. | `limites.ts` |

## Critères d'acceptation

- [ ] Étant donné la fiche INI-004 ouverte, quand l'utilisateur écrit « crée une NC grave contre REG-INT-03, source revue », alors la reformulation nomme INI-004 comme objet concerné et la carte montre le lien `concerne`.
- [ ] Étant donné une demande de création complète, quand l'assistant la reformule, alors la phrase de reformulation précède la carte et rien n'est écrit avant le « oui ».
- [ ] Étant donné un titre déjà utilisé par un objet du même type, quand la carte s'affiche, alors l'avertissement cite l'identifiant du doublon probable et le « oui » reste possible.
- [ ] Étant donné un porteur, quand il demande de créer une règle, alors la demande est refusée avec la raison (rôle), sans carte.
- [ ] Étant donné la liste Initiatives filtrée sur le portefeuille Finance, quand l'utilisateur écrit « crée l'initiative Refonte de la paie », alors la carte propose le portefeuille Finance.
- [ ] Étant donné une valeur de criticité inconnue, quand la carte se prépare, alors F04 s'applique (la plus proche, avec question).
- [ ] Étant donné une création confirmée, quand on ouvre l'historique, alors la première version porte le canal « via l'assistant » et l'étiquette `chat-ia` est posée.

## Cas limites

- Champs obligatoires manquants : une question à la fois (inchangé) ; l'assistant ne propose pas tant qu'ils manquent.
- Parent d'une capacité de mauvais niveau : refus `parent_niveau` dit en clair.
- Référence circulaire entre objets proposés : refus `reference_circulaire`.
- Proposition expirée (30 minutes) ou remplacée : le « oui » est refusé, l'assistant propose de reformuler.
- Mode dégradé : outils non offerts ; création à la main inchangée.
- Type « adr » demandé sans l'extension Architecture : `decision` de type `adr` indisponible, refus dit en clair.

## Questions ouvertes

1. Retire-t-on le bouton « Modifier » (formulaire) de la carte de création, ou le garde-t-on comme voie secondaire ? Proposition : retiré (RG-CRE-04).
2. Création en masse (« crée ces 20 applications ») : F09 (source) ou une proposition à plus de 10 objets ? À trancher en F09.

## Fichiers touchés (indicatif)

`packages/application/src/chat/creation.ts`, `outils-creation.ts`, `contexte.ts` ; `packages/front/components/chat/CarteSynthese.vue` ; `docs/conventions/ia.md`.

## Tests

Application : défauts tirés du contexte, reformulation, droits, doublon. Front : carte sans formulaire, « Corriger ».
