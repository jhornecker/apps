# MVP-E12-F02 · Libellés lisibles partout

**Epic** : MVP-E12 · Édition et saisie liée au référentiel  
**Lot** : MVP  
**Chaîne d'agents** : dev-front → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E12-F01  
**Référence spec** : Écrans (matrice des gaps)

## Story

En tant qu'utilisateur, je veux voir le libellé d'un objet à côté de son identifiant, afin de comprendre sans ouvrir chaque fiche.

## Critères d'acceptation

- [ ] Matrice des gaps : l'en-tête de colonne affiche « INI-006 · Référentiel client unique » (libellé sur deux lignes au plus), pas le seul ID
- [ ] `IdLink` sait afficher le libellé ; l'infobulle donne le libellé complet
- [ ] Les écrans qui disposent déjà du libellé dans leurs données l'affichent (flash, séance, listes)
- [ ] Principe consigné dans les conventions : on n'affiche pas un ID seul quand son libellé est connu

## Règles métier

- Le libellé vient de la donnée de l'écran quand elle le porte ; sinon l'ID reste seul (jamais de requête par cellule).

## Cas limites

- Libellé très long : coupé avec « … », complet dans l'infobulle.
- Initiative abandonnée absente de la matrice : inchangé.

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
