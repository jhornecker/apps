# UX-E23-F02 · Fiche d'une donnée maître et graphe de circulation

**En tant qu'** architecte, **je veux** ouvrir une donnée maître et voir quelles applications la créent, la modifient ou la lisent **afin de** repérer les doubles maîtres et les écritures inattendues.

## Critères d'acceptation

- En-tête : nom de la donnée, pastille « Agrégat », fil « Données maîtres › nom ».
- Bandeau : ce que ça décrit, domaine de rattachement, système(s) maître(s) (point vert ou orange, liens vers les applications) avec une phrase (« Un seul maître : tout va bien. » ou « n maîtres dans le même domaine : à regarder. »).
- Graphe de circulation : éditeur C1/C2 complet (Actuel / Cible, calques Aucun / TIME / Criticité, mise en page automatique, export en image, Enregistrer, palette « Ajouter une boîte » : Application, Système externe ; panneau de propriétés à la sélection), boîtes en bleu clair. Enregistrement simulé dans la session du navigateur. Donnée au centre, applications autour ; flux libellés « Crée », « Modifie », « Lit » et colorés par rôle ; boîte maître encadrée et étiquetée « ★ Maître » en vert (un seul) ou orange (plusieurs).
- Plusieurs maîtres : encart orange « signal, pas une erreur ».
- Légende des rôles et des couleurs du maître à gauche du graphe.
- Donnée inconnue : message « Donnée maître introuvable » et retour à la liste.

## Système maître coché à la main (porteur, 14 décembre)

- Le maître n'est pas déduit des flux : on choisit une boîte du graphe (face actuelle) et on coche « est un système maître de cette donnée ».
- Les systèmes maîtres de la fiche, la pastille et l'alerte orange suivent les cases cochées tout de suite ; « Enregistrer » garde le graphe
  et les cases (simulé, session). Retirer une boîte retire sa case. La donnée au centre ne peut pas être cochée.
- Si le graphe vient d'une image importée (fil de l'éditeur de graphe), le maître indiqué sur l'image arrive coché en proposition ;
  rien n'est enregistré avant validation.
