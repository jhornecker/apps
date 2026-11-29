---
id: REG-SAAS-01
type: regle
statut: active
famille: saas
niveau: standard_technique
force: obligatoire
verification: entretien
critere: L'authentification passe par l'annuaire d'entreprise
applicabilite:
  - nouveau_produit
  - remplacement
  - evolution
source: Cadre d'architecture Distrinova 2026
origine: architecte
version: 1
titre: SSO obligatoire pour tout SaaS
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

L'authentification passe par l'annuaire d'entreprise.

## Justification

Cette règle vise à limiter la dette d'architecture sur le périmètre saas.
