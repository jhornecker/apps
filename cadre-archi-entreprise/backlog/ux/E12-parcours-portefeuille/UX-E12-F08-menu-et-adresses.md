# UX-E12-F08 · Menu simplifié, anciennes adresses et seeds

**Epic** : UX-E12 · Parcours portefeuille simplifié  
**Périmètre** : front, seeds  
**Sources** : décisions D1, D2, D4 ; réponse R6 ; question Q16 ; maquette validée le 7 décembre 2026, écran 1  
**Dépend de** : F05, F06, F07  
**LLD** : non

## Règles

| RG | Règle | Source |
| --- | --- | --- |
| RG-MEN-01 | Le menu perd Planification, Priorisation, Scénarios (`front/utils/menu.ts:18, 19, 24`) et Capacité (l. 34) ; `scenario` sort de `RUBRIQUE_PAR_TYPE` (l. 48). Ordre gardé : Flash, Roadmap, Initiatives, Adhérences, Décisions, Instances, Applications, Technologies ; extensions et configuration inchangées. | D1, D4, maquette écran 1 |
| RG-MEN-02 | Les anciennes adresses `/priorisation`, `/planification`, `/scenarios`, `/capacite` et les fiches `SCN-…` sont **supprimées, sans redirection** : rien n'a encore été livré. Aucun lien interne n'y mène plus (test). | R6 |
| RG-MEN-03 | **Seeds régénérés** : plus de `seeds/referentiel/scenarios/` (11 fichiers), ni `DEC-011` (priorisation), ni `DEC-013` (planification, déjà régénérés en L3) ; `cliches/CLI-2026-01.md` est un snapshot de budget : gardé (correction L3) ; plus de `rang` sur les 10 initiatives qui en ont ; lots des initiatives d'exemple datés (`demarrage`, `equipe` sur quelques-uns, dont un lot avant le démarrage pour montrer l'alerte). `seeds/README.md` à jour. | D2, Q16 |
| RG-MEN-04 | Aucun code ne reprend un ancien référentiel : pas d'étape de migration, pas de lecture tolérante des clés retirées au-delà de ce que zod ignore déjà. | Q16 |

## Critères d'acceptation

- [ ] Fidèle à l'écran 1 de la maquette (menu après).
- [ ] `pnpm` démarre sur les seeds régénérés sans erreur de lecture ; l'index se reconstruit.
- [ ] Les 4 contrôles passent.
