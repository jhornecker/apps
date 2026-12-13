---
id: REG-DON-01
type: regle
statut: active
famille: donnees
niveau: principe
force: obligatoire
verification: entretien
critere: Chaque donnée a un seul système maître identifié (client, contrat, sinistre)
applicabilite:
  - nouveau_produit
  - evolution
source: Cadre d'architecture Lumenor Assurances 2026
origine: architecte
version: 1
titre: Un référentiel maître par donnée
tags: []
cree_le: 2026-01-20
cree_par: a.moreau
modifie_le: 2026-06-01
modifie_par: a.moreau
liens: []
commentaires: []
pieces_jointes: []
---
## Énoncé

Chaque donnée a un seul système maître identifié (client, contrat, sinistre).

## Justification

Cette règle limite la dette d'architecture sur le périmètre donnees.
