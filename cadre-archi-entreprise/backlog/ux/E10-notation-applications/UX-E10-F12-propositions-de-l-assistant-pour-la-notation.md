# UX-E10-F12 · Propositions de l'assistant pour la notation

**Epic** : UX-E10 · Notation des applications  
**Périmètre** : cœur ; application (usage d'assistant, commandes), adaptateur assistant (prompt), API ; affichage dans les écrans de F08, F09, F11  
**Sources** : N3, N7 (« l'assistant aussi, dès ce lot, pas plus tard »), N1 ; `ia.md` ; maquette validée le 6 décembre 2026, `06_saisie_criteres.html` (« 3 propositions de l'assistant », « Assistant propose … », « Tout retenir », « Demander à l'assistant (applications sans note) »), `01_fiche_qualification.html`, `02_carte_time.html` (« Adéquation 4 proposée par l'assistant, à retenir »)  
**Dépend de** : F01, F02, F03, F06 ; port `Assistant`, lecture des documents (`LecteurDocuments`, transcriptions L2-E05)  
**LLD** : exigé, `docs/lld/UX-E10-F12.md` (usage, schéma de sortie, faits injectés, stockage des propositions)

## Contexte

N7 : au fur et à mesure qu'on récupère des documents sur une application (fiche, études, revues, NC, transcriptions), l'assistant **propose** des valeurs de critères et une note d'architecture (N3), chacune avec sa source ; l'architecte retient ou rejette, une par une ou en lot. Rien ne compte tant que ce n'est pas retenu (`ia.md`). Le port `Assistant` a seize usages ; aucun ne porte sur une application.

## Story

En tant qu'architecte, je veux que l'assistant lise les documents d'une application et me propose des critères et une note d'architecture, preuve à l'appui, pour noter le parc vite sans perdre la main.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-IAN-01 | Nouvel usage `noter_application` (prompt versionné `prompts/fr/noter_application.md`). Entrée : faits injectés par le code (fiche, critères actuels, versions utilisées, NC ouvertes et proposées, avis de familles, évaluation validée) et documents **délimités** (pièces jointes de l'application, transcriptions des revues où elle est citée, études des initiatives qui la touchent). | N3, `ia.md` |
| RG-IAN-02 | Sortie validée par schéma (JSON Schema dérivé de zod) : liste de propositions `{ critere, valeur (code neutre ou note 1 à 5 pour l'architecture), motif court, citations: [{ source, repere, extrait }] }`, au plus une par critère ; **aucune** note d'axe (la note proposée se calcule, F01). Sortie invalide : rejetée entière, jamais réparée. | `ia.md` |
| RG-IAN-03 | Le code **vérifie** chaque citation (l'extrait figure dans la source citée, la source appartient à l'application) ; une proposition dont une citation ne se vérifie pas est écartée. | `ia.md`, `proposition.ts` (citation vérifiée) |
| RG-IAN-04 | Les propositions sont **stockées en brouillon** sur l'application (`statut: propose`, `genere_par: assistant`, modèle, version du prompt, date) ; une nouvelle demande remplace les propositions encore `propose`. | `ia.md` |
| RG-IAN-05 | **Retenir** une proposition = `renseignerCriteres` avec la provenance `assistant` (ou `noterArchitecture` niveau 1 pour l'architecture) ; **Rejeter** la passe `ecartee`. **Tout retenir** : une commande en lot sur une application ; **retenir en lot** sur le parc (✓ par case, sélection). Retenir un critère ne retient **pas** la note de l'axe (F02). | N1, N7, maquette 06 |
| RG-IAN-06 | Déclencheurs : à la demande (fiche : « Demander à l'assistant » ; parc : « applications sans note », en lot borné) ; et quand un signal « à revoir » arrive (F03), si un document nouveau existe, une proposition peut être préparée par le planificateur (Q2). | N5, N7 |
| RG-IAN-07 | L'écran montre l'effet d'une proposition sur la note proposée (« la note proposée tomberait à 2 (plafond) ») : calcul du domaine sur les critères avec la proposition, jamais par l'assistant. | maquette 01 |
| RG-IAN-08 | **Mode dégradé** (sans clé, quota atteint) : aucune proposition, les boutons « Demander à l'assistant » sont désactivés avec la raison ; tout le reste de la notation fonctionne. | `ia.md` |
| RG-IAN-09 | Trace de chaque appel (modèle, version du prompt, application, durée, jetons) par le `JournalIa` existant ; limitation de débit des appels LLM ; demande en lot bornée (par exemple 20 applications). | `ia.md`, `securite.md` |
| RG-IAN-10 | Jeu de calibrage : deux ou trois applications **fictives** (documents fictifs) ; hors CI. | `tests.md` |

## Critères d'acceptation

- [ ] `noter_application` dans `USAGES_ASSISTANT` ; prompt versionné ; schéma de sortie zod
- [ ] Commandes `demanderPropositionsNotation(application | applications[])`, `retenirPropositions`, `ecarterProposition` ; requêtes qui rendent les propositions en attente (fiche, parc, carte)
- [ ] Propositions stockées sur l'application, omises tant que vides ; citations vérifiées
- [ ] Tests avec `AssistantFactice` : sortie valide, invalide, citation non vérifiable, mode dégradé, lot

## Critères Étant donné / Quand / Alors

Documents fictifs de la maquette (APP-002 : transcription de la revue du 03/12/2026).

- Étant donné la transcription « aucun test dessus et deux incidents de prix », quand je demande à l'assistant, alors proposition dette `forte` citant la transcription (00:21:40) ; la fiche annonce « la note proposée tomberait à 2 (plafond) ».
- Étant donné cette proposition, quand je la retiens, alors dette = `forte`, provenance `assistant` ; la santé retenue ne change pas.
- Étant donné une citation absente du document, alors la proposition est écartée et la trace l'indique (compte, sans contenu).
- Étant donné l'assistant inactif, alors aucun appel, bouton désactivé, notation manuelle intacte.

## Impacts modèle et stockage (existant → cible)

- `objets/application.ts` : `propositionsNotation` (liste bornée, omise tant que vide) ; ou fichier compagnon dans `documents/APP-…/` (Q1).
- `ports/assistant.ts` : usage ajouté ; `adaptateurs/assistant/prompts/fr/noter_application.md`.
- Conventions à mettre à jour lors du dev : `ia.md` (usage UX-E10 : entrée, sortie, vérification des citations, mode dégradé), `typage.md` (schéma de proposition), `stockage.md` (clé ou fichier).

## Maquette de référence

`06_saisie_criteres.html` (propositions dans les critères, bandeau « Tout retenir », bouton du parc, « 2 ? ✓ ») ; `01_fiche_qualification.html` (« L'assistant propose une dette forte ») ; `02_carte_time.html` (non placée, proposition à retenir) ; `04_evaluation.html` (« Assistant … propose 3 »).

## Tests

- Application : chaque commande avec l'assistant factice ; vérification des citations ; remplacement des propositions en attente ; lot borné ; trace.
- Calibrage hors CI.

## Questions ouvertes

1. **Où stocker les propositions** : dans l'application (proposé) ou à part (pièce jointe, comme les propositions de revue) ?
2. ~~**Déclenchement automatique**~~ **Tranché (porteur, 6 décembre 2026)** : **à la demande seulement** (bouton « Proposer »), pour maîtriser le coût LLM.
3. **Documents lus** : proposition retenue par défaut (porteur informé le 6 décembre 2026, sans objection) : ceux de l'application, des initiatives qui la touchent et les transcriptions qui la citent, bornés en taille.
4. Les propositions de la **grille de qualification** (typologie d'utilisateurs, données personnelles… maquette 01) sont hors epic.
