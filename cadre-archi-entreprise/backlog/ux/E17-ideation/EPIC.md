# UX-E17 · Idéation : le pot commun des idées

> **Demandé par le porteur le 11 décembre 2026.** Étape actuelle : **PNG seulement** (dossier projet `ideation/`, 8 images). Aucun code, aucune maquette Vue. Branche à part `lot/ideation`, **non versée** dans `epic/UX-E05-refonte-adherences` ni dans `develop-cadre` tant que le porteur ne l'a pas dit.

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
| D7 | Qualifier | L'**architecte** qualifie : l'idée devient une initiative de la liste normale (choix du portefeuille et de la nature). |
| D8 | Écarter | L'architecte **écarte avec un motif** ; l'idée reste visible dans « Écartées » avec la réponse. |
| D9 | Hors circuit | Tant qu'elle est une idée : **ni budget, ni roadmap, ni calcul**. Les gains estimés ne servent à aucun calcul. |

## Hypothèses prises sur les PNG (à confirmer par le porteur)

- Q1 : onglets **À l'étude / Qualifiées / Écartées** ; tri par défaut sur les votes.
- Q2 : le **demandeur peut modifier** son idée tant qu'elle est à l'étude.
- Q3 : à la qualification, votes et commentaires restent consultables dans l'historique de l'initiative, et le demandeur est prévenu.
- Q4 : motifs d'écart proposés : déjà couvert, hors périmètre, pas prioritaire, trop flou, autre ; rattachement facultatif à une initiative existante.

## PNG (dossier projet `ideation/`)

01 liste des idées (tri par votes, filtres) · 02 dépôt d'une idée · 03 fiche vue métier · 04 fiche vue architecte (Qualifier / Écarter) · 05 geste Qualifier · 06 geste Écarter · 07 idée qualifiée · 08 liste des écartées.

## Lotissement

| Lot | Features | Contenu | État |
| --- | --- | --- | --- |
| L1 | F01 à F04 | PNG | livré, à valider par le porteur |
| L2 | F01 à F04 | Maquette Vue en simulation | après validation des PNG |
| L3 | — | LLD Opus courte (statut « idée », visibilité, votes, droits) | après la maquette |
| L4 | F01 à F04 | Serveur | après la LLD |
