# MVP-E02 · Domaine

Définir les huit types d'objets, leurs liens et leurs règles de gestion : c'est le contrat commun de tout le code.

**Ordonnancement** : Séquence, chaîne complète

| Feature | Titre | Dépend de | Parallélisable |
| --- | --- | --- | --- |
| MVP-E02-F01 | Objets valeur et ID typés | MVP-E01-F01 | non |
| MVP-E02-F02 | Schémas zod des huit types | MVP-E02-F01 | non |
| MVP-E02-F03 | Liens typés et couples autorisés | MVP-E02-F02 | non |
| MVP-E02-F04 | Cycles de vie et règles de cohérence | MVP-E02-F03 | non |
