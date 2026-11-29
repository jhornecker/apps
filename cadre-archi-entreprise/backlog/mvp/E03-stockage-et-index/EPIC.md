# MVP-E03 · Stockage et index

Lire et écrire le référentiel en fichiers .md avec historique, et maintenir l'index SQLite dérivé.

**Ordonnancement** : Après E02 ; F01-F02 et F03 parallélisables

| Feature | Titre | Dépend de | Parallélisable |
| --- | --- | --- | --- |
| MVP-E03-F01 | Adaptateur fichiers .md | MVP-E02-F02 | oui |
| MVP-E03-F02 | Historique des versions | MVP-E03-F01 | non |
| MVP-E03-F03 | Index SQLite | MVP-E02-F03 | oui |
| MVP-E03-F04 | Observateur de fichiers | MVP-E03-F01, MVP-E03-F03 | non |
