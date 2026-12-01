# TECH-E01-F02 · Imbrication de fonctions (Sonar S2004)

**Epic** : TECH-E01 · Qualité, dette technique et mise au point  
**Périmètre** : Cœur  
**Chaîne d'agents** : dev-back → audit  
**Parallélisable** : oui  
**Dépend de** : —  
**Référence** : `docs/bilan-global-lots-4-6.md` § 7

## Story

En tant que mainteneur, je veux que les fonctions ne s'imbriquent pas sur plus de 4 niveaux, afin que les commandes d'écriture restent lisibles et testables.

## Contexte

Treize issues S2004, toutes dans le même motif : une commande qui enveloppe `avecVerrou` / `enEcriture`, puis un `await` dans une boucle `map`/`forEach` avec une fonction anonyme dans une autre. Fichiers relevés :

- `application/src/commandes/dependances.ts`, `derogation-dependance.ts`, `scenarios.ts`, `validation.ts` ;
- `application/src/requetes/validation.ts`.

## Critères d'acceptation

- [ ] Les corps imbriqués sont extraits en fonctions nommées au niveau du module, qui reçoivent explicitement leurs dépendances
- [ ] Le comportement transactionnel est inchangé : le verrou couvre exactement les mêmes écritures, dans le même ordre
- [ ] Les tests existants passent sans modification ; un test de caractérisation couvre l'ordre des écritures pour chaque commande touchée
- [ ] Le motif est réutilisable : une aide commune (`commun.ts`) si trois commandes ou plus partagent la même forme

## Questions ouvertes

- Aucune ; à traiter conjointement avec F01 pour les fichiers qui portent aussi une complexité cognitive (`commandes/validation.ts`, `decisions.ts`).
