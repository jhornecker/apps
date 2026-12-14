# UX-E20-F03 · Formulaire « Modifier » en quatre rubriques

**Epic** : UX-E20 · **Périmètre** : front (calcul du calendrier simulé) · **PNG** : 02 (décisions I3, I5, I7, I1, J6)

## Story

En tant qu'utilisateur, je veux un formulaire court en quatre rubriques où je ne saisis que ce que Cadre ne peut pas calculer.

## Règles

| RG-INI-020 | Rubriques : Identité · Rattachement · Calendrier · Coût et valeur. |
| RG-INI-021 | Ne sont plus saisis : taille, charge, accompagnement (calculés, affichés dans un encart), échéance, horizon, devise (euro). |
| RG-INI-022 | Libellés « Coût de build » et « Coût de run par an », identiques à ceux de la fiche. |
| RG-INI-023 | Calendrier : « je connais le début » (début + durée → fin) ou « je connais la fin » (fin + durée → début ; fin + budget → durée = build ÷ coût trimestriel de l'équipe, arrondi au trimestre supérieur ; sans équipe, coût moyen). |
| RG-INI-024 | Début introuvable : l'enregistrement est refusé avec un message qui dit ce qui manque. |
| RG-INI-025 | Porteur choisi dans l'annuaire (déjà le cas). |

## Critères d'acceptation

- [ ] Quatre rubriques ; les champs calculés absents de la saisie.
- [ ] Les trois cas du calendrier donnent le bon résultat ; le cas sans début bloque.
