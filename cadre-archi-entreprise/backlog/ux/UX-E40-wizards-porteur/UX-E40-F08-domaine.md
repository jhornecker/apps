# UX-E40-F08 · Règles du domaine des wizards (W1)

LLD : `docs/lld/wizards-porteur-serveur.md` § 2. Spec : `spec-2026-12-18.md` RG-PB-01 à 08.

- Un seul paramètre de jours productifs : `Exercice.joursProductifsEtpAn` (défaut 210), lu par `joursProductifsTrimestre` ; retrait de `JOURS_PRODUCTIFS_TRIMESTRE` (50) et de `ParametresCaf.joursProductifsTrimestre` (55, ignoré à la lecture).
- `LotInitiative.budget` (montant simple, nullable, omis tant que nul, clé Budget) ; `buildDeInitiative` (Σ lots si tous budgétés, sinon saisi + « n lots sans budget ») ; `alignerBuildSurLots`.
- `chargeDesEquipes(…, joursTrimestre)` : jours d'un lot = `chargeJh` saisi, sinon charge interne de son budget, sinon part de la charge budgétaire de l'initiative, sinon 1 ETP ; sans lot : charge interne du build.
- `proposerPrevisions` (budget et trimestres des lots, sinon parts égales ; total = build ; phasage par lot).
- `etatQualification` (une réponse déduite ne compte que si son champ est rempli).
- Attendus dérivés `qualification` et `objectifs` ; `attendusDeLaPreparation` (porte B sans porte A : attendus de A en tête).
- `limiteInscriptionSeance` (délai par type d'instance, défaut 7 j, surcharge par séance) ; `coherenceCharge` ; schéma des directions.

## Critères d'acceptation
- Une recherche de `JOURS_PRODUCTIFS_TRIMESTRE` et `JOURS_TRIMESTRE` ne trouve rien.
- Lots 90 et 220 k€ : build 310 ; retirer le second : 90.
- Prévisions : T3 90, T4 110, T1 110 ; total = build.
- Équipe de 4 personnes, 160 j ailleurs + 65 j ici sur T4 : 107 % (arrondi entier), surcharge, rien de bloqué.
- Qualification : même nombre quel que soit l'appelant ; sponsor vide non compté.
