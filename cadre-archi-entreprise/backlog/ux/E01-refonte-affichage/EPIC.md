# UX-E01 · Refonte de l'affichage

Rendre l'application utilisable au quotidien : écrans moins denses, lecture en un coup d'œil, gestes courts. Cet epic corrige l'affichage et les parcours à partir des retours d'usage ; il ne change le comportement métier que là où une feature le dit expressément.

**Périmètre** : Cœur (front, avec quelques ajouts de modèle listés par feature)  
**Branche** : `epic/UX-E01-refonte-affichage`  
**Maquettes** : `docs/maquettes/refonte/` (une maquette validée avant chaque écran codé)  
**État** : en cours (F01 à F04 réalisées ; F06 réalisée ; F05 partielle : popup faite, tableau façon slide à faire)  
**Décision de méthode** : pas d'ADR projet à ce stade (décision du porteur, 3 décembre 2026) ; les ajouts de modèle sont décrits dans la feature concernée. À régulariser avant la mise en production.

| Feature | Titre | État |
| --- | --- | --- |
| UX-E01-F01 | Onglet Lots en cartes (livrables, dépendances, alertes, panneau d'édition) | réalisée (maquettes 08, 09) |
| UX-E01-F02 | Planning : dépendances hors fenêtre visibles, erreur d'écriture visible | réalisée (maquette 06, 07) |
| UX-E01-F03 | Synthèse d'initiative et arbre des liens réutilisable (fiches de 4 listes ou plus) | réalisée (maquettes 10 à 14) |
| UX-E01-F04 | Décisions et instances en colonnes de cartes par type, bascule vers le tableau | réalisée |
| UX-E01-F05 | Matrice des adhérences allégée : tableau façon slide, puces, popup au clic | partielle : popup au clic faite ; tableau façon slide (pastilles, compteur, légende) à faire |
| UX-E01-F06 | Suites d'une adhérence : assistant, ignorer, abandonner et réactiver une initiative | réalisée (popup, assistant, ignorer, abandon, réactivation, dépendance à confirmer ; « Modifier » = retirer puis redéclarer) |

Ordre : F05 puis F06 (F05 pose la popup que F06 remplit).
