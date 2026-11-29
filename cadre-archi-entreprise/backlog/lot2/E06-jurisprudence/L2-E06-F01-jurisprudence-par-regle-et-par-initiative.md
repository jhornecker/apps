# L2-E06-F01 · Jurisprudence par règle et par initiative

**Epic** : L2-E06 · Jurisprudence  
**Lot** : Lot 2  
**Chaîne d'agents** : LLD → dev-back → audit  
**Parallélisable** : oui (worktree)  
**Dépend de** : aucune  
**Référence spec** : Écrans › 5 et 7

## Story

En tant qu'architecte, je veux voir les ADR qui ont appliqué une règle ou y ont dérogé, et les décisions comparables pour une initiative.

## Critères d'acceptation

- [ ] Bloc jurisprudence des fiches règle et ADR
- [ ] Proposition de décisions comparables par l'assistant

## Règles métier

- **Décision rendue** : seuls les ADR `accepte`, `refuse`, `remplace`, `deprecie` forment la jurisprudence (spec, Écrans › 5 : cycle de vie).
- **Règle** : la fiche liste les ADR qui agissent sur elle (`cree`, `modifie`, `deroge`, lien `agit_sur`) ou qui tranchent une initiative évaluée sur elle (`applique`) (spec, Écrans › 7 : « ADR qui l'appliquent ou y dérogent »).
- **ADR** : la fiche montre les autres décisions rendues sur les règles où il agit (spec, Navigation › Liens).
- **Initiative** : décisions rendues sur les règles où elle est en écart, et décisions comparables classées par un score (règle en écart commune, application, gap, catégorie) avec leurs raisons (spec, Écrans › 3, onglet Décisions).
- **Assistant** : propose, parmi des candidats choisis par le code, les décisions comparables avec un motif ; passe par le port `Assistant`, sortie validée puis vérifiée, tracée, rien d'écrit (conventions/ia.md).
- Lecture : tout rôle ; proposition de l'assistant : architecte.

## Cas limites

- Règle sans aucune décision : état vide. Règle, ADR ou initiative inexistante : objet introuvable. ID d'un autre type : refus (validation).
- ADR brouillon ou proposé : exclu. ADR transverse sans initiative : accepté (jamais par application, gap ou catégorie).
- L'ADR d'une initiative n'est pas comparable à elle-même ; un ADR n'est pas sa propre jurisprudence.
- Plafonds : 50 décisions par règle (total rendu), 10 comparables, 20 règles.
- Sortie de l'assistant : ADR inconnu, doublon, JSON invalide : rejetée entière. Assistant absent, indisponible, quota : mode dégradé, bloc calculé intact. Instruction dans un titre ou un corps d'ADR : donnée, sans effet.
- Rôle lecteur ou porteur : lecture possible, bouton de l'assistant absent et commande refusée.

## Critères d'acceptation détaillés

- Étant donné un ADR accepté qui déroge à REG-X, quand je lis la jurisprudence de REG-X, alors je vois cet ADR, relation « déroge », statut et date de décision.
- Étant donné un ADR accepté pour une initiative évaluée sur REG-X sans lien `agit_sur`, alors il apparaît en relation « applique » avec l'évaluation.
- Étant donné une initiative en écart sur REG-X, quand je lis sa jurisprudence, alors je vois les décisions sur REG-X et les comparables avec score et raisons ; ses propres ADR en sont absents.
- Étant donné un assistant actif, quand l'architecte demande la proposition, alors la réponse ne contient que des candidats, chacun avec un motif, et l'appel est tracé ; sinon `degrade` est vrai.

## Questions ouvertes

Hypothèses prudentes retenues (voir `docs/epics/L2-E06.md`, hypothèses 1 à 8) : sens de « appliquent », pondérations du score, proposition non persistée, lecture ouverte à tous.

## Définition de terminé

- [ ] LLD validé (`docs/lld/L2-E06-F01.md`) si la chaîne le prévoit
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
