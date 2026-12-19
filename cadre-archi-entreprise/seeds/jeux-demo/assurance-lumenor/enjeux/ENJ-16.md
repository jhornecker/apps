---
id: ENJ-16
type: enjeu
statut: valide
niveau: operationnel
origine: sdsi
porteur: p.garnier
indicateur: null
horizon: 2028
resultats_cles:
  - id: KR-1
    libelle: Part des applications sur technologie hors support
    mode: calcule
    unite: pourcentage
    depart: null
    actuel: null
    cible: 0
    echeance: null
    calcul:
      code: part_applications_hors_support
      critiques: false
    mis_a_jour_le: 2026-11-30
  - id: KR-2
    libelle: Applications exposées en API
    mode: calcule
    unite: pourcentage
    depart: null
    actuel: null
    cible: 50
    echeance: null
    calcul:
      code: part_applications_etiquette
      etiquette: api
    mis_a_jour_le: 2026-11-30
titre: Résorber la dette applicative
tags: []
cree_le: 2026-02-02
cree_par: a.moreau
modifie_le: 2026-09-14
modifie_par: a.moreau
liens:
  - type: repond_a
    cible: ENJ-04
commentaires: []
pieces_jointes: []
---
## Pourquoi

Plusieurs applications critiques reposent sur des versions hors support.
