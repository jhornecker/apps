# TECH-E02-F06 · Lacunes de tests et vérifications laissées ouvertes par l'audit

**Epic** : TECH-E02 · Remise d'équerre  
**Priorité** : P2  
**Chaîne d'agents** : audit (vérification) → dev-back / dev-front (tests)  
**Source** : audit Opus, sections « pas vérifié » et P3-6

## Story

En tant que relecteur, je veux que les zones relevées comme non testées ou non relues le soient, afin qu'un futur changement y casse un test plutôt que la production.

## Constat et correction attendue

| Constat | Fichier | Correction |
| --- | --- | --- |
| Pas de test HTTP de la lecture des documents d'une idée | route `GET /idees/:id/documents` (`packages/api/src/routes-idees.ts`) | test 200 pour une personne sans rôle (idée visible), 404 pour une idée archivée invisible, 401 sans jeton |
| Pas de test de la vérification de jeton du MCP monté dans l'API | `packages/api/src/mcp-ecriture.ts` | tests : domaine refusé, jeton sans rôle, écriture désactivée par défaut, journalisation du refus |
| Front de l'idéation sans test de composant (le Matcher en a 2 depuis PR 80) | `components/ideation/*` (Mes matchs, liste, dialogues de dépôt et d'archivage) | tests de montage : rendu, émission, état vide, libellés aria |
| Appels à `autoriser` non vérifiés un par un (environ 400 cas d'usage) ; un seul suspect | `listeProduits` (endoflife : `application/src/requetes/rechercher-produits.ts`, `commandes/produits-endoflife.ts`) | vérifier qu'il est autorisé ou public par choix ; ajouter un test « chaque cas d'usage exporté appelle `autoriser` ou est listé public » |
| Exports, outils du chat et session du BFF non relus en détail | `application/src/requetes/exporter-*`, `application/src/chat/outils-*`, `front/server/bff/session*` | relecture sécurité (fuite hors périmètre, taille, en-têtes), constats en anomalies ou corrections |
| Pas de vérification visuelle de la personne sans rôle dans la maquette | maquette, personne `c.lefevre` | capture des écrans accessibles (Idéation, Moi) et du refus ailleurs |

## Avancement (12 déc.)

- Fait :
  - `api/tests/idees-documents.test.ts` : 200 sans rôle, en téléchargement, nom assaini, `nosniff` ; 401, 400, 403 et 404 ;
  - `api/tests/mcp-ecriture.test.ts` : inactif par défaut, rien n'écoute.
- `listeProduits` vérifié : ce n'est pas un cas d'usage exposé. C'est une aide interne, appelée seulement après `autoriser` par `rechercherProduitsEndoflife`, `lireEcranTechnologies` et les commandes de technologie.
- La couverture d'`autoriser` existe déjà : `application/tests/controle-acces.test.ts`. Ses gardes vérifient que chaque cas d'usage de la composition est déclaré dans la matrice et testé pour chaque rôle. Pas de nouveau test.
- Restent :
  - tests de composants du front de l'idéation ;
  - relecture des exports, des outils du chat et de la session du BFF ;
  - capture de la personne sans rôle.

## Test de fin

- [ ] Nouveaux tests verts ; le test de couverture d'`autoriser` passe et liste les exceptions.
- [ ] Note de relecture (exports, chat, BFF) avec constats et suites.
