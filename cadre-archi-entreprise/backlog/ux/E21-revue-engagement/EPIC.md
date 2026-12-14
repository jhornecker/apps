# UX-E21 · Revue d'engagement : portes A, B et revues intermédiaires

> **Demandé par le porteur le 13 décembre 2026** (revue d'usabilité). Étape actuelle : **LLD écrite** (`docs/lld/revue-engagement.md`), corrigée par les décisions du porteur du 13 décembre à 20 h 04 (D17 à D20) ; toutes les questions tranchées (21 h 02). Aucun PNG, aucune maquette, aucun code.

**Constat** : le budget s'engage par trimestre (campagnes de période), alors que la gouvernance ne valide qu'une fois, aux portes A et B de l'initiative. Rien ne permet de repasser en comité en cours de projet pour demander plus ou faire arbitrer.

**Méthode** : pas d'ADR, décisions écrites ici ; LLD Opus d'abord (changement de fond), puis PNG et maquette validés par le porteur, puis serveur.

## Décisions du porteur (13 décembre 2026)

| N° | Sujet | Décision (numéros de la LLD, § 6) |
| --- | --- | --- |
| D1 | Objet | Un seul objet « revue d'engagement », trois types : **A** (cadrage), **B** (lancement de la réalisation), **Intermédiaire** (répétable). |
| D2 | Périmètre | Une revue peut porter sur des lots, ou non (précisé par D18 et D24). |
| D3 | Déclencheurs | Remplacé par D17. |
| D4 | Séance | La revue se passe en séance ; sa date est celle d'une séance. |
| D5 | Porte non passée | Une initiative en réalisation qui n'a pas passé une porte voit cette porte grisée, sans statut, sans alerte. |
| D6 | Attendus | Cochés automatiquement à partir des données ; architecture = avis favorable de la Design Authority ; chiffrage « macro » ou « ferme » ; cadrage détaillé à la main. |
| D7 | Issues (Q1, D23) | Confirmer, réduire, refuser, suspendre, arrêter ; état « suspendue ». |
| D8 | Montant (Q2) | La revue intermédiaire demande un montant ; durée facultative. |
| D9, D10 | Rythme, revues attendues (Q3, Q4) | Remplacés par D17. |
| D11 | Données (Q6) | Pas de conversion ; seeds et jeu réécrits. |
| D12 | Intermédiaire (Q7) | Seulement pour un projet lancé. |
| D13 | Noms (Q8) | « Porte A », « Porte B », « Revue intermédiaire », ensemble « Revue d'engagement ». |
| D14 | Avis avec réserves (Q9a) | Attendu partiel, forçable par l'architecte avec motif. |
| D15 | Comité (Q9b) | « Comité d'investissement » : nouveau type d'instance, passe A, B et intermédiaires. |
| D16 | Confiance (S1) | Remplacée par D19 (maturité calculée). |
| D17 | Aucune revue imposée | Tant que le plan roule, rien n'est demandé ; revue intermédiaire seulement pour obtenir plus ou faire arbitrer. |
| D18 | Une porte B, n intermédiaires (Q5) | Une porte A, une porte B, n revues intermédiaires ; périmètre initiative ou lots. |
| D19 | Budget | Le budget proposé, validé, devient le budget du projet ; réduire ou suspendre le remettent à jour ; la porte B engage une durée ; avant la B, chiffrage « macro ». |
| D20 | Instantané | Les revues passées sont figées. |
| D21 | Volet budget | Budget avant, demande, budget après, décision. |
| D22 | Lot hors périmètre (Q11) | Signal orange, jamais bloquant. |
| D23 | Refus (T1) | Une demande refusée laisse le projet continuer sans augmentation ; « arrêter » arrête le projet. |
| D24 | Périmètre (Q10) | N'importe quel ensemble de lots, ou toute l'initiative ; seul ce qui est dedans est engagé. |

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
| F01 | Revue d'engagement : modèle commun, portes A et B reprises dans le même objet |
| F02 | Préparer une revue en séance |
| F03 | Attendus cochés automatiquement |
| F04 | Revue intermédiaire et budget du projet |
| F05 | Périmètre de la revue (initiative ou lots) |
| F06 | Fiche décision de revue : options, document unique, validation budgétaire, décideur (complément du 14 décembre 2026) |

## Lotissement

| Lot | Features | Contenu | État |
| --- | --- | --- | --- |
| L0 | — | LLD Opus (`docs/lld/revue-engagement.md`), relecture de cohérence intégrée | écrite le 13 décembre 2026, corrigée le 13 décembre 2026 (20 h 04) |
| L1 | F01 à F05 | PNG puis maquette Vue (sur la fiche initiative UX-E20) | après les réponses |
| L2 | F01, F03, F05 | Domaine, seeds réécrits, attendus dérivés, périmètre | après validation de la maquette |
| L3 | F02, F04, F06 | Commandes, API, effets des issues | après L2 |
| L4 | F05 | Alerte de lot hors périmètre (D22), Flash, relecture Opus | après L3 |
