# UX-E37 · Séance du comité de mise en production : fiche de passage, checklist client, verdict

> **Demandé par le porteur le 16 décembre 2026** : le comité de mise en production n'est pas un comité de décision. Une séance MEP liste les versions inscrites depuis la fiche ; chaque version se déplie en fiche de passage (checklist propre au client, réglée dans le Paramétrage, **jamais bloquante**, modifiable en séance), puis un verdict. PNG figés : `usabilite/seance-mep/seance-mep-v3.png`, `usabilite/seance-mep/parametrage-checklist-mep.png`. Conception détaillée : `docs/lld/seance-mep.md`. Suite de UX-E16 (mises en production).

**Principe** : le serveur calcule l'état de chaque point et les compteurs ; Cadre coche seul ce qu'il sait déjà (documents de gouvernance, NC, autres versions le même soir) ; la checklist éclaire, elle n'empêche jamais un verdict. Données fictives seulement.

## Features

| Feature | Objet | Étape LLD |
| --- | --- | --- |
| F01 | Régler la checklist du client dans le Paramétrage | S1, S2 |
| F02 | Deux documents de plus : PV de recette, plan de retour arrière ; heure de bascule | S1 |
| F03 | Fiche de passage calculée (points Cadre, compteurs) | S1, S3 |
| F04 | Marquer un point et ajouter une entrée, avant et pendant la séance | S3 |
| F05 | Verdict « acceptée sous réserve » et réserves suivies en actions | S4 |
| F06 | Verdict modifiable jusqu'à la clôture, fiche figée, NC sur la version, clôture qui reporte | S4, S5 |

## Questions au porteur (une à la fois, LLD § 6)

Q1 NC automatique « documents manquants » : RETIRÉE (17 déc.) ; Q2 comité élargi (architecte, resp. production, animateur ; Paramétrage : architecte + resp. production), tranchée 17 déc. ; Q3 « Aucune NC ouverte » = toutes les NC de l'initiative, tranchée 17 déc. ; Q4 le porteur prépare ses points depuis sa fiche, tranchée 17 déc. **LLD close.**

## Règles de travail

Développement après les réponses du porteur ; un seul travail serveur à la fois ; tests ciblés seulement ; branche poussée sans PR (le coordinateur réunit). Ne pas toucher aux fichiers Roadmap, Arbitrage, Écarts (fil mobile).
