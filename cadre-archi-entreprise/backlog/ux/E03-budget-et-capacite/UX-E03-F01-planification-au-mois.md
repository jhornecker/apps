# UX-E03-F01 · Planification au mois

**Epic** : UX-E03 · Budget et capacité de la roadmap  
**Périmètre** : Cœur (domaine, application, adaptateur fichiers, API, front)  
**Dépend de** : aucune (prérequis de F02 à F06)  
**Maquette** : `docs/maquettes/refonte/24_capacite_roadmap.png` (axe mensuel) ; la roadmap garde son affichage trimestriel, regroupant les mois

## Story

En tant qu'architecte, je veux placer et déplacer initiatives et lots au mois, pour que la roadmap, le budget et la capacité raisonnent sur la même granularité que les squads (engagement de 12 mois) et que les durées de dépassement se mesurent en mois.

## Critères d'acceptation

- [ ] Un placement s'exprime en **mois** : `debut` au format `AAAA-MM`, `duree` en mois (aujourd'hui : trimestre et durée en trimestres)
- [ ] **Migration** (nouvelle étape de `ETAPES_MIGRATION`) : un trimestre devient son premier mois, une durée est multipliée par 3 ; idempotente, journalisée, `--a-blanc` disponible ; le référentiel sans placement n'est pas touché
- [ ] Le domaine (placements, scénarios, roadmap, dépendances, adhérences, brouillon, capacité) calcule au mois ; les dates des écarts du brouillon (`debut`, `fin`) passent au mois
- [ ] Roadmap et brouillon : grille **trimestrielle par défaut**, avec un zoom mensuel ; le glisser-déposer et le redimensionnement du brouillon se calent au **mois**
- [ ] Les exports (pptx, xlsx) et l'import restent cohérents : le trimestre est affiché comme un regroupement de mois
- [ ] Aucun changement visible pour qui ne place rien au mois : les placements migrés restent alignés sur le début de trimestre
- [ ] Tests de non-régression des adhérences et dépendances sur les jeux existants (résultats identiques après migration)

## Critères Étant donné / Quand / Alors

- Étant donné un lot placé « T2 2027 » sur 2 trimestres, alors après migration il est placé « 2027-04 » sur 6 mois et s'affiche à l'identique en grille trimestrielle.
- Étant donné un lot déplacé d'un mois dans le brouillon, alors l'écart enregistré est de 1 mois et les dépendances se recalculent au mois.
- Étant donné la migration relancée, alors aucun fichier n'est modifié.
