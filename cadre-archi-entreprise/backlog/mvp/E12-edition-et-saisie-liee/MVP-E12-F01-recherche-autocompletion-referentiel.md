# MVP-E12-F01 · Champ de recherche à autocomplétion sur le référentiel

**Epic** : MVP-E12 · Édition et saisie liée au référentiel  
**Lot** : MVP  
**Chaîne d'agents** : LLD court (spec d'epic) → dev-back → dev-front → audit  
**Parallélisable** : non, en séquence  
**Dépend de** : MVP-E08  
**Référence spec** : Navigation générale ; Écrans

## Story

En tant qu'architecte, je veux taper quelques lettres d'une règle, d'un gap, d'une initiative… et choisir parmi des suggestions « ID · libellé », afin de ne plus saisir un identifiant de mémoire.

## Critères d'acceptation

- [ ] Tout champ qui désigne un objet du référentiel est un champ de recherche libre : on tape un morceau d'ID ou de libellé, des suggestions apparaissent au fil de la frappe
- [ ] Chaque suggestion montre l'ID, le libellé et le statut ; la valeur envoyée à la commande est l'ID
- [ ] Le champ ne propose que les types d'objets attendus (une règle pour une règle, une initiative ou une application pour une non-conformité…)
- [ ] Navigation au clavier (flèches, Entrée, Échap) et au lecteur d'écran (combobox)
- [ ] Un ID saisi en entier est reconnu sans passer par la liste ; un texte qui ne correspond à rien n'est jamais envoyé
- [ ] Aucun formulaire de commande ne demande plus un ID à taper à la main (test)

## Règles métier

- La recherche porte sur l'index (ID, titre) ; elle est lecture seule et ouverte à tout rôle reconnu.
- Résultats classés : ID exact, ID commençant par la saisie, libellé commençant par la saisie, puis contenu ; plafonnés (20).
- Le front ne décide aucun droit : le serveur valide la commande avec l'ID reçu.

## Cas limites

- Saisie vide (au focus) : les premiers objets du type, ou les prochaines revues (jamais de liste vide inutile).
- Aucun résultat : message « Aucun objet », champ non valide.
- Réponse tardive d'une frappe précédente : ignorée.
- Objet référencé supprimé ou renommé entre la saisie et la validation : erreur du serveur affichée sous le champ.

## Questions ouvertes

_Aucune pour l'instant._

## Définition de terminé

- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
