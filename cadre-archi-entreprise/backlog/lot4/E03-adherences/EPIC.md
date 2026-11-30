# L4-E03 · Adhérences

Détecter par le code les paires d'initiatives qui touchent les mêmes éléments du SI, les faire qualifier et les montrer dans une matrice.

**Périmètre** : Cœur  
**Ordonnancement** : Avec L4-E02, après L4-E10.  
**Spec** : `docs/spec-roadmap.md` (l'emporte sur `docs/spec.md` en cas d'écart) ; maquettes `docs/maquettes/roadmap/`.

| Feature | Titre | Dépend de | Parallélisable |
| --- | --- | --- | --- |
| L4-E03-F01 | Moteur de détection et score | L4-E02-F01 | non |
| L4-E03-F02 | Qualification (humaine et proposée par l'IA) | L4-E03-F01, L4-E07-F01 | non |
| L4-E03-F03 | Écran matrice des adhérences | L4-E03-F02 | non |
