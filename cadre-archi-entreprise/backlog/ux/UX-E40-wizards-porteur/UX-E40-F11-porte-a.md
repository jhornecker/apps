# UX-E40-F11 · Préparation servie, complexité et architecture simple

**Epic** : UX-E40 · **LLD** : § 2.4, 2.5, 4.1, 4.7, 4.8 (étape W4)

## Story

En tant que porteur, je veux que la préparation de ma porte me propose ce que Cadre sait déjà, que ma complexité soit calculée sur trois réponses, et que ma description d'architecture soit gardée, pour passer la porte A sans connaître les onglets de la fiche.

## Règles

| RG | Règle |
| --- | --- |
| RG-WIZ-30 | `GET /initiatives/:id/gate-preparation?porte=` : défauts proposés et calculs par étape, empreinte ; n'écrit rien ; montants masqués sans droit. |
| RG-WIZ-31 | `repondreComplexite` : réponses gardées, code calculé par le barème et validé par le clic ; pré-réponse « applications » tirée des liens. |
| RG-WIZ-32 | `decrireArchitectureSimple` : nouveautés, insertion, schéma, applications touchées en une écriture ; l'attendu `archi_simple` devient partiel sur description. |

## Critères d'acceptation

- [ ] L'assistant n'est plus appelé à l'ouverture de l'étape complexité.
- [ ] Plus aucun commentaire « Architecture simple : … » écrit par le wizard.

## Tests

Requête : défauts, masquage ; application : complexité, liens `touche`, attendu partiel.
