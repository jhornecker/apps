# L4-E02 · Dépendances

Déclarer les dépendances entre initiatives, lots et décisions, et lever les alertes calculées sans jamais bloquer.

**Périmètre** : Cœur  
**Ordonnancement** : Après L4-E10 (ordre de réalisation) ; techniquement dépend de L4-E01-F02.  
**Spec** : `docs/spec-roadmap.md` (l'emporte sur `docs/spec.md` en cas d'écart) ; maquettes `docs/maquettes/roadmap/`.

| Feature | Titre | Dépend de | Parallélisable |
| --- | --- | --- | --- |
| L4-E02-F01 | Lien depend_de, natures, contrôle des cycles | L4-E01-F02 | non |
| L4-E02-F02 | Alertes calculées (aucun blocage), contrôle entre portefeuilles | L4-E02-F01 | non |
| L4-E02-F03 | Affichage « dépend de / requis par » et bloc du Flash | L4-E02-F02 | oui |
