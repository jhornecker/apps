# UX-E43 · Suivi automatique des technologies par endoflife.date

> **Demandé par le porteur le 18 décembre 2026** (« Technologies : fiche latérale et endoflife.date automatisé ») : la source travaille, l'architecte traite les exceptions. La fiche d'une technologie devient le panneau latéral de `/technologies` (fait en maquette, branche `claude/project-thread-6rc6sa`) ; la page n'a plus qu'un bloc « À traiter » en tête (maquette validée le 18 décembre, calcul simulé côté front dans `utils/a-traiter-technologies.ts`). Conception détaillée : `docs/lld/suivi-technologies.md`.

**Principe** : rattachement d'office quand le nom est exactement celui d'un produit de la source ; versions de la source ajoutées d'office avec leurs dates et la position de la version précédente « à confirmer » ; dates toujours de la source, une correction à la main est une exception qui revient dans « À traiter » si la source change ; « À traiter » calculé par le serveur, versions utilisées seulement. Garde-fous de sécurité inchangés (`docs/conventions/securite.md`). Données fictives seulement.

## Features

| Feature | Objet | Étape LLD |
| --- | --- | --- |
| F01 | Versions de la source ajoutées d'office, position héritée « à confirmer », date corrigée changée par la source | T1, T2 |
| F02 | Rattachement d'office à la création, lecture immédiate d'un produit rattaché | T1, T2 |
| F03 | Bloc « À traiter » et en-tête « à jour le » servis par le serveur ; panneau : origine des dates, gestes par version | T3 |
| F04 | Technologies suivies à la main : rappel de relecture annuel | T1, T2, T3 |
| F05 | Front branché sur le serveur, calcul simulé retiré, source mémoire dans la maquette | T4 |
| F06 | Conversion (« Rattacher les technologies reconnues », à blanc d'abord), jeux fictifs, relecture Opus | T5 |

## Questions au porteur (une à la fois, LLD § 7)

Q1 (versions ajoutées d'office : seulement les supportées, recommandé), Q2 (versions saisies à la main au rattachement), Q3 (lecture immédiate au rattachement) : ouvertes.

## Règles de travail

Développement sur feu vert du coordinateur, après les réponses du porteur ; un seul travail serveur à la fois ; tests ciblés seulement ; fichiers partagés (`permissions.ts`, `composition.ts`, `chemins.ts`, catalogue d'API) fusionnés en séquence avec les autres chantiers.
