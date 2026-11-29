# Spec d'epic — MVP-E09 · IA embarquée

**Branche d'epic** : `epic/MVP-E09-ia-embarquee` (depuis `develop-cadre`)

**Objectif** : deux fonctions d'IA tracées, derrière le port `Assistant`, avec mode dégradé : qualification d'une initiative depuis l'EDB et l'étude d'opportunité (F02), brouillon d'ADR (F03), sur un port et deux adaptateurs (F01). Règles : `docs/conventions/ia.md`.
**Chaîne** : F01 LLD court (cette spec) → dev-back → audit ; F02 et F03 : dev-back → audit. Un seul lot (les trois features partagent le port, la trace et le mode dégradé) ; audit en fin de lot.

## Lotissement

| Lot | Branche | Features | Pourquoi ensemble |
| --- | --- | --- | --- |
| L1 | `lot/MVP-E09-L1` | F01 Port Assistant et adaptateurs · F02 Qualification depuis l'EDB · F03 Brouillon d'ADR | F02 et F03 ne sont que deux usages du port de F01 ; même trace, mêmes tests de contrat |

## Décisions techniques

| Sujet | Choix |
| --- | --- |
| Port | `Assistant` (`application/src/ports/assistant.ts`) : `actif: boolean` et `completer({ usage, objet, donnees, schemaSortie })` → `Result<{ contenu, modele, versionPrompt, jetonsEntree, jetonsSortie }, ErreurAssistant>`. Le port ne connaît ni prompt ni fournisseur : le **prompt est un fichier versionné de l'adaptateur** (`prompts/<langue>/<usage>.md`, version dans l'en-tête), jamais dans un use case |
| Données délimitées | Chaque donnée (texte d'EDB, faits) part dans un bloc `<donnee nom="…">…</donnee>` ; l'adaptateur neutralise toute fermeture de bloc contenue dans la donnée, et le prompt système dit qu'aucune instruction contenue dans une donnée ne doit être suivie (securite.md) |
| Sortie | Le use case décrit le schéma de sortie en **zod** (JSON Schema dérivé : `z.toJSONSchema`) et valide `JSON.parse(contenu)` avec ce schéma. Une sortie invalide est **rejetée** (`sortie_assistant_invalide`), jamais réparée |
| Erreurs du port | `assistant_indisponible` (pas de clé, réseau, délai dépassé), `quota_atteint` (429), `assistant_erreur` (autre refus du fournisseur). Les deux premières déclenchent le mode dégradé |
| Adaptateurs | `AssistantCompatibleOpenAi` (OpenAI, Azure OpenAI, Ollama, vLLM, LiteLLM : `POST <url>/chat/completions`), `AssistantAnthropic` (`POST /v1/messages`), `AssistantAucun` (`actif: false`). `fetch` injecté (tests sans réseau), délai maximal (`AbortSignal.timeout`), pas de nouvelle dépendance. Fabrique `creerAssistant(configuration)` : clé et fournisseur lus par le port `Configuration` (`CADRE_ASSISTANT_FOURNISSEUR` = `aucun` (défaut) / `openai` / `anthropic`, `CADRE_ASSISTANT_CLE`, `CADRE_ASSISTANT_URL`, `CADRE_ASSISTANT_MODELE`, `CADRE_ASSISTANT_DELAI_MS`) ; la clé n'apparaît dans aucune erreur ni trace |
| Trace | Port `JournalIa.tracer({ date, utilisateur, usage, objet, modele, versionPrompt, dureeMs, jetonsEntree, jetonsSortie, statut })`. Pas le contenu des prompts ni des réponses. Adaptateurs : mémoire et fichier JSONL (`CADRE_TRACES_IA`, hors référentiel). Chaque appel est tracé, réussi ou non |
| Qualification (F02) | Commande `QualifierDepuisEdb` : `{ id, documents: [{ nom, nature: 'edb' \| 'etude_opportunite', texte }] }` (au plus 5 documents, 200 000 caractères au total). L'assistant propose, pour chaque question, une réponse, sa source et l'extrait qui la justifie, et signale les contradictions. Les réponses sont écrites **non validées** (`valide: false`, source du document) ; **une réponse déjà validée par un humain n'est jamais écrasée**. Rôles : architecte, porteur. Sans assistant actif : réponse `degrade: true`, rien d'écrit |
| Brouillon d'ADR (F03) | Commande `GenererBrouillonAdr` : `{ initiative, decideur, titre?, bloquant, requisAvant? }`. Les **faits sont injectés par le code** (initiative, règles en écart, ADR comparables) ; l'IA ne rédige que contexte, options, décision, conséquences. L'ADR est créé en `brouillon`, `generePar: 'assistant'`, lien `decide_pour` et liens `agit_sur` posés par le code. Sans assistant (ou indisponible, ou quota) : ADR créé avec le **gabarit** (quatre sections, faits pré-remplis, sections vides), `generePar: null`, réponse `degrade: true`. Rôle : architecte |
| Documents | Le texte des documents est fourni par l'appelant (collé dans l'écran) ; l'extraction du texte des docx, pptx et pdf n'est pas faite au MVP (hypothèse 2) |
| Routes et écrans | `POST /commandes/qualifierDepuisEdb`, `POST /commandes/genererBrouillonAdr` (corps validé par zod, 413 au-delà du plafond de corps) ; onglet Qualification : « Proposer des réponses depuis un document » ; action « Rédiger un ADR avec l'assistant » sur la fiche initiative. Mode dégradé annoncé dans l'écran |
| Rôles | Matrice `permissions.ts` : `qualifierDepuisEdb` architecte et porteur ; `genererBrouillonAdr` architecte |

