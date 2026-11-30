# L5-E01 · Capacité (extension)

Le capacitaire macro en squads : gabarits, verdict « ça rentre », besoin de recrutement, coûts, lissage, équipes transverses.

**Périmètre** : Extension Capacité  
**Ordonnancement** : Après le lot 4. Extension : rien ne s'affiche si elle est inactive.  
**Spec** : `docs/spec-roadmap.md` (l'emporte sur `docs/spec.md` en cas d'écart) ; maquettes `docs/maquettes/roadmap/`.

| Feature | Titre | Dépend de | Parallélisable |
| --- | --- | --- | --- |
| L5-E01-F01 | Gabarits de squad, paramètres de dimensionnement, % d'accompagnement | L4-E01-F01 | non |
| L5-E01-F02 | Tailles et charges, besoin en dev, moteur nominal → extension → nouvelle squad | L5-E01-F01 | non |
| L5-E01-F03 | Verdict « ça rentre ? », besoin de recrutement, projection de coût | L5-E01-F02 | non |
| L5-E01-F04 | Lissage automatique et dimensionnement stable | L5-E01-F02, L4-E02-F01 | non |
| L5-E01-F05 | Export et import xlsx pour la campagne budgétaire | L5-E01-F03 | oui |
| L5-E01-F06 | Équipes transverses, règles par complexité, bande « Ressources transverses » | L5-E01-F02, L4-E10-F01 | non |
