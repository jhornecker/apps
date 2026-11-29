---
id: REG-SEC-01
type: regle
statut: active
famille: securite
niveau: standard_technique
force: obligatoire
verification: flux
critere: TLS 1.2 minimum sur tous les flux
applicabilite:
  - nouveau_produit
  - evolution
  - remplacement
  - tactique
source: Cadre d'architecture Distrinova 2026
origine: architecte
version: 1
titre: Chiffrement des données en transit
tags: []
cree_le: 2026-01-20
cree_par: a.durand
modifie_le: 2026-06-01
modifie_par: a.durand
liens: []
commentaires: []
pieces_jointes: []
---
## Énoncé

TLS 1.2 minimum sur tous les flux.

## Justification

Cette règle vise à limiter la dette d'architecture sur le périmètre securite.
