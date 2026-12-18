# UX-E40-F09 · Lectures servies (W2)

LLD § 4.1, 4.4, 4.8, 4.10, 2.3.

- `GET /initiatives/:id/gate-preparation?porte=a|b` (étapes servies, calendrier, lots et build, charge, chiffrage avec référence « porte A » ou « estimation initiale », prévisions, documents « n sur 3 », complexité, séances avec date limite, inscription, cohérence).
- `POST /initiatives/:id/work-packages/load-preview` : charge des équipes toutes initiatives, projet compté avec les lots non enregistrés ; autres initiatives agrégées.
- `POST /initiatives/creation-preview` : étapes complètes ou non (ordre C1), qualification, voisines, applications proposées, placement coût × valeur (tailles en jours × TJM), trimestres proposés, durée max 8, directions, titre de reprise.
- `prochaineEtape` dans la fiche ; Roadmap capacitaire branchée sur le budget et les jours productifs de l'exercice.

## Critères d'acceptation
- Le même taux de charge dans l'aperçu du wizard et dans la Roadmap capacitaire.
- Aucun titre ni ID d'initiative hors périmètre dans l'aperçu de charge.
- Trimestre qui se termine non proposé ; durée de 1 à 8.
