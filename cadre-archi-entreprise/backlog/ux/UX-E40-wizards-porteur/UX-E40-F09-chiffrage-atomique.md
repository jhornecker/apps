# UX-E40-F09 · Chiffrage atomique et charge transverse

**Epic** : UX-E40 · **LLD** : § 4.2, 4.3 (étape W2)

## Story

En tant que porteur, je veux enregistrer mon chiffrage (build, run, démarrage, durée, répartition par trimestre, sous-enveloppes) en un seul geste, pour ne jamais laisser un chiffrage à moitié écrit ni écraser la saisie de quelqu'un d'autre.

## Règles

| RG | Règle |
| --- | --- |
| RG-WIZ-10 | `chiffrerInitiative` : une garde, une empreinte obligatoire, une écriture, une ligne d'historique ; réutilise les règles existantes (RG-AJU-09, calendrier, étalement, exercice clos). |
| RG-WIZ-11 | Porte A : `build` remplace l'unique sous-enveloppe ou en crée une (capex, interne) ; plusieurs sous-enveloppes : `build_ambigu`. |
| RG-WIZ-12 | Répartition : trimestres contigus, somme = build (`repartition_somme`), démarrage et durée en découlent ; trimestre déjà relevé refusé. |
| RG-WIZ-13 | `definirChargeTransverse` : un pourcentage ou des jours, réparti sur les fonctions (RG-WIZ-02), écrit dans `transversesPct`. |

## Critères d'acceptation

- [ ] Le wizard de porte B n'enchaîne plus quatre commandes ni ne relit l'empreinte entre elles.
- [ ] Une empreinte périmée refuse tout le chiffrage (`conflit_modification`), rien n'est écrit.

## Tests

Application : une écriture, conflit, `build_ambigu`, `repartition_somme`, exercice clos, coût alloué conservé.
