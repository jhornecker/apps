# Bilan du lot 2 · Enrichir

Synthèse des six epics du lot 2 (11 features), tous fusionnés dans `develop-cadre`. Détail et décisions de chaque epic : `docs/epics/L2-E01.md` à `L2-E06.md`. `pnpm lint && pnpm typecheck && pnpm test && pnpm depcruise` passent (1 978 tests à la fin du lot).

## Livré

| Epic | Features | Contenu |
| --- | --- | --- |
| L2-E01 Capacités métier | F01 à F03 | Type `capacite` (domaine, capacité, sous-capacité), liens vers enjeux, gaps et applications, import depuis le pptx, carte et alertes |
| L2-E02 Vue TIME | F01 | Matrice TIME 2x2 intégrée à l'écran Applications |
| L2-E03 Import par IA | F01 | Extraction d'objets depuis pptx, docx, pdf, md ; zone de préparation ; validation par l'architecte |
| L2-E04 Schémas et dossier | F01, F02 | C1 et C2 à la demande (pptx natif, source régénérable) ; dossier d'architecture complet pptx ou Word, photographie versionnée |
| L2-E05 Transcription | F01 à F03 | Port `SourceTranscriptions` (Teams, Plaud MCP, dépôt manuel), issues et actions proposées avec citation vérifiée, commentaires importés |
| L2-E06 Jurisprudence | F01 | Décisions rendues par règle, ADR et initiative, décisions comparables classées, proposition de l'assistant |

Constantes du lot : tout ce que produit l'assistant est un brouillon ou une suggestion, vérifié par le code (sortie rejetée entière au moindre écart), tracé, avec mode dégradé complet ; documents, transcriptions et ADR sont des données non fiables en blocs délimités ; rôle contrôlé dans chaque use case.

## ADR projet

| ADR | Statut |
| --- | --- |
| `ADR-PROJET-liens-capacites` (attributs facultatifs de `vise` et `sert`) | **proposé**, à valider par l'architecte |
| `ADR-PROJET-adr-trace-et-taches`, `ADR-PROJET-lien-modifie-valeur` | acceptés (antérieurs ou demandés par l'architecte) |

Les epics L2-E02 à L2-E06 n'ont créé aucun ADR : aucun schéma des neuf types d'objets n'a changé (pièces jointes de livrable ou données dérivées).

## Hypothèses à valider (aucune réponse disponible : hypothèse la plus prudente retenue)

- **E01** : cycle de vie `active` / `retiree` ; maturité de 1 à 5 ; parent fixé à la création ; « critique » = criticité haute ; « à éliminer » = TIME `eliminate` ; attributs de liens facultatifs (ADR proposé) ; liste en arborescence rendue par la carte.
- **E02** : seuil bon/faible = 3 sur 5 ; le classement enregistré fait foi ; vue dans l'écran Applications ; pas d'export ni de glisser-déposer.
- **E03** : un lot = 1 à 5 documents, 200 000 caractères ; « Accepter » intègre tout de suite ; statuts d'intégration (brouillon ou proposé, sinon `ouvert` / `actuelle`) ; cinq types extraits ; PDF texte seul sans OCR ; pptx et docx en texte ; signal inconnu = sortie invalide ; doublons par titre seulement ; diapositives par nom de fichier.
- **E04** : seul l'architecte génère ; un schéma par niveau, sans versionnement ; à la demande seulement ; source en pièce jointe ; mise en page droite sans routage ; pas de C3 ; un gabarit de dossier ; dossier sans IA = faits seuls ; réponses de qualification validées seulement ; 99 versions au plus.
- **E05** : l'architecte valide, le décideur applique les issues ; réunion Teams désignée par son lien d'invitation, permissions Graph à accorder ; contrat Plaud MCP supposé ; formats `.vtt`, `.txt`, `.md` ; fenêtre d'import ; un ADR = une proposition ; responsable et échéance des actions saisis si absents ; commentaires importés limités (5 segments, 20 par appel) ; durée de conservation des transcriptions à décider ; invitation en texte à copier.
- **E06** : jurisprudence = décisions rendues (`accepte`, `refuse`, `remplace`, `deprecie`) ; « applique » = ADR d'une initiative évaluée sur la règle ; règles d'une initiative = celles en écart ; pondérations 4 / 2 / 2 / 1 et seuil 2 ; ADR transverse accepté ; proposition de l'assistant non persistée ; lecture ouverte à tous les rôles ; contexte limité (titre, statut, extrait de 400 caractères).

## Points non vérifiés

- **Aucun vrai LLM** : tous les usages (extraction, schémas, dossier, transcription, jurisprudence) sont testés avec l'assistant factice ; qualité et prompts non calibrés (pas de jeu de calibrage d'`ia.md`).
- **Pas de pile complète** Nuxt + BFF + IdP lancée : les écrans sont couverts par des tests de composants, sans capture Playwright ni comparaison visuelle aux maquettes.
- **Microsoft Graph et Plaud MCP non essayés** : adaptateurs testés avec des doubles, aucun appel réseau réel ; contrat Plaud supposé ; permissions Graph à obtenir.
- Fichiers générés (pptx, docx) vérifiés avec LibreOffice et python-pptx, pas dans PowerPoint ni Word ; PDF et pptx lus sur des fichiers fabriqués.
- **44 alertes `pnpm audit`** préexistantes (5 faibles, 33 modérées, 6 hautes), non traitées dans le lot.
- Audits faits par l'auteur dans le rôle `audit`, sans agent indépendant.

## Reste à faire

Valider les hypothèses et l'ADR proposé ; jeu de calibrage des prompts et essai sur un vrai fournisseur ; essais Graph et Plaud ; parcours Playwright et captures dans la pile complète ; durée de conservation des transcriptions ; traitement des alertes `pnpm audit` ; lot 3 (MCP, LeanIX, Confluence et OneDrive, thèmes client, traduction anglaise).
