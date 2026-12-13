# UX-E20 · Fiche initiative refondue

> **Demandé par le porteur le 13 décembre 2026**, à partir de l'évaluation d'usabilité (document « Cadre : problèmes d'usabilité et remédiations », décisions I1, I3, I5, I7, I11, G1, G5, G10, J6, A1). Étape actuelle : **PNG figés** (`usabilite/avant-apres/` du dossier projet : 01 frise, 02 formulaire, 03 onglets, onglet-1 à 7, onglet-1b, fiche-application-ce-que-touche), **maquette Vue du lot 1 en cours**.

**Méthode** : pas d'ADR ; décisions écrites ici. La maquette simule ce que le serveur ne fait pas encore et le signale (section « Simulé »).

**Données** : tous les noms et valeurs sont fictifs.

## Lotissement

| Lot | Contenu | État |
| --- | --- | --- |
| L1 | Fiche initiative : 7 onglets, frise « Vous êtes ici », formulaire en 4 rubriques, un bouton principal, ADR retirés, composant « Ce que touche » | maquette codée |
| L2 | Composant « Ce que touche » sur la fiche application, à la place de l'arbre | à lancer |
| L3 | Identifiants d'enjeux (E1) | à lancer |
| L4 | Redondances de capacités (E7) | à lancer |
| L5 | Cases d'attendus cochées automatiquement (G10, section 9) | à lancer |
| L6 | Priorité de refonte = adéquation × criticité (A8), règle serveur | à lancer |

## Features

| Feature | Titre | Couche |
| --- | --- | --- |
| [UX-E20-F01](UX-E20-F01-sept-onglets.md) | Sept onglets, Historique en lien | front |
| [UX-E20-F02](UX-E20-F02-frise-vous-etes-ici.md) | Frise « Vous êtes ici » et portes non passées | front |
| [UX-E20-F03](UX-E20-F03-formulaire-quatre-rubriques.md) | Formulaire en quatre rubriques, calendrier début ou fin | front |
| [UX-E20-F04](UX-E20-F04-actions-et-adr.md) | Un bouton principal, « Autres actions », ADR retirés | front |
| [UX-E20-F05](UX-E20-F05-ce-que-touche.md) | Composant commun « Ce que touche » en pastilles dépliables | front |

## Simulé dans la maquette, à écrire côté serveur

| Sujet | Ce que fait la maquette | À faire |
| --- | --- | --- |
| Calendrier par la fin (J6) | Calcul dans le front (`resoudreCalendrier`) ; le coût trimestriel est la moyenne des équipes du portefeuille de l'initiative (à défaut de toutes) | Règle serveur : fin + durée → début ; fin + budget → durée = coût de build ÷ coût trimestriel de l'équipe de l'initiative, arrondi au trimestre supérieur ; coût moyen paramétré sans équipe ; refus si le début n'est pas retrouvable |
| Fin calculée | Affichée dans le formulaire | Champ calculé par le serveur, plus d'écriture de l'échéance à la main |
| Devise | Fixée à l'euro à l'enregistrement | Retirer la saisie de la devise du modèle |
| Champs calculés (taille, charge, accompagnement) | Masqués en saisie, lus dans l'encart | Les retirer du contrat de modification |
| Date de porte prise sur une séance, calendrier saisi une seule fois | Non simulé dans ce lot | Voir L5 et LLD |
| Attendus cochés automatiquement | Non simulé dans ce lot | L5 |
| Porte jamais passée | Grisée par le front quand l'étape en cours est plus loin | Le serveur dit explicitement « non applicable » |
