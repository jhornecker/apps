# L4-E09 · Roadmap

La roadmap unique en lecture seule, composée des scénarios, avec ses vues simplifiée, dépendances et capacitaire, et son export.

**Périmètre** : Cœur (F03 : extension Capacité)  
**Ordonnancement** : Après L4-E04.  
**Spec** : `docs/spec-roadmap.md` (l'emporte sur `docs/spec.md` en cas d'écart) ; maquettes `docs/maquettes/roadmap/`.

| Feature | Titre | Dépend de | Parallélisable |
| --- | --- | --- | --- |
| L4-E09-F01 | Vue simplifiée agrégée par portefeuille | L4-E08-F02 | non |
| L4-E09-F02 | Vue dépendances en plan de métro, correspondances, matrice des flux | L4-E09-F01, L4-E02-F02 | oui |
| L4-E09-F03 | Vue capacitaire agrégée (**réalisée par L5-E01b**) | L4-E09-F01, L5-E01-F02 | oui |
| L4-E09-F04 | Export pptx des vues | L4-E09-F01 | oui |

**État** : F01 à F04 réalisées (spec d'epic `docs/epics/L4-E09.md` ; F03 et sa diapositive pptx : `docs/epics/L5-E01b-vues-capacitaires.md`) ; livre aussi les losanges de porte et le filtre de maturité du chiffrage reportés par L4-E10-F03. Une extension Capacité inactive ne laisse aucune trace (vue, export, lecture : tests automatisés).