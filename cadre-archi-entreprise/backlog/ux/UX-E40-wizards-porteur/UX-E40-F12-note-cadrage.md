# UX-E40-F12 · Note de cadrage et « Remplir avec l'assistant »

**Epic** : UX-E40 · **LLD** : § 2.6, 4.9 (étape W5, après Q3)

## Story

En tant que porteur, je veux rédiger ma note de cadrage dans Cadre (périmètre, enjeux visés, hors périmètre), ou la faire préremplir par l'assistant depuis le document déposé, pour fournir la note sans document à part.

## Règles

| RG | Règle |
| --- | --- |
| RG-WIZ-40 | `redigerNoteCadrage` : note et liens `sert` (enjeux opérationnels actifs) en une écriture. |
| RG-WIZ-41 | (après Q3) Attendu `cadrage` fourni par un document, ou par une note avec périmètre et au moins un enjeu visé. |
| RG-WIZ-42 | `proposerNoteCadrage` : n'écrit rien ; usage `note_cadrage` ; extraits vérifiés par le code ; dégradé sans assistant ou sans document. |

## Critères d'acceptation

- [ ] Plus aucun commentaire « Note de cadrage … » écrit par le wizard.
- [ ] Une proposition dont l'extrait est introuvable est écartée.

## Tests

Adaptateur factice : sortie invalide, extrait introuvable, indisponible ; application : liens, origine.
