# UX-E37-F03-fiche-de-passage · Fiche de passage calculée

**Epic** : UX-E37 · Séance du comité de mise en production
**Sources** : règle du porteur du 16 décembre 2026, PNG `seance-mep-v3` et `parametrage-checklist-mep`
**LLD** : `docs/lld/seance-mep.md` (§ 2.3, étapes S1 et S3)

## Story

En tant que membre du comité, je veux déplier une version et voir sa checklist déjà renseignée par ce que Cadre sait, avec un compteur, pour aller droit aux points qui manquent.

## Règles

| RG | Règle |
| --- | --- |
| RG-SMEP-08 | Ordre de calcul d'un point : réponse marquée, sinon calcul Cadre, sinon « manque » pour un point manuel. |
| RG-SMEP-09 | Point « documents » : une ligne par document, fait si le lien existe, lien servi. |
| RG-SMEP-10 | « Aucune NC ouverte » : fait sans NC non levée qui concerne l'initiative (Q3). |
| RG-SMEP-11 | « Autres versions le même soir » : signal « ! » (jamais compté), d'autres versions nommées seulement si l'utilisateur peut les lire. |
| RG-SMEP-12 | Compteurs servis : « Checklist n sur m · k N/A » (N/A et signaux hors total). |

## Critères d'acceptation

- [ ] Rendu conforme au PNG séance (quatre blocs de rubriques, mentions « Cadre », « marqué en séance », « ajouté en séance »).
- [ ] Le front ne calcule ni état ni compteur.

## Tests

Domaine : `ficheDePassage` (tous les cas, modèle changé après figeage). Use case : lecture enrichie, droits de lecture des autres versions.
