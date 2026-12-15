# UX-E34 — TJM interne et externe dans le Paramétrage

> **Demandé par le porteur le 15 décembre 2026.** Origine : dans l'assistant, « valorise les 120 j au tarif moyen des externes » échoue, car Cadre n'a aucun TJM externe. Aujourd'hui seul un TJM interne existe (`tjInterne` de l'exercice budgétaire, surcharge `tj` par portefeuille). Étape actuelle : **PNG**, puis maquette Vue, puis LLD Opus, puis serveur.

**Décision du porteur** : le TJM moyen **interne** et le TJM moyen **externe** se saisissent dans le **Paramétrage** (par client), avec surcharge **par portefeuille** ou **par équipe**. L'exercice budgétaire n'a plus de saisie de TJM : il en hérite.

**Où se saisit quoi** (précisé par le porteur, 15 déc.) : TJM global dans le Paramétrage ; TJM de portefeuille au niveau du portefeuille ; TJM d'équipe au niveau de l'équipe ; liens d'accès directs entre les trois et depuis l'exercice. PNG : `img/01` à `04`.

**Ordre de priorité** (le plus précis gagne) : équipe, puis portefeuille, puis valeur générale du client. Un champ vide hérite du niveau au-dessus.

## Features

| Feature | Objet |
| --- | --- |
| F01 | Paramétrage › Général : TJM global interne et externe du client, avec liens vers les surcharges |
| F01b | Fenêtre portefeuille : TJM propre du portefeuille (valeur héritée et liens affichés) |
| F02 | Fenêtre équipe : TJM propre de l'équipe (valeur héritée et liens directs affichés) |
| F03 | L'exercice budgétaire n'a plus de saisie de TJM : il affiche « hérité du Paramétrage » avec lien |
| F04 | Serveur : modèle, résolution équipe > portefeuille > général, conversion de `tjInterne` et `tj` existants (LLD Opus) |
| F05 | Assistant : outil de valorisation jours × TJM (interne/externe, portefeuille ou équipe) et consigne « valoriser une charge et proposer un budget » (proposition validée par l'humain) |

## User stories

- **F01** — En tant qu'architecte, je veux saisir une fois le TJM moyen interne et externe de mon client, et voir lesquels des portefeuilles ont une valeur propre, pour ne plus ressaisir un tarif par exercice.
- **F02** — En tant que manager de portefeuille, je veux surcharger le TJM d'une équipe (ex. équipe offshore), la valeur héritée restant visible.
- **F03** — En tant que gestionnaire de campagne, je veux que l'exercice utilise les TJM du Paramétrage sans les ressaisir, et savoir d'où vient la valeur.
- **F04** — En tant qu'exploitant, je veux que les exercices existants gardent leurs valeurs après la bascule (conversion), sans changer un seul chiffre affiché.
- **F05** — En tant qu'utilisateur de l'assistant, je veux demander « valorise les 120 j au tarif moyen des externes du portefeuille Finance » et obtenir un montant calculé par le serveur, puis une proposition de budget que je valide.

## Règles

- Le serveur calcule jours × TJM ; l'assistant ne calcule rien. Le budget proposé est une proposition : le code n'écrit qu'après validation humaine.
- Montants en euros, entiers ≥ 0 ; données fictives uniquement.
- Droits : saisie par l'architecte ; lecture selon le périmètre habituel.

## Simulé dans la maquette (à remonter côté serveur)

- Résolution équipe > portefeuille > général, enregistrement des valeurs, aperçu du montant valorisé.

## Critères de sortie

- Tests ciblés verts sur les fichiers touchés ; aucune valeur de TJM n'est perdue par la conversion.
