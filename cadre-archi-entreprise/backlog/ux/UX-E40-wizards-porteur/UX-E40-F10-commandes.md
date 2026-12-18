# UX-E40-F10 · Commandes atomiques (W3)

LLD § 4.2, 4.5, 4.7 bis, 4.9, 2.7.

- `enregistrerLots` (`PUT /initiatives/:id/work-packages`) : calendrier (seule saisie), lots ajoutés, modifiés, retirés, budgets, équipe sans lot, build aligné ; tout ou rien.
- `chiffrerInitiative` (`PATCH /budget/initiatives/:id/estimate`) : porte A (build, run, calendrier 1 à 8) ; porte B (run, prévisions, sous-enveloppes ; build refusé s'il vient des lots).
- `creerInitiative` étendue et `completerOpportunite` : création ou reprise en une écriture.
- `definirDirections` (admin) ; `deposerDocumentGouvernance`.

## Critères d'acceptation
- Empreinte périmée : refus, rien d'écrit. Une panne au milieu ne laisse rien à moitié.
- `build_depuis_lots`, `repartition_somme`, `trimestre_releve` testés.