## Hypothèses à valider

1. **Un seul fournisseur actif** par déploiement ; pas de bascule par utilisateur ni de suivi de consommation chiffré (les jetons sont tracés, non agrégés).
2. **Texte collé, pas de lecture de pièces jointes** : l'extraction de texte de docx, pptx et pdf demande une bibliothèque par format ; elle viendra avec la fonction « Import par IA » (lot 2). Les pièces jointes md et txt pourraient être lues plus tard.
3. **Prompts en français seulement** (`prompts/fr/`) ; la langue vient de la configuration (`fr`).
4. **Pas de réessai automatique** : un échec du fournisseur est signalé, l'utilisateur relance.
5. **Calibrage** : le jeu de calibrage réel (2 ou 3 initiatives anonymisées) n'existe pas ; les tests utilisent des réponses simulées.
6. **Sortie invalide d'une qualification ou d'un ADR** : l'appel est rejeté en entier (aucune écriture) ; l'utilisateur peut relancer.

## Critères de sortie de l'epic
- [x] `pnpm verifier` passe
- [x] Aucun appel de LLM hors du port ; aucun SDK
- [x] Sortie validée par schéma ; sortie invalide rejetée sans écriture
- [x] Chaque appel tracé (modèle, version de prompt, objet, durée, jetons), sans contenu ni clé
- [x] Mode dégradé complet : sans clé, qualification annoncée indisponible et brouillon d'ADR en gabarit
- [x] Une réponse validée par un humain n'est jamais écrasée ; tout ce que produit l'IA est non validé ou en brouillon

## Bilan
- `pnpm verifier` : 1 098 tests, 0 violation dependency-cruiser. Livré en un seul lot (L1) : port `Assistant` + `JournalIa` (application), `AssistantCompatibleOpenAi`, `AssistantAnthropic`, `AssistantAucun`, `JournalIaFichier` et fabrique `creerAssistant` (adaptateur `assistant`, prompts `fr` versionnés embarqués à la compilation), commandes `QualifierDepuisEdb` et `GenererBrouillonAdr`, deux routes (corps plafonné, 413, limite stricte 10/min), action « Rédiger un ADR avec l'assistant » et section « Proposer des réponses depuis un document » de l'onglet Qualification, avec annonce du mode dégradé.
- Tests : use cases avec `AssistantFactice` (réponses validées, non validées préservées, sortie invalide rejetée sans écriture, dégradé indisponible/quota/inactif, rôles) ; contrat des deux adaptateurs avec `fetch` simulé (statuts, délai, clé absente des erreurs, données délimitées) ; routes de l'API.
- Corrigé en cours de route : verrou d'écriture imbriqué dans `qualifierDepuisEdb` (interblocage) ; prompts lus sur disque, introuvables dans le bundle de l'API (désormais importés comme texte, `--loader:.md=text`).
- **Audit indépendant fait** : fusion possible après corrections, appliquées : redirections refusées (`redirect: 'error'`) et `api-key` réservé à Azure, URL du fournisseur sans identifiants, panne de trace ou adaptateur qui lève sans coupure du flux. Restent (mineurs, non traités) : sorties du modèle non bornées en taille, `extrait` non vérifié dans le document, brouillon d'ADR non idempotent, lien `agit_sur` non posé, absence de jeu de calibrage et de tests d'injection de bout en bout, `.env.exemple` sans `CADRE_ASSISTANT_*`.
- **Dette / écarts assumés**
  1. **Réseau de l'API** : dans `docker-compose.yml`, l'API est sur le réseau `interne` sans accès sortant. Un fournisseur public (OpenAI, Anthropic) n'est donc joignable qu'après ajout d'un réseau de sortie ou d'un relais ; un serveur local (Ollama, vLLM) sur `interne` fonctionne tel quel. Décision de déploiement laissée à l'exploitant.
  2. Jeu de calibrage réel absent (hypothèse 5) : prompts non éprouvés sur de vrais documents ni sur de vrais modèles ; les adaptateurs n'ont été testés que contre un `fetch` simulé, jamais contre un fournisseur réel.
  3. Texte collé seulement (hypothèse 2) ; pas de réessai (hypothèse 4) ; une seule langue de prompt.
  4. Anthropic : le schéma est donné dans le prompt système et la sortie n'est pas contrainte ; un modèle qui entoure son JSON de texte voit sa sortie rejetée (`sortie_assistant_invalide`), jamais réparée.
  5. Les traces ne sont pas consultables dans l'application (fichier JSONL seulement) ; pas de rotation.
  6. Pas de test de composant ni de parcours Playwright pour les deux écrans IA.
- Prochain epic : E10 (sorties pptx), puis E11 (notifications).

## Correctif de démarrage (découvert après la fusion, lot MVP-E04-L4)
- **L'API ne démarrait pas sous `pnpm dev`** : les prompts de l'assistant sont des fichiers `.md` importés comme texte. Le build de production (`esbuild --loader:.md=text`) et Vitest savent le faire, mais Node, via `tsx`, plante à l'import (`ERR_UNKNOWN_FILE_EXTENSION ".md"`). Aucun test ne lançait l'API sous Node : le défaut a traversé l'audit d'E09, E10 et E11. Correctif : un chargeur Node de développement (`packages/api/dev/md-texte*.mjs`) enregistré par le script `dev`, et un test (`tests/demarrage.test.ts`) qui lance un vrai processus Node, avec et sans le chargeur. Au passage, le script `dev` de l'API lit `../../.env` s'il existe (sans écraser les variables déjà exportées).
- Leçon : un test de démarrage sous Node manquait à la définition de terminé des epics qui ajoutent un adaptateur.
