# MVP-E01 · Socle technique

Poser le monorepo, l'outillage et la livraison Docker pour que toutes les features suivantes s'appuient sur un cadre commun.

**Ordonnancement** : Séquence (avant tout le reste)

| Feature | Titre | Dépend de | Parallélisable |
| --- | --- | --- | --- |
| MVP-E01-F01 | Monorepo et outillage | — | non |
| MVP-E01-F02 | Docker compose et service de rendu | MVP-E01-F01 | oui |
| MVP-E01-F03 | Internationalisation en place | MVP-E01-F01 | oui |
| MVP-E01-F04 | Intégration continue | MVP-E01-F01 | oui |
