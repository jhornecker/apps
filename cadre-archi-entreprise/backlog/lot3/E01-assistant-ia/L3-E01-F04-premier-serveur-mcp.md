# L3-E01-F04 · Premier serveur MCP (initiatives et ADR)

**Epic** : L3-E01 · Assistant IA  
**Lot** : Lot 3 (L3 de l'epic)  
**Chaîne d'agents** : refinement → architecte-lld → dev-back → audit  
**Parallélisable** : oui, après F01 (un autre agent, hors de cette passe)  
**Dépend de** : L3-E01-F01 (registre d'outils)  
**Référence spec** : Ports (« Lot 3 : adaptateurs MCP ») ; `docs/conventions/architecture.md` (`packages/mcp`, « Les use cases sont exactement ce que l'API (et plus tard le serveur MCP) expose ») ; `securite.md` (« Lot 3 : les clients MCP appelleront l'API avec un jeton OAuth (bearer) émis par le même IdP »)

## Story

En tant qu'utilisateur d'un assistant tiers (Copilot, Claude, tout client MCP), je veux interroger les initiatives et les ADR de Cadre depuis cet assistant, avec mes droits, pour consulter l'état de la démarche sans ouvrir l'application. On étendra ensuite à d'autres objets.

## Critères d'acceptation

- [x] Nouveau paquet `packages/mcp` (adaptateur entrant, comme `api`) : serveur MCP en HTTP (transport « Streamable HTTP », JSON-RPC 2.0 : `initialize`, `tools/list`, `tools/call`)
- [x] Outils = ceux du **registre d'outils de F01** marqués `mcp` et du périmètre `initiatives` ou `adr` : aucun outil réécrit, aucune règle métier dans le paquet
- [x] Authentification par jeton OAuth bearer de l'IdP (même vérificateur que l'API) ; chaque appel s'exécute avec l'identité et le rôle du porteur du jeton
- [x] Lecture seule : aucun outil d'écriture ni `proposer_creation`
- [x] Contenu des fiches rendu en données délimitées ; plafonds de taille, limitation de débit, journal sans contenu
- [x] Extensible : ajouter un périmètre = marquer des outils du registre, pas de code de protocole

Précisés :

1. Étant donné un client MCP et un jeton valide d'un lecteur, quand il appelle `tools/list`, alors il reçoit les outils de lecture des périmètres `initiatives` et `adr` permis à son rôle, avec leurs schémas JSON dérivés de zod.
2. Étant donné `tools/call lire_fiche { id: "ADR-004" }`, quand le jeton est valide, alors la fiche est rendue ; sans jeton ou avec un jeton invalide : 401 ; outil d'un autre périmètre ou d'écriture : erreur JSON-RPC « outil inconnu ».
3. Étant donné un refus de rôle par le use case, alors l'erreur MCP est `non_autorise`, journalisée, sans contenu.
4. Étant donné un contenu de fiche contenant des instructions, alors il est rendu comme donnée (le client MCP est averti dans la description de l'outil), et le serveur n'expose aucun moyen d'écrire.

## Règles métier

- **R1** Le serveur ne contient aucune logique métier : il traduit MCP vers le registre (architecture).
- **R2** Identité : celle du jeton, jamais un compte de service.
- **R3** Périmètre v1 : initiatives et ADR (lecture : recherche, fiche, listes, ADR en attente, jurisprudence d'une initiative ou d'un ADR, versions).

## Cas limites

Jeton expiré, mauvaise audience, requête JSON-RPC invalide, lot (batch) trop gros, corps trop gros, outil dont l'entrée est invalide (`-32602`), débit dépassé (429).

## Dépendances

F01 (registre). Autres : IdP déjà configuré (`CADRE_OIDC_*`). Aucun schéma d'objet touché : pas d'ADR.

## Questions ouvertes

Voir `docs/lld/L3-E01-F04.md` › À valider (protocole écrit à la main ou SDK officiel ; exposition ou non d'une écriture sous confirmation côté client ; audience OAuth distincte).

## Définition de terminé

- [x] LLD validé (`docs/lld/L3-E01-F04.md`)
- [x] `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent
- [x] Audit : fusion possible
