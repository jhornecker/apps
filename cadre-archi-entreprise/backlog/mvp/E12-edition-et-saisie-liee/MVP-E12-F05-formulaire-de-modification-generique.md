# MVP-E12-F05 · Formulaire de modification générique

**Epic** : MVP-E12 · Édition et saisie liée au référentiel  
**Lot** : MVP  
**Chaîne d'agents** : maquette + schéma → dev-front → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E12-F01, MVP-E12-F04  
**Référence spec** : Écrans (fiches)

## Story

En tant qu'architecte, je veux un bouton « Modifier » sur chaque fiche qui ouvre les champs en édition, afin de corriger un objet sans quitter sa fiche.

## Critères d'acceptation

- [ ] « Modifier » sur toute fiche dont l'utilisateur peut modifier l'objet : les champs modifiables passent en saisie, les autres (ID, dates, auteur, statut…) restent en lecture
- [ ] Les champs qui désignent un objet utilisent le champ de recherche à autocomplétion (F01)
- [ ] Enregistrer / Annuler ; erreur affichée sous le champ fautif ; l'historique de la fiche montre la modification
- [ ] Le formulaire est **généré depuis la liste blanche de F04**, pas écrit à la main par type
- [ ] Les actions de modification existantes (`modifierRegle`, `mettreAJourApplication`) basculent sur ce mécanisme

## Règles métier

- Le front masque ce que les rôles n'autorisent pas ; le contrôle reste dans les use cases.

## Cas limites

- Objet modifié par quelqu'un d'autre pendant l'édition : message au moment d'enregistrer, rien n'est perdu (version historisée).
- Champ obligatoire vidé : erreur sous le champ, pas d'envoi.

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
