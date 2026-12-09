# UX-E10-F13 · Assistant de l'évaluation : graphe depuis les sources, verdicts proposés

**Epic** : UX-E10 · Notation des applications  
**Périmètre** : cœur ; application (usages d'assistant, commandes), adaptateurs assistant et documents, API ; affichage F11  
**Sources** : N3, N3 bis ; `ia.md` ; maquette validée le 6 décembre 2026, `03_evaluation_sources_graphe.html` (sources, extraction, confiance, contradictions), `04_evaluation.html` (statut proposé, preuve, question proposée, gravité proposée) ; note de vision § 3.1, § 3.2  
**Dépend de** : F07 ; extraction de documents existante (`extraction`, L2-E03 ; `LecteurDocuments`) ; usage `schema` existant (structure C1 / C2)  

> **Alignement (L5)** : l'extraction du graphe depuis un document (RG-IAE-02 à 04, `extraire_graphe`, « Relancer l'extraction ») est dans **UX-E09** (EPIC Q1, tranché le 6 décembre 2026) ; L6 garde ici les verdicts proposés (`evaluer_regles`).

**LLD** : exigé, `docs/lld/UX-E10-F13.md` (deux usages, schémas de sortie, lecture du pptx, vérification des preuves)

## Contexte

Sans assistant, une évaluation (F07) se remplit à la main. Avec lui, il lit les **sources** (pptx d'architecture, transcription de revue, fiche application) et propose : le **graphe** (éléments et échanges avec preuve et confiance, contradictions entre sources), puis, une fois le graphe validé par l'architecte, un **verdict par règle applicable** (conforme, NC proposée avec gravité, indéterminée avec la question à poser). Tout est brouillon ; l'architecte valide (`ia.md`).

## Story

En tant qu'architecte, je veux déposer un pptx et la transcription d'une revue et obtenir un graphe et des verdicts proposés, preuves à l'appui, pour évaluer une application en relisant plutôt qu'en saisissant.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-IAE-01 | **Sources** : pptx (formes et connecteurs lus par le code ; une image de diagramme lue par un modèle capable de lire une image, si le fournisseur le permet), transcription d'une revue où l'application est citée (choisie dans la liste), fiche application (toujours incluse). Types et tailles de `securite.md`. | maquette 03 |
| RG-IAE-02 | Usage `extraire_graphe` : le **code** lit le pptx (formes, connecteurs, libellés) et le passe au modèle comme données délimitées avec les autres sources ; sortie : éléments, échanges (mode parmi les codes de F07), preuves (source, repère, extrait), contradictions. La **confiance** est posée par le code : haute (lu dans le pptx et confirmé ailleurs), moyenne (une seule source, ou image lue par le modèle), basse (sources en contradiction). | maquette 03 (« Confiance ») |
| RG-IAE-03 | Le rapprochement nom de forme → application du référentiel est **proposé** (par le code, sur le nom), à confirmer. Une sortie qui référence une application inconnue est rejetée pour cet élément. | maquette 03, `ia.md` |
| RG-IAE-04 | « Relancer l'extraction » **conserve les corrections** de l'architecte (un élément corrigé ou retiré à la main n'est pas réécrit). | maquette 03 |
| RG-IAE-05 | Usage `evaluer_regles` (après validation du graphe) : entrée : graphe validé, règles applicables (ID, critère, vérification), fiche, sources ; sortie : un verdict proposé par règle (`conforme`, `ecart` + gravité proposée, `a_confirmer` + question), explication, preuve (élément ou échange du graphe, ou extrait de source). Une règle inconnue : sortie rejetée. | maquette 04, vision § 3.2 |
| RG-IAE-06 | Le code vérifie chaque extrait cité (présent dans la source), sinon le verdict devient `a_confirmer` sans preuve. | `ia.md` |
| RG-IAE-07 | Usage `noter_application` (F12) reçoit l'évaluation validée et les familles évaluées ; il peut proposer une note d'architecture (« l'intégration directe à l'ERP et le request / reply sur le bus pèsent »). | maquette 04 |
| RG-IAE-08 | Mode dégradé : l'évaluation se fait à la main ; « Relancer l'extraction » et les verdicts proposés sont absents. | `ia.md` |
| RG-IAE-09 | Trace et limitation de débit comme F12 ; jeu de calibrage fictif (un pptx et une transcription inventés). | `ia.md`, `tests.md` |

## Critères d'acceptation

- [ ] Usages `extraire_graphe` et `evaluer_regles` dans `USAGES_ASSISTANT`, prompts versionnés, schémas de sortie zod
- [ ] Lecture des formes et connecteurs du pptx par l'adaptateur `documents` (extension de l'existant), sans IA
- [ ] Commandes `extraireGraphe(evaluation)` et `proposerVerdicts(evaluation)` ; corrections conservées ; preuves vérifiées
- [ ] Tests avec `AssistantFactice` et un pptx **fictif** de fixture

## Critères Étant donné / Quand / Alors

Sources fictives de la maquette.

- Étant donné la diapositive 3 (« appel direct ») et la transcription 00:14:32 (« passe par le bus »), alors une contradiction est proposée et l'échange API commandes → ERP est en confiance basse.
- Étant donné un élément « Application web » corrigé à la main, quand je relance l'extraction, alors il n'est pas réécrit.
- Étant donné le graphe validé, quand je demande les verdicts, alors REG-EVT-02 est proposé `ecart`, gravité `moyenne`, preuve transcription 00:26:50.
- Étant donné une règle sans source qui en parle, alors `a_confirmer` avec une question proposée.

## Impacts modèle et stockage (existant → cible)

- `ports/assistant.ts` : deux usages ; prompts `extraire_graphe.md`, `evaluer_regles.md`.
- Adaptateur `documents` : lecture des formes et connecteurs d'un pptx (aujourd'hui : texte seulement) ; image de diagramme : selon le fournisseur (Q1).
- Conventions à mettre à jour lors du dev : `ia.md` (deux usages, confiance posée par le code, vérification des preuves), `architecture.md` (capacité du `LecteurDocuments`).

## Maquette de référence

`03_evaluation_sources_graphe.html` (sources, extraction, contradictions, confiance) ; `04_evaluation.html` (statut proposé, question proposée, gravité proposée, « Assistant … propose 3 »).

## Tests

- Application : extraction (sortie valide, invalide, application inconnue), conservation des corrections, verdicts (règle inconnue rejetée, extrait non vérifié → `a_confirmer`), mode dégradé.
- Adaptateur documents : pptx fictif (formes, connecteurs, libellés).

## Questions ouvertes

1. **Images de diagrammes** (Visio, draw.io collés en image) : lues par un modèle d'image seulement si le fournisseur configuré le permet ; sinon ignorées et signalées. À confirmer (vision, question 10).
2. **Questions bornées** : la vision (§ 3.3) prévoit au plus huit questions par revue, et aucune pour une règle recommandée indéterminée. Dans cet epic ou dans UX-E09 ?
3. **Périmètre de règles évaluées** : toutes les règles actives (proposé) ou seulement certaines familles au départ ?
4. Cette feature est la plus lourde de l'epic ; elle peut glisser dans UX-E09 sans bloquer la notation (F06 niveaux 1 et 2 suffisent). Décision du porteur.
