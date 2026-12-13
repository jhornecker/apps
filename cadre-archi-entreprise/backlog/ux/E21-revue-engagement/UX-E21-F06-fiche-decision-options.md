# UX-E21-F06 · Fiche décision de revue : options, document unique, validation budgétaire, décideur

**Epic** : UX-E21 · Revue d'engagement  
**Périmètre** : domaine, application, API, front  
**LLD** : `docs/lld/revue-engagement.md` (§ 8, complément du 14 décembre 2026) · questions Q12 à Q15 ouvertes  
**Images figées** : `usabilite/revue-engagement/porte-b-validation-budgetaire.png`, `fiche-decision-avec-options-v3.png`

## Story

En tant que membre du comité d'investissement, je veux voir sur une même fiche les options présentées, le document qui les décrit et ce que coûte chacune, puis retenir une option et rendre la décision, pour que le budget du projet soit mis à jour sans ressaisie.

## Règles

| RG-REV-32 | Au plus 8 options par décision, titres non vides et distincts. |
| RG-REV-33 | Décision de revue : l'option 1 est la demande du projet, recommandée, chiffres lus sur la revue ; elle ne se retire pas. |
| RG-REV-34 | Les autres options d'une décision de revue portent périmètre, écart de montant et durée (requise pour une porte B). |
| RG-REV-35 | Les autres décisions peuvent porter des options sans chiffres. |
| RG-REV-36, 38 | Options et document figés une fois la décision rendue. |
| RG-REV-37 | Un seul document par décision, lien https ou pièce jointe de la décision ; « Remplacer » garde l'ancien dans l'historique. |
| RG-REV-39 | « Validé en partie » exige un accordé inférieur à la demande ; « Validé » avec un accordé plus bas est refusé. |
| RG-REV-40 | « Aucune » option seulement avec Refusé, Ajourner ou Arrêté ; motif requis sauf « Validé » en totalité. |

## Critères d'acceptation

- [ ] Le volet « Validation budgétaire » est identique sur la porte B, la revue intermédiaire et la fiche décision, et se fige après la séance (budget avant, demande, accordé, budget du projet).
- [ ] Le panneau « Rendre la décision » est prérempli par le serveur (option recommandée, montant, durée).
- [ ] Le décideur s'affiche par son nom, jamais par un identifiant ni un code d'instance.
- [ ] Les boutons « Préparer le dossier », « Proposer la décision » et « Rendre la décision » viennent des gestes calculés par le serveur.
- [ ] Aucune règle n'est écrite côté front.
