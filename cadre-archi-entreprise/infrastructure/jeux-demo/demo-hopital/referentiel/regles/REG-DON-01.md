---
id: REG-DON-01
type: regle
statut: active
famille: donnees
niveau: principe
force: obligatoire
verification: entretien
critere: Chaque donnée patient a un seul système maître (identité, séjour, traitement)
applicabilite:
  - nouveau_produit
  - evolution
source: Cadre d'architecture Groupe hospitalier Hélianthe 2026
origine: architecte
version: 1
titre: Un référentiel maître par donnée patient
tags: []
cree_le: 2026-01-20
cree_par: c.fabre
modifie_le: 2026-06-01
modifie_par: c.fabre
liens: []
commentaires: []
pieces_jointes: []
---
## Énoncé

Chaque donnée patient a un seul système maître (identité, séjour, traitement).

## Justification

Cette règle limite la dette d'architecture sur le périmètre donnees.
