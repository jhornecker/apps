# TECH-E02-F05 · Droits : liste explicite des lecteurs, puis cloisonnement par portefeuille

**Epic** : TECH-E02 · Remise d'équerre  
**Priorité** : P1 (règle fixe : « chacun ne voit que les données auxquelles il a accès »)  
**Chaîne d'agents** : étape 1 dev-back ; étape 2 architecte-lld (Opus) → porteur → dev-back → audit  
**Source** : audit Opus P1-2 ; décision du porteur du 12 déc., 9 h 10

## Story

En tant que manager d'un portefeuille, je veux modifier et voir le détail des seuls objets de mon périmètre, tout en gardant la vue d'ensemble de la roadmap, afin que chacun n'agisse que sur ce qui le regarde.

## Constat

`packages/application/src/securite/permissions.ts:3` : `const TOUS = ROLES`. Environ 150 lectures valent `TOUS`. Tout rôle reconnu lit donc tout (budget et initiatives de tous les portefeuilles), y compris par les exports, le MCP et le chat. Un nouveau rôle hériterait de toutes ces lectures sans que personne le décide.

## Étape 1 (petite, sans changement visible)

- `TOUS` devient une liste explicite des rôles lecteurs.
- Un test échoue si un rôle de `ROLES` n'est classé ni dans les lecteurs ni dans une liste « exclus » documentée.

## Étape 2 (décision du porteur, gelée jusqu'à la fin du refactoring)

Décision du porteur :
- **modification** filtrée par portefeuille, pour les initiatives et les autres objets rattachés à un portefeuille ;
- **détail** (fiche, onglets, exports de détail) filtré par portefeuille ;
- **consultation de la roadmap** complète : tout le monde voit la roadmap entière, sans accès au détail ni à la modification hors de son périmètre.

LLD Opus d'abord. Elle traite :
- la source du périmètre (`parametrage/perimetres.yaml`, déjà utilisée par le Flash) et les rôles exemptés (architecte ? décideur ?) ;
- l'inventaire des lectures « liste » et « détail », et le traitement du MCP, du chat et des exports ;
- les objets sans portefeuille (`INI-010`), les liens entre portefeuilles (dépendances, adhérences) ;
- l'effet sur la maquette (scénarios par rôle).

## Test de fin

- [ ] Étape 1 : test de classement des rôles ; `permissions` inchangées pour les rôles actuels (test d'égalité).
- [ ] Étape 2 : critères de la LLD, au minimum ceux-ci :
  - un porteur du portefeuille A reçoit 403 sur la fiche et la modification d'une initiative du portefeuille B ;
  - il voit B dans `GET /roadmap` ;
  - même résultat par le MCP et le chat.
