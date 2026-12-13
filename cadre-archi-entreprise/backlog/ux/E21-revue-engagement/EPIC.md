# UX-E21 · Revue d'engagement : portes A, B et revues intermédiaires

> **Demandé par le porteur le 13 décembre 2026** (revue d'usabilité). Étape actuelle : **LLD écrite** (`docs/lld/revue-engagement.md`), corrigée par les décisions du porteur du 13 décembre à 20 h 04 (D17 à D20) ; toutes les questions tranchées (21 h 02). Aucun PNG, aucune maquette, aucun code.

**Constat** : le budget s'engage par trimestre (campagnes de période), alors que la gouvernance ne valide qu'une fois, aux portes A et B de l'initiative. Rien ne permet de repasser en comité en cours de projet pour demander plus ou faire arbitrer.

**Méthode** : pas d'ADR, décisions écrites ici ; LLD Opus d'abord (changement de fond), puis PNG et maquette validés par le porteur, puis serveur.

## Décisions du porteur (13 décembre 2026)

| N° | Sujet | Décision |
| --- | --- | --- |
| D1 | Objet | Un seul objet « revue d'engagement », trois types : **A** (cadrage, l'actuelle porte A), **B** (lancement de la réalisation, l'actuelle porte B), **Intermédiaire** (en cours de projet, pour redemander du budget ou un autre motif, répétable). |
| D2 | Périmètre | Une revue B ou intermédiaire porte l'initiative entière ou une liste de lots (D18). |
| D3 | Déclencheurs | ~~Chaque trimestre, à chaque lot, ou à la demande~~ : remplacé par D17 (aucune revue imposée). |
| D4 | Séance | La revue se passe en séance (comités d'investissement) ; sa date est choisie parmi les séances. |
| D5 | Porte non passée | Une initiative « En réalisation » qui n'a pas passé une porte voit cette porte grisée, sans statut, sans alerte. |
| D7 | Comité | « Comité d'investissement » : comité à part (nouveau type d'instance), qui passe les portes A, B et les revues intermédiaires. |
| D6 | Attendus | Cochés automatiquement à partir des données. Architecture = avis favorable de la Design Authority. Chiffrage automatique avec l'indication « macro » ou « ferme ». Cadrage détaillé à la main. |
| D17 | Aucune revue imposée | Tant que le plan roule, rien n'est demandé ; revue intermédiaire seulement pour obtenir plus (budget, lots, durée) ou faire arbitrer. Ni rythme, ni revue attendue, ni alerte de période. |
| D18 | Une porte B, n intermédiaires | Une porte A et une porte B par initiative, n revues intermédiaires. La porte B peut valider les lots L1 et L2 ; il faut repasser pour le lot L3. |
| D19 | Budget | Le budget demandé en comité est un budget proposé ; validé, il devient le budget du projet (écrit à l'acceptation). Réduire ou suspendre remettent à jour le budget du projet. La porte B engage une durée. Avant la B, le chiffrage n'est que « macro ». |
| D20 | Instantané | Les revues passées sont figées. |
| D22 | Lot hors périmètre | Signal orange, jamais bloquant. |
| D23 | Refus | Une demande refusée ne stoppe pas le projet (issue « refusé », distincte d'« arrêter »). |
| D24 | Périmètre | N'importe quel ensemble de lots, ou toute l'initiative ; seul ce qui est dedans est engagé. |
| D21 | Volet budget | La validation d'une revue montre budget avant, demande, budget après, validé ou KO. |

## Questions au porteur (LLD § 7)

- Q1 : **tranchée le 13 décembre 2026** : confirmer, réduire, suspendre (nouvel état « suspendue »), arrêter ; réduire et suspendre remettent à jour le budget du projet (D19).
- Q2 : **tranchée le 13 décembre 2026** : la revue intermédiaire demande un montant (requis) ; la durée est facultative.
- Q3 : tranchée puis **remplacée par D17** (aucun rythme).
- Q4 : tranchée puis **remplacée par D17** (rien n'est attendu) ; les gens choisissent la séance.
- Q6 : **tranchée le 13 décembre 2026** : pas de conversion, seeds et jeu réécrits.
- Q7 : **tranchée le 13 décembre 2026** : revue intermédiaire seulement pour un projet lancé.
- Q8 : **tranchée le 13 décembre 2026** : « Porte A », « Porte B », « Revue intermédiaire » ; ensemble « Revue d'engagement ».
- Q9a : **tranchée le 13 décembre 2026** : avis « avec réserves » = attendu partiel, que l'architecte peut forcer avec un motif.
- Q9b : **tranchée le 13 décembre 2026** : « Comité d'investissement » = comité à part (nouveau type d'instance), qui passe porte A, porte B et revues intermédiaires.
- Q5 : **tranchée le 13 décembre 2026** (20 h 04) : une porte B, n intermédiaires ; périmètre initiative ou lots (D18).
- Q10 : **tranchée le 13 décembre 2026** (21 h 02) : périmètre = n'importe quel ensemble de lots ou toute l'initiative ; seul ce qui est dedans est engagé (D24).
- T1 : **tranchée le 13 décembre 2026** (21 h 02) : issue « refusé », le projet continue (D23).
- Q11 : **tranchée le 13 décembre 2026** (21 h 02) : signal orange sans bloquer (D22).

## Features

| Feature | Contenu |
| --- | --- |
| F01 | Revue d'engagement : modèle commun, portes A et B converties |
| F02 | Préparer une revue en séance |
| F03 | Attendus cochés automatiquement |
| F04 | Revue intermédiaire et budget du projet |
| F05 | Périmètre de la revue (initiative ou lots) |

## Lotissement

| Lot | Features | Contenu | État |
| --- | --- | --- | --- |
| L0 | — | LLD Opus (`docs/lld/revue-engagement.md`), relecture de cohérence intégrée | écrite le 13 décembre 2026, corrigée le 13 décembre 2026 (20 h 04) |
| L1 | F01 à F05 | PNG puis maquette Vue (sur la fiche initiative UX-E20) | après les réponses |
| L2 | F01, F03, F05 | Domaine, seeds réécrits, attendus dérivés, périmètre | après validation de la maquette |
| L3 | F02, F04 | Commandes, API, effets des issues | après L2 |
| L4 | F05 | Alerte de lot hors périmètre (D22), Flash, relecture Opus | après L3 |
