# L4-E10 · Validation

Portes A et B paramétrables, avis de la design authority, onglet Validation et dossier de porte.

**Périmètre** : Cœur  
**Ordonnancement** : Après L4-E08, avant L4-E02.  
**Spec** : `docs/spec-roadmap.md` (l'emporte sur `docs/spec.md` en cas d'écart) ; maquettes `docs/maquettes/roadmap/`.

| Feature | Titre | Dépend de | Parallélisable |
| --- | --- | --- | --- |
| L4-E10-F01 | Complexité, cycle de validation, portes A et B paramétrables, décisions de porte et avis d'architecture | L4-E07-F01 | non |
| L4-E10-F02 | Onglet Validation, attendus, score, alertes (**partielle** : charge transverse reportée à L5-E01-F06 ; alertes de dépendances livrées par L4-E02-F02) | L4-E10-F01, L4-E02-F02 | non |
| L4-E10-F03 | Dossier de porte pptx rédigé par l'IA, losanges de porte sur la roadmap (losanges et filtre de maturité **livrés par L4-E09-F01**) | L4-E10-F02, L4-E09-F01 | oui |

**Charge transverse (L5-E01b)** : la bande « Ressources transverses » (complexité validée, portes A et B, surcharges) est intégrée aux vues capacitaires de la planification et de la roadmap (`docs/epics/L5-E01b-vues-capacitaires.md`). L'attendu de porte `charge_transverse` reste déclaratif.
