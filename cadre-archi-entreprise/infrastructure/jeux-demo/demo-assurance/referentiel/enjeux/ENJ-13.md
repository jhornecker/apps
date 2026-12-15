---
id: ENJ-13
type: enjeu
statut: valide
niveau: operationnel
origine: sdsi
porteur: k.blanc
indicateur: null
horizon: 2027
resultats_cles:
  - id: KR-1
    libelle: Services critiques avec plan de reprise testé
    mode: saisi
    unite: nombre
    depart: 2
    actuel: 6
    cible: 14
    echeance: null
    calcul: null
    mis_a_jour_le: 2026-11-30
  - id: KR-2
    libelle: Applications conformes à la règle de continuité
    mode: calcule
    unite: pourcentage
    depart: null
    actuel: null
    cible: 100
    echeance: null
    calcul:
      code: part_applications_conformes
      regle: REG-SEC-03
    mis_a_jour_le: 2026-11-30
titre: Atteindre la conformité DORA
tags: []
cree_le: 2026-02-02
cree_par: a.moreau
modifie_le: 2026-09-14
modifie_par: a.moreau
liens:
  - type: repond_a
    cible: ENJ-03
  - type: vise
    cible: CAP-65
    niveau: null
commentaires: []
pieces_jointes: []
---
## Pourquoi

Le règlement impose registre des prestataires TIC, tests de résilience et plans de sortie.
