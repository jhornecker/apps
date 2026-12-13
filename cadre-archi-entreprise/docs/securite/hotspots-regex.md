# Hotspots Sonar S5852 (regex à retour arrière) : décisions

Revue du 12 décembre 2026 (TECH-E02-F03), sur l'export Sonar du porteur : 42 hotspots « à revoir ». Une regex n'est un risque réel que si elle s'applique à une entrée externe non bornée.

Les décisions possibles :
- **réécrite** : la regex est supprimée ou remplacée par un code linéaire ;
- **bornée** : la longueur de l'entrée est plafonnée avant l'appel ;
- **sûre** : l'entrée est de confiance ou déjà bornée, et le hotspot est à marquer « Safe » dans Sonar avec la justification.

Tests : `packages/application/tests/hotspots-regex.test.ts` (entrées piégées de 50 000 caractères traitées en moins de 50 ms).

| Fichier:ligne (au scan du 12 déc.) | Entrée | Décision | Justification |
| --- | --- | --- | --- |
| `application/src/chat/tableau/texte.ts:21` | cellule de tableur ou texte collé | bornée | `LONGUEUR_MAX_MONTANT = 40` avant `MONTANT_TEXTE` |
| `application/src/chat/tableau/texte.ts:93` | ligne de texte collé | bornée | `LONGUEUR_MAX_LIGNE_LISTE = 2000` avant `LISTE_ID` |
| `application/src/chat/tableau/proposition-source.ts:13`, `chat/source/outil-remplir.ts:32`, `chat/collecte.ts:62`, `chat/correspondance.ts:28`, `chat/modification/construire.ts:304`, `chat/outils-creation.ts:111`, `chat/outils-masse.ts:70`, `commandes/import.ts:70`, `commandes/commun.ts:170`, `commandes/referentiel.ts:42`, `commandes/trace-decision.ts:35`, `domaine/src/budget-arbitrage.ts:216`, `budget-grille-campagne.ts:78`, `evaluations.ts:142`, `ordre-ids.ts:9`, `:10` | identifiants produits par le serveur | réécrite | `/(\d+)$/` remplacé par `numeroFinal` (domaine, `ordre-ids.ts`), une lecture linéaire depuis la fin |
| `domaine/src/ideation.ts:30` | corps d'une idée (toute personne connectée) | bornée | `LONGUEUR_ANALYSE_CARTE = 4000` avant les regex de mise en forme ; la carte n'affiche que 140 caractères |
| `application/src/chat/tableau/entete-champ.ts:71` | libellés des champs du catalogue (code) | sûre | entrée de confiance ; `\([^)]*\)` est linéaire (classe exclusive) |
| `adaptateurs/xlsx/src/lecture.ts:89` | code de format d'une cellule xlsx | sûre | déjà bornée : `code.slice(0, LONGUEUR_MAX_FORMAT)` |
| `application/src/transcriptions/format.ts:85` | transcription déposée | sûre | déjà bornée : `brut.slice(0, FENETRE_VOIX)` (400) |
| `adaptateurs/documents/src/connaissance.ts:30` | documentation embarquée (`docs/spec.md`, README du métamodèle) | sûre | entrée de confiance, lue ligne à ligne |
| `domaine/src/observabilite.ts:58` | texte des journaux | sûre | déjà bornée : `LONGUEUR_MAX_ANALYSE = 4096` avant les regex |
| `adaptateurs/notification/src/configuration.ts:5`, `application/src/notifications/adresse.ts:1`, `front/utils/annuaire.ts:12` | adresses de courriel | sûre | longueur plafonnée à 254 avant la regex (court-circuit `&&` / `\|\|`) |
| `domaine/src/catalogue-saisie.ts:200`, `:202` | libellé saisi pour un code de paramétrage | sûre | la chaîne ne contient plus que `[a-z0-9_]` après normalisation, et `coupe` s'applique après `slice(0, n)` (n ≤ longueur de code) |
| `domaine/src/technologies.ts:184` | nom de technologie | sûre | après normalisation, `[a-z0-9-]` seulement ; nom borné par le schéma de la fiche |
| `front/server/bff/proxy.ts:18`, `front/server/bff/config.ts:59`, `mcp/src/outils-ecriture.ts:48`, `adaptateurs/annuaire/src/hub.ts:86`, `adaptateurs/identite/src/index.ts:125`, `:127`, `adaptateurs/assistant/src/conversation-anthropic.ts:54`, `conversation-openai.ts:63`, `openai.ts:33`, `adaptateurs/cycle-de-vie/src/index.ts:97`, `adaptateurs/rendu/src/index.ts:62`, `api/src/configuration.ts:166` | URL de configuration de l'exploitant (et l'émetteur du document OIDC de l'IdP configuré) | sûre | `/\/+$/` sur une URL fixée par l'exploitant au démarrage ; pas d'entrée utilisateur. Même motif que `assistant/src/anthropic.ts:44`, déjà « Safe » |
