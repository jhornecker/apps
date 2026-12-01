# L4-E10-F01 · Complexité, cycle de validation, portes A et B paramétrables, décisions de porte et avis d'architecture

**Epic** : L4-E10 · Validation  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → dev-front → audit  
**Parallélisable** : non  
**Dépend de** : L4-E07-F01  
**Référence spec** : `docs/spec-roadmap.md` › Validation des initiatives : portes A et B  
**Maquette** : —

## Story

En tant qu'architecte, je veux que chaque initiative suive un cycle de validation à deux portes, tracées par des décisions.

## Critères d'acceptation

- [x] Champ `validation` : idee → avant_projet → en_realisation → livree ; ajournee et abandonnee possibles à chaque porte
- [x] Champ `portes` (décisions A et B, date prévue, instance, avis) ; décisions de type `porte` (issues A : go, ajourné, no-go ; B : go, go avec réserves, ajourné, no-go) et `avis_architecture` (favorable, avec réserves, défavorable)
- [x] Noms, attendus et issues paramétrables dans `portefeuilles.yaml` ; le principe des deux portes ne l'est pas
- [x] Champ `complexite` (simple, moyenne, complexe, liste paramétrable), proposée par l'IA, prise en compte après validation humaine
- [x] Ordre non respecté : alerte, jamais blocage
- [x] Étape de migration des statuts d'instruction

## Règles métier

Règles citées : RG-GAT-01, RG-GAT-04 (et RG-TRV-04 pour la complexité). Sources : `docs/spec-roadmap.md` › Validation des initiatives : portes A et B, Registre des décisions et instances, Règles de gestion consolidées.

1. **Deux portes** (RG-GAT-01) : toute initiative passe la porte A (opportunité : faut-il cadrer ?) puis la porte B (lancement : peut-on lancer ?), chacune **tracée par une décision de type `porte`**. Cycle : idee → (A) → avant_projet → (B) → en_realisation → livree ; ajournee et abandonnee à chaque porte. L'avant-projet est la période entre A et B.
2. **Issues** : A go, ajourné, no-go ; B go, go avec réserves, ajourné, no-go. Une issue hors des issues paramétrées de la porte n'est pas proposée.
3. **Effet** : l'acceptation d'une décision de porte fait avancer le cycle (go : avance sans reculer ; ajourné : ajournee ; no-go : abandonnee). Une décision refusée ne change rien.
4. **Rien n'est bloqué** : une porte B tranchée sur une idée est appliquée, `porte_non_tracee` signale l'ordre non respecté.
5. **Avis de la design authority** : décision `avis_architecture` (favorable, avec réserves, défavorable), rendue par l'instance d'architecture ; accepté, il remplit le prérequis de la porte B. Avec l'extension Architecture, l'instance est la revue d'architecture ; sans elle, le comité DSI trace l'avis.
6. **Qui franchit** : porte A, comité du portefeuille ; porte B, comité DSI ; paramétrable (`instance` de chaque porte).
7. **Paramétrage** : libellé, attendus, issues, instance, prérequis, trimestres fermés par porte ; complexités. Le principe des deux portes est fixe.
8. **Complexité** (RG-TRV-04) : l'assistant la propose (brouillon) à partir des réponses de qualification validées ; seule la valeur validée par un humain est prise en compte.
9. **Score de complétude** (RG-GAT-04) : indicatif, la décision reste celle de l'instance (détail en F02).
10. **Migration** : le statut d'instruction devient le cycle de validation ; aucune décision de porte n'est inventée.

## Cas limites

- Décision de porte acceptée sans issue (ni proposée ni choisie) : erreur de saisie avant toute écriture, rien n'est écrit.
- Décision refusée ou jamais décidée : le cycle ne bouge pas. Initiative disparue : la décision existe, alerte `porte_sans_effet`.
- Une porte A acceptée sur une initiative déjà en réalisation ne la fait pas reculer ; une initiative livrée ou abandonnée ne bouge plus.
- Une porte déjà tranchée ne se replanifie pas ; une proposition de décision encore ouverte pour la même porte n'est pas doublée.
- Sortie de l'assistant invalide, hors liste de complexités, quota atteint, assistant absent : rien n'est écrit, mode dégradé (choix humain).
- Code de complexité hors liste paramétrée à la validation : accepté (rien ne bloque), affiché.
- Initiative sans portefeuille ou fichier d'avant L4-E10 : lecture tolérante, cycle déduit du statut ; fichier illisible : erreur journalisée, fichier intact.
- Rôles : proposer une porte (architecte), demander un avis et planifier (architecte, porteur de l'initiative), accepter (décideur), lire (tous).

## Dépendances

L4-E07-F01 (décisions typées, instances), L4-E01 (portefeuilles, lots : RG-LOT-03 branchée), L4-E08 (modèle d'effet à l'acceptation, étape de migration).

## Questions ouvertes

1. Qui franchit : défaut retenu, porte A au comité du portefeuille, porte B au comité DSI, paramétrable.
2. **Prise en compte d'un avis défavorable** : retenu, un avis accepté, quelle que soit sa teneur, remplit le prérequis ; sa teneur est affichée. À confirmer par le métier.
3. **Date prévue** : la spec écrit un mois (`2027-06`), le développement retient une date entière.
4. **Initiatives déjà avancées sans décision de porte** : retenu, elles gardent leur cycle déduit du statut et portent l'alerte `porte_non_tracee` jusqu'à saisie de leurs portes.
5. Issue d'une porte : retenu, posée par le décideur à l'acceptation (champ de `deciderAdr`), le cycle du registre étant inchangé.

## Définition de terminé

- [x] LLD validé (`docs/lld/L4-E10-F01.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
