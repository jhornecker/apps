# UX-E12-F06 · Retrait des clichés de roadmap

**Epic** : UX-E12 · Parcours portefeuille simplifié  
**Périmètre** : domaine, application, API, front  
**Sources** : décision D7  
**Dépend de** : F03 (la Roadmap n'a plus de geste « cliché »)  
**LLD** : [UX-E12-L3-LLD.md](UX-E12-L3-LLD.md) (lot L3, fait)

## Contexte

Clichés de roadmap (`creerCliche`, Roadmap, Planification, Scénarios) et snapshots de budget (`prendreSnapshot`, onglet Snapshots, clôture) sont rangés dans le même dossier `cliches/` ; le contenu budget est nul pour un cliché de roadmap (`domaine/src/cliches.ts:78-87`). Le porteur : « le snapshot répond à figer un exercice budgétaire ».

## Règles

| RG | Règle | Source |
| --- | --- | --- |
| RG-RCL-01 | Supprimés : `creerCliche`, `listerCliches`, `lireCliche`, `comparerAvecCliche` (`permissions.ts:87-90`), `application/src/commandes/cliches.ts`, `requetes/cliches.ts`, leurs routes et les gestes du front (`pages/roadmap.vue:167`). | D7 |
| RG-RCL-02 | Une seule liste : les **snapshots du budget** (onglet Snapshots de la page Budget, clôtures). Leur schéma, leurs droits et leurs gestes (Comparer, Acter) ne changent pas. | D7 |
| RG-RCL-03 | Le contenu « roadmap » d'un cliché (placements) n'est plus écrit ni lu ; `budget` devient requis pour un nouveau cliché. Aucune migration. **Correction (L3, V1) : `CLI-2026-01` est un snapshot de budget : il est gardé, régénéré sans partie roadmap.** | D2, Q16 |

## Critères d'acceptation

- [x] Aucune trace d'un cliché de roadmap dans le front, l'API et le domaine.
- [x] Les snapshots de budget, leur comparaison et leur acte passent leurs tests existants.
