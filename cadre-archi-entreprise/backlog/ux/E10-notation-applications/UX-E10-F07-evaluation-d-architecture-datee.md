# UX-E10-F07 · Évaluation d'architecture datée : graphe, verdicts par règle, NC et questions

**Epic** : UX-E10 · Notation des applications  
**Périmètre** : cœur ; domaine, application, API, fichiers ; export pptx C1 / C2 par le service de rendu (écrans : F11 ; extraction par l'assistant : F13)  
**Sources** : décisions N3, N3 bis, N5 (revue d'architecture) ; maquette validée le 6 décembre 2026, `03_evaluation_sources_graphe.html`, `04_evaluation.html` ; note de vision § 3.1, § 3.2  
**Dépend de** : F06 ; schémas C1 / C2 existants (`domaine/src/schemas.ts`, L2-E04) ; NC (`objets/nc.ts`) et règles (`objets/regle.ts`)  
**LLD** : exigé, `docs/lld/UX-E10-F07.md` (objet évaluation, graphe, statuts, créations)

## Contexte

L'évaluation règle par règle est facultative (N3 bis) ; quand on la fait, elle a besoin d'un support : le **graphe** de l'application (acteurs, systèmes externes, conteneurs, échanges qualifiés par leur mode), validé par l'architecte puis figé dans une **évaluation datée**. Le code tire du graphe les diagrammes **C1 et C2** (sans IA) et chaque règle applicable reçoit un verdict : conforme, NC proposée ou indéterminée (avec une question pour la prochaine revue). Rien n'est créé (NC, question) sans le geste de l'architecte. Cette feature pose l'objet et les gestes **à la main** ; l'assistant qui remplit le graphe et propose les verdicts est F13.

Existant réutilisable : `ContenuSchema` (éléments typés, relations libellées, `application` rapprochée) et la génération C1 / C2 des initiatives ; le lien `initiative evaluee_sur regle` (`conforme | ecart | a_confirmer`) donne le vocabulaire des verdicts ; NC avec liens `viole regle` et `concerne application`.

## Story

En tant qu'architecte, je veux poser le graphe d'une application, le valider, puis trancher chaque règle applicable avec sa preuve, et créer d'un geste les NC et les questions qui en sortent, pour évaluer une application quand je le juge utile et que sa note d'architecture en tienne compte.

## Règles de gestion

| RG | Règle | Source |
| --- | --- | --- |
| RG-EVA-01 | Une **évaluation** se lance depuis la fiche application (« Évaluations » → « Nouvelle évaluation ») ; elle est datée et passe par trois étapes : 1 · Sources et graphe, 2 · Évaluation, 3 · Créations validées. États : `brouillon` → `validee`. | maquette 03, 04 (étapes) |
| RG-EVA-02 | **Graphe** : éléments (`acteur`, `systeme_externe`, `conteneur`) avec nom, application du référentiel rapprochée (facultative, proposée puis confirmée), **preuve** (source, repère : diapositive, horodatage de transcription, extrait) et **confiance** (`haute`, `moyenne`, `basse`) ; échanges (de → vers) avec **mode** (`utilisation`, `api_synchrone`, `api_asynchrone`, `commande`, `evenement`, `batch`), libellé, preuve, confiance. Saisie, correction et retrait à la main. | maquette 03, vision § 3.2 |
| RG-EVA-03 | **Contradictions** entre sources : à **trancher avant de valider** le graphe (retenir une source, ignorer, ou « question à la prochaine revue » qui laisse l'échange en pointillé et rend indéterminées les règles qui en dépendent). | maquette 03 (« À valider ») |
| RG-EVA-04 | **Valider le graphe** le fige dans l'évaluation (cliché daté, auteur). Il ne crée **aucun** objet « flux » du référentiel. | maquette 03, vision § 3.2 |
| RG-EVA-05 | **C1 et C2** se calculent du graphe par le code, sans IA (C1 : l'application, ses acteurs et systèmes externes ; C2 : ses conteneurs et leurs échanges). Export pptx par le service de rendu existant. | maquette 03 (« Aperçu C4 produit par le code ») |
| RG-EVA-06 | **Verdict par règle applicable** : `conforme`, `ecart` (NC proposée, gravité proposée), `a_confirmer` (indéterminée, question proposée) ; `non_applicable` avec sa raison. Chaque verdict porte sa vérification (mode de la règle), sa preuve et son auteur. Une règle conforme peut être « contestée » : elle repasse `a_confirmer` avec une question. | maquette 04, existant `evaluee_sur` |
| RG-EVA-07 | **Règles applicables** : règles actives du référentiel, filtrées par l'applicabilité existante (`applicabilite`, nature de l'application) ; l'architecte peut rendre applicable une règle écartée (« Rendre applicable… »). | maquette 04 |
| RG-EVA-08 | **Créer les NC** (en un geste, ou une par une) : chaque NC entre `ouverte`, avec `viole` la règle et `concerne` l'application, la gravité proposée modifiable, le texte et la preuve en corps. **Rejeter** une NC proposée la passe `conforme` ou `a_confirmer` (au choix). | maquette 04 (« Rien n'est créé sans votre geste ») |
| RG-EVA-09 | **Inscrire les questions** à la prochaine revue (instance `planifiee` choisie) : voir Q2 pour le support. | maquette 04 |
| RG-EVA-10 | **Valider l'évaluation** : passe `validee` ; ses verdicts alimentent le niveau 3 de la note d'architecture (F06) et posent le signal `revue_architecture` (F03). Une évaluation validée n'est plus modifiable ; on en lance une nouvelle. | N3 bis, N5 |
| RG-EVA-11 | Compteurs : applicables, conformes, NC proposées, indéterminées, non applicables ; filtres par statut, famille, vérification. | maquette 04 |

## Critères d'acceptation

- [ ] Objet évaluation (schéma zod, ID typé) avec graphe, contradictions, verdicts, état ; rattaché à l'application
- [ ] Commandes : `lancerEvaluation`, `modifierGraphe`, `trancherContradiction`, `validerGraphe`, `enregistrerVerdict`, `creerNcDepuisEvaluation`, `inscrireQuestions`, `validerEvaluation` ; architecte
- [ ] Fonction pure de génération C1 / C2 depuis le graphe (réutilise `ContenuSchema`), export pptx par `RenduDocuments`
- [ ] NC créées via le cycle existant (statut `ouverte`, liens `viole` et `concerne`)
- [ ] Requêtes : évaluation (étapes, graphe, aperçus, verdicts groupés par famille, compteurs) ; liste des évaluations d'une application

## Critères Étant donné / Quand / Alors

Données fictives de la maquette (APP-002, évaluation du 06/12/2026).

- Étant donné deux contradictions ouvertes, quand je valide le graphe, alors refus `contradictions_ouvertes`.
- Étant donné REG-INT-01 en `ecart` (lecture directe des tarifs dans APP-001), quand je crée la NC, alors NC `ouverte`, `viole` REG-INT-01, `concerne` APP-002, gravité `moyenne`.
- Étant donné 8 conformes, 3 écarts, 5 indéterminées, quand je valide l'évaluation, alors note de niveau 3 = 4 (F06) et APP-002 « à revoir », motif `revue_architecture`.
- Étant donné une évaluation validée, quand je modifie un verdict, alors refus `evaluation_validee`.

## Impacts modèle et stockage (existant → cible)

- **Proposition (à trancher au LLD, Q1)** : nouveau type d'objet `evaluation` (ID `EVA-NNN`, dossier `evaluations/`, lien `evaluation porte_sur application`), parce qu'une évaluation évolue (brouillon) puis se fige et garde son historique. Alternative : cliché (`cliches/`, écrit une fois) pour le seul graphe validé et verdicts dans l'application.
- `schemas.ts` : `RelationSchema` n'a ni mode d'échange, ni preuve, ni confiance ; `TypeElement` n'a pas `acteur` ni `systeme_externe` (il a `personne`, `externe`). Étendre plutôt que doubler (champs facultatifs à défaut).
- `objets/nc.ts` : `source` vaut `instruction | audit` ; une NC née d'une évaluation prend `audit` (proposition) ou une nouvelle valeur `evaluation` (Q3).
- `objets/regle.ts` : `verification` vaut `code | flux | entretien` ; la maquette montre aussi `contrat` et `diagramme` (vision § 3.2, UX-E09) : non ajoutés ici (Q4).
- **Aucune migration**.
- Conventions à mettre à jour lors du dev : `typage.md` (type et ID, couple `porte_sur`, énumérations mode, confiance, verdict), `stockage.md` (dossier ou cliché, figement du graphe).

## Maquette de référence

`03_evaluation_sources_graphe.html` : les **aperçus C4 viennent avant** les tableaux « Éléments » et « Échanges », contradictions à trancher, sources. `04_evaluation.html` : note d'architecture (F06), compteurs, règles par famille, « À créer après validation », non applicables. Écrans : F11.

## Tests

- Domaine : validation du graphe (contradictions), génération C1 / C2 déterministe, verdicts et contestation, compteurs.
- Application : créations de NC (liens, statut), refus sur évaluation validée, signal posé, note de niveau 3.
- Rendu : pytest sur le pptx C1 / C2 (textes attendus).

## Questions ouvertes

1. ~~**Support de l'évaluation**~~ **Tranché (porteur, 6 décembre 2026)** : nouveau type `evaluation`, objet du référentiel (fichier, ID, historique), modifiable, retrouvable par la recherche, citable par une décision ; une nouvelle évaluation = une nouvelle fiche.
2. ~~**Questions à la prochaine revue**~~ **Tranché (porteur, 6 décembre 2026)** : rien de nouveau dans la séance. L'évaluation produit une **décision de type `adr` en brouillon** (points à trancher et verdicts), qui cite l'évaluation dont elle vient et s'inscrit à la séance par le lien existant `inscrit_a` ; la revue la tranche par le parcours ADR existant. Lien décision → évaluation (LLD N7-3) : nouveau type de lien `cite`, couple `decision cite evaluation`.
3. ~~**Source d'une NC**~~ **Tranché (porteur, 6 décembre 2026 ; LLD N7-4)** : nouvelle valeur `evaluation`. Une NC appartient à l'extension Architecture (décision prise à l'audit du lot L3, 6 décembre 2026) : extension inactive, l'évaluation reste possible mais `creerNcDepuisEvaluation` est refusée (`extension_inactive`).
4. **Périmètre UX-E09** : la note de vision met l'extraction du graphe, le C4 en pptx et l'évaluation par règle dans UX-E09. Cette feature en prend le noyau (graphe saisi ou proposé, verdicts, NC) ; restent à UX-E09 l'import de règles, les familles paramétrables, les modes `contrat` et `diagramme`, l'**aller-retour d'un pptx modifié** (bouton « Redéposer un pptx modifié » de la maquette 03, classé « coupé » par la vision § 7) et les rapports de la chaîne agentique. **Confirmé au LLD (N7-12)** ; le graphe se saisit à la main ou se recharge d'un `.md` (EPIC Q1).
5. ~~**Moment de l'évaluation**~~ **Tranché au LLD (N7-13, au plus simple)** : depuis la fiche application seulement ; la porte A d'une initiative reste hors epic.
