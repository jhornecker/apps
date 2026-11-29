# MVP-E12 · Édition et saisie liée au référentiel

Rendre tous les objets modifiables à la main, et faire de toute saisie d'un objet lié une recherche libre à autocomplétion sur le référentiel. Epic **itératif** : les features de correction s'ajoutent au fil des retours d'usage.

**Ordonnancement** : Après E08 (écrans) ; chaque feature est livrée et validée seule

| Feature | Titre | Dépend de | Parallélisable |
| --- | --- | --- | --- |
| MVP-E12-F01 | Champ de recherche à autocomplétion sur le référentiel | MVP-E08 | non |
| MVP-E12-F02 | Libellés lisibles partout (matrice des gaps en premier) | MVP-E12-F01 | non |
| MVP-E12-F03 | Inscription à une revue par date | MVP-E12-F01 | non |
| MVP-E12-F04 | Commandes de modification des objets | MVP-E05 | non |
| MVP-E12-F05 | Formulaire de modification générique (mode édition) | MVP-E12-F01, MVP-E12-F04 | non |
| MVP-E12-F06 | ADR modifiable après décision (texte seulement) | MVP-E12-F04 | non |
| MVP-E12-F07 | Saisie de commentaire moderne | MVP-E07-F03 | non |
| MVP-E12-F08 | Dépôt de documents moderne (glisser-déposer) | MVP-E07-F03 | non |
| MVP-E12-F09 | Listes de liens gérables (ajout et retrait par recherche) | MVP-E12-F01, MVP-E12-F04 | non |

Détail, décisions et backlog itératif : `docs/epics/MVP-E12.md`.
