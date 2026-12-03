# UX-E03-F07 · Brouillon de roadmap identique à la roadmap

**Epic** : UX-E03 · Budget et capacité de la roadmap (modifie le brouillon d'UX-E02)  
**Périmètre** : Cœur (application, API, front)  
**Dépend de** : UX-E02-F01 à F05, UX-E03-F04, UX-E03-F05

## Story

En tant qu'architecte, je veux que le brouillon de roadmap offre **les mêmes options que la roadmap** et parte de **la version que je regardais**, pour simuler sans perdre mon contexte.

## Décisions de cadrage (porteur, 3 décembre 2026)

| Sujet | Décision |
| --- | --- |
| Base du brouillon | **La version affichée au moment où l'on clique sur « Brouillon »** |
| Paramètres | **Tous les paramètres sont figés puis reportés** dans le brouillon : fenêtre de dates, scénario ou composition, sélection de portefeuilles, filtres (origine, maturité, priorité), exercice |
| Options | Le brouillon présente **les mêmes options** que la roadmap : sélection des dates, du scénario, de la composition, des filtres |
| Capacité | Les **onglets capacitaires** de la roadmap (bascule Capacité, vue au trimestre, ancienne vue capacitaire) sont **présents aussi** dans le brouillon |

## Critères d'acceptation

- [ ] Au clic sur « Brouillon », la base mémorise **tous les paramètres de la vue courante** (année et exercice, composition ou scénario par portefeuille, sélection, filtres, vue et mode) ; le brouillon s'ouvre exactement sur ce qui était affiché
- [ ] La base est **affichée dans le brouillon** (« Base : roadmap Digital 2027, scénario SCN-DIG-B, au 3 décembre ») et ne change pas tant que le brouillon existe
- [ ] Le brouillon offre les **mêmes sélecteurs** que la roadmap (dates, scénario, composition, filtres), via les mêmes composants ; changer un paramètre dans le brouillon ne modifie pas la base d'origine
- [ ] **Bascule Planning / Capacité** présente dans le brouillon quand les extensions Capacité et Budget sont actives ; mêmes histogrammes, mêmes verdicts, recalculés à chaque geste (F05)
- [ ] Les **écarts avec la base** (F05) restent affichés ; le retour à la roadmap rouvre la vue d'origine avec ses paramètres
- [ ] Un brouillon déjà existant sans paramètres mémorisés (créé avant cette feature) est lisible : paramètres par défaut de la roadmap courante
- [ ] Aucun texte en dur ; états vide, chargement, erreur ; ni écriture hors brouillon ni perte de données

## Critères Étant donné / Quand / Alors

- Étant donné la roadmap sur la composition « souhaitée » 2028 filtrée sur la priorité P1, quand je clique sur Brouillon, alors le brouillon s'ouvre sur 2028, composition souhaitée, filtre P1.
- Étant donné un brouillon ouvert, quand je change l'année dans le brouillon, alors la base mémorisée reste visible et inchangée.
- Étant donné les extensions Capacité et Budget actives, alors le brouillon affiche la bascule Capacité et sa vue au trimestre, recalculée sur ses placements.

## Questions ouvertes

- **Concurrence** : plusieurs brouillons, ou un seul par utilisateur ? (déjà ouverte dans UX-E02)
- **Changer de scénario dans le brouillon** : repart-il de la base du nouveau scénario (perte des gestes) ou garde-t-il les gestes ? Hypothèse : avertissement avant de perdre les gestes.
