# L4-E01-F05 · Commande de migration du référentiel MVP

**Epic** : L4-E01 · Portefeuilles et lots  
**Lot** : Lot 4 · Roadmap  
**Périmètre** : Cœur  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : non  
**Dépend de** : L4-E01-F01  
**Référence spec** : `docs/spec-roadmap.md` › Mise en œuvre › Changements à appliquer au MVP existant  
**Maquette** : —

## Story

En tant qu'administrateur, je veux une commande qui migre un référentiel existant vers le modèle du lot 4, idempotente et journalisée.

## Critères d'acceptation

- [ ] Commande CLI (`pnpm migrer`) sur le répertoire du référentiel, avec mode `--a-blanc` qui liste les changements sans écrire
- [ ] Idempotente : la relancer ne change rien ; chaque fichier modifié passe par l'écriture atomique et l'historique
- [ ] Journal de migration (fichier et sortie) : objets modifiés, renommés, ignorés, en erreur
- [ ] Étapes, livrées au fil des epics : `roadmaps` → `origine` et portefeuille à saisir (L4-E01) ; `adr` → `decision` de type `adr`, `revue` → `instance` de type `revue_architecture` (L4-E07) ; scénario « référence » par portefeuille avec les périodes existantes, puis élu (L4-E08) ; statuts d'instruction → cycle de validation (L4-E10)
- [ ] L'index est reconstruit en fin de migration

## Règles métier

À détailler par l'agent `refinement` à partir de `docs/spec-roadmap.md`.

Principes non négociables (spec-roadmap, Mise en œuvre) : rien ne bloque une saisie, tout écart lève une alerte ; tout chiffre affiché est calculé par du code, déterministe et testé ; l'IA ne produit que des brouillons validés par un humain ; une extension inactive ne laisse aucune trace à l'écran.

## Cas limites

_À compléter par l'agent `refinement`._

## Questions ouvertes

1. La spec livre la migration « avec L4-E01 » alors que ses étapes dépendent de L4-E07, L4-E08 et L4-E10 : hypothèse retenue, une commande unique livrée ici, chaque epic ajoutant son étape.
2. Correspondance des anciens statuts d'instruction vers le cycle de validation : à fournir par la spec (L4-E10).

## Définition de terminé

- [ ] LLD validé (`docs/lld/L4-E01-F05.md`)
- [ ] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [ ] Audit : fusion possible
