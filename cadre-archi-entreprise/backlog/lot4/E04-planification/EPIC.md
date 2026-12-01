# L4-E04 · Planification

L'écran où chaque portefeuille construit ses scénarios par glisser-déposer, avec ses vues simplifiée, dépendances et capacitaire.

**Périmètre** : Cœur (F03 : extension Capacité)  
**Ordonnancement** : Après L4-E02 et L4-E03.  
**Spec** : `docs/spec-roadmap.md` (l'emporte sur `docs/spec.md` en cas d'écart) ; maquettes `docs/maquettes/roadmap/`.

| Feature | Titre | Dépend de | Parallélisable |
| --- | --- | --- | --- |
| L4-E04-F01 | Écran de planification : blocs, bac, glisser-déposer, vue simplifiée et insights | L4-E08-F01 | non |
| L4-E04-F02 | Vue dépendances (chaînes de lots, tenons, réorganiser) | L4-E04-F01, L4-E02-F02 | oui |
| L4-E04-F03 | Vue capacitaire par squad | L4-E04-F01, L5-E01-F02 | oui |

**État** : F01 et F02 réalisées (spec d'epic `docs/epics/L4-E04.md`). **F03 reportée au lot 5, après L5-E01-F02** : elle dépend du moteur de besoin (lot 5, non réalisé) et de l'extension Capacité ; une extension Capacité inactive ne laisse aucune trace à l'écran (vérifié par test).
