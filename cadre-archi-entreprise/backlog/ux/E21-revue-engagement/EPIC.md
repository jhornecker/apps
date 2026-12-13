# UX-E21 · Revue d'engagement : portes A, B et revues intermédiaires

> **Demandé par le porteur le 13 décembre 2026** (revue d'usabilité). Étape actuelle : **LLD écrite** (`docs/lld/revue-engagement.md`), questions Q1 à Q4 posées au porteur. Aucun PNG, aucune maquette, aucun code.

**Constat** : le budget s'engage par trimestre (campagnes de période), alors que la gouvernance ne valide qu'une fois, aux portes A et B de l'initiative. Rien ne permet de revalider un engagement en cours de projet.

**Méthode** : pas d'ADR, décisions écrites ici ; LLD Opus d'abord (changement de fond), puis PNG et maquette validés par le porteur, puis serveur.

## Décisions du porteur (13 décembre 2026)

| N° | Sujet | Décision |
| --- | --- | --- |
| D1 | Objet | Un seul objet « revue d'engagement », trois types : **A** (cadrage, l'actuelle porte A), **B** (lancement de la réalisation, l'actuelle porte B), **Intermédiaire** (en cours de projet, pour redemander du budget ou un autre motif, répétable). |
| D2 | Lot | Une revue peut être liée à un lot, ou non. |
| D3 | Déclencheurs | Chaque trimestre, à chaque lot, ou à la demande. |
| D4 | Séance | La revue se passe en séance (comités d'investissement) ; sa date est choisie parmi les séances. |
| D5 | Porte non passée | Une initiative « En réalisation » qui n'a pas passé une porte voit cette porte grisée, sans statut, sans alerte. |
| D7 | Comité | « Comité d'investissement » : comité à part (nouveau type d'instance), qui passe les portes A, B et les revues intermédiaires. |
| D6 | Attendus | Cochés automatiquement à partir des données. Architecture = avis favorable de la Design Authority. Chiffrage automatique avec l'indication « macro » ou « ferme ». Cadrage détaillé à la main. |

## Questions au porteur (LLD § 7)

- Q1 : **tranchée le 13 décembre 2026** : confirmer, réduire, suspendre (nouvel état « suspendue »), arrêter ; « réduire » propose l'ajustement du coût alloué sans l'écrire.
- Q2 : **tranchée le 13 décembre 2026** : la revue intermédiaire engage un montant (requis) ; la durée n'est pas imposée (début et fin facultatifs).
- Q3 : **tranchée le 13 décembre 2026** : à la demande pour tous ; trimestriel quand le portefeuille travaille en campagnes trimestrielles.
- Q4 : **tranchée le 13 décembre 2026** : revues attendues montrées « à préparer », jamais créées d'office ; les gens choisissent la séance.
- Q6 : **tranchée le 13 décembre 2026** : pas de conversion, seeds et jeu réécrits.
- Q7 : **tranchée le 13 décembre 2026** : revue intermédiaire seulement pour un projet lancé.
- Q8 : **tranchée le 13 décembre 2026** : « Porte A », « Porte B », « Revue intermédiaire » ; ensemble « Revue d'engagement ».
- Q9a : **tranchée le 13 décembre 2026** : avis « avec réserves » = attendu partiel, que l'architecte peut forcer avec un motif.
- Q9b : **tranchée le 13 décembre 2026** : « Comité d'investissement » = comité à part (nouveau type d'instance), qui passe porte A, porte B et revues intermédiaires.
- Q5 (relecture de cohérence du 13 décembre, fichier projet `usabilite/relecture-revue-engagement.md`) : lot réservé à l'intermédiaire. *Posée par le fil usabilité, en attente.*

## Features

| Feature | Contenu |
| --- | --- |
| F01 | Revue d'engagement : modèle commun, portes A et B converties |
| F02 | Préparer une revue en séance |
| F03 | Attendus cochés automatiquement |
| F04 | Revue intermédiaire et engagement |
| F05 | Revues attendues et déclencheurs |

## Lotissement

| Lot | Features | Contenu | État |
| --- | --- | --- | --- |
| L0 | — | LLD Opus (`docs/lld/revue-engagement.md`), relecture de cohérence intégrée | écrite le 13 décembre 2026, questions ouvertes |
| L1 | F01 à F05 | PNG puis maquette Vue (sur la fiche initiative UX-E20) | après les réponses |
| L2 | F01, F03 | Domaine, conversion, attendus dérivés | après validation de la maquette |
| L3 | F02, F04 | Commandes, API, effets des issues | après L2 |
| L4 | F05 | Revues attendues, Flash, pastille Budget, relecture Opus | après L3 |
