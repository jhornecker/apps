# L4-E01 · Portefeuilles et lots

Rattacher chaque initiative à un portefeuille et à une origine, découper les initiatives en lots adressables, et livrer la commande de migration du référentiel MVP.

**Périmètre** : Cœur  
**État** : réalisé (lots L1 et L2), voir `docs/epics/L4-E01.md` (bilan)  
**Ordonnancement** : Premier epic du lot 4 ; aucun autre epic du lot ne démarre avant L4-E01-F01 et F02.  
**Spec** : `docs/spec-roadmap.md` (l'emporte sur `docs/spec.md` en cas d'écart) ; maquettes `docs/maquettes/roadmap/`.

| Feature | Titre | Dépend de | Parallélisable |
| --- | --- | --- | --- |
| L4-E01-F01 | Paramétrage des portefeuilles et des origines ; rattachement des initiatives | MVP | non |
| L4-E01-F02 | Lots dans l'initiative, index des lots, cycle de vie | L4-E01-F01 | non |
| L4-E01-F03 | Consolidation aux deux niveaux, onglet Lots | L4-E01-F02 | non |
| L4-E01-F04 | Gabarit d'import enrichi (portefeuille, origine, date souhaitée, lots) | L4-E01-F02 | oui |
| L4-E01-F05 | Commande de migration du référentiel MVP | L4-E01-F01 | non |
