# UX-E17 · Idéation : le pot commun des idées

> **Demandé par le porteur le 11 décembre 2026.** Étape actuelle : **PNG validés** (dossier projet `ideation/`, 01 à 10 et 09b), **LLD close** (`docs/lld/ideation.md`, questions tranchées). Aucun code, aucune maquette Vue. Branche à part `lot/ideation`, **non versée** dans `epic/UX-E05-refonte-adherences` ni dans `develop-cadre` tant que le porteur ne l'a pas dit.

**Méthode** : pas d'ADR, décisions écrites ici ; PNG validés avant la maquette, puis LLD Opus si le serveur change de fond (nouveau statut d'initiative, exception de visibilité).

## Décisions du porteur (11 décembre 2026)

| N° | Sujet | Décision |
| --- | --- | --- |
| D1 | Menu | Nouvelle entrée **« Idées »**, à la fin du menu, juste avant Paramétrage. |
| D2 | Nature d'une idée | Une idée est une **initiative au statut particulier « idée »**, pas un nouvel objet. Elle n'est pas qualifiée. |
| D3 | Qui dépose | **Tout utilisateur**, métiers compris. |
| D4 | Visibilité | **Pot commun** : tout le monde voit toutes les idées (« ça animera la machine à café »). Exception à la règle « chacun ne voit que ses données », **limitée aux idées**, sans budget ni donnée d'autres initiatives. |
| D5 | Vote | **Vote populaire « +1 »** (un par personne, retirable) et **commentaires**. |
| D6 | Champs | **Titre obligatoire.** Description, documents, demandeur (rempli automatiquement), **gains estimés** (texte libre ou montant indicatif), **enjeux stratégiques ou opérationnels visés** (lien direct initiative → enjeu existant) : tous **facultatifs**. |
| D7 | Incorporer | « **Incorporer dans les initiatives** » (ancien « Qualifier ») : bouton pour la **gouvernance et l'architecture** (demande du porteur du 11 décembre 2026). L'idée devient une initiative « En qualification » de la liste normale (choix du portefeuille et de la catégorie). Le porteur de portefeuille : question Q3 de la LLD. |
| D8 | Écarter | Mêmes rôles que pour incorporer : **écarter avec un motif** ; l'idée reste visible dans « Écartées » avec la réponse. |
| D10 | Matcher | « Un Tinder où tu matches sur une photo » : carte = visuel, titre, une ligne ; « Pas pour moi » (privé) ou « J'aime » (+1). « Mes matchs » = les idées que j'aime, avec un pourcentage d'affinité. Aucun effet sur un calcul de Cadre. Contribuer, groupes, idées proches et fusion : plus tard (LLD § 9). |
| D11 | Ménage | Demande du porteur (11 décembre 2026) : l'**administrateur** (l'architecte) archive ou supprime des idées (fusion : plus tard) ; une idée a une **durée de vie réglable** dans le paramétrage (LLD § 5 bis, Q6). |
| D9 | Hors circuit | Tant qu'elle est une idée : **ni budget, ni roadmap, ni calcul**. Les gains estimés ne servent à aucun calcul. |

## Hypothèses prises sur les PNG (à confirmer par le porteur)

Retenues sans question (les PNG validés les montrent) : onglets Matcher / Mes matchs / Toutes les idées, statuts **À l'étude / Incorporées / Écartées**, tri par votes ; le demandeur modifie son idée tant qu'elle est à l'étude ; votes et commentaires restent consultables après incorporation, le demandeur est prévenu ; motifs d'écart : déjà couvert, hors périmètre, pas prioritaire, trop flou, autre, rattachement facultatif.

## Questions (LLD § 8) : toutes tranchées le 11 décembre 2026

- Q1 : **tranchée le 11 décembre 2026** : fiche « idée » à part (`IDE-NNN`), qui devient une initiative (`INI-NNN`) à l'incorporation.
- Q2 : **tranchée le 11 décembre 2026** : pas de rôle. L'idéation est une page accessible à toute personne connectée, même sans rôle Cadre ; sans rôle, on ne voit que les idées.
- Q3 : **tranchée le 11 décembre 2026** : le porteur de portefeuille incorpore et écarte aussi, dans les portefeuilles de son périmètre.
- Q4 : **tranchée le 11 décembre 2026** : pourcentage d'affinité = part des enjeux et du portefeuille de l'idée en commun avec la personne.
- Q5 : choix le plus simple retenu (« faut que ça reste simple ») : un dépôt d'idée ne compte pas pour la licence.
- Q6 : choix le plus simple retenu : durée de vie comptée depuis le dépôt, rappel au demandeur, puis archivée.

## PNG (dossier projet `ideation/`)

01 liste des idées (onglets Matcher, Mes matchs, Toutes les idées ; tri par votes, filtres) · 02 dépôt d'une idée · 03 fiche vue métier · 04 fiche vue architecte (Incorporer / Écarter) · 05 geste Incorporer · 06 geste Écarter · 07 idée incorporée · 08 liste des écartées · 09 matcher · 09b matcher vue gouvernance (bouton Incorporer) · 10 mes matchs.

## Lotissement

| Lot | Features | Contenu | État |
| --- | --- | --- | --- |
| L1 | F01 à F05 | PNG | validés le 11 décembre 2026 |
| L2 | — | LLD Opus (`docs/lld/ideation.md`) | close le 11 décembre 2026 |
| L3 | F01 à F06 | Maquette Vue puis serveur, en 5 étapes I1 à I5 (LLD § 7), chaque étape montrée dans la maquette | après les réponses |
