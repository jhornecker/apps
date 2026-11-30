# L4-E07 · Décisions et instances

Remplacer l'ADR et la revue du MVP par un registre unique des décisions typées et des instances.

**Périmètre** : Cœur (type adr et revue d'architecture : extension Architecture)  
**Ordonnancement** : Juste après L4-E01 ; pré-requis de L4-E08, L4-E10, L4-E03-F02 et L4-E05-F03.  
**Spec** : `docs/spec-roadmap.md` (l'emporte sur `docs/spec.md` en cas d'écart) ; maquettes `docs/maquettes/roadmap/`.

| Feature | Titre | Dépend de | Parallélisable |
| --- | --- | --- | --- |
| L4-E07-F01 | Registre des décisions typées et instances (renommage adr → decision, revue → instance) | MVP | non |
| L4-E07-F02 | « Proposer un arbitrage » depuis une alerte, rédaction par l'IA | L4-E07-F01, L4-E02-F02 | non |
