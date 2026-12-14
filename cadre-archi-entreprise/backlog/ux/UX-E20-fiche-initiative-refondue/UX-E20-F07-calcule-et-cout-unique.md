# UX-E20-F07 · Ce que Cadre calcule n'est plus saisi, un seul coût

**Epic** : UX-E20 · **Périmètre** : domaine, application, migration · **LLD** : § 2.3, 2.4, 3 · **PNG** : 02

## Règles

| RG-INI-050 | Taille, charge interne et accompagnement de l'initiative sont calculés et lus (`calcules`), jamais saisis. |
| RG-INI-051 | Plus de devise : tous les montants sont en euros. |
| RG-INI-052 | La confiance du chiffrage affichée est `maturiteChiffrage` (indicative, macro, ferme), en lecture seule. |
| RG-INI-053 | Un seul coût de build et de run : celui du budget (question Q2). |

## Critères d'acceptation

- [ ] `modifierObjet` refuse les champs retirés avec le nom de l'opération à utiliser.
- [ ] Migration `calendrierInitiative` : journal sans perte silencieuse ; seeds et jeux régénérés.
